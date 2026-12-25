import type {
  BookChunkPayload,
  CorpusManifest,
  DeepSearchHit,
  DeepSearchQuery,
  DeepSearchTarget,
  PoemRecord,
  PoetSearchShardPayload,
} from '../types/corpus';
import { buildDataUrl, resolveAppBaseUrl } from '../utils/baseUrl';
import { normalizePersian } from '../utils/persian';
import {
  buildProseExcerpt,
  fastMatchPreNormalized,
  fastStripSearchMarks,
  getPoetSearchPriority,
  includesNormalizedLoose,
  includesRawLoose,
  prepareSearchNeedle,
} from '../utils/searchMatch';

interface DeepSearchInitMessage {
  type: 'init';
  baseUrl: string;
}

interface DeepSearchRunMessage {
  type: 'search';
  requestId: number;
  baseUrl: string;
  manifest: CorpusManifest;
  params: DeepSearchQuery;
}

interface DeepSearchPaginateMessage {
  type: 'paginate';
  requestId: number;
  limit: number;
}

interface DeepSearchCancelMessage {
  type: 'cancel';
  requestId: number;
}

type WorkerInbound =
  | DeepSearchInitMessage
  | DeepSearchRunMessage
  | DeepSearchPaginateMessage
  | DeepSearchCancelMessage;

interface WorkerScope {
  onmessage: ((event: MessageEvent<WorkerInbound>) => void) | null;
  postMessage: (data: unknown) => void;
}

interface ChunkJob {
  poetSlug: string;
  poetName: string;
  bookSlug: string;
  bookTitle: string;
  file: string;
}

interface ShardJob {
  poetSlug: string;
  poetName: string;
  bookTitleMap: Map<string, string>;
  shard: string;
}

interface CandidateEntry {
  poetSlug: string;
  poetName: string;
  bookTitleMap: Map<string, string>;
  bookSlug: string;
  file: string;
  poemId: string;
}

interface MetaSessionState {
  mode: 'meta';
  requestId: number;
  baseUrl: string;
  manifest: CorpusManifest;
  orderedMetaIndices: number[];
  materializedCursor: number;
  hits: DeepSearchHit[];
  totalMatches: number;
  matchedPoetCount: number;
  scanned: number;
  total: number;
  limit: number;
}

interface TwoStageSessionState {
  mode: 'two-stage';
  requestId: number;
  baseUrl: string;
  params: DeepSearchQuery;
  effectiveTarget: DeepSearchTarget;
  cleanedQuery: string;
  tokens: string[];
  pendingByPoet: Map<string, CandidateEntry[]>;
  pendingCount: number;
  sortedPendingPoets: string[];
  sortedPendingDirty: boolean;
  pendingCursor: number;
  verifiedHits: DeepSearchHit[];
  verifiedPoets: Set<string>;
  matchedPoetSlugs: Set<string>;
  totalCandidateCount: number;
  falsePositiveCount: number;
  scanning: boolean;
  scanDone: boolean;
  scannedShards: number;
  totalShards: number;
  lastEmittedHitCount: number;
  scanned: number;
  total: number;
  limit: number;
}

interface DirectSessionState {
  mode: 'direct';
  requestId: number;
  baseUrl: string;
  jobs: ChunkJob[];
  jobCursor: number;
  params: DeepSearchQuery;
  effectiveTarget: DeepSearchTarget;
  cleanedQuery: string;
  tokens: string[];
  allHits: DeepSearchHit[];
  matchedPoetSlugs: Set<string>;
  lastEmittedHitCount: number;
  scanned: number;
  total: number;
  limit: number;
}

type ActiveDeepSession = MetaSessionState | TwoStageSessionState | DirectSessionState;

/**
 * Tuple from /public/data/search/meta_index_partN.json:
 * [poemId, poetIdx, bookIdx, chunkIdx, formIdx, meterIdx, themeMask, radif, qafieh]
 */
type MetaIndexTuple = [
  poemId: string,
  poetIdx: number,
  bookIdx: number,
  chunkIdx: number,
  formIdx: number,
  meterIdx: number,
  themeMask: number,
  radif: string,
  qafieh: string,
];

interface MetaIndexPayload {
  part: number;
  total_parts: number;
  forms: string[];
  meters: string[];
  themes: string[];
  items: MetaIndexTuple[];
}

const workerScope = self as unknown as WorkerScope;

const PAGE_SIZE = 15;
const INITIAL_BUFFER = PAGE_SIZE * 5;
const SHARD_CONCURRENCY = 24;
const CHUNK_CONCURRENCY = 16;
const META_CONCURRENCY = 16;
const MAX_CHUNK_CACHE = 400;
const MAX_SEARCH_SHARD_CACHE = 900;

function computeEmittableCount(totalHits: number, isDone: boolean): number {
  if (isDone || totalHits <= PAGE_SIZE) return totalHits;
  return Math.floor(totalHits / PAGE_SIZE) * PAGE_SIZE;
}

function sortPoetSlugs(slugs: Iterable<string>): string[] {
  return Array.from(slugs).sort((a, b) => {
    const pa = getPoetSearchPriority(a);
    const pb = getPoetSearchPriority(b);
    if (pa !== pb) return pa - pb;
    return a.localeCompare(b);
  });
}

let activeRequestId = 0;
let activeAbortController: AbortController | null = null;
let activeSession: ActiveDeepSession | null = null;
const chunkCache = new Map<string, BookChunkPayload>();
const searchShardCache = new Map<string, PoetSearchShardPayload>();

let metaLoaded = false;
let metaLoadPromise: Promise<boolean> | null = null;
let metaForms: string[] = [];
let metaMeters: string[] = [];
let metaThemes: string[] = [];
let metaItems: MetaIndexTuple[] = [];
let metaRhymeNorms: Array<[string, string]> | null = null;

function ensureMetaIndexLoaded(baseUrl: string): Promise<boolean> {
  if (metaLoaded) return Promise.resolve(true);
  if (metaLoadPromise) return metaLoadPromise;

  const resolvedBase = baseUrl || resolveAppBaseUrl();
  metaLoadPromise = (async () => {
    try {
      const firstUrl = buildDataUrl('search/meta_index_part1.json', resolvedBase);
      const firstRes = await fetch(firstUrl);
      if (!firstRes.ok) {
        metaLoadPromise = null;
        return false;
      }
      const firstPayload = (await firstRes.json()) as MetaIndexPayload;
      const totalParts = firstPayload.total_parts || 1;
      const allPayloads: MetaIndexPayload[] = new Array(totalParts);
      allPayloads[0] = firstPayload;

      if (totalParts > 1) {
        let nextPart = 2;
        const worker = async () => {
          while (nextPart <= totalParts) {
            const partNum = nextPart++;
            const url = buildDataUrl(`search/meta_index_part${partNum}.json`, resolvedBase);
            const res = await fetch(url);
            if (!res.ok) throw new Error(`Failed meta part ${partNum}`);
            allPayloads[partNum - 1] = (await res.json()) as MetaIndexPayload;
          }
        };
        await Promise.all(
          Array.from({ length: Math.min(META_CONCURRENCY, totalParts - 1) }, () => worker()),
        );
      }

      metaForms = firstPayload.forms ?? [];
      metaMeters = firstPayload.meters ?? [];
      metaThemes = firstPayload.themes ?? [];

      const collected: MetaIndexTuple[] = [];
      for (const p of allPayloads) {
        if (!p?.items) continue;
        for (let i = 0; i < p.items.length; i++) {
          collected.push(p.items[i]);
        }
      }
      metaItems = collected;
      metaLoaded = true;
      return true;
    } catch {
      metaLoadPromise = null;
      return false;
    }
  })();

  return metaLoadPromise;
}

function ensureMetaRhymeNorms(): Array<[string, string]> {
  if (metaRhymeNorms) return metaRhymeNorms;
  const arr: Array<[string, string]> = new Array(metaItems.length);
  for (let i = 0; i < metaItems.length; i++) {
    const [, , , , , , , radif, qafieh] = metaItems[i];
    arr[i] = [
      radif ? normalizePersian(radif) : '',
      qafieh ? normalizePersian(qafieh) : '',
    ];
  }
  metaRhymeNorms = arr;
  return arr;
}

function extractRhymeWords(couplets: [string, string][], radif: string): string[] {
  const radifWordCount = radif
    ? normalizePersian(radif).replace(/\u200c/g, ' ').split(' ').filter(Boolean).length
    : 0;
  const rhymeWords: string[] = [];
  const sampleCount = Math.min(couplets.length, 4);
  for (let i = 0; i < sampleCount; i++) {
    const m2 = couplets[i]?.[1];
    if (!m2) continue;
    const words = normalizePersian(m2).split(' ').filter(Boolean);
    const idx = words.length - 1 - radifWordCount;
    if (idx >= 0) {
      rhymeWords.push(words[idx]);
    }
  }
  return rhymeWords;
}

async function fetchChunk(
  baseUrl: string,
  file: string,
  signal: AbortSignal,
): Promise<BookChunkPayload | null> {
  const cached = chunkCache.get(file);
  if (cached) {
    chunkCache.delete(file);
    chunkCache.set(file, cached);
    return cached;
  }
  try {
    const url = buildDataUrl(file, baseUrl);
    const res = await fetch(url, { signal });
    if (!res.ok) return null;
    const data = (await res.json()) as BookChunkPayload;
    if (chunkCache.size >= MAX_CHUNK_CACHE) {
      const oldestKey = chunkCache.keys().next().value;
      if (oldestKey) chunkCache.delete(oldestKey);
    }
    chunkCache.set(file, data);
    return data;
  } catch {
    return null;
  }
}

async function fetchSearchShard(
  baseUrl: string,
  shard: string,
  signal: AbortSignal,
): Promise<PoetSearchShardPayload | null> {
  const cached = searchShardCache.get(shard);
  if (cached) {
    return cached;
  }
  try {
    const url = buildDataUrl(shard, baseUrl);
    const res = await fetch(url, { signal });
    if (!res.ok) return null;
    const data = (await res.json()) as PoetSearchShardPayload;
    if (data?.items) {
      for (let i = 0; i < data.items.length; i++) {
        const item = data.items[i];
        item[3] = fastStripSearchMarks(item[3]);
        item[4] = fastStripSearchMarks(item[4]);
      }
    }
    if (searchShardCache.size >= MAX_SEARCH_SHARD_CACHE) {
      const oldestKey = searchShardCache.keys().next().value;
      if (oldestKey) searchShardCache.delete(oldestKey);
    }
    searchShardCache.set(shard, data);
    return data;
  } catch {
    return null;
  }
}

function makeHit(
  poem: PoemRecord,
  coupletIndex: number,
  poetSlug: string,
  poetName: string,
  bookSlug: string,
  bookTitle: string,
  cleanedQuery: string,
  tokens: string[],
  isPhrase: boolean,
): DeepSearchHit | null {
  const couplet = poem.couplets[coupletIndex];
  if (!couplet) return null;
  const [m1, m2] = couplet;
  const excerpt = buildProseExcerpt(
    poem.couplets,
    coupletIndex,
    poem.form,
    cleanedQuery,
    tokens,
    isPhrase,
  );
  return {
    poetSlug,
    poetName,
    bookSlug,
    bookTitle,
    poemId: poem.id,
    poemTitle: poem.title,
    form: poem.form,
    coupletIndex,
    m1,
    m2,
    radif: poem.radif,
    qafieh: poem.qafieh,
    meterName: poem.meter_hint?.meter_name ?? '',
    ...(excerpt ? { excerpt } : {}),
  };
}

function matchNorm(segNorm: string, tok: string): boolean {
  if (!segNorm) return false;
  if (segNorm.includes(tok)) return true;
  return includesNormalizedLoose(segNorm, tok);
}

function evaluatePoemMatch(
  poem: PoemRecord,
  poetSlug: string,
  poetName: string,
  bookSlug: string,
  bookTitle: string,
  params: DeepSearchQuery,
  effectiveTarget: DeepSearchTarget,
  cleanedQuery: string,
  tokens: string[],
): DeepSearchHit | null {
  if (params.form && poem.form !== params.form) return null;
  if (params.meter && poem.meter_hint?.meter_name !== params.meter) return null;
  if (params.theme && !poem.themes.includes(params.theme)) return null;

  if (!cleanedQuery) {
    return makeHit(poem, 0, poetSlug, poetName, bookSlug, bookTitle, '', [], false);
  }

  if (effectiveTarget === 'rhyme') {
    const rhymeWords = extractRhymeWords(poem.couplets, poem.radif);
    const rhymeSegments = [poem.radif, poem.qafieh, ...rhymeWords].filter(Boolean);
    if (
      !rhymeSegments.length ||
      !tokens.every((tok) => rhymeSegments.some((seg) => includesRawLoose(seg, tok)))
    ) {
      return null;
    }
    return makeHit(poem, 0, poetSlug, poetName, bookSlug, bookTitle, '', [], false);
  }

  if (effectiveTarget === 'phrase' || effectiveTarget === 'couplet') {
    const isPhrase = effectiveTarget === 'phrase';
    for (let ci = 0; ci < poem.couplets.length; ci++) {
      const [m1, m2] = poem.couplets[ci];
      const m1Norm = m1 ? normalizePersian(m1) : '';
      const m2Norm = m2 ? normalizePersian(m2) : '';

      let matched: boolean;
      if (isPhrase) {
        matched =
          matchNorm(m1Norm, cleanedQuery) ||
          matchNorm(m2Norm, cleanedQuery) ||
          (Boolean(m1Norm && m2Norm) && matchNorm(`${m1Norm} ${m2Norm}`, cleanedQuery));
      } else {
        matched = true;
        for (let t = 0; t < tokens.length; t++) {
          const tok = tokens[t];
          if (!matchNorm(m1Norm, tok) && !matchNorm(m2Norm, tok)) {
            matched = false;
            break;
          }
        }
      }

      if (matched) {
        return makeHit(
          poem,
          ci,
          poetSlug,
          poetName,
          bookSlug,
          bookTitle,
          cleanedQuery,
          tokens,
          isPhrase,
        );
      }
    }
    return null;
  }

  // Poem-level co-occurrence: normalize each hemistich once and track best couplet in a single pass
  const titleNorm = poem.title ? normalizePersian(poem.title) : '';
  const tokenFound = new Uint8Array(tokens.length);
  let foundCount = 0;

  if (titleNorm) {
    for (let t = 0; t < tokens.length; t++) {
      if (matchNorm(titleNorm, tokens[t])) {
        tokenFound[t] = 1;
        foundCount++;
      }
    }
  }

  let bestIdx = 0;
  let bestScore = 0;

  for (let ci = 0; ci < poem.couplets.length; ci++) {
    const [cm1, cm2] = poem.couplets[ci];
    const m1Norm = cm1 ? normalizePersian(cm1) : '';
    const m2Norm = cm2 ? normalizePersian(cm2) : '';
    let coupletScore = 0;

    for (let t = 0; t < tokens.length; t++) {
      const tok = tokens[t];
      if (matchNorm(m1Norm, tok) || matchNorm(m2Norm, tok)) {
        coupletScore++;
        if (!tokenFound[t]) {
          tokenFound[t] = 1;
          foundCount++;
        }
      }
    }

    if (coupletScore > bestScore) {
      bestScore = coupletScore;
      bestIdx = ci;
    }

    if (foundCount === tokens.length && bestScore === tokens.length) {
      break;
    }
  }

  if (foundCount < tokens.length) {
    return null;
  }

  return makeHit(
    poem,
    bestIdx,
    poetSlug,
    poetName,
    bookSlug,
    bookTitle,
    cleanedQuery,
    tokens,
    false,
  );
}

function interleaveByPoet<T>(bucketsByPoet: Map<string, T[]>): T[] {
  const queues = Array.from(bucketsByPoet.entries())
    .sort(([a], [b]) => {
      const pa = getPoetSearchPriority(a);
      const pb = getPoetSearchPriority(b);
      if (pa !== pb) return pa - pb;
      return a.localeCompare(b);
    })
    .map(([, items]) => items);

  const ordered: T[] = [];
  let round = 0;
  let active = queues;
  while (active.length > 0) {
    const nextActive: T[][] = [];
    for (let i = 0; i < active.length; i++) {
      const list = active[i];
      if (round < list.length) {
        ordered.push(list[round]);
        if (round + 1 < list.length) {
          nextActive.push(list);
        }
      }
    }
    active = nextActive;
    round++;
  }
  return ordered;
}

function interleaveJobsByPoet<T extends { poetSlug: string }>(jobs: T[]): T[] {
  const buckets = new Map<string, T[]>();
  for (let i = 0; i < jobs.length; i++) {
    const job = jobs[i];
    let list = buckets.get(job.poetSlug);
    if (!list) {
      list = [];
      buckets.set(job.poetSlug, list);
    }
    list.push(job);
  }
  return interleaveByPoet(buckets);
}

function yieldToMacrotask(signal: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve(false);
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve(!signal.aborted);
    }, 0);
    const onAbort = () => {
      clearTimeout(timer);
      resolve(false);
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

function postEmptyDone(requestId: number): void {
  activeSession = null;
  workerScope.postMessage({
    type: 'progress',
    requestId,
    scanned: 1,
    total: 1,
    hits: [],
    done: true,
    totalMatches: 0,
    matchedPoetCount: 0,
    verifiedPoetCount: 0,
    hasMore: false,
    exactTotals: true,
    stage: 'done',
  });
}

async function fetchChunksMapped(
  baseUrl: string,
  files: string[],
  signal: AbortSignal,
): Promise<Map<string, { title: string; poemById: Map<string, PoemRecord> }>> {
  const result = new Map<string, { title: string; poemById: Map<string, PoemRecord> }>();
  for (let i = 0; i < files.length; i += CHUNK_CONCURRENCY) {
    if (signal.aborted) return result;
    const batch = files.slice(i, i + CHUNK_CONCURRENCY);
    const payloads = await Promise.all(batch.map((f) => fetchChunk(baseUrl, f, signal)));
    if (signal.aborted) return result;
    for (let b = 0; b < batch.length; b++) {
      const payload = payloads[b];
      if (!payload) continue;
      const poemById = new Map<string, PoemRecord>();
      for (const poem of payload.poems) {
        poemById.set(poem.id, poem);
      }
      result.set(batch[b], { title: payload.title, poemById });
    }
  }
  return result;
}

async function materializeMetaPage(
  session: MetaSessionState,
  signal: AbortSignal,
): Promise<void> {
  const total = session.orderedMetaIndices.length;
  let lastEmittedCount = 0;
  while (
    activeRequestId === session.requestId &&
    !signal.aborted &&
    session.hits.length < session.limit &&
    session.materializedCursor < total
  ) {
    const needed = session.limit - session.hits.length;
    const batchSize = Math.min(total - session.materializedCursor, Math.max(needed < PAGE_SIZE ? needed : PAGE_SIZE, 1), PAGE_SIZE);
    const sliceEnd = session.materializedCursor + batchSize;

    const neededFiles: string[] = [];
    const seenFiles = new Set<string>();
    for (let k = session.materializedCursor; k < sliceEnd; k++) {
      const [, pi, bi, ci] = metaItems[session.orderedMetaIndices[k]];
      const chunk = session.manifest.poets[pi]?.books[bi]?.chunks[ci];
      if (chunk && !seenFiles.has(chunk.file)) {
        seenFiles.add(chunk.file);
        neededFiles.push(chunk.file);
      }
    }

    const fetched = await fetchChunksMapped(session.baseUrl, neededFiles, signal);
    if (activeRequestId !== session.requestId || signal.aborted) return;

    for (let k = session.materializedCursor; k < sliceEnd; k++) {
      const [poemId, pi, bi, ci] = metaItems[session.orderedMetaIndices[k]];
      const poet = session.manifest.poets[pi];
      const book = poet?.books[bi];
      const chunk = book?.chunks[ci];
      if (!poet || !book || !chunk) continue;
      const poem = fetched.get(chunk.file)?.poemById.get(poemId);
      if (!poem) continue;
      const hit = makeHit(
        poem,
        0,
        poet.slug,
        poet.name,
        book.slug,
        book.title,
        '',
        [],
        false,
      );
      if (hit) session.hits.push(hit);
    }

    session.materializedCursor = sliceEnd;
    session.scanned = sliceEnd;

    const hasMore = session.materializedCursor < total;
    const finishedTarget = session.hits.length >= session.limit || !hasMore;
    const emittableCount = computeEmittableCount(session.hits.length, false);
    if (!finishedTarget && emittableCount > lastEmittedCount) {
      lastEmittedCount = emittableCount;
      workerScope.postMessage({
        type: 'progress',
        requestId: session.requestId,
        scanned: session.scanned,
        total: Math.max(1, session.total),
        hits: session.hits.slice(0, emittableCount),
        done: false,
        totalMatches: session.totalMatches,
        matchedPoetCount: session.matchedPoetCount,
        verifiedPoetCount: session.matchedPoetCount,
        hasMore,
        exactTotals: true,
        stage: 'verifying',
      });
    }
  }

  if (activeRequestId === session.requestId && !signal.aborted) {
    const hasMore = session.materializedCursor < total;
    workerScope.postMessage({
      type: 'progress',
      requestId: session.requestId,
      scanned: Math.max(1, session.scanned),
      total: Math.max(1, session.total),
      hits: session.hits.slice(0, session.limit),
      done: true,
      totalMatches: session.totalMatches,
      matchedPoetCount: session.matchedPoetCount,
      verifiedPoetCount: session.matchedPoetCount,
      hasMore,
      exactTotals: true,
      stage: 'done',
    });
  }
}

async function runMetaIndexFastPath(
  requestId: number,
  baseUrl: string,
  manifest: CorpusManifest,
  params: DeepSearchQuery,
  effectiveTarget: DeepSearchTarget,
  tokens: string[],
  limit: number,
  signal: AbortSignal,
): Promise<boolean> {
  const ready = await ensureMetaIndexLoaded(baseUrl);
  if (!ready || activeRequestId !== requestId) return false;

  const targetFormIdx = params.form ? metaForms.indexOf(params.form) : -2;
  const targetMeterIdx = params.meter ? metaMeters.indexOf(params.meter) : -2;
  const targetThemeIdx = params.theme ? metaThemes.indexOf(params.theme) : -2;

  if (
    (params.form && targetFormIdx === -1) ||
    (params.meter && targetMeterIdx === -1) ||
    (params.theme && targetThemeIdx === -1)
  ) {
    postEmptyDone(requestId);
    return true;
  }

  const targetThemeBit = targetThemeIdx >= 0 ? 1 << targetThemeIdx : 0;
  const targetPoetIdx = params.poetSlug
    ? manifest.poets.findIndex((p) => p.slug === params.poetSlug)
    : -1;
  const targetBookIdx =
    targetPoetIdx >= 0 && params.bookSlug
      ? manifest.poets[targetPoetIdx].books.findIndex((b) => b.slug === params.bookSlug)
      : -1;

  if ((params.poetSlug && targetPoetIdx === -1) || (params.bookSlug && targetBookIdx === -1)) {
    postEmptyDone(requestId);
    return true;
  }

  const isRhyme = effectiveTarget === 'rhyme' && tokens.length > 0;
  const prepTokens = isRhyme ? tokens.map(prepareSearchNeedle) : [];
  const rhymeNorms = isRhyme ? ensureMetaRhymeNorms() : null;

  const bucketsByPoet = new Map<string, number[]>();
  let selectedCount = 0;

  for (let i = 0; i < metaItems.length; i++) {
    const [, pi, bi, , fi, mi, tm] = metaItems[i];
    if (targetPoetIdx >= 0 && pi !== targetPoetIdx) continue;
    if (targetBookIdx >= 0 && bi !== targetBookIdx) continue;
    if (targetFormIdx >= 0 && fi !== targetFormIdx) continue;
    if (targetMeterIdx >= 0 && mi !== targetMeterIdx) continue;
    if (targetThemeBit && (tm & targetThemeBit) === 0) continue;

    if (isRhyme && rhymeNorms) {
      const [radifNorm, qafiehNorm] = rhymeNorms[i];
      if (!radifNorm && !qafiehNorm) continue;
      let ok = true;
      for (let t = 0; t < prepTokens.length; t++) {
        const prep = prepTokens[t];
        if (!fastMatchPreNormalized(radifNorm, prep) && !fastMatchPreNormalized(qafiehNorm, prep)) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
    }

    const poet = manifest.poets[pi];
    if (!poet) continue;
    let bucket = bucketsByPoet.get(poet.slug);
    if (!bucket) {
      bucket = [];
      bucketsByPoet.set(poet.slug, bucket);
    }
    bucket.push(i);
    selectedCount++;
  }

  // If rhyme query had zero detected radif/qafieh matches and user narrowed poet/book, fall back to direct scan
  if (isRhyme && selectedCount === 0 && (params.poetSlug || params.bookSlug)) {
    return false;
  }

  if (selectedCount === 0) {
    postEmptyDone(requestId);
    return true;
  }

  const orderedMetaIndices = interleaveByPoet(bucketsByPoet);
  const session: MetaSessionState = {
    mode: 'meta',
    requestId,
    baseUrl,
    manifest,
    orderedMetaIndices,
    materializedCursor: 0,
    hits: [],
    totalMatches: orderedMetaIndices.length,
    matchedPoetCount: bucketsByPoet.size,
    scanned: 0,
    total: orderedMetaIndices.length,
    limit,
  };
  activeSession = session;

  await materializeMetaPage(session, signal);
  return true;
}

function popNextCandidates(session: TwoStageSessionState, maxCount: number): CandidateEntry[] {
  const picked: CandidateEntry[] = [];
  while (picked.length < maxCount && session.pendingCount > 0) {
    if (session.sortedPendingDirty) {
      session.sortedPendingPoets = sortPoetSlugs(session.pendingByPoet.keys());
      session.sortedPendingDirty = false;
      session.pendingCursor = 0;
    }
    const poets = session.sortedPendingPoets;
    if (poets.length === 0) break;

    let scannedEmpty = 0;
    let added = false;
    while (scannedEmpty < poets.length && picked.length < maxCount) {
      const slug = poets[session.pendingCursor % poets.length];
      session.pendingCursor = (session.pendingCursor + 1) % poets.length;
      const bucket = session.pendingByPoet.get(slug);
      if (bucket && bucket.length > 0) {
        picked.push(bucket.shift()!);
        session.pendingCount -= 1;
        added = true;
        if (bucket.length === 0) {
          session.pendingByPoet.delete(slug);
          session.sortedPendingDirty = true;
        }
        break;
      }
      scannedEmpty++;
    }
    if (!added) break;
  }
  return picked;
}

async function verifyPendingBatch(
  session: TwoStageSessionState,
  maxCandidates: number,
  signal: AbortSignal,
): Promise<number> {
  const batch = popNextCandidates(session, maxCandidates);
  if (batch.length === 0) return 0;

  const neededFiles: string[] = [];
  const seenFiles = new Set<string>();
  for (let i = 0; i < batch.length; i++) {
    const f = batch[i].file;
    if (!seenFiles.has(f)) {
      seenFiles.add(f);
      neededFiles.push(f);
    }
  }

  const fetched = await fetchChunksMapped(session.baseUrl, neededFiles, signal);
  if (activeRequestId !== session.requestId || signal.aborted) return 0;

  let addedHits = 0;
  for (let i = 0; i < batch.length; i++) {
    const cand = batch[i];
    if (session.verifiedHits.length >= session.limit) {
      // Return unverified remainder back to its poet queue so paginate stays complete
      let bucket = session.pendingByPoet.get(cand.poetSlug);
      if (!bucket) {
        bucket = [];
        session.pendingByPoet.set(cand.poetSlug, bucket);
        session.sortedPendingDirty = true;
      }
      bucket.unshift(cand);
      session.pendingCount += 1;
      continue;
    }

    const chunkData = fetched.get(cand.file);
    const poem = chunkData?.poemById.get(cand.poemId);
    if (!poem) {
      session.falsePositiveCount += 1;
      continue;
    }

    const bTitle = cand.bookTitleMap.get(cand.bookSlug) ?? chunkData?.title ?? cand.bookSlug;
    const hit = evaluatePoemMatch(
      poem,
      cand.poetSlug,
      cand.poetName,
      cand.bookSlug,
      bTitle,
      session.params,
      session.effectiveTarget,
      session.cleanedQuery,
      session.tokens,
    );
    if (hit) {
      session.verifiedHits.push(hit);
      session.verifiedPoets.add(hit.poetSlug);
      addedHits += 1;
    } else {
      session.falsePositiveCount += 1;
    }
  }

  return addedHits;
}

function emitTwoStageProgress(
  session: TwoStageSessionState,
  done: boolean,
  stage: 'scanning' | 'verifying' | 'done',
): void {
  if (activeRequestId !== session.requestId) return;
  const totalHits = session.verifiedHits.length;
  const emittableCount = computeEmittableCount(totalHits, done);
  session.lastEmittedHitCount = Math.max(session.lastEmittedHitCount, emittableCount);
  const safeSliceEnd = done ? totalHits : Math.min(totalHits, session.lastEmittedHitCount);

  const allVerified = session.scanDone && session.pendingCount === 0;
  const exactTotals = allVerified || (session.scanDone && session.effectiveTarget === 'poem');
  const totalMatches = allVerified
    ? totalHits
    : Math.max(totalHits, session.totalCandidateCount - session.falsePositiveCount);
  const matchedPoetCount = allVerified
    ? session.verifiedPoets.size
    : Math.max(session.verifiedPoets.size, session.matchedPoetSlugs.size);
  const hasMore =
    session.pendingCount > 0 || !session.scanDone || safeSliceEnd < totalHits;

  workerScope.postMessage({
    type: 'progress',
    requestId: session.requestId,
    scanned: Math.max(1, session.scanned),
    total: Math.max(1, session.total),
    hits: session.verifiedHits.slice(0, safeSliceEnd),
    done,
    totalMatches,
    matchedPoetCount,
    verifiedPoetCount: session.verifiedPoets.size,
    hasMore,
    exactTotals,
    stage,
  });
}

async function drainTwoStageCandidates(
  session: TwoStageSessionState,
  signal: AbortSignal,
): Promise<void> {
  session.scanned = session.verifiedHits.length + session.falsePositiveCount;
  session.total = Math.max(1, session.totalCandidateCount);

  let prevEmitted = session.lastEmittedHitCount;
  while (
    activeRequestId === session.requestId &&
    !signal.aborted &&
    session.verifiedHits.length < session.limit &&
    session.pendingCount > 0
  ) {
    const remaining = session.limit - session.verifiedHits.length;
    const batchSize = Math.min(24, Math.max(PAGE_SIZE, remaining + 4));
    await verifyPendingBatch(session, batchSize, signal);
    if (activeRequestId !== session.requestId || signal.aborted) return;

    session.scanned = session.verifiedHits.length + session.falsePositiveCount;
    const emittable = computeEmittableCount(session.verifiedHits.length, false);
    const shouldKeepGoing =
      session.verifiedHits.length < session.limit && session.pendingCount > 0;
    if (shouldKeepGoing && emittable > prevEmitted) {
      prevEmitted = emittable;
      emitTwoStageProgress(session, false, 'verifying');
    }
  }

  if (activeRequestId === session.requestId && !signal.aborted) {
    emitTwoStageProgress(session, true, 'done');
  }
}

async function materializeDirectHits(
  session: DirectSessionState,
  signal: AbortSignal,
): Promise<void> {
  const totalJobs = session.jobs.length;
  if (totalJobs === 0) {
    postEmptyDone(session.requestId);
    return;
  }

  const scanAll = totalJobs <= 60;
  let prevEmitted = session.lastEmittedHitCount;

  while (
    activeRequestId === session.requestId &&
    !signal.aborted &&
    session.jobCursor < totalJobs &&
    (scanAll || session.allHits.length < session.limit)
  ) {
    const batch = session.jobs.slice(session.jobCursor, session.jobCursor + CHUNK_CONCURRENCY);
    const payloads = await Promise.all(
      batch.map((j) => fetchChunk(session.baseUrl, j.file, signal)),
    );
    session.jobCursor = Math.min(session.jobCursor + batch.length, totalJobs);
    session.scanned = session.jobCursor;

    if (activeRequestId !== session.requestId || signal.aborted) return;

    for (let b = 0; b < batch.length; b++) {
      const payload = payloads[b];
      if (!payload) continue;
      const job = batch[b];

      for (const poem of payload.poems) {
        const hit = evaluatePoemMatch(
          poem,
          job.poetSlug,
          job.poetName,
          job.bookSlug,
          job.bookTitle,
          session.params,
          session.effectiveTarget,
          session.cleanedQuery,
          session.tokens,
        );
        if (hit) {
          session.allHits.push(hit);
          session.matchedPoetSlugs.add(hit.poetSlug);
        }
      }
    }

    const moreToScan =
      session.jobCursor < totalJobs && (scanAll || session.allHits.length < session.limit);
    const cappedLen = Math.min(session.allHits.length, session.limit);
    const emittable = computeEmittableCount(cappedLen, false);
    if (moreToScan && (emittable > prevEmitted || (cappedLen > prevEmitted && cappedLen <= PAGE_SIZE))) {
      prevEmitted = Math.max(prevEmitted, emittable);
      session.lastEmittedHitCount = prevEmitted;
      workerScope.postMessage({
        type: 'progress',
        requestId: session.requestId,
        scanned: session.scanned,
        total: totalJobs,
        hits: session.allHits.slice(0, emittable),
        done: false,
        totalMatches: session.allHits.length,
        matchedPoetCount: session.matchedPoetSlugs.size,
        verifiedPoetCount: session.matchedPoetSlugs.size,
        hasMore: session.allHits.length > emittable || session.jobCursor < totalJobs,
        exactTotals: false,
        stage: 'verifying',
      });
    }
  }

  if (activeRequestId === session.requestId && !signal.aborted) {
    const allDone = session.jobCursor >= totalJobs;
    const finalSlice = Math.min(session.allHits.length, session.limit);
    session.lastEmittedHitCount = Math.max(session.lastEmittedHitCount, finalSlice);
    workerScope.postMessage({
      type: 'progress',
      requestId: session.requestId,
      scanned: session.scanned,
      total: totalJobs,
      hits: session.allHits.slice(0, finalSlice),
      done: true,
      totalMatches: session.allHits.length,
      matchedPoetCount: session.matchedPoetSlugs.size,
      verifiedPoetCount: session.matchedPoetSlugs.size,
      hasMore: session.allHits.length > finalSlice || !allDone,
      exactTotals: allDone,
      stage: 'done',
    });
  }
}

async function runDirectChunkScan(
  requestId: number,
  baseUrl: string,
  jobs: ChunkJob[],
  params: DeepSearchQuery,
  effectiveTarget: DeepSearchTarget,
  cleanedQuery: string,
  tokens: string[],
  limit: number,
  signal: AbortSignal,
): Promise<void> {
  const orderedJobs = params.poetSlug ? jobs : interleaveJobsByPoet(jobs);
  const session: DirectSessionState = {
    mode: 'direct',
    requestId,
    baseUrl,
    jobs: orderedJobs,
    jobCursor: 0,
    params,
    effectiveTarget,
    cleanedQuery,
    tokens,
    allHits: [],
    matchedPoetSlugs: new Set(),
    lastEmittedHitCount: 0,
    scanned: 0,
    total: orderedJobs.length,
    limit,
  };
  activeSession = session;
  await materializeDirectHits(session, signal);
}

async function runTwoStageShardSearch(
  requestId: number,
  baseUrl: string,
  manifest: CorpusManifest,
  shardJobsInput: ShardJob[],
  params: DeepSearchQuery,
  effectiveTarget: DeepSearchTarget,
  cleanedQuery: string,
  tokens: string[],
  limit: number,
  signal: AbortSignal,
): Promise<void> {
  const hasFacetFilters = Boolean(params.form || params.meter || params.theme);
  let eligiblePoemIds: Set<string> | null = null;
  let shardJobs = params.poetSlug ? shardJobsInput : interleaveJobsByPoet(shardJobsInput);

  // If facets are active, use meta_index to skip non-matching poets and poems before Stage 2
  if (hasFacetFilters) {
    const metaReady = await ensureMetaIndexLoaded(baseUrl);
    if (activeRequestId !== requestId || signal.aborted) return;

    if (metaReady) {
      const targetFormIdx = params.form ? metaForms.indexOf(params.form) : -2;
      const targetMeterIdx = params.meter ? metaMeters.indexOf(params.meter) : -2;
      const targetThemeIdx = params.theme ? metaThemes.indexOf(params.theme) : -2;

      if (
        (params.form && targetFormIdx === -1) ||
        (params.meter && targetMeterIdx === -1) ||
        (params.theme && targetThemeIdx === -1)
      ) {
        postEmptyDone(requestId);
        return;
      }

      const targetThemeBit = targetThemeIdx >= 0 ? 1 << targetThemeIdx : 0;
      const eligibleIds = new Set<string>();
      const eligiblePoetIndices = new Set<number>();

      for (let i = 0; i < metaItems.length; i++) {
        const [poemId, pi, , , fi, mi, tm] = metaItems[i];
        if (targetFormIdx >= 0 && fi !== targetFormIdx) continue;
        if (targetMeterIdx >= 0 && mi !== targetMeterIdx) continue;
        if (targetThemeBit && (tm & targetThemeBit) === 0) continue;
        eligibleIds.add(poemId);
        eligiblePoetIndices.add(pi);
      }

      if (eligibleIds.size === 0) {
        postEmptyDone(requestId);
        return;
      }

      eligiblePoemIds = eligibleIds;
      const eligiblePoetSlugs = new Set<string>();
      for (const pi of eligiblePoetIndices) {
        const p = manifest.poets[pi];
        if (p) eligiblePoetSlugs.add(p.slug);
      }
      shardJobs = shardJobs.filter((j) => eligiblePoetSlugs.has(j.poetSlug));
    }
  }

  if (shardJobs.length === 0) {
    postEmptyDone(requestId);
    return;
  }

  const prepPhrase = effectiveTarget === 'phrase' ? prepareSearchNeedle(cleanedQuery) : null;
  const prepTokens = tokens.map(prepareSearchNeedle);
  const totalShards = shardJobs.length;

  const session: TwoStageSessionState = {
    mode: 'two-stage',
    requestId,
    baseUrl,
    params,
    effectiveTarget,
    cleanedQuery,
    tokens,
    pendingByPoet: new Map(),
    pendingCount: 0,
    sortedPendingPoets: [],
    sortedPendingDirty: false,
    pendingCursor: 0,
    verifiedHits: [],
    verifiedPoets: new Set(),
    matchedPoetSlugs: new Set(),
    totalCandidateCount: 0,
    falsePositiveCount: 0,
    scanning: true,
    scanDone: false,
    scannedShards: 0,
    totalShards,
    lastEmittedHitCount: 0,
    scanned: 0,
    total: totalShards,
    limit,
  };
  activeSession = session;

  let jobIndex = 0;
  let lastProgressAt = 0;
  let lastEmittedPages = 0;
  let lastEmittedPage1Len = 0;

  const collectShardMatches = (shardPayload: PoetSearchShardPayload, job: ShardJob) => {
    const items = shardPayload.items;
    for (let k = 0; k < items.length; k++) {
      const [poemId, bookSlug, file, titleNorm, textNorm] = items[k];
      if (params.bookSlug && bookSlug !== params.bookSlug) continue;
      if (eligiblePoemIds && !eligiblePoemIds.has(poemId)) continue;

      let preMatched = false;
      if (prepPhrase) {
        preMatched = fastMatchPreNormalized(textNorm, prepPhrase);
      } else if (effectiveTarget === 'couplet') {
        preMatched = true;
        for (let t = 0; t < prepTokens.length; t++) {
          if (!fastMatchPreNormalized(textNorm, prepTokens[t])) {
            preMatched = false;
            break;
          }
        }
      } else {
        preMatched = true;
        for (let t = 0; t < prepTokens.length; t++) {
          const prep = prepTokens[t];
          if (
            !fastMatchPreNormalized(titleNorm, prep) &&
            !fastMatchPreNormalized(textNorm, prep)
          ) {
            preMatched = false;
            break;
          }
        }
      }

      if (!preMatched) continue;

      session.matchedPoetSlugs.add(job.poetSlug);
      let bucket = session.pendingByPoet.get(job.poetSlug);
      if (!bucket) {
        bucket = [];
        session.pendingByPoet.set(job.poetSlug, bucket);
        session.sortedPendingDirty = true;
      }
      bucket.push({
        poetSlug: job.poetSlug,
        poetName: job.poetName,
        bookTitleMap: job.bookTitleMap,
        bookSlug,
        file: `poets/${job.poetSlug}/${file}`,
        poemId,
      });
      session.pendingCount += 1;
      session.totalCandidateCount += 1;
    }
  };

  // Stage 1 + Incremental Stage 2:
  // Scan ALL shards across ALL target poets while verifying & streaming each batch of 15 results
  // immediately so Page 1 appears right away and new pages become selectable as they are ready.
  while (jobIndex < totalShards) {
    if (activeRequestId !== requestId || signal.aborted) return;

    let cachedProcessed = 0;
    while (
      jobIndex < totalShards &&
      searchShardCache.has(shardJobs[jobIndex].shard) &&
      cachedProcessed < 48
    ) {
      const job = shardJobs[jobIndex++];
      const payload = searchShardCache.get(job.shard);
      if (payload?.items) {
        collectShardMatches(payload, job);
      }
      cachedProcessed++;
      session.scannedShards++;
    }

    if (jobIndex < totalShards && !searchShardCache.has(shardJobs[jobIndex].shard)) {
      const batch: ShardJob[] = [];
      while (jobIndex < totalShards && batch.length < SHARD_CONCURRENCY) {
        const j = shardJobs[jobIndex++];
        if (searchShardCache.has(j.shard)) {
          const p = searchShardCache.get(j.shard);
          if (p?.items) collectShardMatches(p, j);
          session.scannedShards++;
        } else {
          batch.push(j);
        }
      }
      if (batch.length > 0) {
        const shardPayloads = await Promise.all(
          batch.map((job) => fetchSearchShard(baseUrl, job.shard, signal)),
        );
        session.scannedShards += batch.length;
        if (activeRequestId !== requestId || signal.aborted) return;

        for (let b = 0; b < batch.length; b++) {
          const payload = shardPayloads[b];
          if (payload?.items) {
            collectShardMatches(payload, batch[b]);
          }
        }
      }
    } else if (jobIndex < totalShards && cachedProcessed > 0) {
      const cont = await yieldToMacrotask(signal);
      if (!cont || activeRequestId !== requestId) return;
    }

    session.scanned = session.scannedShards;
    session.total = totalShards;

    // Incrementally verify newly found candidates so results stream in batches of 15
    let emittedThisTick = false;
    if (session.verifiedHits.length < session.limit && session.pendingCount > 0) {
      const maxRounds = session.verifiedHits.length < PAGE_SIZE ? 2 : 1;
      for (let r = 0; r < maxRounds; r++) {
        if (session.verifiedHits.length >= session.limit || session.pendingCount === 0) break;
        const remaining = session.limit - session.verifiedHits.length;
        const verifySize = Math.min(20, Math.max(PAGE_SIZE, remaining + 4));
        await verifyPendingBatch(session, verifySize, signal);
        if (activeRequestId !== requestId || signal.aborted) return;

        const fullPages = Math.floor(session.verifiedHits.length / PAGE_SIZE);
        const page1Progressed =
          session.verifiedHits.length > 0 &&
          session.verifiedHits.length <= PAGE_SIZE &&
          session.verifiedHits.length > lastEmittedPage1Len;
        if (page1Progressed || fullPages > lastEmittedPages) {
          lastEmittedPages = Math.max(lastEmittedPages, fullPages);
          if (session.verifiedHits.length <= PAGE_SIZE) {
            lastEmittedPage1Len = session.verifiedHits.length;
          }
          lastProgressAt = Date.now();
          emitTwoStageProgress(session, false, 'scanning');
          emittedThisTick = true;
        }
      }
    }

    const now = Date.now();
    if (!emittedThisTick && (now - lastProgressAt >= 120 || session.scannedShards >= totalShards)) {
      lastProgressAt = now;
      emitTwoStageProgress(session, false, 'scanning');
    }
  }

  if (activeRequestId !== requestId || signal.aborted) return;

  session.scanning = false;
  session.scanDone = true;

  if (session.totalCandidateCount === 0) {
    postEmptyDone(requestId);
    return;
  }

  await drainTwoStageCandidates(session, signal);
}

workerScope.onmessage = async (event: MessageEvent<WorkerInbound>) => {
  const msg = event.data;
  if (msg.type === 'init') {
    void ensureMetaIndexLoaded(msg.baseUrl || resolveAppBaseUrl());
    return;
  }

  if (msg.type === 'cancel') {
    activeRequestId = msg.requestId;
    activeAbortController?.abort();
    activeAbortController = null;
    activeSession = null;
    return;
  }

  if (msg.type === 'paginate') {
    if (!activeSession || activeSession.requestId !== msg.requestId) return;
    activeSession.limit = Math.max(activeSession.limit, msg.limit);

    // If Stage 1 is still actively scanning, let the running loop pick up the higher limit
    if (activeSession.mode === 'two-stage' && activeSession.scanning) {
      return;
    }

    activeAbortController?.abort();
    const abortController = new AbortController();
    activeAbortController = abortController;

    if (activeSession.mode === 'meta') {
      await materializeMetaPage(activeSession, abortController.signal);
    } else if (activeSession.mode === 'two-stage') {
      await drainTwoStageCandidates(activeSession, abortController.signal);
    } else {
      await materializeDirectHits(activeSession, abortController.signal);
    }
    return;
  }

  if (msg.type !== 'search') return;

  const { requestId, baseUrl, manifest, params } = msg;
  const resolvedBase = baseUrl || resolveAppBaseUrl();
  activeRequestId = requestId;
  activeAbortController?.abort();
  const abortController = new AbortController();
  activeAbortController = abortController;
  activeSession = null;

  const rawQuery = params.query.trim();
  const isQuoted = rawQuery.startsWith('"') && rawQuery.endsWith('"') && rawQuery.length > 2;
  const effectiveTarget = isQuoted ? 'phrase' : params.target;
  const cleanedQuery = normalizePersian(isQuoted ? rawQuery.slice(1, -1) : rawQuery);
  const tokens = cleanedQuery ? cleanedQuery.split(' ').filter(Boolean) : [];
  const limit = params.limit ?? INITIAL_BUFFER;

  // Fast path via meta_index for facet-only and rhyme searches
  if (!cleanedQuery || effectiveTarget === 'rhyme') {
    const handled = await runMetaIndexFastPath(
      requestId,
      resolvedBase,
      manifest,
      params,
      effectiveTarget,
      tokens,
      limit,
      abortController.signal,
    );
    if (handled || activeRequestId !== requestId) return;
  }

  const targetPoetsRaw = params.poetSlug
    ? manifest.poets.filter((p) => p.slug === params.poetSlug)
    : [...manifest.poets].sort(
        (a, b) => getPoetSearchPriority(a.slug) - getPoetSearchPriority(b.slug),
      );

  const chunkJobs: ChunkJob[] = [];
  const shardJobs: ShardJob[] = [];
  let allPoetsHaveShards = targetPoetsRaw.length > 0;

  for (const poet of targetPoetsRaw) {
    const bookTitleMap = new Map<string, string>();
    for (const book of poet.books) {
      bookTitleMap.set(book.slug, book.title);
    }

    const shards = poet.search_shards ?? [];
    if (!shards.length) {
      allPoetsHaveShards = false;
    } else {
      for (const shard of shards) {
        shardJobs.push({
          poetSlug: poet.slug,
          poetName: poet.name,
          bookTitleMap,
          shard,
        });
      }
    }

    const books = params.bookSlug
      ? poet.books.filter((b) => b.slug === params.bookSlug)
      : poet.books;
    for (const book of books) {
      for (const ch of book.chunks) {
        chunkJobs.push({
          poetSlug: poet.slug,
          poetName: poet.name,
          bookSlug: book.slug,
          bookTitle: book.title,
          file: ch.file,
        });
      }
    }
  }

  const canUseTwoStagePrefilter =
    allPoetsHaveShards &&
    Boolean(cleanedQuery) &&
    (effectiveTarget === 'couplet' ||
      effectiveTarget === 'poem' ||
      effectiveTarget === 'phrase') &&
    !(params.bookSlug && chunkJobs.length <= 4);

  if (canUseTwoStagePrefilter) {
    await runTwoStageShardSearch(
      requestId,
      resolvedBase,
      manifest,
      shardJobs,
      params,
      effectiveTarget,
      cleanedQuery,
      tokens,
      limit,
      abortController.signal,
    );
    return;
  }

  await runDirectChunkScan(
    requestId,
    resolvedBase,
    chunkJobs,
    params,
    effectiveTarget,
    cleanedQuery,
    tokens,
    limit,
    abortController.signal,
  );
};

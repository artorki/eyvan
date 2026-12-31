import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import type { CorpusManifest, SearchResultItem } from '../types/corpus';
import { resolveAppBaseUrl } from '../utils/baseUrl';
import { includesPersianLoose, normalizePersian, toPersianDigits } from '../utils/persian';
import { SearchPagination } from './SearchPagination';

const PAGE_SIZE = 15;
const BUFFER_STEP = PAGE_SIZE * 5;

interface CommandPaletteProps {
  open: boolean;
  prewarm?: boolean;
  manifest: CorpusManifest;
  onClose: () => void;
  onSelect: (item: SearchResultItem) => void;
}

export function CommandPalette({ open, prewarm = false, manifest, onClose, onSelect }: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [poemResults, setPoemResults] = useState<SearchResultItem[]>([]);
  const [poemTotalMatches, setPoemTotalMatches] = useState(0);
  const [poemPoetCount, setPoemPoetCount] = useState(0);
  const [poemHasMore, setPoemHasMore] = useState(false);
  const [poemLimit, setPoemLimit] = useState(BUFFER_STEP);
  const [currentPage, setCurrentPage] = useState(1);
  const [isSearchingPoems, setIsSearchingPoems] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const reqIdRef = useRef(0);
  const pendingAdvancePageRef = useRef<number | null>(null);
  const lastSearchedQueryRef = useRef<string>('');
  const resultsScrollTopRef = useRef(0);

  // Initialize search Web Worker once when Command Palette is opened or prewarmed
  useEffect(() => {
    if ((!open && !prewarm) || workerRef.current) return;

    try {
      const worker = new Worker(new URL('../workers/searchWorker.ts', import.meta.url), {
        type: 'module',
      });
      const poetNames: Record<string, string> = {};
      for (const p of manifest.poets) {
        poetNames[p.slug] = p.name;
      }
      const poetShards = manifest.poets.map((p) => ({
        poetSlug: p.slug,
        poetName: p.name,
        shards: p.search_shards ?? [],
      }));
      worker.postMessage({
        type: 'init',
        baseUrl: resolveAppBaseUrl(),
        shards: manifest.global_search_shards,
        poetNames,
        poetShards,
      });
      worker.onmessage = (
        event: MessageEvent<{
          type: string;
          requestId: number;
          items: SearchResultItem[];
          done?: boolean;
          totalMatches?: number;
          matchedPoetCount?: number;
          hasMore?: boolean;
        }>,
      ) => {
        if (event.data.type === 'results' && event.data.requestId === reqIdRef.current) {
          setPoemResults(event.data.items);
          setPoemTotalMatches(event.data.totalMatches ?? event.data.items.length);
          setPoemPoetCount(event.data.matchedPoetCount ?? 0);
          setPoemHasMore(Boolean(event.data.hasMore));
          if (event.data.done !== false) {
            setIsSearchingPoems(false);
          }
        }
      };
      workerRef.current = worker;
    } catch {
      workerRef.current = null;
    }
  }, [open, prewarm, manifest]);

  // Terminate worker cleanly on unmount
  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, []);

  // Focus input and restore results scroll position on open (preserve last search state across close)
  useEffect(() => {
    if (!open) return;
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 20);
    const rafId = window.requestAnimationFrame(() => {
      if (resultsRef.current) {
        resultsRef.current.scrollTop = resultsScrollTopRef.current;
      }
    });
    return () => {
      window.clearTimeout(focusTimer);
      window.cancelAnimationFrame(rafId);
    };
  }, [open]);

  // Instant synchronous poet matching
  const poetResults = useMemo<SearchResultItem[]>(() => {
    const trimmed = query.trim();
    const norm = normalizePersian(trimmed);
    const list = norm
      ? manifest.poets.filter(
          (p) =>
            includesPersianLoose(p.name, trimmed) ||
            includesPersianLoose(p.era, trimmed) ||
            p.slug.includes(norm.toLowerCase()),
        )
      : manifest.poets.slice(0, 8);

    return list.slice(0, 8).map((p) => ({
      kind: 'poet',
      poetSlug: p.slug,
      poetName: p.name,
      title: p.name,
      subtitle: `${p.era} · ${toPersianDigits(p.poem_count)} اثر`,
    }));
  }, [manifest.poets, query]);

  // Trigger Web Worker poem search when normalized query >= 2 chars and query changed
  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (normalizePersian(trimmed).length < 2 || !workerRef.current) {
      const cancelId = ++reqIdRef.current;
      workerRef.current?.postMessage({ type: 'cancel', requestId: cancelId });
      lastSearchedQueryRef.current = '';
      setPoemResults([]);
      setPoemTotalMatches(0);
      setPoemPoetCount(0);
      setPoemHasMore(false);
      setPoemLimit(BUFFER_STEP);
      setCurrentPage(1);
      pendingAdvancePageRef.current = null;
      setIsSearchingPoems(false);
      return;
    }

    if (trimmed === lastSearchedQueryRef.current) {
      return;
    }

    const nextReqId = ++reqIdRef.current;
    setPoemLimit(BUFFER_STEP);
    setCurrentPage(1);
    pendingAdvancePageRef.current = null;
    setIsSearchingPoems(true);
    const timer = window.setTimeout(() => {
      lastSearchedQueryRef.current = trimmed;
      workerRef.current?.postMessage({
        type: 'query',
        requestId: nextReqId,
        query: trimmed,
        limit: BUFFER_STEP,
        phase2DelayMs: 160,
      });
    }, 50);

    return () => window.clearTimeout(timer);
  }, [open, query]);

  const handleLoadMorePoems = (advanceToNextPage = false) => {
    if (!workerRef.current) return;
    if (advanceToNextPage) {
      pendingAdvancePageRef.current = readyPageCount + 1;
    }
    const nextLimit = poemLimit + BUFFER_STEP;
    setPoemLimit(nextLimit);
    workerRef.current.postMessage({
      type: 'paginate',
      requestId: reqIdRef.current,
      limit: nextLimit,
    });
  };

  const combined = useMemo(
    () => [...poetResults, ...poemResults],
    [poetResults, poemResults],
  );

  // Only expose a new page once its full 15 results are ready (or once search finishes)
  const readyPageCount = isSearchingPoems
    ? combined.length === 0
      ? 0
      : Math.max(1, Math.floor(combined.length / PAGE_SIZE))
    : Math.ceil(combined.length / PAGE_SIZE);

  const safePage = readyPageCount > 0 ? Math.min(currentPage, readyPageCount) : 1;
  const pageStart = (safePage - 1) * PAGE_SIZE;
  const pageItems = combined.slice(pageStart, pageStart + PAGE_SIZE);

  useEffect(() => {
    const pending = pendingAdvancePageRef.current;
    if (pending !== null && readyPageCount >= pending) {
      pendingAdvancePageRef.current = null;
      setCurrentPage(pending);
      setSelectedIdx(0);
      resultsRef.current?.scrollTo({ top: 0 });
    }
  }, [readyPageCount]);

  const handlePageChange = (nextPage: number) => {
    pendingAdvancePageRef.current = null;
    setCurrentPage(nextPage);
    setSelectedIdx(0);
    resultsRef.current?.scrollTo({ top: 0 });
  };

  useEffect(() => {
    setSelectedIdx(0);
    setCurrentPage(1);
    pendingAdvancePageRef.current = null;
    resultsScrollTopRef.current = 0;
  }, [query]);

  useEffect(() => {
    setSelectedIdx((prev) => (pageItems.length === 0 ? 0 : Math.min(prev, pageItems.length - 1)));
  }, [pageItems.length]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIdx((prev) => (pageItems.length ? (prev + 1) % pageItems.length : 0));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIdx((prev) =>
        pageItems.length ? (prev - 1 + pageItems.length) % pageItems.length : 0,
      );
      return;
    }
    if (e.key === 'Enter' && pageItems[selectedIdx]) {
      e.preventDefault();
      onSelect(pageItems[selectedIdx]);
      onClose();
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="جستجوی سریع در ایوان"
      onClick={onClose}
    >
      <div className="command-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="command-input-row">
          <Search size={18} aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            className="command-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="جستجوی سخنور، عنوان اثر یا مطلع بیت (مثلاً: حافظ، بشنو از نی، الا یا ایها الساقی)..."
            aria-label="عبارت جستجو"
          />
          <button
            type="button"
            className="editorial-btn"
            onClick={onClose}
            aria-label="بستن جستجو"
          >
            <X size={15} />
          </button>
        </div>

        <div
          ref={resultsRef}
          className="command-results"
          role="listbox"
          onScroll={(e) => {
            resultsScrollTopRef.current = e.currentTarget.scrollTop;
          }}
        >
          {pageItems.length === 0 && !isSearchingPoems ? (
            <div style={{ padding: '2rem 1rem', textAlign: 'center', color: 'var(--ink-muted)' }}>
              نتیجه‌ای برای «{query}» یافت نشد.
            </div>
          ) : (
            pageItems.map((item, idx) => (
              <button
                key={`${item.kind}-${item.poetSlug}-${item.poemId ?? idx}`}
                type="button"
                role="option"
                aria-selected={idx === selectedIdx}
                className="command-item"
                data-selected={idx === selectedIdx}
                onMouseEnter={() => setSelectedIdx(idx)}
                onClick={() => {
                  onSelect(item);
                  onClose();
                }}
              >
                <span className="command-item-main">
                  <span className="command-item-title">{item.title}</span>
                  <span className="command-item-sub">{item.subtitle}</span>
                </span>
                <span className="command-tag">
                  {item.kind === 'poet' ? 'سخنور' : item.poetName}
                </span>
              </button>
            ))
          )}
          {isSearchingPoems && (
            <div style={{ padding: '0.85rem 1rem', fontSize: '0.82rem', color: 'var(--accent-jade)' }}>
              {pageItems.length > 0
                ? `در حال تکمیل نتایج و آماده‌سازی صفحات بعدی (${toPersianDigits(readyPageCount)} صفحه آماده)...`
                : `در حال جستجو در میان ${toPersianDigits(manifest.stats.poem_count)} اثر از ${toPersianDigits(manifest.poets.length)} سخنور...`}
            </div>
          )}
        </div>

        {(readyPageCount > 1 || poemHasMore) && (
          <SearchPagination
            currentPage={safePage}
            pageCount={readyPageCount}
            hasMore={poemHasMore}
            isLoading={isSearchingPoems}
            compact
            onPageChange={handlePageChange}
            onLoadMore={() => handleLoadMorePoems(safePage === readyPageCount)}
          />
        )}

        <div className="command-footer">
          <span>حرکت با ↑ ↓ · گشودن با Enter · بستن با Esc</span>
          <span>
            {poemTotalMatches > 0
              ? `صفحهٔ ${toPersianDigits(safePage)} از ${toPersianDigits(Math.max(1, readyPageCount))} · ${toPersianDigits(poemTotalMatches)} اثر در ${toPersianDigits(poemPoetCount)} سخنور`
              : `${toPersianDigits(pageItems.length)} نتیجه`}
          </span>
        </div>
      </div>
    </div>
  );
}

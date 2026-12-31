import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import {
  ArrowLeft,
  BookMarked,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { loadBookPoems } from '../services/corpusService';
import {
  getGasEndpoint,
  interpretFalHafezWithGasDetailed,
  lookupWordMeaningDetailed,
  type FalAiResult,
} from '../services/linguisticService';
import { recordStrongSignal } from '../services/readingTasteService';
import type { CorpusManifest, PoemRecord, ReaderSettings } from '../types/corpus';
import {
  cleanClickedPersianWord,
  includesPersianLoose,
  isProseLikeHemistich,
  toPersianDigits,
} from '../utils/persian';
import { proofreadPersianOrthography } from '../utils/persianProofread';
import { MarginaliaPanel, type MarginaliaState } from './MarginaliaPanel';

interface FalHafezStudioProps {
  manifest: CorpusManifest;
  settings: ReaderSettings;
  onOpenPoem: (poetSlug: string, bookSlug: string, poemId: string, coupletIndex?: number) => void;
}

const THEME_INTERPRETATIONS: Record<string, string> = {
  'عشق و وصال':
    'نشانه‌های این غزل از گشایش، همدلی و نزدیک‌شدن به مقصود حکایت دارد. با صدق نیت و گشاده‌رویی گام بردارید که راه وصال هموار است.',
  'فراق و حسرت':
    'دورهٔ انتظار و دلتنگی رو به سپری‌شدن است. شکیبایی و پرهیز از شتاب‌زدگی، گره این روزها را به نیکی خواهد گشود.',
  'عرفان و سلوک':
    'این فال دعوت به آرامش درونی، توکل و نگریستن فراتر از ظاهر ماجراست. پاسخ پرسش شما در روشنایی دل و راستی اندیشه نهفته است.',
  'می و ساقی':
    'زمان رها کردن وسواس‌ها و غم‌های بیهوده فرا رسیده است. فرصت حال را غنیمت بشمارید و با روحیه‌ای زنده به پیشواز کار نو بروید.',
  'طبیعت و بهار':
    'فصل نوشدن و برآمدن نشانه‌های امید در پیش است. همان‌گونه که پس از زمستان بهار می‌رسد، دگرگونی خوشایندی در مسیر شماست.',
  'پند و حکمت':
    'تدبیر، خویشتن‌داری و مشورت با اهل خرد کلید موفقیت در نیت شماست. از تصمیم‌های هیجانی بپرهیزید و بر اصول خود استوار بمانید.',
  'حماسه و پهلوانی':
    'این غزل نشان از دلیری، بلندهمتی و ایستادگی در برابر دشواری‌ها دارد. با عزم راسخ و تکیه بر شرافت و پیمان خود پیش بروید که پیروزی از آنِ پایداران است.',
  'شکایت از روزگار':
    'اگرچه دشواری‌هایی از ناسازگاری زمانه پدید آمده، اما این تنگنا پایدار نیست؛ پایداری و بلندنظری شما بر ناملایمات چیره خواهد شد.',
};

function buildHeuristicInterpretation(
  poem: PoemRecord,
  shahedIndex: number,
  couplets: [string, string][] = poem.couplets,
): string {
  const parts: string[] = [];
  for (const theme of poem.themes) {
    if (THEME_INTERPRETATIONS[theme]) {
      parts.push(THEME_INTERPRETATIONS[theme]);
    }
  }
  if (!parts.length) {
    parts.push(
      'این غزل شما را به آرامش، راستی نیت و استواری در مسیر دعوت می‌کند. اگر با شکیبایی و روشن‌بینی پیگیری کنید، سرانجام کار به خیر و گشایش خواهد انجامید.',
    );
  }
  const shahed = couplets[shahedIndex];
  if (shahed) {
    parts.push(`شاهد اصلی این تفأل بیت ${toPersianDigits(shahedIndex + 1)} است: «${shahed[0]} / ${shahed[1]}».`);
  }
  return parts.join(' ');
}

export function FalHafezStudio({ manifest, settings, onOpenPoem }: FalHafezStudioProps) {
  const [ghazals, setGhazals] = useState<PoemRecord[]>([]);
  const [loadingCorpus, setLoadingCorpus] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [holding, setHolding] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);
  const rafRef = useRef<number | null>(null);
  const holdStartRef = useRef<number>(0);

  const [revealed, setRevealed] = useState<{ poem: PoemRecord; shahedIndex: number } | null>(null);
  const [interpretationOpen, setInterpretationOpen] = useState(false);
  const [aiFal, setAiFal] = useState<FalAiResult | null>(null);
  const [aiFalError, setAiFalError] = useState<string>('');
  const [loadingAiFal, setLoadingAiFal] = useState(false);

  const [orthographicPolish, setOrthographicPolish] = useState(false);
  const [marginalia, setMarginalia] = useState<MarginaliaState>({ kind: 'closed' });
  const [activeWordKey, setActiveWordKey] = useState<string | null>(null);
  const [selectedCoupletIdx, setSelectedCoupletIdx] = useState<number | null>(null);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [copiedFullPoem, setCopiedFullPoem] = useState(false);

  const hasGas = Boolean(getGasEndpoint());
  const falReqIdRef = useRef(0);
  const wordReqIdRef = useRef(0);
  const coupletCopyTimerRef = useRef<number | null>(null);
  const fullPoemCopyTimerRef = useRef<number | null>(null);

  const resetReadingUiState = useCallback(() => {
    wordReqIdRef.current += 1;
    setSelectedCoupletIdx(null);
    setMarginalia({ kind: 'closed' });
    setActiveWordKey(null);
    if (coupletCopyTimerRef.current !== null) {
      window.clearTimeout(coupletCopyTimerRef.current);
      coupletCopyTimerRef.current = null;
    }
    if (fullPoemCopyTimerRef.current !== null) {
      window.clearTimeout(fullPoemCopyTimerRef.current);
      fullPoemCopyTimerRef.current = null;
    }
    setCopiedIdx(null);
    setCopiedFullPoem(false);
  }, []);

  const hafezPoet = manifest.poets.find((p) => p.slug === 'hafez');
  const ghazaliatBook =
    hafezPoet?.books.find((b) => b.slug === 'ghazaliat') ?? hafezPoet?.books[0];

  useEffect(() => {
    if (!hafezPoet || !ghazaliatBook) {
      setError('دیوان حافظ در گنجینه یافت نشد.');
      setLoadingCorpus(false);
      return;
    }
    let active = true;
    loadBookPoems(hafezPoet.slug, ghazaliatBook)
      .then((list) => {
        if (active) {
          setGhazals(list.filter((p) => p.couplets.length >= 3));
          setLoadingCorpus(false);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'خطا در بارگذاری غزلیات حافظ');
          setLoadingCorpus(false);
        }
      });
    return () => {
      active = false;
    };
  }, [hafezPoet, ghazaliatBook]);

  const revealRandomFal = useCallback(() => {
    if (!ghazals.length) return;
    falReqIdRef.current += 1;
    const poem = ghazals[Math.floor(Math.random() * ghazals.length)];
    const maxIdx = Math.max(1, poem.couplets.length - 1);
    const shahedIndex = Math.min(maxIdx - 1, Math.floor(Math.random() * maxIdx));
    setRevealed({ poem, shahedIndex });
    setInterpretationOpen(false);
    setAiFal(null);
    setAiFalError('');
    setLoadingAiFal(false);
    resetReadingUiState();
    setHolding(false);
    setHoldProgress(0);
  }, [ghazals, resetReadingUiState]);

  const cancelHold = useCallback(() => {
    setHolding(false);
    setHoldProgress(0);
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const startHold = useCallback(() => {
    if (loadingCorpus || !ghazals.length) return;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setHolding(true);
    holdStartRef.current = performance.now();
    const durationMs = 850;

    const tick = (now: number) => {
      const elapsed = now - holdStartRef.current;
      const ratio = Math.min(1, elapsed / durationMs);
      setHoldProgress(ratio);
      if (ratio >= 1) {
        rafRef.current = null;
        revealRandomFal();
      } else {
        rafRef.current = requestAnimationFrame(tick);
      }
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [loadingCorpus, ghazals.length, revealRandomFal]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (coupletCopyTimerRef.current !== null) {
        window.clearTimeout(coupletCopyTimerRef.current);
      }
      if (fullPoemCopyTimerRef.current !== null) {
        window.clearTimeout(fullPoemCopyTimerRef.current);
      }
    };
  }, []);

  const displayedCouplets = useMemo(() => {
    if (!revealed) return [];
    if (!orthographicPolish) return revealed.poem.couplets;
    return revealed.poem.couplets.map(
      ([m1, m2]) =>
        [
          proofreadPersianOrthography(m1).text,
          m2 ? proofreadPersianOrthography(m2).text : '',
        ] as [string, string],
    );
  }, [revealed, orthographicPolish]);

  const recordFalCopySignal = (poem: PoemRecord) => {
    if (!hafezPoet) return;
    recordStrongSignal(
      {
        poetSlug: hafezPoet.slug,
        poetName: hafezPoet.name,
        poemId: poem.id,
        form: poem.form,
        meterName: poem.meter_hint?.meter_name ?? null,
        themes: poem.themes,
      },
      'copy',
    );
  };

  const handleCopyCouplet = async (idx: number, m1: string, m2: string) => {
    if (!revealed || !hafezPoet) return;
    const verseText = m2 ? `${m1}\n${m2}` : m1;
    const poetTag = `#${hafezPoet.name.trim().replace(/\s+/g, '_')}`;
    const formatted = `${verseText}\n\n${poetTag} (${revealed.poem.title})\n\nartorki.github.io/eyvan`;
    try {
      await navigator.clipboard.writeText(formatted);
      if (coupletCopyTimerRef.current !== null) {
        window.clearTimeout(coupletCopyTimerRef.current);
      }
      setCopiedIdx(idx);
      coupletCopyTimerRef.current = window.setTimeout(() => {
        coupletCopyTimerRef.current = null;
        setCopiedIdx(null);
      }, 1800);
      recordFalCopySignal(revealed.poem);
    } catch {
      // ignore
    }
  };

  const handleCopyFullPoem = async () => {
    if (!revealed || !hafezPoet) return;
    const fullPoemText = displayedCouplets
      .map(([a, b]) => (b ? `${a}\n${b}` : a))
      .filter(Boolean)
      .join('\n\n');
    const poetTag = `#${hafezPoet.name.trim().replace(/\s+/g, '_')}`;
    const formatted = `${fullPoemText}\n\n${poetTag} (${revealed.poem.title})\n\nartorki.github.io/eyvan`;
    try {
      await navigator.clipboard.writeText(formatted);
      if (fullPoemCopyTimerRef.current !== null) {
        window.clearTimeout(fullPoemCopyTimerRef.current);
      }
      setCopiedFullPoem(true);
      fullPoemCopyTimerRef.current = window.setTimeout(() => {
        fullPoemCopyTimerRef.current = null;
        setCopiedFullPoem(false);
      }, 1800);
      recordFalCopySignal(revealed.poem);
    } catch {
      // ignore
    }
  };

  const runWordLookup = async (
    cleanedWord: string,
    coupletIndex: number,
    m1: string,
    m2: string,
  ) => {
    const reqId = ++wordReqIdRef.current;
    const context = m1 ? (m2 ? `${m1} / ${m2}` : m1) : '';

    setMarginalia({
      kind: 'word',
      word: cleanedWord,
      coupletIndex,
      m1,
      m2,
      loading: true,
      entry: null,
    });

    try {
      const res = await lookupWordMeaningDetailed(cleanedWord, context, false);
      if (wordReqIdRef.current !== reqId) return;

      setMarginalia({
        kind: 'word',
        word: cleanedWord,
        coupletIndex,
        m1,
        m2,
        loading: false,
        aiLoading: false,
        entry: res.entry,
        localGlossaryUnavailable: res.localGlossaryUnavailable,
      });
    } catch {
      if (wordReqIdRef.current !== reqId) return;
      setMarginalia({
        kind: 'word',
        word: cleanedWord,
        coupletIndex,
        m1,
        m2,
        loading: false,
        aiLoading: false,
        entry: null,
        localGlossaryUnavailable: true,
      });
    }
  };

  const findWordContextInPoem = (
    word: string,
    preferredIdx?: number,
    preferredM1?: string,
    preferredM2?: string,
  ): { coupletIndex: number; m1: string; m2: string } => {
    if (
      preferredM1 &&
      preferredIdx !== undefined &&
      preferredIdx >= 0 &&
      includesPersianLoose(`${preferredM1} ${preferredM2 ?? ''}`, word)
    ) {
      return { coupletIndex: preferredIdx, m1: preferredM1, m2: preferredM2 ?? '' };
    }
    const foundIdx = displayedCouplets.findIndex(([c1, c2]) =>
      includesPersianLoose(`${c1} ${c2}`, word),
    );
    if (foundIdx >= 0) {
      const [c1, c2] = displayedCouplets[foundIdx];
      return { coupletIndex: foundIdx, m1: c1, m2: c2 };
    }
    return { coupletIndex: 0, m1: '', m2: '' };
  };

  const handleOpenWordLookupPanel = (coupletIndex = 0, m1 = '', m2 = '') => {
    wordReqIdRef.current += 1;
    setActiveWordKey(null);
    setMarginalia({
      kind: 'word',
      word: '',
      coupletIndex,
      m1,
      m2,
      loading: false,
      entry: null,
    });
  };

  const handleWordClick = async (
    e: MouseEvent,
    word: string,
    wordKey: string,
    coupletIndex: number,
    m1: string,
    m2: string,
  ) => {
    e.stopPropagation();
    const cleaned = cleanClickedPersianWord(word);
    if (!cleaned) return;
    setActiveWordKey(wordKey);
    await runWordLookup(cleaned, coupletIndex, m1, m2);
  };

  const renderTappableHemistich = (
    text: string,
    coupletIdx: number,
    side: 'm1' | 'm2',
    m1: string,
    m2: string,
  ) => {
    const words = text.trim().split(/\s+/).filter(Boolean);
    return words.map((word, wIdx) => {
      const key = `${coupletIdx}-${side}-${wIdx}`;
      const isActiveWord = activeWordKey === key;
      const cleanedTok = cleanClickedPersianWord(word);
      return (
        <span key={key}>
          {cleanedTok ? (
            <span
              className={`tappable-word${isActiveWord ? ' word-active' : ''}`}
              onClick={(e) => handleWordClick(e, word, key, coupletIdx, m1, m2)}
            >
              {word}
            </span>
          ) : (
            <span>{word}</span>
          )}
          {wIdx < words.length - 1 ? ' ' : ''}
        </span>
      );
    });
  };

  const handleRequestDeepInterpretation = async () => {
    if (!revealed) return;
    const reqId = ++falReqIdRef.current;
    setLoadingAiFal(true);
    setAiFalError('');
    try {
      const shahedPair = revealed.poem.couplets[revealed.shahedIndex] ?? revealed.poem.couplets[0];
      const openingPair = revealed.poem.couplets[0];
      const res = await interpretFalHafezWithGasDetailed({
        poemId: revealed.poem.id,
        shahedIndex: revealed.shahedIndex,
        poemTitle: revealed.poem.title,
        opening: openingPair[1] ? `${openingPair[0]} / ${openingPair[1]}` : openingPair[0],
        shahed: shahedPair[1] ? `${shahedPair[0]} / ${shahedPair[1]}` : shahedPair[0],
      });
      if (falReqIdRef.current !== reqId) return;
      setLoadingAiFal(false);
      if (res.result) {
        setAiFal(res.result);
      } else {
        setAiFalError(
          res.error ||
            'دریافت تعبیر هوشمند میسر نشد؛ لطفاً اتصال اینترنت را بررسی کرده و دوباره تلاش کنید.',
        );
      }
    } catch {
      if (falReqIdRef.current !== reqId) return;
      setLoadingAiFal(false);
      setAiFalError(
        'دریافت تعبیر هوشمند با خطای غیرمنتظره مواجه شد. لطفاً دوباره تلاش کنید.',
      );
    }
  };

  const radius = 78;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - holdProgress);
  const marginaliaOpen = Boolean(revealed && marginalia.kind !== 'closed');

  if (error) {
    return (
      <main className="fal-canvas">
        <div className="editorial-state">
          <h2>امکان گشودن دیوان حافظ فراهم نشد</h2>
          <p>{error}</p>
        </div>
      </main>
    );
  }

  if (!revealed) {
    return (
      <main className="fal-canvas">
        <section className="fal-intention-stage" aria-label="لحظهٔ نیت تفأل">
          <span className="ruby-seal-badge">لسان‌الغیب · تفأل به دیوان حافظ</span>

          <div style={{ maxWidth: '30rem' }}>
            <h1 className="studio-title" style={{ marginBottom: '0.75rem' }}>
              لحظه‌ای درنگ کنید و نیت خود را در دل بگذرانید
            </h1>
            <p className="studio-desc" style={{ margin: '0 auto' }}>
              انگشت خود را بر مهر تفأل نگه دارید تا صفحه‌ای از میان{' '}
              {toPersianDigits(ghazals.length || 495)} غزل خواجه شیراز گشوده شود.
            </p>
          </div>

          <button
            type="button"
            className="fal-seal-btn"
            data-holding={holding}
            disabled={loadingCorpus}
            onPointerDown={startHold}
            onPointerUp={cancelHold}
            onPointerLeave={cancelHold}
            onPointerCancel={cancelHold}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                revealRandomFal();
              }
            }}
            aria-label="نگه‌داشتن مهر تفأل برای گشودن فال حافظ"
          >
            <svg className="fal-seal-ring" viewBox="0 0 164 164" aria-hidden="true">
              <circle
                cx="82"
                cy="82"
                r={radius}
                fill="none"
                stroke="var(--border-hairline)"
                strokeWidth="1.5"
              />
              <circle
                cx="82"
                cy="82"
                r={radius}
                fill="none"
                stroke="var(--accent-ruby)"
                strokeWidth="2.5"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
              />
            </svg>
            <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.15rem' }}>
              مهر تفأل
            </span>
            <span style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
              {loadingCorpus ? 'در حال آماده شدن...' : holding ? 'در حال گشودن...' : 'نگه دارید'}
            </span>
          </button>

          <button
            type="button"
            className="editorial-btn"
            disabled={loadingCorpus}
            onClick={revealRandomFal}
          >
            گشودن فوری با یک کلیک
          </button>
        </section>
      </main>
    );
  }

  return (
    <div className={`reader-workspace fal-workspace${marginaliaOpen ? ' has-marginalia' : ''}`}>
      <main className="fal-canvas">
        <article aria-label={`فال حافظ — ${revealed.poem.title}`}>
          <header className="poem-header">
            <div className="poem-poet-kicker">تفأل به دیوان حافظ شیرازی</div>
            <h1 className="poem-title">{revealed.poem.title}</h1>
            <div className="poem-meta-line">
              <span className="meta-accent-ruby">
                شاهد فال: بیت {toPersianDigits(revealed.shahedIndex + 1)}
              </span>
              {revealed.poem.meter_hint && (
                <>
                  <span className="meta-sep">·</span>
                  <span className="meta-accent-jade">
                    وزن: {revealed.poem.meter_hint.meter_name}
                  </span>
                </>
              )}
              {revealed.poem.themes.length > 0 && (
                <>
                  <span className="meta-sep">·</span>
                  <span>{revealed.poem.themes.join('، ')}</span>
                </>
              )}

              <span className="meta-sep">·</span>
              <button
                type="button"
                className="meta-action-link"
                data-active={orthographicPolish}
                aria-pressed={orthographicPolish}
                title="اصلاح آنی نیم‌فاصله، ی/ک فارسی و فاصله‌گذاری علائم در نمایش متن (بدون تغییر دادهٔ اصلی)"
                onClick={() => setOrthographicPolish((prev) => !prev)}
              >
                {orthographicPolish ? 'لغو ویرایش نگارشی' : 'ویرایش نگارشی نمایشی'}
              </button>

              <span className="meta-sep">·</span>
              <button
                type="button"
                className="meta-action-link"
                data-active={marginalia.kind === 'word'}
                aria-pressed={marginalia.kind === 'word'}
                onClick={() => {
                  if (marginalia.kind === 'word') {
                    wordReqIdRef.current += 1;
                    setActiveWordKey(null);
                    setMarginalia({ kind: 'closed' });
                  } else {
                    handleOpenWordLookupPanel();
                  }
                }}
              >
                معنی واژه
              </button>

              <span className="meta-sep">·</span>
              <button
                type="button"
                className="meta-action-link"
                data-active={copiedFullPoem}
                onClick={handleCopyFullPoem}
              >
                {copiedFullPoem ? 'کپی شد' : 'کپی کل شعر'}
              </button>
            </div>
          </header>

          <div className="couplets-sheet">
            {displayedCouplets.map(([m1, m2], idx) => {
              const isSelected = selectedCoupletIdx === idx;
              return (
                <div key={idx} className="couplet-wrapper">
                  <div
                    className={`couplet-row${idx === revealed.shahedIndex ? ' fal-shahed-row' : ''}`}
                    data-selected={isSelected}
                    data-ornament={Boolean(m2 && settings.showCenterOrnament)}
                    style={{ cursor: 'pointer' }}
                    onClick={() =>
                      setSelectedCoupletIdx((prev) => (prev === idx ? null : idx))
                    }
                  >
                    {settings.showCoupletNumbers && (
                      <span className="couplet-margin-num" aria-hidden="true">
                        {toPersianDigits(idx + 1)}
                      </span>
                    )}
                    {m2 ? (
                      <>
                        <p className={`hemistich${isProseLikeHemistich(m1) ? ' hemistich-prose' : ''}`}>
                          {renderTappableHemistich(m1, idx, 'm1', m1, m2)}
                        </p>
                        {settings.showCenterOrnament && (
                          <span className="couplet-ornament" aria-hidden="true">❖</span>
                        )}
                        <p className={`hemistich${isProseLikeHemistich(m2) ? ' hemistich-prose' : ''}`}>
                          {renderTappableHemistich(m2, idx, 'm2', m1, m2)}
                        </p>
                      </>
                    ) : (
                      <p className={`hemistich hemistich-single${isProseLikeHemistich(m1) ? ' hemistich-prose' : ''}`}>
                        {renderTappableHemistich(m1, idx, 'm1', m1, '')}
                      </p>
                    )}
                  </div>

                  {isSelected && (
                    <div className="couplet-inline-bar" role="toolbar" aria-label="ابزار بیت">
                      <button
                        type="button"
                        className="editorial-btn"
                        onClick={() => handleCopyCouplet(idx, m1, m2)}
                      >
                        {copiedIdx === idx ? <Check size={13} /> : <Copy size={13} />}
                        <span>{copiedIdx === idx ? 'کپی شد' : 'کپی بیت'}</span>
                      </button>

                      <button
                        type="button"
                        className="editorial-btn"
                        onClick={() => handleOpenWordLookupPanel(idx, m1, m2)}
                      >
                        <BookMarked size={13} />
                        <span>معنی واژه</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <section className="fal-interpretation-box" aria-label="تعبیر و شرح فال">
            <button
              type="button"
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontFamily: 'var(--font-display)',
                fontWeight: 700,
                fontSize: '1rem',
                color: 'var(--accent-jade)',
              }}
              onClick={() => setInterpretationOpen((prev) => !prev)}
            >
              <span>تعبیر و شرح فال</span>
              {interpretationOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </button>

            {interpretationOpen && (
              <div style={{ marginTop: '1rem', lineHeight: 2, fontSize: 'var(--text-sm)', color: 'var(--ink-secondary)' }}>
                {aiFal ? (
                  <>
                    <p style={{ margin: '0 0 0.75rem' }}>{aiFal.interpretation}</p>
                    {aiFal.guidance && (
                      <p style={{ margin: '0 0 0.5rem', color: 'var(--accent-ruby)', fontWeight: 700 }}>
                        {aiFal.guidance}
                      </p>
                    )}
                    <span style={{ fontSize: 'var(--text-xs)', color: 'var(--accent-jade)' }}>
                      {aiFal.cached ? 'تعبیر هوشمند (کش‌شده)' : 'تعبیر تفصیلی هوشمند'}
                    </span>
                  </>
                ) : (
                  <>
                    <p style={{ margin: '0 0 0.85rem' }}>
                      {buildHeuristicInterpretation(revealed.poem, revealed.shahedIndex, displayedCouplets)}
                    </p>
                    {hasGas && (
                      <button
                        type="button"
                        className="editorial-btn editorial-btn-ruby"
                        disabled={loadingAiFal}
                        onClick={handleRequestDeepInterpretation}
                      >
                        <Sparkles size={14} />
                        <span>
                          {loadingAiFal ? 'در حال دریافت شرح تفصیلی...' : 'دریافت تعبیر تفصیلی هوشمند'}
                        </span>
                      </button>
                    )}
                    {aiFalError && (
                      <p style={{ margin: '0.65rem 0 0', fontSize: 'var(--text-xs)', color: 'var(--accent-ruby)' }}>
                        {aiFalError}
                      </p>
                    )}
                  </>
                )}
              </div>
            )}
          </section>

          <div
            style={{
              marginTop: '2rem',
              display: 'flex',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.75rem',
            }}
          >
            <button
              type="button"
              className="editorial-btn editorial-btn-ruby"
              onClick={() => {
                resetReadingUiState();
                setRevealed(null);
              }}
            >
              <RotateCcw size={14} />
              <span>تفأل دوباره</span>
            </button>

            <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="editorial-btn"
                onClick={handleCopyFullPoem}
              >
                {copiedFullPoem ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedFullPoem ? 'کپی شد' : 'کپی کل شعر'}</span>
              </button>

              {hafezPoet && ghazaliatBook && (
                <button
                  type="button"
                  className="editorial-btn"
                  onClick={() =>
                    onOpenPoem(
                      hafezPoet.slug,
                      ghazaliatBook.slug,
                      revealed.poem.id,
                      revealed.shahedIndex,
                    )
                  }
                >
                  <span>مطالعهٔ کامل و کارت شعر</span>
                  <ArrowLeft size={14} />
                </button>
              )}
            </div>
          </div>
        </article>
      </main>

      {marginaliaOpen && (
        <MarginaliaPanel
          state={marginalia}
          onClose={() => {
            wordReqIdRef.current += 1;
            setMarginalia({ kind: 'closed' });
            setActiveWordKey(null);
          }}
          onRetryWord={
            marginalia.kind === 'word' && marginalia.word
              ? () =>
                  runWordLookup(
                    marginalia.word,
                    marginalia.coupletIndex,
                    marginalia.m1,
                    marginalia.m2,
                  )
              : undefined
          }
          onSearchWord={
            marginalia.kind === 'word'
              ? (searchedWord) => {
                  setActiveWordKey(null);
                  const ctx = findWordContextInPoem(
                    searchedWord,
                    marginalia.coupletIndex,
                    marginalia.m1,
                    marginalia.m2,
                  );
                  void runWordLookup(searchedWord, ctx.coupletIndex, ctx.m1, ctx.m2);
                }
              : undefined
          }
        />
      )}
    </div>
  );
}

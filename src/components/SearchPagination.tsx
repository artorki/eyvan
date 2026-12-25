import { ArrowLeft, ArrowRight, Loader2 } from 'lucide-react';
import { toPersianDigits } from '../utils/persian';

interface SearchPaginationProps {
  currentPage: number;
  pageCount: number;
  hasMore?: boolean;
  isLoading?: boolean;
  isLoadingMore?: boolean;
  compact?: boolean;
  onPageChange: (page: number) => void;
  onLoadMore?: () => void;
}

type PageToken = number | 'ellipsis-start' | 'ellipsis-end';

function buildPageTokens(current: number, total: number): PageToken[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, idx) => idx + 1);
  }

  const tokens: PageToken[] = [1];
  const windowStart = Math.max(2, current - 1);
  const windowEnd = Math.min(total - 1, current + 1);

  if (windowStart > 2) {
    tokens.push('ellipsis-start');
  }
  for (let p = windowStart; p <= windowEnd; p++) {
    tokens.push(p);
  }
  if (windowEnd < total - 1) {
    tokens.push('ellipsis-end');
  }
  tokens.push(total);
  return tokens;
}

export function SearchPagination({
  currentPage,
  pageCount,
  hasMore = false,
  isLoading = false,
  isLoadingMore = false,
  compact = false,
  onPageChange,
  onLoadMore,
}: SearchPaginationProps) {
  if (pageCount <= 1 && !hasMore) return null;

  const safeCurrent = Math.max(1, Math.min(currentPage, Math.max(1, pageCount)));
  const tokens = buildPageTokens(safeCurrent, Math.max(1, pageCount));
  const canGoPrev = safeCurrent > 1;
  const canGoNextReady = safeCurrent < pageCount;
  const canTriggerNext = canGoNextReady || (hasMore && Boolean(onLoadMore) && !isLoadingMore);

  const handleNext = () => {
    if (canGoNextReady) {
      onPageChange(safeCurrent + 1);
    } else if (hasMore && onLoadMore && !isLoadingMore) {
      onLoadMore();
    }
  };

  return (
    <nav
      className={`search-pagination${compact ? ' search-pagination-compact' : ''}`}
      aria-label="صفحه‌بندی نتایج جستجو"
    >
      <button
        type="button"
        className="editorial-btn search-page-nav"
        disabled={!canGoPrev}
        onClick={() => onPageChange(safeCurrent - 1)}
        aria-label="صفحهٔ قبل"
      >
        <ArrowRight size={14} aria-hidden="true" />
        {!compact && <span>صفحهٔ قبل</span>}
      </button>

      <div className="search-page-numbers">
        {tokens.map((token) =>
          typeof token === 'number' ? (
            <button
              key={token}
              type="button"
              className="search-page-btn"
              data-active={token === safeCurrent}
              aria-current={token === safeCurrent ? 'page' : undefined}
              onClick={() => onPageChange(token)}
            >
              {toPersianDigits(token)}
            </button>
          ) : (
            <span key={token} className="search-page-ellipsis" aria-hidden="true">
              …
            </span>
          ),
        )}

        {hasMore && onLoadMore && !isLoading && !isLoadingMore && (
          <button
            type="button"
            className="editorial-btn search-page-more"
            onClick={onLoadMore}
          >
            {compact ? 'بیشتر' : 'صفحات بیشتر'}
          </button>
        )}

        {(isLoading || isLoadingMore) && (
          <span className="search-page-status" role="status" aria-live="polite">
            <Loader2 size={13} className="spin-icon" aria-hidden="true" />
            {!compact && <span>آماده‌سازی صفحات...</span>}
          </span>
        )}
      </div>

      <button
        type="button"
        className="editorial-btn search-page-nav"
        disabled={!canTriggerNext}
        onClick={handleNext}
        aria-label="صفحهٔ بعد"
      >
        {!compact && <span>صفحهٔ بعد</span>}
        <ArrowLeft size={14} aria-hidden="true" />
      </button>
    </nav>
  );
}

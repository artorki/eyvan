/**
 * Intentional Touch Feedback Helper
 *
 * On touch/pen devices, native CSS `:hover` causes sticky highlights during
 * scrolling, and immediate `:active` flashes when a finger merely touches the
 * screen to start a scroll.
 *
 * All `:hover` rules in the stylesheets are scoped to
 * `@media (hover: hover) and (pointer: fine)`. This lightweight delegated
 * listener applies `data-pressed="true"` on touch/pen interactions ONLY when:
 *   1. The user holds on an interactive element for >= HOLD_DELAY_MS without
 *      moving past MOVE_THRESHOLD_PX or scrolling; OR
 *   2. The user completes a quick intentional tap (< HOLD_DELAY_MS, no scroll,
 *      minimal movement), flashing `data-pressed="true"` briefly on release.
 */

const MOVE_THRESHOLD_PX = 8;
const HOLD_DELAY_MS = 140;
const TAP_FLASH_MS = 160;

const INTERACTIVE_SELECTOR = [
  '.brand-anchor',
  '.editorial-btn',
  '.era-pill',
  '.ledger-row-item',
  '.command-item',
  '.menu-nav-item',
  '.home-dir-item',
  '.breadcrumb-link',
  '.meta-action-link',
  '.couplet-row',
  '.freeverse-couplet',
  '.nav-poem-btn',
  '.zen-floating-bar',
  '.segment-btn',
  '.toc-poem-item',
  '.tappable-word',
  '.marginalia-word-chip',
  '.collection-row',
  '.supp-tab-btn',
  '.song-link-item',
  '.nav-tab-btn',
  '.search-hit-row',
  '.alpha-cell',
  '.theme-tile',
  '.resources-poet-chip',
  '.search-page-btn',
  '.assistant-inline-link',
  '.assistant-poem-link',
  '.assistant-starter-chip',
  '.assistant-drawer-tab',
  '.assistant-thread-delete',
  '.assistant-choice-btn',
  '.foryou-icon-btn',
  '.foryou-pref-main',
  '.foryou-pref-exclude',
].join(',');

let initialized = false;

export function initTouchFeedback(): void {
  if (initialized || typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }
  initialized = true;

  let activePointerId: number | null = null;
  let pendingElement: HTMLElement | null = null;
  let pressedElement: HTMLElement | null = null;
  let startX = 0;
  let startY = 0;
  let moved = false;
  let holdTimer: number | null = null;
  let flashTimer: number | null = null;

  const clearHoldTimer = () => {
    if (holdTimer !== null) {
      window.clearTimeout(holdTimer);
      holdTimer = null;
    }
  };

  const clearFlashTimer = () => {
    if (flashTimer !== null) {
      window.clearTimeout(flashTimer);
      flashTimer = null;
    }
  };

  const clearPressed = () => {
    clearFlashTimer();
    if (pressedElement) {
      pressedElement.removeAttribute('data-pressed');
      pressedElement = null;
    }
  };

  const resetTracking = () => {
    clearHoldTimer();
    activePointerId = null;
    pendingElement = null;
    moved = false;
  };

  const cancelAll = () => {
    resetTracking();
    clearPressed();
  };

  const setPressed = (el: HTMLElement) => {
    if (pressedElement && pressedElement !== el) {
      pressedElement.removeAttribute('data-pressed');
    }
    pressedElement = el;
    el.setAttribute('data-pressed', 'true');
  };

  const isDisabled = (el: HTMLElement): boolean =>
    (el as HTMLButtonElement).disabled === true ||
    el.getAttribute('aria-disabled') === 'true';

  const onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') return;
    if (!e.isPrimary) {
      cancelAll();
      return;
    }

    const target = e.target;
    if (!(target instanceof Element)) return;

    const interactive = target.closest(INTERACTIVE_SELECTOR);
    if (!(interactive instanceof HTMLElement) || isDisabled(interactive)) {
      return;
    }

    cancelAll();
    activePointerId = e.pointerId;
    pendingElement = interactive;
    startX = e.clientX;
    startY = e.clientY;
    moved = false;

    holdTimer = window.setTimeout(() => {
      holdTimer = null;
      if (pendingElement && !moved && activePointerId !== null) {
        setPressed(pendingElement);
      }
    }, HOLD_DELAY_MS);
  };

  const onPointerMove = (e: PointerEvent) => {
    if (activePointerId === null || e.pointerId !== activePointerId) return;
    const dx = Math.abs(e.clientX - startX);
    const dy = Math.abs(e.clientY - startY);
    if (dx > MOVE_THRESHOLD_PX || dy > MOVE_THRESHOLD_PX) {
      moved = true;
      clearHoldTimer();
      clearPressed();
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    if (activePointerId === null || e.pointerId !== activePointerId) return;

    const el = pendingElement;
    const wasMoved = moved;
    const wasHoldActivated = holdTimer === null && pressedElement === el;

    resetTracking();

    if (!el || wasMoved || !el.isConnected || isDisabled(el)) {
      clearPressed();
      return;
    }

    if (wasHoldActivated) {
      // Keep the feedback visible very briefly on release, then clear
      clearFlashTimer();
      flashTimer = window.setTimeout(() => {
        flashTimer = null;
        if (pressedElement === el) {
          el.removeAttribute('data-pressed');
          pressedElement = null;
        }
      }, 90);
      return;
    }

    // Quick intentional tap: confirm cleanly without sticking
    setPressed(el);
    flashTimer = window.setTimeout(() => {
      flashTimer = null;
      if (pressedElement === el) {
        el.removeAttribute('data-pressed');
        pressedElement = null;
      }
    }, TAP_FLASH_MS);
  };

  const onPointerCancel = (e: PointerEvent) => {
    if (activePointerId !== null && e.pointerId === activePointerId) {
      cancelAll();
    }
  };

  const onScroll = () => {
    if (activePointerId !== null || pendingElement !== null || pressedElement !== null) {
      cancelAll();
    }
  };

  const onVisibilityChange = () => {
    if (document.hidden) {
      cancelAll();
    }
  };

  document.addEventListener('pointerdown', onPointerDown, { passive: true, capture: true });
  document.addEventListener('pointermove', onPointerMove, { passive: true, capture: true });
  document.addEventListener('pointerup', onPointerUp, { passive: true, capture: true });
  document.addEventListener('pointercancel', onPointerCancel, { passive: true, capture: true });
  window.addEventListener('scroll', onScroll, { passive: true, capture: true });
  window.addEventListener('blur', cancelAll, { passive: true });
  document.addEventListener('visibilitychange', onVisibilityChange, { passive: true });
}

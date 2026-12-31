import { useCallback, useEffect, useRef, useState } from 'react';

export type AppSection =
  | 'poets'
  | 'for-you'
  | 'assistant'
  | 'search'
  | 'moshaereh'
  | 'fal'
  | 'discover'
  | 'kashkool'
  | 'resources'
  | 'guide';

export type AppRoute =
  | { view: 'home' }
  | { view: 'poets' }
  | { view: 'for-you' }
  | { view: 'assistant' }
  | { view: 'resources' }
  | { view: 'guide' }
  | { view: 'poet-books'; poetSlug: string }
  | { view: 'book-poems'; poetSlug: string; bookSlug: string }
  | {
      view: 'reader';
      poetSlug: string;
      bookSlug?: string;
      poemId: string;
      coupletIndex?: number;
    }
  | { view: 'search' }
  | { view: 'moshaereh' }
  | { view: 'fal' }
  | { view: 'discover' }
  | { view: 'kashkool' };

function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

function parseHash(hash: string): AppRoute {
  const raw = hash.replace(/^#\/?/, '').trim();
  if (!raw) {
    return { view: 'home' };
  }

  const [pathPart, queryPart] = raw.split('?');
  const params = new URLSearchParams(queryPart ?? '');
  const bParam = params.get('b');
  const coupletIndex =
    bParam !== null && /^\d+$/.test(bParam) ? Number(bParam) : undefined;

  const parts = pathPart.split('/').filter(Boolean).map(safeDecode);
  const head = parts[0];

  if (head === 'poets') return { view: 'poets' };
  if (head === 'for-you') return { view: 'for-you' };
  if (head === 'assistant') return { view: 'assistant' };
  if (head === 'resources') return { view: 'resources' };
  if (head === 'guide') return { view: 'guide' };
  if (head === 'search') return { view: 'search' };
  if (head === 'moshaereh') return { view: 'moshaereh' };
  if (head === 'fal') return { view: 'fal' };
  if (head === 'discover') return { view: 'discover' };
  if (head === 'kashkool') return { view: 'kashkool' };

  if (head === 'poem' && parts[1] && parts[2]) {
    return {
      view: 'reader',
      poetSlug: parts[1],
      poemId: parts[2],
      coupletIndex,
    };
  }

  if (head === 'poet' && parts[1]) {
    if (parts[2] && parts[3]) {
      return {
        view: 'reader',
        poetSlug: parts[1],
        bookSlug: parts[2],
        poemId: parts[3],
        coupletIndex,
      };
    }
    if (parts[2]) {
      return {
        view: 'book-poems',
        poetSlug: parts[1],
        bookSlug: parts[2],
      };
    }
    return {
      view: 'poet-books',
      poetSlug: parts[1],
    };
  }

  return { view: 'home' };
}

export function buildPoetHash(
  poetSlug: string,
  bookSlug?: string,
  poemId?: string,
  coupletIndex?: number,
): string {
  const segments = ['poet', encodeURIComponent(poetSlug)];
  if (bookSlug) segments.push(encodeURIComponent(bookSlug));
  if (poemId) segments.push(encodeURIComponent(poemId));
  const suffix = coupletIndex !== undefined ? `?b=${coupletIndex}` : '';
  return `#/${segments.join('/')}${suffix}`;
}

export function buildPoemDeepLink(poetSlug: string, poemId: string, coupletIndex?: number): string {
  const suffix = coupletIndex !== undefined ? `?b=${coupletIndex}` : '';
  return `#/poem/${encodeURIComponent(poetSlug)}/${encodeURIComponent(poemId)}${suffix}`;
}

export interface HashRouterOptions {
  onBeforeNavigate?: (currentRoute: AppRoute) => void;
}

export function useHashRouter(options?: HashRouterOptions) {
  const [route, setRoute] = useState<AppRoute>(() => parseHash(window.location.hash));
  const routeRef = useRef(route);
  routeRef.current = route;
  const onBeforeNavigateRef = useRef(options?.onBeforeNavigate);
  onBeforeNavigateRef.current = options?.onBeforeNavigate;

  const commitHash = useCallback((nextHash: string) => {
    onBeforeNavigateRef.current?.(routeRef.current);
    window.location.hash = nextHash;
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const nextRoute = parseHash(window.location.hash);
      setRoute(nextRoute);
      if (nextRoute.view !== 'search') {
        window.scrollTo({ top: 0 });
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigateHome = useCallback(() => {
    commitHash('#/');
  }, [commitHash]);

  const navigateSection = useCallback((section: AppSection) => {
    commitHash(`#/${section}`);
  }, [commitHash]);

  const navigateToPoet = useCallback((poetSlug: string) => {
    commitHash(buildPoetHash(poetSlug));
  }, [commitHash]);

  const navigateToBook = useCallback((poetSlug: string, bookSlug: string) => {
    commitHash(buildPoetHash(poetSlug, bookSlug));
  }, [commitHash]);

  const navigateToPoem = useCallback(
    (poetSlug: string, bookSlug?: string, poemId?: string, coupletIndex?: number) => {
      if (bookSlug && poemId) {
        commitHash(buildPoetHash(poetSlug, bookSlug, poemId, coupletIndex));
      } else if (poemId) {
        commitHash(buildPoemDeepLink(poetSlug, poemId, coupletIndex));
      } else if (bookSlug) {
        commitHash(buildPoetHash(poetSlug, bookSlug));
      } else {
        commitHash(buildPoetHash(poetSlug));
      }
    },
    [commitHash],
  );

  return {
    route,
    navigateHome,
    navigateSection,
    navigateToPoet,
    navigateToBook,
    navigateToPoem,
  };
}

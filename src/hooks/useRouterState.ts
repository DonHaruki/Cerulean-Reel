import { useCallback, useEffect, useState } from 'react';
import type { CatalogFilter, ThemeMode, ViewRoute } from '../types/cinema';

export const DEFAULT_FILTER: CatalogFilter = {
  q: '',
  country: 'all',
  media: 'all',
  rating: 'all',
  year: 'all',
  month: 'all',
  special: 'all',
  onlyComments: false,
  sort: 'date_desc',
};

function parseHash(hash: string = window.location.hash): {
  view: ViewRoute;
  essayId: string | null;
  filmId: string | null;
  filterPatch: Partial<CatalogFilter>;
} {
  const raw = hash.replace(/^#/, '');
  if (!raw) return { view: 'magazine', essayId: null, filmId: null, filterPatch: {} };

  const [pathPart, queryPart] = raw.split('?');
  const params = new URLSearchParams(queryPart || '');
  const filterPatch: Partial<CatalogFilter> = {};
  if (params.get('q')) filterPatch.q = params.get('q') || '';
  if (params.get('country')) filterPatch.country = params.get('country') || 'all';
  if (params.get('media')) filterPatch.media = params.get('media') || 'all';
  if (params.get('rating')) filterPatch.rating = params.get('rating') || 'all';
  if (params.get('year')) filterPatch.year = params.get('year') || 'all';
  if (params.get('month')) filterPatch.month = params.get('month') || 'all';
  if (params.get('special')) filterPatch.special = params.get('special') || 'all';
  if (params.get('comments') === '1') filterPatch.onlyComments = true;
  const sort = params.get('sort');
  if (sort === 'date_desc' || sort === 'date_asc' || sort === 'rating_desc' || sort === 'comment_len') {
    filterPatch.sort = sort;
  }

  if (pathPart.startsWith('film/')) {
    return { view: 'magazine', essayId: null, filmId: pathPart.slice(5), filterPatch };
  }
  if (pathPart.startsWith('essays/')) {
    return { view: 'essays', essayId: pathPart.slice(7), filmId: null, filterPatch };
  }
  if (pathPart === 'catalog' || pathPart === 'essays' || pathPart === 'atlas' || pathPart === 'magazine') {
    return { view: pathPart, essayId: null, filmId: null, filterPatch };
  }
  return { view: 'magazine', essayId: null, filmId: null, filterPatch: {} };
}

// A catalog link describes the entire filter state, not a patch to previous navigation.
export function restoreCatalogFilter(route: ReturnType<typeof parseHash>): CatalogFilter | null {
  return route.view === 'catalog' ? { ...DEFAULT_FILTER, ...route.filterPatch } : null;
}

export function buildCatalogHash(filter: CatalogFilter): string {
  const p = new URLSearchParams();
  if (filter.q.trim()) p.set('q', filter.q.trim());
  if (filter.country !== 'all') p.set('country', filter.country);
  if (filter.media !== 'all') p.set('media', filter.media);
  if (filter.rating !== 'all') p.set('rating', filter.rating);
  if (filter.year !== 'all') p.set('year', filter.year);
  if (filter.month !== 'all') p.set('month', filter.month);
  if (filter.special !== 'all') p.set('special', filter.special);
  if (filter.onlyComments) p.set('comments', '1');
  if (filter.sort !== DEFAULT_FILTER.sort) p.set('sort', filter.sort);
  const qs = p.toString();
  return qs ? `#catalog?${qs}` : '#catalog';
}

export function useTheme(): [ThemeMode, () => void] {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('cerulean_theme');
      if (saved === 'night' || saved === 'day') return saved;
    } catch {
      /* ignore */
    }
    return 'day';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'night' ? '#0B1929' : '#F6FAFD');
    }
    try {
      localStorage.setItem('cerulean_theme', theme);
    } catch {
      /* ignore */
    }
  }, [theme]);

  const toggle = useCallback(() => {
    setTheme((t) => (t === 'day' ? 'night' : 'day'));
  }, []);

  return [theme, toggle];
}

export function useLocalStringSet(key: string): [string[], (id: string) => void, () => void] {
  const [items, setItems] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed.map(String);
      }
    } catch {
      /* ignore */
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(items));
    } catch {
      /* ignore */
    }
  }, [key, items]);

  const toggleItem = useCallback((id: string) => {
    setItems((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev]));
  }, []);

  const clearAll = useCallback(() => setItems([]), []);

  return [items, toggleItem, clearAll];
}

export { parseHash };

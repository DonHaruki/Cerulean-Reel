import { useEffect, useState } from 'react';
import type { AnalyticsData, Essay, FilmRecord, WatchlistItem } from '../types/cinema';

export interface CinemaBundle {
  films: FilmRecord[];
  watchlist: WatchlistItem[];
  analytics: AnalyticsData;
  essays: Essay[];
}

export function assetUrl(relativePath: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  const cleanRel = relativePath.startsWith('/') ? relativePath.slice(1) : relativePath;
  return `${cleanBase}${cleanRel}`;
}

export function useCinemaData() {
  const [data, setData] = useState<CinemaBundle | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const [filmsRes, wlRes, anRes, esRes] = await Promise.all([
          fetch(assetUrl('data/films.json')),
          fetch(assetUrl('data/watchlist.json')),
          fetch(assetUrl('data/analytics.json')),
          fetch(assetUrl('data/essays.json')),
        ]);
        if (!filmsRes.ok || !wlRes.ok || !anRes.ok || !esRes.ok) {
          throw new Error('馆藏数据读取失败，请确认已完成数据同步。');
        }
        const [films, watchlist, analytics, essays] = await Promise.all([
          filmsRes.json() as Promise<FilmRecord[]>,
          wlRes.json() as Promise<WatchlistItem[]>,
          anRes.json() as Promise<AnalyticsData>,
          esRes.json() as Promise<Essay[]>,
        ]);
        if (alive) {
          setData({ films, watchlist, analytics, essays });
          setLoading(false);
        }
      } catch (err) {
        if (alive) {
          setError(err instanceof Error ? err.message : '未知加载错误');
          setLoading(false);
        }
      }
    }
    load();
    return () => {
      alive = false;
    };
  }, []);

  return { data, error, loading };
}

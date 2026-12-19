import { useMemo, useState } from 'react';
import { LayoutGrid, List, Clock, RotateCcw, Search, X } from 'lucide-react';
import type { AnalyticsData, CatalogFilter, CatalogLayout, CatalogSort, FilmRecord } from '../types/cinema';
import { assetUrl } from '../hooks/useCinemaData';
import { PosterCard, PosterFallback, renderStars } from '../components/PosterCard';

interface CatalogViewProps {
  films: FilmRecord[];
  analytics: AnalyticsData;
  filter: CatalogFilter;
  onChangeFilter: (next: CatalogFilter) => void;
  onResetFilter: () => void;
  walletIds: string[];
  onSelectFilm: (film: FilmRecord) => void;
}

export function CatalogView({
  films,
  analytics,
  filter,
  onChangeFilter,
  onResetFilter,
  walletIds,
  onSelectFilm,
}: CatalogViewProps) {
  const [layout, setLayout] = useState<CatalogLayout>('grid');
  const [limit, setLimit] = useState(48);

  const allTags = useMemo(() => {
    const s = new Set<string>();
    films.forEach((f) => f.tags.forEach((t) => s.add(t)));
    return Array.from(s).sort();
  }, [films]);

  const filtered = useMemo(() => {
    const q = filter.q.trim().toLowerCase();
    const list = films.filter((f) => {
      if (filter.onlyComments && !f.hasComment) return false;
      if (filter.country !== 'all' && f.country !== filter.country) return false;
      if (filter.media !== 'all' && f.media !== filter.media) return false;
      if (filter.year !== 'all' && f.year !== filter.year) return false;
      if (filter.month !== 'all' && String(f.month) !== filter.month) return false;
      if (filter.rating === '5' && f.rating !== 5) return false;
      if (filter.rating === '4' && f.rating !== 4) return false;
      if (filter.rating === '3' && f.rating !== 3) return false;
      if (filter.rating === 'low' && (f.rating === 0 || f.rating > 2)) return false;
      if (filter.rating === 'unrated' && f.rating !== 0) return false;
      if (filter.special !== 'all') {
        if (filter.special === 'coming_of_age' && !f.isComingOfAge) return false;
        else if (filter.special === 'formal_cut' && !f.isFormalCut) return false;
        else if (filter.special.startsWith('wave-') && f.waveId !== filter.special) return false;
        else if (
          filter.special !== 'coming_of_age' &&
          filter.special !== 'formal_cut' &&
          !filter.special.startsWith('wave-') &&
          !f.tags.includes(filter.special) &&
          f.comingOfAgeType !== filter.special
        ) {
          return false;
        }
      }
      if (q) {
        const hay = `${f.title} ${f.altTitle} ${f.country} ${f.media} ${f.tags.join(' ')} ${f.comment}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (filter.sort === 'date_asc') return (a.date || '9999').localeCompare(b.date || '9999');
      if (filter.sort === 'rating_desc') return b.rating - a.rating || (b.date || '').localeCompare(a.date || '');
      if (filter.sort === 'comment_len') return b.commentLen - a.commentLen || b.rating - a.rating;
      return (b.date || '').localeCompare(a.date || '');
    });
    return list;
  }, [films, filter]);

  const activeChips = useMemo(() => {
    const chips: Array<{ key: keyof CatalogFilter; label: string }> = [];
    if (filter.q.trim()) chips.push({ key: 'q', label: `搜索: ${filter.q.trim()}` });
    if (filter.country !== 'all') chips.push({ key: 'country', label: `产区: ${filter.country}` });
    if (filter.media !== 'all') chips.push({ key: 'media', label: `媒介: ${filter.media}` });
    if (filter.year !== 'all') chips.push({ key: 'year', label: `年份: ${filter.year}` });
    if (filter.month !== 'all') chips.push({ key: 'month', label: `${filter.month}月` });
    if (filter.rating !== 'all') {
      const rMap: Record<string, string> = { '5': '5★ 珍藏', '4': '4★ 推荐', '3': '3★ 平实', low: '≤2★', unrated: '未评分' };
      chips.push({ key: 'rating', label: rMap[filter.rating] || filter.rating });
    }
    if (filter.special !== 'all') {
      let spLabel = filter.special;
      if (filter.special === 'coming_of_age') spLabel = '临界青春与成人礼';
      else if (filter.special === 'formal_cut') spLabel = '8.6% 形式审美切片';
      else if (filter.special.startsWith('wave-')) {
        const w = analytics.waves.find((x) => x.id === filter.special);
        spLabel = w ? `浪潮 ${w.no} · ${w.title}` : filter.special;
      }
      chips.push({ key: 'special', label: spLabel });
    }
    if (filter.onlyComments) chips.push({ key: 'onlyComments', label: '仅看有短评' });
    return chips;
  }, [filter, analytics.waves]);

  const displayed = filtered.slice(0, limit);

  // Group by YYYY-MM for timeline view
  const timelineGroups = useMemo(() => {
    const map = new Map<string, FilmRecord[]>();
    displayed.forEach((f) => {
      const key = f.date && f.date.length >= 7 ? f.date.slice(0, 7) : '未标注日期';
      const arr = map.get(key) || [];
      arr.push(f);
      map.set(key, arr);
    });
    return Array.from(map.entries());
  }, [displayed]);

  const patch = (partial: Partial<CatalogFilter>) => {
    setLimit(48);
    onChangeFilter({ ...filter, ...partial });
  };

  return (
    <div className="space-y-6 animate-enter">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="font-mono text-[11px] tracking-[0.2em] uppercase" style={{ color: 'var(--accent)' }}>
            COMPLETE REEL WALL · {films.length} TITLES
          </div>
          <h1 className="font-serif font-bold text-3xl sm:text-4xl mt-1" style={{ color: 'var(--ink)' }}>
            全部片库海报墙
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <span className="font-mono text-xs tabular-nums" style={{ color: 'var(--ink-muted)' }}>
            命中 <strong style={{ color: 'var(--accent)' }}>{filtered.length}</strong> 部
          </span>
          <div className="flex rounded-md border p-0.5" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-card)' }}>
            {[
              { id: 'grid' as CatalogLayout, Icon: LayoutGrid, label: '海报墙' },
              { id: 'list' as CatalogLayout, Icon: List, label: '列表' },
              { id: 'timeline' as CatalogLayout, Icon: Clock, label: '编年' },
            ].map(({ id, Icon, label }) => {
              const active = layout === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setLayout(id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs transition"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                    color: active ? 'var(--accent)' : 'var(--ink-muted)',
                  }}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Filter bar */}
      <div
        className="p-4 rounded-lg border space-y-3"
        style={{ backgroundColor: 'var(--bg-elev)', borderColor: 'var(--border)' }}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
          <div className="lg:col-span-4 relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--ink-muted)' }} />
            <input
              type="search"
              value={filter.q}
              onChange={(e) => patch({ q: e.target.value })}
              placeholder="搜片名、外文名、标签或短评原话…"
              className="w-full pl-8 pr-3 py-2 text-xs rounded-md border outline-none focus:ring-1 focus:ring-sky-400"
              style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--ink)' }}
            />
          </div>

          <select
            value={filter.country}
            onChange={(e) => patch({ country: e.target.value })}
            className="lg:col-span-2 px-2.5 py-2 text-xs rounded-md border outline-none"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--ink)' }}
          >
            <option value="all">全部产区 ({analytics.allCountries.length})</option>
            {analytics.allCountries.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            value={filter.media}
            onChange={(e) => patch({ media: e.target.value })}
            className="lg:col-span-2 px-2.5 py-2 text-xs rounded-md border outline-none"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--ink)' }}
          >
            <option value="all">全部媒介</option>
            {analytics.allMedia.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>

          <select
            value={filter.rating}
            onChange={(e) => patch({ rating: e.target.value })}
            className="lg:col-span-2 px-2.5 py-2 text-xs rounded-md border outline-none"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--ink)' }}
          >
            <option value="all">全部星级</option>
            <option value="5">5★ 珍藏</option>
            <option value="4">4★ 推荐</option>
            <option value="3">3★ 平实</option>
            <option value="low">≤ 2★ 欠佳</option>
            <option value="unrated">未评分留白</option>
          </select>

          <select
            value={filter.year}
            onChange={(e) => patch({ year: e.target.value })}
            className="lg:col-span-2 px-2.5 py-2 text-xs rounded-md border outline-none"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--ink)' }}
          >
            <option value="all">全部年份</option>
            {['2026', '2025', '2024', '2023', '2022'].map((y) => (
              <option key={y} value={y}>{y} 年</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={filter.special}
            onChange={(e) => patch({ special: e.target.value })}
            className="px-2.5 py-1.5 text-xs rounded-md border outline-none"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--ink)' }}
          >
            <option value="all">全部专题与浪潮</option>
            <option value="coming_of_age">★ 临界青春与成人礼 ({analytics.kpis.comingOfAgeCount})</option>
            <option value="formal_cut">★ 8.6% 形式审美切片 ({analytics.kpis.formalCutCount})</option>
            <optgroup label="专题标签">
              {allTags.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </optgroup>
            <optgroup label="十二次拉片浪潮">
              {analytics.waves.map((w) => (
                <option key={w.id} value={w.id}>浪潮 {w.no} · {w.title}</option>
              ))}
            </optgroup>
          </select>

          <select
            value={filter.sort}
            onChange={(e) => patch({ sort: e.target.value as CatalogSort })}
            className="px-2.5 py-1.5 text-xs rounded-md border outline-none"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)', color: 'var(--ink)' }}
          >
            <option value="date_desc">按标记日期（新→旧）</option>
            <option value="date_asc">按标记日期（旧→新）</option>
            <option value="rating_desc">按星级高低</option>
            <option value="comment_len">按短评字数</option>
          </select>

          <label
            className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-md border cursor-pointer select-none"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-card)', color: 'var(--ink-soft)' }}
          >
            <input
              type="checkbox"
              checked={filter.onlyComments}
              onChange={(e) => patch({ onlyComments: e.target.checked })}
              className="accent-sky-600"
            />
            仅看有短评
          </label>

          {activeChips.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setLimit(48);
                onResetFilter();
              }}
              className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-md border ml-auto transition hover:opacity-80"
              style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}
            >
              <RotateCcw className="w-3 h-3" /> 重置筛选
            </button>
          )}
        </div>

        {/* Active chips */}
        {activeChips.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {activeChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={() => {
                  const resetVal = chip.key === 'onlyComments' ? false : chip.key === 'q' ? '' : 'all';
                  patch({ [chip.key]: resetVal } as Partial<CatalogFilter>);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                {chip.label}
                <X className="w-3 h-3" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <div
          className="py-20 rounded-lg border text-center space-y-2"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elev)' }}
        >
          <p className="font-serif text-lg" style={{ color: 'var(--ink)' }}>没有找到符合条件的胶片记录</p>
          <button
            type="button"
            onClick={onResetFilter}
            className="text-xs font-mono underline"
            style={{ color: 'var(--accent)' }}
          >
            清空全部筛选条件
          </button>
        </div>
      ) : layout === 'grid' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {displayed.map((f) => (
            <PosterCard
              key={f.doubanId}
              film={f}
              isCollected={walletIds.includes(f.doubanId)}
              onSelect={onSelectFilm}
            />
          ))}
        </div>
      ) : layout === 'list' ? (
        <div className="divide-y rounded-lg border overflow-hidden" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-card)' }}>
          {displayed.map((f) => (
            <button
              key={f.doubanId}
              type="button"
              onClick={() => onSelectFilm(f)}
              className="w-full p-3.5 sm:p-4 text-left flex items-start gap-4 transition-colors hover:bg-sky-500/5"
              style={{ borderColor: 'var(--border)' }}
            >
              <div className="w-12 sm:w-14 shrink-0 aspect-[2/3] rounded overflow-hidden border" style={{ borderColor: 'var(--border)' }}>
                {f.hasPoster ? (
                  <img src={assetUrl(`posters/${f.doubanId}.webp`)} alt={f.title} loading="lazy" className="w-full h-full object-cover" />
                ) : (
                  <PosterFallback title={f.title} />
                )}
              </div>
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-baseline gap-2 min-w-0">
                    <span className="font-serif font-bold text-base truncate" style={{ color: 'var(--ink)' }}>
                      {f.title}
                    </span>
                    {f.altTitle && (
                      <span className="font-mono text-[11px] truncate hidden sm:inline" style={{ color: 'var(--ink-muted)' }}>
                        {f.altTitle}
                      </span>
                    )}
                  </div>
                  <span
                    className="font-mono text-xs font-semibold shrink-0"
                    style={{ color: f.rating === 5 ? 'var(--coral)' : f.rating >= 4 ? 'var(--accent)' : 'var(--ink-muted)' }}
                  >
                    {renderStars(f.rating)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono" style={{ color: 'var(--ink-muted)' }}>
                  <span className="tabular-nums">{f.date || '—'}</span>
                  <span>·</span>
                  <span>{f.country}</span>
                  <span>·</span>
                  <span>{f.media}</span>
                  {f.tags.slice(0, 2).map((t) => (
                    <span key={t} className="px-1.5 py-0.5 rounded" style={{ backgroundColor: 'var(--bg-chip)', color: 'var(--accent)' }}>
                      {t}
                    </span>
                  ))}
                </div>
                {f.hasComment && (
                  <p className="text-xs leading-relaxed line-clamp-2 pt-0.5" style={{ color: 'var(--ink-soft)' }}>
                    {f.comment}
                  </p>
                )}
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="space-y-8">
          {timelineGroups.map(([ym, group]) => (
            <div key={ym} className="space-y-3">
              <div className="flex items-center gap-3">
                <span className="font-mono text-sm font-semibold tabular-nums" style={{ color: 'var(--accent)' }}>
                  {ym}
                </span>
                <span className="flex-1 h-[1px]" style={{ backgroundColor: 'var(--border)' }} />
                <span className="font-mono text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                  {group.length} 部
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                {group.map((f) => (
                  <PosterCard key={f.doubanId} film={f} compact isCollected={walletIds.includes(f.doubanId)} onSelect={onSelectFilm} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Load more */}
      {filtered.length > limit && (
        <div className="pt-4 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => setLimit((n) => n + 48)}
            className="px-6 py-2.5 rounded-md border text-xs font-mono font-medium transition hover:opacity-85"
            style={{ borderColor: 'var(--accent)', color: 'var(--accent)', backgroundColor: 'var(--accent-soft)' }}
          >
            展开更多（剩余 {filtered.length - limit} 部）
          </button>
          <button
            type="button"
            onClick={() => setLimit(filtered.length)}
            className="px-4 py-2.5 rounded-md border text-xs font-mono transition"
            style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}
          >
            全部展开
          </button>
        </div>
      )}
    </div>
  );
}

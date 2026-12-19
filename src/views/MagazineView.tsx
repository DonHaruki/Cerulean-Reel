import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Sparkles, Check, Bookmark, Film, Layers } from 'lucide-react';
import type { AnalyticsData, CatalogFilter, FilmRecord, WatchlistItem } from '../types/cinema';
import { assetUrl } from '../hooks/useCinemaData';
import { PosterCard, PosterFallback } from '../components/PosterCard';

interface MagazineViewProps {
  films: FilmRecord[];
  watchlist: WatchlistItem[];
  analytics: AnalyticsData;
  walletIds: string[];
  watchedWatchlistIds: string[];
  onToggleWatchlistDone: (id: string) => void;
  onSelectFilm: (film: FilmRecord) => void;
  onOpenPicker: () => void;
  onExploreCatalog: (patch?: Partial<CatalogFilter>) => void;
  onOpenEssay: (essayId: string) => void;
  focusWatchlistNonce?: number;
}

type FeatureKey = 'coming' | 'waves' | 'optics' | 'tokusatsu' | 'watchlist';

const FEATURE_TABS: Array<{ key: FeatureKey; no: string; label: string; en: string }> = [
  { key: 'coming', no: '01', label: '临界青春与成人礼', en: 'COMING-OF-AGE' },
  { key: 'waves', no: '02', label: '十二次拉片浪潮', en: '12 RETROSPECTIVES' },
  { key: 'optics', no: '03', label: '铅黄与凝视迷宫', en: 'OPTICS & GIALLO' },
  { key: 'tokusatsu', no: '04', label: '光之轨迹与作者神坛', en: 'HEROES & AUTEURS' },
  { key: 'watchlist', no: '05', label: '待映排片室（23）', en: 'UPCOMING REELS' },
];

export function MagazineView({
  films,
  watchlist,
  analytics,
  walletIds,
  watchedWatchlistIds,
  onToggleWatchlistDone,
  onSelectFilm,
  onOpenPicker,
  onExploreCatalog,
  onOpenEssay,
  focusWatchlistNonce,
}: MagazineViewProps) {
  const [activeFeature, setActiveFeature] = useState<FeatureKey>(focusWatchlistNonce ? 'watchlist' : 'coming');
  const [selectedCoaType, setSelectedCoaType] = useState<string>('all');
  const [selectedMuseId, setSelectedMuseId] = useState<string>(analytics.muses[0]?.id || '');
  const [selectedWaveId, setSelectedWaveId] = useState<string>(analytics.waves[11]?.id || analytics.waves[0]?.id || '');
  const [selectedAuteurId, setSelectedAuteurId] = useState<string>(analytics.auteurs[0]?.id || '');
  const [watchlistUnit, setWatchlistUnit] = useState<string>('all');

  useEffect(() => {
    if (focusWatchlistNonce && focusWatchlistNonce > 0) {
      setActiveFeature('watchlist');
    }
  }, [focusWatchlistNonce]);

  const effectiveFeature: FeatureKey = activeFeature;

  // Curated hero reel: 2026 five-stars + classic favorites with posters
  const heroReel = useMemo(() => {
    const scored = films
      .filter((f) => f.rating === 5 && f.hasPoster)
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const fallback = films.filter((f) => f.rating === 5).slice(0, 14);
    return (scored.length >= 8 ? scored : fallback).slice(0, 14);
  }, [films]);

  const filmById = useMemo(() => {
    const m = new Map<string, FilmRecord>();
    films.forEach((f) => m.set(f.doubanId, f));
    return m;
  }, [films]);

  const coaFilms = useMemo(() => {
    const base = films.filter((f) => f.isComingOfAge);
    const filtered = selectedCoaType === 'all' ? base : base.filter((f) => f.comingOfAgeType === selectedCoaType);
    return filtered.sort((a, b) => b.rating - a.rating || (b.date || '').localeCompare(a.date || '')).slice(0, 12);
  }, [films, selectedCoaType]);

  const activeMuse = analytics.muses.find((m) => m.id === selectedMuseId) || analytics.muses[0];
  const museFilms = useMemo(
    () => (activeMuse ? activeMuse.filmIds.map((id) => filmById.get(id)).filter((x): x is FilmRecord => Boolean(x)) : []),
    [activeMuse, filmById]
  );

  const activeWave = analytics.waves.find((w) => w.id === selectedWaveId) || analytics.waves[0];
  const waveFilms = useMemo(
    () => (activeWave ? activeWave.filmIds.map((id) => filmById.get(id)).filter((x): x is FilmRecord => Boolean(x)).slice(0, 12) : []),
    [activeWave, filmById]
  );

  const opticsFilms = useMemo(
    () =>
      films
        .filter((f) => f.isFormalCut || f.tags.some((t) => t.includes('铅黄') || t.includes('希区柯克') || t.includes('黑色')))
        .sort((a, b) => (b.isFormalCut ? 1 : 0) - (a.isFormalCut ? 1 : 0) || b.rating - a.rating)
        .slice(0, 12),
    [films]
  );

  const activeAuteur = analytics.auteurs.find((a) => a.id === selectedAuteurId) || analytics.auteurs[0];
  const auteurFilms = useMemo(
    () => (activeAuteur ? activeAuteur.filmIds.map((id) => filmById.get(id)).filter((x): x is FilmRecord => Boolean(x)) : []),
    [activeAuteur, filmById]
  );

  const ultraFilms = useMemo(
    () =>
      analytics.tokusatsuCompare.ultraman.filmIds
        .map((id) => filmById.get(id))
        .filter((x): x is FilmRecord => Boolean(x))
        .slice(0, 6),
    [analytics, filmById]
  );

  const watchlistUnits = useMemo(() => {
    const s = new Set<string>();
    watchlist.forEach((w) => s.add(w.unit));
    return Array.from(s);
  }, [watchlist]);

  const filteredWatchlist = watchlistUnit === 'all' ? watchlist : watchlist.filter((w) => w.unit === watchlistUnit);

  return (
    <div className="space-y-14 sm:space-y-16 animate-enter">
      {/* 1. Ocean Side Editorial Masthead */}
      <section className="pt-4 sm:pt-8 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-8 space-y-4">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.22em] uppercase" style={{ color: 'var(--accent)' }}>
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--coral)' }} />
              <span>VOL. 2022–2026 · SHONAN ARCHIVE · {analytics.kpis.total} FILMS</span>
            </div>
            <h1 className="font-serif font-black text-4xl sm:text-6xl tracking-tight leading-[1.08]" style={{ color: 'var(--ink)' }}>
              潮蓝映志
              <span className="block font-display italic font-medium text-2xl sm:text-3xl mt-1.5 tracking-normal" style={{ color: 'var(--accent)' }}>
                Cerulean Reel — Ocean Side Private Cinema
              </span>
            </h1>
            <p className="max-w-2xl text-sm sm:text-base leading-7" style={{ color: 'var(--ink-soft)' }}>
              朱红听歌，潮蓝观影。把五年间 {analytics.kpis.total} 场银幕记忆摊开在晴空与海盐气息的纸面上——港岛黄金时代的回声、昭和海风里的特摄与青春、意式铅黄的未知光源，以及绕行世界影史后的本土归乡。
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onExploreCatalog()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md text-sm font-medium transition hover:opacity-92 shadow-sm"
                style={{ backgroundColor: 'var(--accent)', color: '#fff' }}
              >
                逛全部 {analytics.kpis.total} 部海报墙
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onOpenPicker}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md border text-sm font-medium transition"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg-card)',
                  color: 'var(--ink)',
                }}
              >
                <Sparkles className="w-4 h-4" style={{ color: 'var(--coral)' }} />
                今夜替我排片
              </button>
              <button
                type="button"
                onClick={() => onOpenEssay('coming-of-age')}
                className="px-3 py-2 text-xs font-mono underline underline-offset-4 transition hover:opacity-75"
                style={{ color: 'var(--ink-muted)' }}
              >
                直读五卷场刊 ↗
              </button>
            </div>
          </div>

          {/* Restrained 4-stat ledger */}
          <div className="lg:col-span-4 grid grid-cols-2 gap-3">
            {[
              { label: '馆藏影像', value: String(analytics.kpis.total), sub: `${analytics.kpis.countriesCount} 个产区`, tone: 'var(--accent)' },
              { label: '五星珍藏', value: String(analytics.kpis.fiveStar), sub: `均分 ${analytics.kpis.avgRating.toFixed(2)}★`, tone: 'var(--coral)' },
              { label: '公开短评', value: String(analytics.kpis.commentsCount), sub: `撰写率 ${analytics.kpis.commentRate}%`, tone: 'var(--seafoam)' },
              { label: '寒暑假窗', value: `${analytics.kpis.breakSeasonPct}%`, sub: `${analytics.kpis.activeDays} 个活跃日`, tone: 'var(--gold)' },
            ].map((s) => (
              <div
                key={s.label}
                className="p-3.5 rounded-md border"
                style={{ backgroundColor: 'var(--bg-elev)', borderColor: 'var(--border)' }}
              >
                <div className="font-mono text-2xl font-semibold tabular-nums" style={{ color: s.tone }}>
                  {s.value}
                </div>
                <div className="text-xs font-medium mt-0.5" style={{ color: 'var(--ink)' }}>
                  {s.label}
                </div>
                <div className="font-mono text-[10px] mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                  {s.sub}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 35mm Highlight Poster Strip */}
        <div className="space-y-2.5">
          <div className="sprocket-strip rounded-sm" aria-hidden="true" />
          <div className="flex items-center justify-between text-[11px] font-mono" style={{ color: 'var(--ink-muted)' }}>
            <span>NOW CURATING · 近期与历年五星精选放映带（横向滑动）</span>
            <button
              type="button"
              onClick={() => onExploreCatalog({ rating: '5' })}
              className="hover:underline"
              style={{ color: 'var(--accent)' }}
            >
              查看全部 {analytics.kpis.fiveStar} 部五星 →
            </button>
          </div>
          <div className="flex gap-3.5 overflow-x-auto pb-3 no-scrollbar snap-x">
            {heroReel.map((film) => (
              <div key={film.doubanId} className="w-36 sm:w-40 shrink-0 snap-start">
                <PosterCard
                  film={film}
                  compact
                  isCollected={walletIds.includes(film.doubanId)}
                  onSelect={onSelectFilm}
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="ocean-rule" />

      {/* 2. Curated Magazine Features (5 Interactive Specials) */}
      <section className="space-y-6" id="curated-features">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="font-mono text-[11px] tracking-[0.2em] uppercase" style={{ color: 'var(--accent)' }}>
              CURATED SPECIALS · 杂志策展特辑
            </div>
            <h2 className="font-serif font-bold text-2xl sm:text-3xl mt-1" style={{ color: 'var(--ink)' }}>
              五条观影暗线与今期排片单
            </h2>
          </div>
          <span className="font-mono text-xs" style={{ color: 'var(--ink-muted)' }}>
            全部条目源自真实 765 部元数据分类
          </span>
        </div>

        {/* Feature selector bar */}
        <div className="flex gap-2 overflow-x-auto pb-2 no-scrollbar">
          {FEATURE_TABS.map((t) => {
            const active = effectiveFeature === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveFeature(t.key)}
                className="shrink-0 px-4 py-2.5 rounded-md border text-left transition-all"
                style={{
                  borderColor: active ? 'var(--accent)' : 'var(--border)',
                  backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-card)',
                }}
              >
                <div className="font-mono text-[10px] tracking-widest" style={{ color: active ? 'var(--accent)' : 'var(--ink-muted)' }}>
                  {t.no} · {t.en}
                </div>
                <div className="font-serif font-semibold text-sm mt-0.5" style={{ color: active ? 'var(--ink)' : 'var(--ink-soft)' }}>
                  {t.label}
                </div>
              </button>
            );
          })}
        </div>

        {/* Feature 01: Coming-of-Age */}
        {effectiveFeature === 'coming' && (
          <div className="space-y-8 animate-enter">
            <div
              className="p-5 sm:p-7 rounded-lg border flex flex-col lg:flex-row lg:items-center justify-between gap-5"
              style={{ backgroundColor: 'var(--bg-elev)', borderColor: 'var(--border)' }}
            >
              <div className="space-y-2 max-w-2xl">
                <div className="font-mono text-[11px] uppercase tracking-widest" style={{ color: 'var(--seafoam)' }}>
                  FEATURE 01 · {analytics.kpis.comingOfAgeCount} FILMS
                </div>
                <h3 className="font-serif font-bold text-xl sm:text-2xl" style={{ color: 'var(--ink)' }}>
                  临界青春与成人礼：在尚未定型的缝隙里
                </h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                  从治愈童话、昭和偶像与特摄战斗，到东亚写实成长与时代伤痕。在全库五年评分收紧的趋势下，这组作品于 2026 年逆势回升至 3.95★。
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onOpenEssay('coming-of-age')}
                  className="px-4 py-2 rounded-md border text-xs font-medium"
                  style={{ borderColor: 'var(--border-strong)', color: 'var(--accent)', backgroundColor: 'var(--bg-card)' }}
                >
                  阅读卷一特稿 →
                </button>
                <button
                  type="button"
                  onClick={() => onExploreCatalog({ special: 'coming_of_age' })}
                  className="px-4 py-2 rounded-md text-xs font-medium"
                  style={{ backgroundColor: 'var(--accent)', color: '#fff' }}
                >
                  筛出全部 {analytics.kpis.comingOfAgeCount} 部
                </button>
              </div>
            </div>

            {/* 6 Aesthetic Sub-types Filter Pills */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedCoaType('all')}
                className="px-3 py-1.5 rounded-full text-xs border transition"
                style={{
                  borderColor: selectedCoaType === 'all' ? 'var(--accent)' : 'var(--border)',
                  backgroundColor: selectedCoaType === 'all' ? 'var(--accent)' : 'var(--bg-card)',
                  color: selectedCoaType === 'all' ? '#fff' : 'var(--ink-soft)',
                }}
              >
                全部切面（{analytics.kpis.comingOfAgeCount}）
              </button>
              {analytics.comingOfAgeTypes.map((ct) => {
                const active = selectedCoaType === ct.type;
                return (
                  <button
                    key={ct.type}
                    type="button"
                    onClick={() => setSelectedCoaType(ct.type)}
                    className="px-3 py-1.5 rounded-full text-xs border transition"
                    style={{
                      borderColor: active ? 'var(--accent)' : 'var(--border)',
                      backgroundColor: active ? 'var(--accent)' : 'var(--bg-card)',
                      color: active ? '#fff' : 'var(--ink-soft)',
                    }}
                  >
                    {ct.type} · {ct.count}（{ct.avg}★）
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
              {coaFilms.map((f) => (
                <PosterCard
                  key={f.doubanId}
                  film={f}
                  isCollected={walletIds.includes(f.doubanId)}
                  onSelect={onSelectFilm}
                />
              ))}
            </div>

            {/* 10 Screen Muses Constellation */}
            <div className="pt-4 space-y-4">
              <div className="flex items-end justify-between">
                <div>
                  <div className="font-mono text-[10px] tracking-[0.2em] uppercase" style={{ color: 'var(--ink-muted)' }}>
                    SCREEN CONSTELLATION
                  </div>
                  <h4 className="font-serif font-bold text-lg sm:text-xl mt-0.5" style={{ color: 'var(--ink)' }}>
                    十大银幕面孔志
                  </h4>
                </div>
                <span className="font-mono text-[11px]" style={{ color: 'var(--ink-muted)' }}>点击切换追踪片目</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {analytics.muses.map((m) => {
                  const active = m.id === activeMuse?.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSelectedMuseId(m.id)}
                      className="px-3 py-1.5 rounded-md border text-xs transition"
                      style={{
                        borderColor: active ? 'var(--seafoam)' : 'var(--border)',
                        backgroundColor: active ? 'rgba(13,148,136,0.12)' : 'var(--bg-card)',
                        color: active ? 'var(--seafoam)' : 'var(--ink-soft)',
                      }}
                    >
                      {m.name} <span className="font-mono opacity-70">{m.count}</span>
                    </button>
                  );
                })}
              </div>
              {activeMuse && (
                <div
                  className="p-4 sm:p-5 rounded-lg border space-y-4"
                  style={{ backgroundColor: 'var(--bg-elev)', borderColor: 'var(--border)' }}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <span className="font-serif font-bold text-lg" style={{ color: 'var(--ink)' }}>{activeMuse.name}</span>
                      <span className="font-mono text-xs ml-2" style={{ color: 'var(--ink-muted)' }}>{activeMuse.en} · {activeMuse.era}</span>
                      <p className="text-xs mt-1" style={{ color: 'var(--ink-soft)' }}>{activeMuse.note}</p>
                    </div>
                    <div className="font-mono text-xs px-3 py-1 rounded-full shrink-0" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}>
                      收录 {activeMuse.count} 部 · 均分 {activeMuse.avg.toFixed(2)}★
                    </div>
                  </div>
                  <div className="flex gap-3 overflow-x-auto pb-1 no-scrollbar">
                    {museFilms.map((mf) => (
                      <div key={mf.doubanId} className="w-28 sm:w-32 shrink-0">
                        <PosterCard film={mf} compact isCollected={walletIds.includes(mf.doubanId)} onSelect={onSelectFilm} />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Feature 02: 12 Retrospective Waves */}
        {effectiveFeature === 'waves' && (
          <div className="space-y-6 animate-enter">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {analytics.waves.map((w) => {
                const active = w.id === activeWave?.id;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setSelectedWaveId(w.id)}
                    className="p-4 rounded-md border text-left transition-all"
                    style={{
                      borderColor: active ? w.accent : 'var(--border)',
                      backgroundColor: active ? 'var(--bg-card)' : 'var(--bg-elev)',
                      borderLeft: `3px solid ${w.accent}`,
                      boxShadow: active ? 'var(--shadow-hover)' : 'none',
                    }}
                  >
                    <div className="flex items-center justify-between font-mono text-[10px]" style={{ color: w.accent }}>
                      <span>WAVE {w.no} · {w.period}</span>
                      <span>{w.count} 部 · {w.avg}★</span>
                    </div>
                    <div className="font-serif font-bold text-sm mt-1.5" style={{ color: 'var(--ink)' }}>
                      {w.title}
                    </div>
                    <p className="text-xs mt-1 line-clamp-2" style={{ color: 'var(--ink-muted)' }}>
                      {w.summary}
                    </p>
                  </button>
                );
              })}
            </div>

            {activeWave && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs" style={{ color: activeWave.accent }}>
                      WAVE {activeWave.no} · {activeWave.period}
                    </span>
                    <h3 className="font-serif font-bold text-xl mt-0.5" style={{ color: 'var(--ink)' }}>
                      {activeWave.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => onExploreCatalog({ special: activeWave.id })}
                    className="text-xs font-medium px-3.5 py-1.5 rounded-md border shrink-0"
                    style={{ borderColor: activeWave.accent, color: activeWave.accent }}
                  >
                    在片库展开本期全部 {activeWave.count} 部 →
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
                  {waveFilms.map((f) => (
                    <PosterCard key={f.doubanId} film={f} isCollected={walletIds.includes(f.doubanId)} onSelect={onSelectFilm} />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Feature 03: Optics & Giallo */}
        {effectiveFeature === 'optics' && (
          <div className="space-y-6 animate-enter">
            <div
              className="p-5 sm:p-7 rounded-lg border flex flex-col lg:flex-row lg:items-center justify-between gap-5"
              style={{ backgroundColor: 'var(--bg-elev)', borderColor: 'var(--border)' }}
            >
              <div className="space-y-2 max-w-2xl">
                <div className="font-mono text-[11px] uppercase tracking-widest" style={{ color: 'var(--coral)' }}>
                  FEATURE 03 · {analytics.kpis.formalCutCount} FORMAL CUTS ({analytics.kpis.formalCutPct}%)
                </div>
                <h3 className="font-serif font-bold text-xl sm:text-2xl" style={{ color: 'var(--ink)' }}>
                  铅黄光影、希区柯克与凝视迷宫
                </h3>
                <p className="text-sm leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                  在 {analytics.kpis.commentsCount} 条短评中，有 {analytics.kpis.formalCutCount} 次（{analytics.kpis.formalCutPct}%）跨过情节与共情，直指构图、柔光、剪辑、声景与审美距离。
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onOpenEssay('giallo-noir')}
                  className="px-4 py-2 rounded-md border text-xs font-medium"
                  style={{ borderColor: 'var(--coral)', color: 'var(--coral)', backgroundColor: 'var(--coral-soft)' }}
                >
                  阅读卷二光学长文 →
                </button>
                <button
                  type="button"
                  onClick={() => onExploreCatalog({ special: 'formal_cut' })}
                  className="px-4 py-2 rounded-md text-xs font-medium"
                  style={{ backgroundColor: 'var(--accent)', color: '#fff' }}
                >
                  筛出全部形式切片
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
              {opticsFilms.map((f) => (
                <PosterCard key={f.doubanId} film={f} isCollected={walletIds.includes(f.doubanId)} onSelect={onSelectFilm} />
              ))}
            </div>
          </div>
        )}

        {/* Feature 04: Tokusatsu & Auteurs */}
        {effectiveFeature === 'tokusatsu' && (
          <div className="space-y-8 animate-enter">
            {/* Ultraman vs Godzilla contrast */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-5 rounded-lg border space-y-3" style={{ backgroundColor: 'var(--bg-elev)', borderColor: 'var(--border)' }}>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs uppercase tracking-widest" style={{ color: 'var(--accent)' }}>
                    ULTRAMAN · {analytics.tokusatsuCompare.ultraman.count} 部
                  </span>
                  <span className="font-mono text-lg font-bold" style={{ color: 'var(--coral)' }}>
                    {analytics.tokusatsuCompare.ultraman.avg.toFixed(2)}★
                  </span>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                  {analytics.tokusatsuCompare.ultraman.fiveCount} 部五星殿堂。爱的不是单纯怪兽奇观，而是特摄外衣包裹下的人文理想、希望与羁绊。
                </p>
                <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                  {ultraFilms.map((uf) => (
                    <div key={uf.doubanId} className="w-24 shrink-0">
                      <PosterCard film={uf} compact onSelect={onSelectFilm} />
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-5 rounded-lg border flex flex-col justify-between space-y-3" style={{ backgroundColor: 'var(--bg-elev)', borderColor: 'var(--border)' }}>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs uppercase tracking-widest" style={{ color: 'var(--ink-muted)' }}>
                      GODZILLA · {analytics.tokusatsuCompare.godzilla.count} 部
                    </span>
                    <span className="font-mono text-lg font-bold" style={{ color: 'var(--ink-soft)' }}>
                      {analytics.tokusatsuCompare.godzilla.avg.toFixed(2)}★
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                    同为日本特摄，评分足足低出近一颗星（{analytics.tokusatsuCompare.godzilla.fiveCount} 部五星）。清晰标出审美底线：对缺乏反思视角与工具化叙事的保持清醒距离。
                  </p>
                </div>
                <div className="flex items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => onExploreCatalog({ special: '奥特曼特摄' })}
                    className="px-3 py-1.5 rounded text-xs border"
                    style={{ borderColor: 'var(--accent)', color: 'var(--accent)' }}
                  >
                    看奥特曼片单
                  </button>
                  <button
                    type="button"
                    onClick={() => onExploreCatalog({ special: '哥斯拉特摄' })}
                    className="px-3 py-1.5 rounded text-xs border"
                    style={{ borderColor: 'var(--border)', color: 'var(--ink-soft)' }}
                  >
                    看哥斯拉片单
                  </button>
                </div>
              </div>
            </div>

            {/* Auteurs */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-serif font-bold text-xl flex items-center gap-2" style={{ color: 'var(--ink)' }}>
                  <Layers className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                  高频作者神坛
                </h4>
              </div>
              <div className="flex flex-wrap gap-2">
                {analytics.auteurs.map((a) => {
                  const active = a.id === activeAuteur?.id;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => setSelectedAuteurId(a.id)}
                      className="px-3.5 py-1.5 rounded-full border text-xs transition"
                      style={{
                        borderColor: active ? 'var(--accent)' : 'var(--border)',
                        backgroundColor: active ? 'var(--accent)' : 'var(--bg-card)',
                        color: active ? '#fff' : 'var(--ink-soft)',
                      }}
                    >
                      {a.name} · {a.avg.toFixed(2)}★
                    </button>
                  );
                })}
              </div>
              {activeAuteur && (
                <div className="p-5 rounded-lg border space-y-4" style={{ backgroundColor: 'var(--bg-elev)', borderColor: 'var(--border)' }}>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <span className="font-serif font-bold text-lg" style={{ color: 'var(--ink)' }}>{activeAuteur.name}</span>
                      <span className="font-mono text-xs ml-2" style={{ color: 'var(--ink-muted)' }}>{activeAuteur.en}</span>
                      <p className="text-xs mt-1" style={{ color: 'var(--ink-soft)' }}>{activeAuteur.note}</p>
                    </div>
                    <span className="font-mono text-xs px-3 py-1 rounded-full" style={{ backgroundColor: 'var(--coral-soft)', color: 'var(--coral)' }}>
                      {activeAuteur.count} 部 · {activeAuteur.fiveCount} 五星
                    </span>
                  </div>
                  <div className="flex gap-3 overflow-x-auto pb-1 no-scrollbar">
                    {auteurFilms.map((af) => (
                      <div key={af.doubanId} className="w-28 sm:w-32 shrink-0">
                        <PosterCard film={af} compact isCollected={walletIds.includes(af.doubanId)} onSelect={onSelectFilm} />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Feature 05: 23-Film Zero-Duplicate Watchlist */}
        {effectiveFeature === 'watchlist' && (
          <div className="space-y-6 animate-enter">
            <div
              className="p-5 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              style={{ backgroundColor: 'var(--bg-elev)', borderColor: 'var(--border)' }}
            >
              <div>
                <div className="font-mono text-[11px] uppercase tracking-widest" style={{ color: 'var(--coral)' }}>
                  UPCOMING REELS · 0% DUPLICATE WITH {analytics.kpis.total} WATCHED
                </div>
                <h3 className="font-serif font-bold text-xl mt-0.5" style={{ color: 'var(--ink)' }}>
                  定制待映排片室（{watchlist.length} 部）
                </h3>
              </div>
              <div className="font-mono text-xs px-3 py-1.5 rounded-full" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}>
                本地已标记看过 {watchedWatchlistIds.length} / {watchlist.length}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setWatchlistUnit('all')}
                className="px-3 py-1.5 rounded-full text-xs border transition"
                style={{
                  borderColor: watchlistUnit === 'all' ? 'var(--accent)' : 'var(--border)',
                  backgroundColor: watchlistUnit === 'all' ? 'var(--accent)' : 'var(--bg-card)',
                  color: watchlistUnit === 'all' ? '#fff' : 'var(--ink-soft)',
                }}
              >
                全部单元
              </button>
              {watchlistUnits.map((u) => {
                const active = watchlistUnit === u;
                return (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setWatchlistUnit(u)}
                    className="px-3 py-1.5 rounded-full text-xs border transition"
                    style={{
                      borderColor: active ? 'var(--accent)' : 'var(--border)',
                      backgroundColor: active ? 'var(--accent)' : 'var(--bg-card)',
                      color: active ? '#fff' : 'var(--ink-soft)',
                    }}
                  >
                    {u}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredWatchlist.map((w) => {
                const done = watchedWatchlistIds.includes(w.id);
                return (
                  <article
                    key={w.id}
                    className="p-4 rounded-lg border flex gap-4 transition-all"
                    style={{
                      backgroundColor: 'var(--bg-card)',
                      borderColor: done ? 'var(--seafoam)' : 'var(--border)',
                      opacity: done ? 0.72 : 1,
                    }}
                  >
                    <div className="w-20 sm:w-24 shrink-0 aspect-[2/3] rounded overflow-hidden border" style={{ borderColor: 'var(--border)' }}>
                      {w.hasPoster ? (
                        <img
                          src={assetUrl(`posters/${w.id}.webp`)}
                          alt={w.title}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <PosterFallback title={w.title} altTitle={w.originalTitle} subtitle={String(w.year || '')} country={w.country} />
                      )}
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h4 className={`font-serif font-bold text-base ${done ? 'line-through' : ''}`} style={{ color: 'var(--ink)' }}>
                            《{w.title}》
                          </h4>
                          <button
                            type="button"
                            onClick={() => onToggleWatchlistDone(w.id)}
                            className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-mono border transition"
                            style={{
                              borderColor: done ? 'var(--seafoam)' : 'var(--border)',
                              backgroundColor: done ? 'rgba(13,148,136,0.14)' : 'transparent',
                              color: done ? 'var(--seafoam)' : 'var(--ink-muted)',
                            }}
                          >
                            {done ? <Check className="w-3 h-3" /> : <Bookmark className="w-3 h-3" />}
                            {done ? '已看' : '待看'}
                          </button>
                        </div>
                        <div className="font-mono text-[11px] mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                          {w.originalTitle ? `${w.originalTitle} · ` : ''}{w.year || '—'} · {w.country} · {w.director}
                        </div>
                        <p className="text-xs leading-relaxed mt-2" style={{ color: 'var(--ink-soft)' }}>
                          {w.reason}
                        </p>
                      </div>
                      <div className="font-mono text-[10px]" style={{ color: 'var(--accent)' }}>
                        {w.unit}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </section>

      <div className="ocean-rule" />

      {/* 3. Editorial Reading Desk Preview */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 space-y-3">
          <div className="font-mono text-[11px] tracking-[0.2em] uppercase" style={{ color: 'var(--accent)' }}>
            PROGRAM NOTES · 五卷场刊
          </div>
          <h2 className="font-serif font-bold text-2xl sm:text-3xl leading-tight" style={{ color: 'var(--ink)' }}>
            电影之外的文字留痕
          </h2>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
            收录两篇亲笔旧稿与三篇专题梳理，正文中所有《片名》皆可直接弹出复古潮蓝票根与档案卡。
          </p>
          <button
            type="button"
            onClick={() => onOpenEssay('coming-of-age')}
            className="inline-flex items-center gap-1.5 text-sm font-medium"
            style={{ color: 'var(--accent)' }}
          >
            进入场刊阅览室 <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {[
            { id: 'coming-of-age', vol: '卷一', title: '临界青春与成人礼', desc: '152 部影像里的凝视、反抗与成长代价', accent: '#0284C7' },
            { id: 'giallo-noir', vol: '卷二', title: '光影暴政与柔光政治', desc: '铅黄电影、希区柯克与黑色电影装置拆解', accent: '#D94E4E' },
            { id: 'five-years', vol: '卷三', title: '五年七百六十五场', desc: '从港岛狂潮、东亚物哀到本土归乡', accent: '#0D9488' },
            { id: 'movie-and-me', vol: '卷四', title: '电影之于我', desc: '2022-09 原创随笔 · 启蒙期的三重视角', accent: '#2563EB' },
          ].map((e) => (
            <button
              key={e.id}
              type="button"
              onClick={() => onOpenEssay(e.id)}
              className="poster-card p-5 rounded-lg text-left space-y-2"
              style={{ borderTop: `3px solid ${e.accent}` }}
            >
              <div className="flex items-center justify-between font-mono text-[10px]" style={{ color: e.accent }}>
                <span>{e.vol}</span>
                <Film className="w-3.5 h-3.5 opacity-65" />
              </div>
              <div className="font-serif font-bold text-lg" style={{ color: 'var(--ink)' }}>
                {e.title}
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                {e.desc}
              </p>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

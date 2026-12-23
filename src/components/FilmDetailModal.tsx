import { useEffect, useMemo, useState } from 'react';
import { X, Ticket, ExternalLink, Copy, Check, Film, Calendar, Globe, Tag } from 'lucide-react';
import type { Essay, FilmRecord, WaveItem } from '../types/cinema';
import { useDialogFocus } from '../hooks/useDialogFocus';
import { adjacentFilms } from '../utils/catalogFilms';
import { essaysReferencingFilm } from '../utils/essayFilmRefs';
import { assetUrl } from '../hooks/useCinemaData';
import { PosterFallback, renderStars } from './PosterCard';

interface FilmDetailModalProps {
  film: FilmRecord | null;
  allFilms: FilmRecord[];
  waves: WaveItem[];
  essays: Essay[];
  navigationFilms: FilmRecord[];
  navigationLabel: string;
  onNavigateFilm: (film: FilmRecord, mode: 'card' | 'ticket') => void;
  onOpenEssay: (id: string) => void;
  isCollected: boolean;
  onToggleWallet: (id: string) => void;
  onClose: () => void;
  onSelectFilm: (film: FilmRecord) => void;
  onFilterByTag: (tag: string) => void;
  initialMode?: 'card' | 'ticket';
}

export function FilmDetailModal({
  film,
  allFilms,
  waves,
  essays,
  navigationFilms,
  navigationLabel,
  onNavigateFilm,
  onOpenEssay,
  isCollected,
  onToggleWallet,
  onClose,
  onSelectFilm,
  onFilterByTag,
  initialMode = 'card',
}: FilmDetailModalProps) {
  const [mode, setMode] = useState<'card' | 'ticket'>(initialMode);
  const [copied, setCopied] = useState(false);
  const [tearAnim, setTearAnim] = useState(false);
  const [imgErr, setImgErr] = useState(false);

  useEffect(() => {
    setMode(initialMode);
    setImgErr(false);
    setCopied(false);
    setTearAnim(false);
  }, [film?.doubanId, initialMode]);

  const dialogRef = useDialogFocus<HTMLDivElement>(Boolean(film), onClose);
  useEffect(() => {
    const panel = dialogRef.current;
    if (film && panel && !panel.contains(document.activeElement)) panel.focus({ preventScroll: true });
    panel?.querySelector<HTMLElement>('[data-film-scroll]')?.scrollTo({ top: 0, behavior: 'auto' });
  }, [film?.doubanId, mode, dialogRef]);
  const referencedEssays = useMemo(() => film ? essaysReferencingFilm(essays, allFilms, film.doubanId) : [], [essays, allFilms, film]);

  if (!film) return null;

  const neighbors = adjacentFilms(navigationFilms, film.doubanId);
  const previous = neighbors.previous;
  const next = neighbors.next;
  const wave = film.waveId ? waves.find((w) => w.id === film.waveId) : undefined;
  const related = allFilms
    .filter((f) => {
      if (f.doubanId === film.doubanId) return false;
      if (film.tags.length && f.tags.some((t) => film.tags.includes(t))) return true;
      if (film.isComingOfAge && f.comingOfAgeType && f.comingOfAgeType === film.comingOfAgeType) return true;
      return f.country === film.country && f.year === film.year;
    })
    .slice(0, 4);

  const handleTear = () => {
    setTearAnim(false);
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      window.requestAnimationFrame(() => setTearAnim(true));
    }
    onToggleWallet(film.doubanId);
  };

  const handleCopyLink = async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}#film/${film.doubanId}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* ignore */
    }
  };

  const hallLabel = film.isComingOfAge
    ? 'HALL A · 临界青春厅'
    : film.isFormalCut
    ? 'HALL D · 形式光学室'
    : film.country === '中国香港'
    ? 'HALL B · 港岛光影厅'
    : film.tags.some((t) => t.includes('铅黄') || t.includes('奥特曼') || t.includes('黑色'))
    ? 'HALL C · 类型专题厅'
    : 'MAIN HALL · 映志总厅';

  const navigationStrip = neighbors.index >= 0 && (
    <nav
      aria-label="相邻影片"
      className="flex items-center justify-between gap-2 border-b px-4 py-2.5 text-xs"
      style={{ borderColor: mode === 'ticket' ? '#cbd5e1' : 'var(--border)', color: mode === 'ticket' ? '#475569' : 'var(--ink-muted)', backgroundColor: mode === 'ticket' ? 'var(--ticket-stub)' : 'var(--bg-soft)' }}
    >
      <button type="button" disabled={!previous} onClick={() => previous && onNavigateFilm(previous, mode)}
        className="shrink-0 rounded px-2 py-1 disabled:opacity-40" style={{ color: mode === 'ticket' ? '#0369a1' : 'var(--accent)' }}>
        ← 上一部
      </button>
      <span className="text-center font-mono min-w-0" aria-live="polite">
        {navigationLabel} · {neighbors.index + 1}/{navigationFilms.length}
        <span className="sr-only">《{film.title}》</span>
      </span>
      <button type="button" disabled={!next} onClick={() => next && onNavigateFilm(next, mode)}
        className="shrink-0 rounded px-2 py-1 disabled:opacity-40" style={{ color: mode === 'ticket' ? '#0369a1' : 'var(--accent)' }}>
        下一部 →
      </button>
    </nav>
  );

  const essayIndex = referencedEssays.length > 0 && (
    <section className="pt-4 border-t space-y-2" style={{ borderColor: mode === 'ticket' ? '#cbd5e1' : 'var(--border)' }}>
      <div className="font-mono text-[11px] uppercase tracking-widest" style={{ color: mode === 'ticket' ? '#475569' : 'var(--ink-muted)' }}>
        PROGRAM BOOKLET · 曾在哪卷场刊提及
      </div>
      <div className="flex flex-wrap gap-2">
        {referencedEssays.map((essay) => (
          <button type="button" key={essay.id}
            onClick={() => onOpenEssay(essay.id)}
            className="text-left rounded-md border px-2.5 py-1.5 text-xs hover:underline"
            style={{ borderColor: mode === 'ticket' ? '#cbd5e1' : 'var(--border)', color: mode === 'ticket' ? '#0369a1' : 'var(--accent)', backgroundColor: mode === 'ticket' ? 'var(--ticket-stub)' : 'var(--bg-soft)' }}>
            {essay.volume} · {essay.title} →
          </button>
        ))}
      </div>
    </section>
  );

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.defaultPrevented || e.nativeEvent.isComposing || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
        const target = e.target;
        if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select, [role="slider"], [role="combobox"]'))) return;
        const neighbor = e.key === 'ArrowLeft' ? previous : e.key === 'ArrowRight' ? next : undefined;
        if (neighbor) {
          e.preventDefault();
          onNavigateFilm(neighbor, mode);
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#071625]/60 backdrop-blur-sm animate-enter"
      role="dialog"
      aria-modal="true"
      aria-label={`《${film.title}》档案`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {mode === 'ticket' ? (
        /* Retro Cerulean Ticket Stub Mode */
        <div data-film-scroll className={`ticket-shell w-full max-w-md max-h-[90vh] overflow-y-auto ${tearAnim ? 'ticket-torn' : ''}`}>
          <div className="px-6 pt-5 pb-4 flex items-start justify-between gap-3" style={{ backgroundColor: '#0C4A6E', color: '#F0F9FF' }}>
            <div>
              <div className="font-mono text-[10px] tracking-[0.2em] uppercase text-sky-200">
                CERULEAN REEL · ADMIT ONE
              </div>
              <div className="font-mono text-xs text-sky-100/80 mt-0.5">
                {film.code} · ID {film.doubanId}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMode('card')}
                className="px-2 py-1 text-[10px] font-mono rounded border border-sky-200/35 text-sky-100 hover:bg-white/10"
              >
                切回档案卡
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-7 h-7 flex items-center justify-center rounded border border-sky-200/30 hover:bg-white/10"
                aria-label="关闭"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {navigationStrip}
          <div className="px-6 py-5 space-y-4">
            <div className="flex gap-4">
              <div className="w-20 shrink-0 aspect-[2/3] rounded overflow-hidden border border-sky-900/15 shadow-sm">
                {film.hasPoster && !imgErr ? (
                  <img
                    src={assetUrl(`posters/${film.doubanId}.webp`)}
                    alt={film.title}
                    onError={() => setImgErr(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <PosterFallback title={film.title} country={film.country} />
                )}
              </div>
              <div className="min-w-0 flex-1 flex flex-col justify-center">
                <h3 className="font-serif font-bold text-xl leading-snug text-[#0F2436]">{film.title}</h3>
                {film.altTitle && (
                  <p className="font-mono text-[11px] text-slate-500 mt-1 break-words">{film.altTitle}</p>
                )}
                <div className="mt-2 font-mono text-xs font-semibold" style={{ color: '#D94E4E' }}>
                  {renderStars(film.rating)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 py-2.5 border-y border-sky-900/15 font-mono text-[11px]">
              <div>
                <div className="text-[9px] uppercase text-slate-500">DATE</div>
                <div className="font-semibold text-[#0F2436] mt-0.5 tabular-nums">{film.date || '—'}</div>
              </div>
              <div>
                <div className="text-[9px] uppercase text-slate-500">REGION</div>
                <div className="font-semibold text-[#0F2436] mt-0.5">{film.country || '—'}</div>
              </div>
              <div>
                <div className="text-[9px] uppercase text-slate-500">HALL</div>
                <div className="font-semibold text-[#0284C7] mt-0.5 truncate">{hallLabel.split(' · ')[1]}</div>
              </div>
            </div>

            <div>
              <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500 mb-1.5">
                SCREENING NOTE · 纸面短评
              </div>
              <p className="text-sm leading-relaxed text-[#1E3A50] max-h-40 overflow-y-auto pr-1">
                {film.comment || '（本次观影未留存公开短评，仅记录日期与星级刻度。）'}
              </p>
            </div>
            {essayIndex}
          </div>

          <div className="ticket-perforation px-6 py-4 flex items-center justify-between gap-2" style={{ backgroundColor: 'var(--ticket-stub)' }}>
            <button
              type="button"
              onClick={handleTear}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded transition hover:opacity-90"
              style={{
                backgroundColor: isCollected ? '#0284C7' : '#D94E4E',
                color: '#FFFFFF',
              }}
            >
              <Ticket className="w-3.5 h-3.5" />
              {isCollected ? '已存票夹（点击移出）' : '撕下票根存票夹'}
            </button>
            <div className="flex items-center gap-3 text-xs font-mono text-slate-600">
              <button type="button" onClick={handleCopyLink} className="inline-flex items-center gap-1 hover:text-[#0284C7]">
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? '已复制' : '深链'}
              </button>
              {film.doubanUrl && (
                <a href={film.doubanUrl} target="_blank" rel="noopener noreferrer" className="underline hover:text-[#0284C7]">
                  豆瓣 ↗
                </a>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Editorial Archive Card Mode */
        <div
          data-film-scroll
          className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-lg border shadow-2xl"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--border-strong)',
          }}
        >
          {/* Top toolbar */}
          <div
            className="sticky top-0 z-10 px-5 py-3 border-b flex items-center justify-between gap-3 backdrop-blur-md"
            style={{ backgroundColor: 'var(--glass-header)', borderColor: 'var(--border)' }}
          >
            <div className="flex items-center gap-2 font-mono text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              <span>{film.code}</span>
              <span>·</span>
              <span>{hallLabel}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMode('ticket')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded border transition-colors"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent)',
                }}
              >
                <Ticket className="w-3.5 h-3.5" />
                票根视图
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded hover:opacity-70"
                style={{ color: 'var(--ink-soft)' }}
                aria-label="关闭"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {navigationStrip}
          <div className="p-5 sm:p-7 space-y-6">
            <div className="flex flex-col sm:flex-row gap-6">
              {/* Poster */}
              <div className="w-40 sm:w-48 mx-auto sm:mx-0 shrink-0 aspect-[2/3] rounded-md overflow-hidden border shadow-md" style={{ borderColor: 'var(--border)' }}>
                {film.hasPoster && !imgErr ? (
                  <img
                    src={assetUrl(`posters/${film.doubanId}.webp`)}
                    alt={film.title}
                    onError={() => setImgErr(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <PosterFallback
                    title={film.title}
                    altTitle={film.altTitle}
                    subtitle={film.year}
                    country={film.country}
                    accent={film.posterAccent}
                    rating={film.rating}
                  />
                )}
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0 space-y-4">
                <div>
                  <h2 className="font-serif font-bold text-2xl sm:text-3xl leading-tight" style={{ color: 'var(--ink)' }}>
                    {film.title}
                  </h2>
                  {film.altTitle && (
                    <p className="font-mono text-xs mt-1.5" style={{ color: 'var(--ink-muted)' }}>
                      {film.altTitle}
                    </p>
                  )}
                </div>

                {/* Rating & Meta chips */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className="px-2.5 py-1 rounded font-mono font-semibold"
                    style={{
                      backgroundColor: film.rating === 5 ? 'var(--coral-soft)' : 'var(--accent-soft)',
                      color: film.rating === 5 ? 'var(--coral)' : 'var(--accent)',
                    }}
                  >
                    {renderStars(film.rating)} {film.rating > 0 ? `(${film.rating}/5)` : ''}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded" style={{ backgroundColor: 'var(--bg-chip)', color: 'var(--ink-soft)' }}>
                    <Calendar className="w-3 h-3" /> {film.date || '无日期记录'}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded" style={{ backgroundColor: 'var(--bg-chip)', color: 'var(--ink-soft)' }}>
                    <Globe className="w-3 h-3" /> {film.country || '—'}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded" style={{ backgroundColor: 'var(--bg-chip)', color: 'var(--ink-soft)' }}>
                    <Film className="w-3 h-3" /> {film.media || '电影'}
                  </span>
                </div>

                {/* Tags & Wave */}
                <div className="flex flex-wrap gap-1.5">
                  {film.tags.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => {
                        onFilterByTag(tag);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] transition hover:opacity-80"
                      style={{ borderColor: 'var(--border-strong)', color: 'var(--accent)' }}
                    >
                      <Tag className="w-2.5 h-2.5" /> {tag}
                    </button>
                  ))}
                  {film.isComingOfAge && (
                    <button
                      type="button"
                      onClick={() => {
                        onFilterByTag('coming_of_age');
                      }}
                      className="px-2 py-0.5 rounded-full text-[11px] border"
                      style={{ borderColor: 'rgba(13,148,136,0.35)', color: 'var(--seafoam)' }}
                    >
                      临界青春 · {film.comingOfAgeType}
                    </button>
                  )}
                  {film.isFormalCut && (
                    <button
                      type="button"
                      onClick={() => {
                        onFilterByTag('formal_cut');
                      }}
                      className="px-2 py-0.5 rounded-full text-[11px] border"
                      style={{ borderColor: 'rgba(201,138,28,0.4)', color: 'var(--gold)' }}
                    >
                      8.6% 形式审美切片
                    </button>
                  )}
                  {wave && (
                    <span className="px-2 py-0.5 rounded-full text-[11px]" style={{ backgroundColor: 'var(--bg-soft)', color: 'var(--ink-muted)' }}>
                      浪潮 {wave.no} · {wave.title}
                    </span>
                  )}
                </div>

                {/* Review box */}
                <div
                  className="p-4 rounded-md border"
                  style={{ backgroundColor: 'var(--bg-soft)', borderColor: 'var(--border)' }}
                >
                  <div className="font-mono text-[10px] tracking-widest uppercase mb-2" style={{ color: 'var(--ink-muted)' }}>
                    ARCHIVED NOTE · 观影随记
                  </div>
                  <p className="text-sm leading-7" style={{ color: film.hasComment ? 'var(--ink)' : 'var(--ink-muted)' }}>
                    {film.comment || '本次观影未留存公开短评，仅保留日期与星级刻度。'}
                  </p>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleTear}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md transition hover:opacity-90"
                    style={{
                      backgroundColor: isCollected ? 'var(--accent)' : 'var(--coral)',
                      color: '#fff',
                    }}
                  >
                    <Ticket className="w-3.5 h-3.5" />
                    {isCollected ? '已存入票夹（点击移出）' : '撕下票根存票夹'}
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-md border transition"
                    style={{ borderColor: 'var(--border)', color: 'var(--ink-soft)' }}
                  >
                    {copied ? <Check className="w-3.5 h-3.5" style={{ color: 'var(--seafoam)' }} /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? '已复制分享链接' : '复制深链'}
                  </button>
                  {film.doubanUrl && (
                    <a
                      href={film.doubanUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-2 text-xs rounded-md border transition"
                      style={{ borderColor: 'var(--border)', color: 'var(--ink-soft)' }}
                    >
                      豆瓣条目 <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            </div>

            {essayIndex}

            {/* Related Films */}
            {related.length > 0 && (
              <div className="pt-4 border-t space-y-3" style={{ borderColor: 'var(--border)' }}>
                <div className="font-mono text-[11px] uppercase tracking-widest" style={{ color: 'var(--ink-muted)' }}>
                  RELATED REELS · 同频映目
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {related.map((rf) => (
                    <button
                      key={rf.doubanId}
                      type="button"
                      onClick={() => onSelectFilm(rf)}
                      className="text-left group"
                    >
                      <div className="aspect-[2/3] rounded overflow-hidden border mb-1.5" style={{ borderColor: 'var(--border)' }}>
                        {rf.hasPoster ? (
                          <img
                            src={assetUrl(`posters/${rf.doubanId}.webp`)}
                            alt={rf.title}
                            loading="lazy"
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                        ) : (
                          <PosterFallback title={rf.title} country={rf.country} rating={rf.rating} />
                        )}
                      </div>
                      <div className="font-serif text-xs font-medium truncate group-hover:underline" style={{ color: 'var(--ink)' }}>
                        {rf.title}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

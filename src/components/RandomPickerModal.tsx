import { useEffect, useRef, useState } from 'react';
import { X, Sparkles, Ticket } from 'lucide-react';
import type { FilmRecord, WatchlistItem } from '../types/cinema';
import { useDialogFocus } from '../hooks/useDialogFocus';

interface RandomPickerModalProps {
  open: boolean;
  onClose: () => void;
  films: FilmRecord[];
  watchlist: WatchlistItem[];
  onPickFilm: (film: FilmRecord) => void;
  onJumpWatchlist: () => void;
}

type PoolKey = 'five' | 'coa' | 'formal' | 'all_commented' | 'watchlist';

const POOLS: Array<{ key: PoolKey; label: string; desc: string }> = [
  { key: 'five', label: '五星珍藏', desc: '190 部打动过心灵的馆藏高光' },
  { key: 'coa', label: '临界青春', desc: '152 部成长与成人礼影像' },
  { key: 'formal', label: '形式切片', desc: '45 部光影、构图与声景笔记' },
  { key: 'all_commented', label: '全部短评片', desc: '随机重温一部当年留话的电影' },
  { key: 'watchlist', label: '23 部待映', desc: '从零重复定制片单里挑一部今夜新片' },
];

export function RandomPickerModal({
  open,
  onClose,
  films,
  watchlist,
  onPickFilm,
  onJumpWatchlist,
}: RandomPickerModalProps) {
  const [pool, setPool] = useState<PoolKey>('five');
  const [rolling, setRolling] = useState(false);
  const [pickedWatch, setPickedWatch] = useState<WatchlistItem | null>(null);

  const dialogRef = useDialogFocus<HTMLDivElement>(open, onClose);
  const drawTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!open) setRolling(false);
    return () => {
      if (drawTimer.current !== undefined) window.clearTimeout(drawTimer.current);
      drawTimer.current = undefined;
    };
  }, [open]);

  if (!open) return null;

  const handleDraw = () => {
    setPickedWatch(null);
    const draw = () => {
      drawTimer.current = undefined;
      setRolling(false);
      if (pool === 'watchlist') {
        if (!watchlist.length) return;
        const item = watchlist[Math.floor(Math.random() * watchlist.length)];
        setPickedWatch(item);
        return;
      }
      let candidates = films;
      if (pool === 'five') candidates = films.filter((f) => f.rating === 5);
      else if (pool === 'coa') candidates = films.filter((f) => f.isComingOfAge);
      else if (pool === 'formal') candidates = films.filter((f) => f.isFormalCut);
      else if (pool === 'all_commented') candidates = films.filter((f) => f.hasComment);
      if (!candidates.length) candidates = films;
      const chosen = candidates[Math.floor(Math.random() * candidates.length)];
      if (!chosen) return;
      onClose();
      onPickFilm(chosen);
    };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      draw();
    } else {
      setRolling(true);
      drawTimer.current = window.setTimeout(draw, 620);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#071625]/58 backdrop-blur-sm animate-enter"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="random-picker-title"
        tabIndex={-1}
        className="w-full max-w-md max-h-[90vh] rounded-lg border overflow-y-auto shadow-2xl"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-strong)' }}
      >
        <div
          className="px-5 py-4 border-b flex items-center justify-between"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-soft)' }}
        >
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <span id="random-picker-title" className="font-serif font-bold text-base" style={{ color: 'var(--ink)' }}>
              今夜替我排片
            </span>
          </div>
          <button type="button" onClick={onClose} aria-label="关闭随机排片" className="p-1 rounded hover:opacity-70" style={{ color: 'var(--ink-soft)' }}>
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
            选择一个放映池，为今晚随机抽取一张潮蓝票根。
          </p>

          <div className="space-y-2">
            {POOLS.map((item) => {
              const active = pool === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={active}
                  disabled={rolling}
                  onClick={() => {
                    setPool(item.key);
                    setPickedWatch(null);
                  }}
                  className="w-full text-left px-3.5 py-2.5 rounded-md border transition-all flex items-center justify-between"
                  style={{
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                    backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                  }}
                >
                  <div>
                    <div className="text-sm font-medium" style={{ color: active ? 'var(--accent)' : 'var(--ink)' }}>
                      {item.label}
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                      {item.desc}
                    </div>
                  </div>
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: active ? 'var(--accent)' : 'var(--border)' }}
                  />
                </button>
              );
            })}
          </div>

          {pickedWatch && (
            <div
              className="p-4 rounded-md border space-y-2 animate-enter"
              style={{ borderColor: 'var(--coral)', backgroundColor: 'var(--coral-soft)' }}
            >
              <div className="font-mono text-[10px] tracking-widest uppercase" style={{ color: 'var(--coral)' }}>
                TONIGHT&apos;S PICK · 待映新片
              </div>
              <div className="font-serif font-bold text-lg" style={{ color: 'var(--ink)' }}>
                《{pickedWatch.title}》
              </div>
              <div className="font-mono text-[11px]" style={{ color: 'var(--ink-soft)' }}>
                {pickedWatch.year} · {pickedWatch.country} · {pickedWatch.director}
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
                {pickedWatch.reason}
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onJumpWatchlist();
                }}
                className="text-xs font-medium underline"
                style={{ color: 'var(--accent)' }}
              >
                前往待映排片室查看全部 23 部 →
              </button>
            </div>
          )}

          <button
            type="button"
            disabled={rolling}
            aria-busy={rolling}
            onClick={handleDraw}
            className={`w-full py-2.5 rounded-md text-sm font-medium flex items-center justify-center gap-2 transition ${
              rolling ? 'animate-shuffle opacity-90' : 'hover:opacity-92'
            }`}
            style={{ backgroundColor: 'var(--accent)', color: '#fff' }}
          >
            <Ticket className="w-4 h-4" />
            {rolling ? '正在检票出票……' : '随机抽出一张票根'}
          </button>
        </div>
      </div>
    </div>
  );
}

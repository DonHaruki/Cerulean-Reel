import { useState } from 'react';
import { Download, X, Trash2, Ticket } from 'lucide-react';
import type { FilmRecord } from '../types/cinema';
import { assetUrl } from '../hooks/useCinemaData';
import { PosterFallback, renderStars } from './PosterCard';
import { useDialogFocus } from '../hooks/useDialogFocus';
import { downloadWalletMarkdown } from '../utils/walletExport';

interface WalletDrawerProps {
  open: boolean;
  onClose: () => void;
  walletIds: string[];
  films: FilmRecord[];
  onSelectFilm: (film: FilmRecord) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
}

export function WalletDrawer({
  open,
  onClose,
  walletIds,
  films,
  onSelectFilm,
  onRemove,
  onClear,
}: WalletDrawerProps) {
  const [exportError, setExportError] = useState(false);
  const dialogRef = useDialogFocus<HTMLElement>(open, onClose);
  if (!open) return null;

  const collected = walletIds
    .map((id) => films.find((f) => f.doubanId === id))
    .filter((x): x is FilmRecord => Boolean(x));

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#071625]/45 backdrop-blur-sm animate-enter"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="wallet-drawer-title"
        tabIndex={-1}
        className="w-full max-w-sm h-full border-l shadow-2xl flex flex-col"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-strong)' }}
      >
        <div
          className="px-5 py-4 border-b flex items-center justify-between"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-soft)' }}
        >
          <div className="flex items-center gap-2">
            <Ticket className="w-4 h-4" style={{ color: 'var(--coral)' }} />
            <span id="wallet-drawer-title" className="font-serif font-bold text-base" style={{ color: 'var(--ink)' }}>
              已撕票夹（{collected.length}）
            </span>
          </div>
          <div className="flex items-center gap-2">
            {collected.length > 0 && (
              <button
                type="button"
                onClick={onClear}
                className="text-[11px] font-mono px-2 py-1 rounded border hover:opacity-80"
                style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}
              >
                清空
              </button>
            )}
            <button type="button" onClick={onClose} aria-label="关闭票夹" className="p-1 hover:opacity-70" style={{ color: 'var(--ink-soft)' }}>
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {collected.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <Ticket className="w-8 h-8 mx-auto opacity-30" style={{ color: 'var(--accent)' }} />
              <p className="text-xs font-mono leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                票夹暂时是空的。
                <br />
                点击任意海报或「今夜排片」，即可撕下潮蓝票根收藏。
              </p>
            </div>
          ) : (
            collected.map((film) => (
              <div
                key={film.doubanId}
                className="p-2.5 rounded-md border flex items-center gap-3 group"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-soft)' }}
              >
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSelectFilm(film);
                  }}
                  className="w-12 shrink-0 aspect-[2/3] rounded overflow-hidden border"
                  style={{ borderColor: 'var(--border)' }}
                >
                  {film.hasPoster ? (
                    <img src={assetUrl(`posters/${film.doubanId}.webp`)} alt={film.title} className="w-full h-full object-cover" />
                  ) : (
                    <PosterFallback title={film.title} />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSelectFilm(film);
                  }}
                  className="flex-1 min-w-0 text-left"
                >
                  <div className="font-serif font-semibold text-sm truncate" style={{ color: 'var(--ink)' }}>
                    {film.title}
                  </div>
                  <div className="font-mono text-[11px] mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                    {film.date} · {film.country}
                  </div>
                  <div className="font-mono text-[11px] mt-0.5" style={{ color: film.rating === 5 ? 'var(--coral)' : 'var(--accent)' }}>
                    {renderStars(film.rating)}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onRemove(film.doubanId)}
                  className="p-1.5 rounded opacity-50 hover:opacity-100"
                  style={{ color: 'var(--coral)' }}
                  title="移出票夹"
                  aria-label={`将《${film.title}》移出票夹`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>

        {collected.length > 0 && (
          <div
            className="px-5 py-4 border-t"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-soft)' }}
          >
            <button
              type="button"
              onClick={() => {
                setExportError(false);
                try {
                  downloadWalletMarkdown(collected);
                } catch {
                  setExportError(true);
                }
              }}
              className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-md border font-mono text-xs hover:opacity-80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{ borderColor: 'var(--accent)', color: 'var(--accent)', outlineColor: 'var(--accent)' }}
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              导出片单 · Markdown
            </button>
            {exportError && (
              <p role="alert" className="mt-2 text-xs" style={{ color: 'var(--coral)' }}>
                暂时无法发起下载，请在支持本地文件下载的浏览器中重试。
              </p>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}

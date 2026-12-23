import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, Film, BookOpen, Bookmark, X } from 'lucide-react';
import type { Essay, FilmRecord, WatchlistItem } from '../types/cinema';
import { useDialogFocus } from '../hooks/useDialogFocus';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  films: FilmRecord[];
  watchlist: WatchlistItem[];
  essays: Essay[];
  onSelectFilm: (film: FilmRecord) => void;
  onSelectEssay: (essayId: string) => void;
  onJumpWatchlist: () => void;
}

type SearchResult =
  | { kind: 'film'; id: string; title: string; meta: string; film: FilmRecord }
  | { kind: 'essay'; id: string; title: string; meta: string; essayId: string }
  | { kind: 'watch'; id: string; title: string; meta: string };

export function CommandPalette({
  open,
  onClose,
  films,
  watchlist,
  essays,
  onSelectFilm,
  onSelectEssay,
  onJumpWatchlist,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useDialogFocus<HTMLDivElement>(open, onClose, inputRef);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIdx(0);
    }
  }, [open]);

  const results = useMemo<SearchResult[]>(() => {
    const q = query.trim().toLowerCase();
    const out: SearchResult[] = [];

    if (!q) {
      essays.forEach((e) =>
        out.push({ kind: 'essay', id: `e-${e.id}`, title: `${e.volume} · ${e.title}`, meta: e.subtitle, essayId: e.id })
      );
      films
        .filter((f) => f.rating === 5 && f.hasComment)
        .slice(0, 6)
        .forEach((f) =>
          out.push({ kind: 'film', id: `f-${f.doubanId}`, title: f.title, meta: `${f.date} · ${f.country} · 5★`, film: f })
        );
      return out;
    }

    essays.forEach((e) => {
      const text = e.blocks.map((b) => b.text).join(' ');
      if (e.title.toLowerCase().includes(q) || text.toLowerCase().includes(q)) {
        out.push({ kind: 'essay', id: `e-${e.id}`, title: `${e.volume} · ${e.title}`, meta: '命中场刊全文', essayId: e.id });
      }
    });

    watchlist.forEach((w) => {
      if (`${w.title} ${w.originalTitle} ${w.director} ${w.reason}`.toLowerCase().includes(q)) {
        out.push({ kind: 'watch', id: `w-${w.id}`, title: `待映 · ${w.title}`, meta: `${w.year} · ${w.country} · ${w.director}` });
      }
    });

    films.forEach((f) => {
      if (out.length >= 24) return;
      const hay = `${f.title} ${f.altTitle} ${f.country} ${f.media} ${f.tags.join(' ')} ${f.comment}`.toLowerCase();
      if (hay.includes(q)) {
        out.push({
          kind: 'film',
          id: `f-${f.doubanId}`,
          title: f.title,
          meta: `${f.date || f.year} · ${f.country} · ${f.rating > 0 ? `${f.rating}★` : '未评'}`,
          film: f,
        });
      }
    });

    return out;
  }, [query, films, watchlist, essays]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  if (!open) return null;

  const activate = (item: SearchResult) => {
    onClose();
    if (item.kind === 'film') onSelectFilm(item.film);
    else if (item.kind === 'essay') onSelectEssay(item.essayId);
    else onJumpWatchlist();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 bg-[#071625]/55 backdrop-blur-sm animate-enter"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="全馆检索"
        tabIndex={-1}
        className="w-full max-w-xl rounded-lg border overflow-hidden shadow-2xl"
        style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-strong)' }}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b" style={{ borderColor: 'var(--border)' }}>
          <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
          <input
            ref={inputRef}
            type="text"
            aria-label="检索馆藏及场刊"
            aria-describedby="command-palette-help"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIdx((i) => Math.min(i + 1, Math.max(0, results.length - 1)));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIdx((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && results[activeIdx]) {
                e.preventDefault();
                activate(results[activeIdx]);
              }
            }}
            placeholder="搜片名、产区、专题标签、短评关键词或场刊全文…"
            className="flex-1 bg-transparent text-sm outline-none"
            style={{ color: 'var(--ink)' }}
          />
          <button type="button" onClick={onClose} aria-label="关闭检索" className="p-1 opacity-60 hover:opacity-100" style={{ color: 'var(--ink-soft)' }}>
            <X className="w-4 h-4" />
          </button>
        </div>

        <span className="sr-only" aria-live="polite">{results[activeIdx]?.title || '未选中条目'}</span>
        <div className="max-h-[55vh] overflow-y-auto p-2">
          {results.length === 0 ? (
            <div className="py-10 text-center text-xs font-mono" style={{ color: 'var(--ink-muted)' }}>
              未检索到匹配条目，换个关键词试试。
            </div>
          ) : (
            results.map((item, idx) => {
              const active = idx === activeIdx;
              const Icon = item.kind === 'film' ? Film : item.kind === 'essay' ? BookOpen : Bookmark;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => activate(item)}
                  className="w-full text-left px-3 py-2.5 rounded-md flex items-center gap-3 transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                  }}
                >
                  <Icon
                    className="w-4 h-4 shrink-0"
                    style={{
                      color:
                        item.kind === 'essay'
                          ? 'var(--seafoam)'
                          : item.kind === 'watch'
                          ? 'var(--coral)'
                          : 'var(--accent)',
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium truncate" style={{ color: 'var(--ink)' }}>
                      {item.title}
                    </div>
                    <div className="text-[11px] font-mono truncate" style={{ color: 'var(--ink-muted)' }}>
                      {item.meta}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div
          className="px-4 py-2 border-t flex items-center justify-between text-[10px] font-mono"
          style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)', backgroundColor: 'var(--bg-soft)' }}
        >
          <span id="command-palette-help">↑ ↓ 选择 · Enter 打开 · Esc 关闭</span>
          <span aria-live="polite">命中 {results.length} 条</span>
        </div>
      </div>
    </div>
  );
}

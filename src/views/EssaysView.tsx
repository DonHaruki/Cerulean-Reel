import { useMemo } from 'react';
import { BookOpen, Clock } from 'lucide-react';
import type { Essay, FilmRecord } from '../types/cinema';
import { PosterCard } from '../components/PosterCard';

interface EssaysViewProps {
  essays: Essay[];
  activeEssayId: string;
  onSelectEssay: (id: string) => void;
  films: FilmRecord[];
  walletIds: string[];
  onSelectFilm: (film: FilmRecord) => void;
}

function matchFilmByTitle(films: FilmRecord[], rawTitle: string): FilmRecord | undefined {
  const clean = rawTitle.trim();
  if (!clean || clean.length < 2) return undefined;
  const exact = films.find((f) => f.title === clean);
  if (exact) return exact;
  return films.find((f) => f.title.includes(clean) || (f.altTitle && f.altTitle.includes(clean)));
}

export function EssaysView({
  essays,
  activeEssayId,
  onSelectEssay,
  films,
  walletIds,
  onSelectFilm,
}: EssaysViewProps) {
  const activeEssay = essays.find((e) => e.id === activeEssayId) || essays[0];

  const referencedFilms = useMemo(() => {
    if (!activeEssay) return [];
    const seen = new Set<string>();
    const out: FilmRecord[] = [];
    const fullText = activeEssay.blocks.map((b) => b.text).join('\n');
    const matches = fullText.matchAll(/《([^》]+)》/g);
    for (const m of matches) {
      const hit = matchFilmByTitle(films, m[1]);
      if (hit && !seen.has(hit.doubanId)) {
        seen.add(hit.doubanId);
        out.push(hit);
      }
    }
    return out;
  }, [activeEssay, films]);

  const renderLinkedText = (text: string) => {
    const parts: Array<string | { title: string; film: FilmRecord }> = [];
    let last = 0;
    const rx = /《([^》]+)》/g;
    let m: RegExpExecArray | null;
    while ((m = rx.exec(text)) !== null) {
      if (m.index > last) parts.push(text.slice(last, m.index));
      const hit = matchFilmByTitle(films, m[1]);
      if (hit) {
        parts.push({ title: m[1], film: hit });
      } else {
        parts.push(m[0]);
      }
      last = m.index + m[0].length;
    }
    if (last < text.length) parts.push(text.slice(last));

    return parts.map((p, idx) => {
      if (typeof p === 'string') return <span key={idx}>{p}</span>;
      return (
        <button
          key={idx}
          type="button"
          onClick={() => onSelectFilm(p.film)}
          className="essay-film-ref"
          title={`点击查看《${p.film.title}》档案与票根`}
        >
          《{p.title}》
        </button>
      );
    });
  };

  if (!activeEssay) return null;

  return (
    <div className="space-y-8 animate-enter">
      {/* Header */}
      <div className="space-y-2">
        <div className="font-mono text-[11px] tracking-[0.2em] uppercase" style={{ color: 'var(--accent)' }}>
          PROGRAM BOOKLET · 场刊阅览室
        </div>
        <h1 className="font-serif font-bold text-3xl sm:text-4xl" style={{ color: 'var(--ink)' }}>
          五卷影评与观影手记
        </h1>
        <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>
          正文中带有潮蓝虚线的《片名》，均可点击直出该片的复古潮蓝票根与纸面随记。
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Sidebar volume index */}
        <aside className="lg:col-span-4 space-y-2 lg:sticky lg:top-24">
          {essays.map((e) => {
            const active = e.id === activeEssay.id;
            return (
              <button
                key={e.id}
                type="button"
                onClick={() => onSelectEssay(e.id)}
                className="w-full text-left p-4 rounded-lg border transition-all"
                style={{
                  borderColor: active ? e.accent : 'var(--border)',
                  backgroundColor: active ? 'var(--bg-card)' : 'var(--bg-elev)',
                  borderLeft: `3px solid ${active ? e.accent : 'transparent'}`,
                  boxShadow: active ? 'var(--shadow-card)' : 'none',
                }}
              >
                <div className="flex items-center justify-between font-mono text-[10px]" style={{ color: active ? e.accent : 'var(--ink-muted)' }}>
                  <span>{e.volume}</span>
                  <span>{e.date}</span>
                </div>
                <div className="font-serif font-bold text-sm mt-1 leading-snug" style={{ color: 'var(--ink)' }}>
                  {e.title}
                </div>
                <div className="font-mono text-[10px] mt-1" style={{ color: 'var(--ink-muted)' }}>
                  {e.subtitle}
                </div>
              </button>
            );
          })}
        </aside>

        {/* Main reading article */}
        <div className="lg:col-span-8 space-y-8">
          <article
            className="p-6 sm:p-10 rounded-lg border space-y-6"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)', boxShadow: 'var(--shadow-card)' }}
          >
            <header className="pb-6 border-b space-y-3" style={{ borderColor: 'var(--border)' }}>
              <div className="font-mono text-[11px] tracking-[0.2em] uppercase" style={{ color: activeEssay.accent }}>
                {activeEssay.volume} · {activeEssay.subtitle}
              </div>
              <h2 className="font-serif font-black text-2xl sm:text-3xl leading-snug" style={{ color: 'var(--ink)' }}>
                {activeEssay.title}
              </h2>
              <div className="flex flex-wrap items-center gap-4 text-xs font-mono" style={{ color: 'var(--ink-muted)' }}>
                <span className="inline-flex items-center gap-1">
                  <BookOpen className="w-3.5 h-3.5" /> {activeEssay.author}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> 阅读约 {activeEssay.readTime}
                </span>
                <span>提及馆藏 {referencedFilms.length} 部</span>
              </div>
            </header>

            <div className="space-y-5 text-[15px] sm:text-base leading-[1.95] font-serif" style={{ color: 'var(--ink)' }}>
              {activeEssay.blocks.map((block, idx) => {
                if (block.type === 'h2') {
                  return (
                    <h3
                      key={idx}
                      className="font-serif font-bold text-xl pt-4 pb-1"
                      style={{ color: 'var(--ink)' }}
                    >
                      {block.text}
                    </h3>
                  );
                }
                if (block.type === 'h3') {
                  return (
                    <h4 key={idx} className="font-serif font-semibold text-lg pt-2" style={{ color: 'var(--ink)' }}>
                      {block.text}
                    </h4>
                  );
                }
                if (block.type === 'quote') {
                  return (
                    <blockquote
                      key={idx}
                      className="pl-4 py-3 pr-4 rounded-r-md border-l-2 text-sm sm:text-[15px] italic leading-relaxed"
                      style={{
                        borderColor: activeEssay.accent,
                        backgroundColor: 'var(--bg-soft)',
                        color: 'var(--ink-soft)',
                      }}
                    >
                      {renderLinkedText(block.text)}
                    </blockquote>
                  );
                }
                return (
                  <p key={idx} className="text-justify">
                    {renderLinkedText(block.text)}
                  </p>
                );
              })}
            </div>
          </article>

          {/* Referenced films strip */}
          {referencedFilms.length > 0 && (
            <div className="space-y-3">
              <div className="font-mono text-[11px] uppercase tracking-widest" style={{ color: 'var(--ink-muted)' }}>
                INDEXED IN THIS ISSUE · 本文提及片目胶片带（{referencedFilms.length}）
              </div>
              <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar">
                {referencedFilms.map((rf) => (
                  <div key={rf.doubanId} className="w-28 sm:w-32 shrink-0">
                    <PosterCard film={rf} compact isCollected={walletIds.includes(rf.doubanId)} onSelect={onSelectFilm} />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

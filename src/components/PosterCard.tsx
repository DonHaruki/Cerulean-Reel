import { useState } from 'react';
import { Ticket, MessageSquareText } from 'lucide-react';
import type { FilmRecord } from '../types/cinema';
import { assetUrl } from '../hooks/useCinemaData';

interface PosterCardProps {
  film: FilmRecord;
  onSelect: (film: FilmRecord) => void;
  isCollected?: boolean;
  compact?: boolean;
}

const COUNTRY_ACCENT: Record<string, string> = {
  日本: '#0284C7',
  美国: '#1D4ED8',
  中国香港: '#D94E4E',
  中国大陆: '#B45309',
  法国: '#0F766E',
  韩国: '#0891B2',
  中国台湾: '#0D9488',
  意大利: '#BE123C',
  英国: '#4338CA',
};

export function renderStars(r: number): string {
  if (!r || r <= 0) return '未评';
  return '★'.repeat(r) + '☆'.repeat(5 - r);
}

export function PosterFallback({
  title,
  altTitle,
  subtitle,
  country,
  accent,
  rating,
}: {
  title: string;
  altTitle?: string;
  subtitle?: string;
  country?: string;
  accent?: string;
  rating?: number;
}) {
  const tone = accent || COUNTRY_ACCENT[country || ''] || '#0284C7';
  return (
    <div
      className="w-full h-full flex flex-col justify-between p-3.5 relative overflow-hidden"
      style={{
        background: `linear-gradient(155deg, #f3f9fd 0%, #e4f1fa 60%, #dcebf7 100%)`,
        color: '#0F2436',
      }}
    >
      {/* decorative color band */}
      <div className="absolute top-0 left-0 right-0 h-1.5" style={{ backgroundColor: tone }} />
      <div
        className="absolute -right-6 -bottom-8 w-28 h-28 rounded-full opacity-15 pointer-events-none"
        style={{ backgroundColor: tone }}
      />
      <div className="flex items-center justify-between text-[9px] font-mono tracking-widest uppercase text-slate-500 pt-1">
        <span>{country || 'ARCHIVE'}</span>
        <span>35MM</span>
      </div>
      <div className="my-auto py-2">
        <div className="font-serif font-bold text-sm sm:text-[15px] leading-snug line-clamp-3 text-[#0F2436]">
          {title}
        </div>
        {altTitle && (
          <div className="font-mono text-[10px] leading-snug mt-1.5 line-clamp-2 text-slate-500">
            {altTitle}
          </div>
        )}
      </div>
      <div className="flex items-center justify-between border-t border-sky-900/10 pt-2 text-[10px] font-mono text-slate-500">
        <span>{subtitle || 'CERULEAN'}</span>
        {rating !== undefined && rating > 0 && (
          <span className="font-semibold" style={{ color: rating === 5 ? '#D94E4E' : tone }}>
            {rating}★
          </span>
        )}
      </div>
    </div>
  );
}

export function PosterCard({ film, onSelect, isCollected = false, compact = false }: PosterCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = film.hasPoster && !imgFailed;

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => onSelect(film)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(film);
        }
      }}
      className="poster-card rounded-md overflow-hidden cursor-pointer group flex flex-col focus:outline-none focus:ring-2 focus:ring-sky-400"
    >
      {/* 2:3 Poster Frame */}
      <div className="relative aspect-[2/3] w-full overflow-hidden" style={{ backgroundColor: 'var(--bg-soft)' }}>
        {showImage ? (
          <img
            src={assetUrl(`posters/${film.doubanId}.webp`)}
            alt={film.title}
            loading="lazy"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
          />
        ) : (
          <PosterFallback
            title={film.title}
            altTitle={film.altTitle}
            subtitle={film.year || '—'}
            country={film.country}
            accent={film.posterAccent}
            rating={film.rating}
          />
        )}

        {/* Five-star delicate coral seal */}
        {film.rating === 5 && (
          <span
            className="absolute top-2 left-2 px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold tracking-wide shadow-sm"
            style={{ backgroundColor: 'rgba(217, 78, 78, 0.92)', color: '#fff' }}
          >
            5★
          </span>
        )}

        {/* Collected ticket badge */}
        {isCollected && (
          <span
            className="absolute top-2 right-2 p-1 rounded shadow-sm"
            style={{ backgroundColor: 'rgba(2, 132, 199, 0.9)', color: '#fff' }}
            title="已存入票夹"
          >
            <Ticket className="w-3 h-3" />
          </span>
        )}

        {/* Hover comment whisper overlay */}
        {!compact && film.hasComment && (
          <div className="absolute inset-x-0 bottom-0 p-3 pt-10 bg-gradient-to-t from-[#081a2b]/92 via-[#081a2b]/70 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none">
            <p className="text-[11px] leading-relaxed text-sky-50 line-clamp-3">
              “{film.comment}”
            </p>
          </div>
        )}
      </div>

      {/* Caption Meta */}
      <div className={compact ? 'p-2.5 space-y-1' : 'p-3 space-y-1.5 flex-1 flex flex-col justify-between'}>
        <div>
          <h3
            className={`font-serif font-semibold leading-snug line-clamp-1 ${compact ? 'text-xs' : 'text-sm'}`}
            style={{ color: 'var(--ink)' }}
          >
            {film.title}
          </h3>
          {!compact && (
            <div className="flex items-center gap-1.5 text-[11px] mt-0.5 truncate" style={{ color: 'var(--ink-muted)' }}>
              <span>{film.country || '—'}</span>
              <span>·</span>
              <span className="font-mono tabular-nums">{film.date || film.year || '—'}</span>
            </div>
          )}
        </div>
        <div className="flex items-center justify-between pt-1 text-[11px] font-mono">
          <span
            style={{
              color:
                film.rating === 5
                  ? 'var(--coral)'
                  : film.rating >= 4
                  ? 'var(--accent)'
                  : 'var(--ink-muted)',
            }}
          >
            {film.rating > 0 ? renderStars(film.rating) : '留白'}
          </span>
          {!compact && film.hasComment && (
            <MessageSquareText className="w-3 h-3 opacity-60" style={{ color: 'var(--ink-muted)' }} />
          )}
        </div>
      </div>
    </article>
  );
}

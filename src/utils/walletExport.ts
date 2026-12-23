import type { FilmRecord } from '../types/cinema';

type ExportFilm = Pick<FilmRecord, 'title' | 'altTitle' | 'country' | 'media'>;

// Keep each record on one line and treat catalogue text as literal Markdown.
function cleanText(value: string): string {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

function escapeMarkdown(value: string): string {
  return cleanText(value).replace(/[\\`*_{}\[\]()#+\-.!|&<>~:]/g, '\\$&');
}

/** Export only the explicitly listed public catalogue fields, in ticket order. */
export function buildWalletMarkdown(films: readonly ExportFilm[]): string {
  const lines = ['# 潮蓝映志 · 票夹片单', '', `共 ${films.length} 部影片`, ''];
  films.forEach((film, index) => {
    const title = cleanText(film.title) || '未命名影片';
    const altTitle = cleanText(film.altTitle);
    const details = [altTitle !== title ? altTitle : '', film.country, film.media]
      .map(escapeMarkdown)
      .filter(Boolean);
    const suffix = details.length ? `（${details.join(' · ')}）` : '';
    lines.push(`${index + 1}. **${escapeMarkdown(title)}**${suffix}`);
  });
  return lines.join('\n') + '\n';
}

/** Initiate a local download only on the visitor's explicit click. */
export function downloadWalletMarkdown(films: readonly ExportFilm[]): void {
  if (films.length === 0) return;
  const blob = new Blob([buildWalletMarkdown(films)], { type: 'text/markdown;charset=utf-8' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  try {
    link.href = url;
    link.download = '潮蓝映志-票夹片单.md';
    document.body.appendChild(link);
    link.click();
  } finally {
    link.remove();
    // Give the browser time to begin consuming the object URL.
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
}

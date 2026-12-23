import type { Essay, FilmRecord } from '../types/cinema';

export function matchFilmByTitle(films: readonly FilmRecord[], rawTitle: string): FilmRecord | undefined {
  const clean = rawTitle.trim();
  if (!clean || clean.length < 2) return undefined;
  const exact = films.find((f) => f.title === clean);
  if (exact) return exact;
  return films.find((f) => f.title.includes(clean) || (f.altTitle && f.altTitle.includes(clean)));
}

/** Use the same title resolver as the forward links in the programme booklet. */
export function referencedEssayFilms(essay: Essay, films: readonly FilmRecord[]): FilmRecord[] {
  const seen = new Set<string>();
  const out: FilmRecord[] = [];
  for (const block of essay.blocks) {
    for (const match of block.text.matchAll(/《([^》]+)》/g)) {
      const film = matchFilmByTitle(films, match[1]);
      if (film && !seen.has(film.doubanId)) {
        seen.add(film.doubanId);
        out.push(film);
      }
    }
  }
  return out;
}

export function essaysReferencingFilm(essays: readonly Essay[], films: readonly FilmRecord[], filmId: string): Essay[] {
  return essays.filter((essay) => referencedEssayFilms(essay, films).some((film) => film.doubanId === filmId));
}

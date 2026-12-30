import type { CatalogFilter, FilmRecord } from '../types/cinema';

/** Marking years present in the archive (newest first), not a fixed publication range. */
export function catalogYears(films: readonly Pick<FilmRecord, 'year'>[]): string[] {
  return [...new Set(films.map((film) => film.year).filter((year) => /^[1-9][0-9]{3}$/.test(year)))].sort().reverse();
}

/** Shared catalogue ordering for the wall and the detail dialog. */
export function filterCatalogFilms(films: readonly FilmRecord[], filter: CatalogFilter): FilmRecord[] {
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
}

/** No wrap-around; a film outside this ordering has no adjacent entry. */
export function adjacentFilms(films: readonly FilmRecord[], id: string) {
  const index = films.findIndex((film) => film.doubanId === id);
  return {
    index,
    previous: index > 0 ? films[index - 1] : undefined,
    next: index >= 0 && index + 1 < films.length ? films[index + 1] : undefined,
  };
}

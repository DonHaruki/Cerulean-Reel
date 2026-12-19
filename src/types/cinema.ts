export type ThemeMode = 'day' | 'night';

export type ViewRoute = 'magazine' | 'catalog' | 'essays' | 'atlas';

export type CatalogLayout = 'grid' | 'list' | 'timeline';

export type CatalogSort = 'date_desc' | 'date_asc' | 'rating_desc' | 'comment_len';

export interface FilmRecord {
  doubanId: string;
  code: string;
  title: string;
  altTitle: string;
  rating: number;
  date: string;
  year: string;
  month: number;
  country: string;
  media: string;
  tags: string[];
  isComingOfAge: boolean;
  comingOfAgeType: string;
  agencySpectrum: string;
  comment: string;
  hasComment: boolean;
  commentLen: number;
  doubanUrl: string;
  waveId: string | null;
  isFormalCut: boolean;
  hasPoster: boolean;
  posterAccent: string;
}

export interface WatchlistItem {
  id: string;
  unit: string;
  title: string;
  originalTitle: string;
  year: number;
  country: string;
  director: string;
  reason: string;
  hasPoster: boolean;
}

export interface EssayBlock {
  type: 'p' | 'h2' | 'h3' | 'quote';
  text: string;
}

export interface Essay {
  id: string;
  volume: string;
  title: string;
  subtitle: string;
  author: string;
  date: string;
  readTime: string;
  accent: string;
  blocks: EssayBlock[];
}

export interface WaveItem {
  id: string;
  no: string;
  period: string;
  start: string;
  end: string;
  title: string;
  en: string;
  summary: string;
  accent: string;
  count: number;
  avg: number;
  filmIds: string[];
}

export interface AuteurItem {
  id: string;
  name: string;
  en: string;
  note: string;
  count: number;
  avg: number;
  fiveCount: number;
  filmIds: string[];
}

export interface MuseItem {
  id: string;
  name: string;
  en: string;
  era: string;
  note: string;
  count: number;
  avg: number;
  filmIds: string[];
}

export interface AnalyticsData {
  snapshotDate: string;
  kpis: {
    total: number;
    rated: number;
    unrated: number;
    avgRating: number;
    fiveStar: number;
    commentsCount: number;
    commentRate: number;
    totalCommentChars: number;
    countriesCount: number;
    activeDays: number;
    dateRange: [string, string];
    comingOfAgeCount: number;
    formalCutCount: number;
    formalCutPct: number;
    breakSeasonPct: number;
    watchlistCount: number;
    postersReady: number;
  };
  ratingDistribution: Array<{ star: string; rating: number; count: number; label: string }>;
  seasonality: Array<{ month: number; label: string; count: number; season: string; isBreak: boolean }>;
  yearly: Array<{
    year: string;
    count: number;
    rated: number;
    avg: number;
    fivePct: number;
    threePct: number;
    lowCount: number;
    unrated: number;
    commentRate: number;
    commentAvgLen: number;
    comingOfAgeAvg: number;
    comingOfAgeCount: number;
    nonComingOfAgeAvg: number;
  }>;
  geoStats: Array<{ country: string; count: number; share: number; avg: number; fiveRate: number }>;
  geoMigration: Array<Record<string, string | number>>;
  geoMigrationKeys: string[];
  mediaStats: Array<{ media: string; count: number; avg: number; fiveRate: number }>;
  waves: WaveItem[];
  auteurs: AuteurItem[];
  muses: MuseItem[];
  comingOfAgeTypes: Array<{
    type: string;
    count: number;
    avg: number;
    fiveRate: number;
    commentRate: number;
  }>;
  tokusatsuCompare: {
    ultraman: { count: number; avg: number; fiveCount: number; filmIds: string[] };
    godzilla: { count: number; avg: number; fiveCount: number; filmIds: string[] };
  };
  commentDna: Array<{ label: string; count: number; avg: number; delta: number }>;
  allCountries: string[];
  allMedia: string[];
}

export interface CatalogFilter {
  q: string;
  country: string;
  media: string;
  rating: string; // 'all' | '5' | '4' | '3' | 'low' | 'unrated'
  year: string;
  month: string; // 'all' | '1'..'12'
  special: string; // 'all' | 'coming_of_age' | 'formal_cut' | tag | waveId | coaType
  onlyComments: boolean;
  sort: CatalogSort;
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useCinemaData } from './hooks/useCinemaData';
import { filterCatalogFilms } from './utils/catalogFilms';
import {
  DEFAULT_FILTER,
  buildCatalogHash,
  parseHash,
  restoreCatalogFilter,
  useLocalStringSet,
  useTheme,
} from './hooks/useRouterState';
import type { CatalogFilter, FilmRecord, ViewRoute } from './types/cinema';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { FilmDetailModal } from './components/FilmDetailModal';
import { RandomPickerModal } from './components/RandomPickerModal';
import { CommandPalette } from './components/CommandPalette';
import { WalletDrawer } from './components/WalletDrawer';
import { MagazineView } from './views/MagazineView';
import { CatalogView } from './views/CatalogView';
import { EssaysView } from './views/EssaysView';
import { AtlasView } from './views/AtlasView';

export function App() {
  const { data, error, loading } = useCinemaData();
  const [theme, toggleTheme] = useTheme();
  const [walletIds, toggleWallet, clearWallet] = useLocalStringSet('cerulean_wallet');
  const [watchedWlIds, toggleWlDone] = useLocalStringSet('cerulean_watchlist_done');

  const [activeView, setActiveView] = useState<ViewRoute>('magazine');
  const [filter, setFilter] = useState<CatalogFilter>(DEFAULT_FILTER);
  const [activeEssayId, setActiveEssayId] = useState<string>('coming-of-age');
  const [selectedFilm, setSelectedFilm] = useState<FilmRecord | null>(null);
  const [modalInitialMode, setModalInitialMode] = useState<'card' | 'ticket'>('card');
  const [filmNavigationScope, setFilmNavigationScope] = useState<'catalog' | 'all'>('all');

  const [searchOpen, setSearchOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [walletOpen, setWalletOpen] = useState(false);
  const [watchlistNonce, setWatchlistNonce] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2400);
  }, []);

  // Hydrate initial route from URL hash once data is loaded
  useEffect(() => {
    if (!data) return;
    const applyHash = () => {
      const parsed = parseHash();
      if (parsed.filmId) {
        const hit = data.films.find((f) => f.doubanId === parsed.filmId);
        if (hit) {
          setSelectedFilm(hit);
          setModalInitialMode('card');
          setFilmNavigationScope('all');
          setSearchOpen(false);
          setPickerOpen(false);
          setWalletOpen(false);
        }
        return;
      }
      setSelectedFilm(null);
      setActiveView(parsed.view);
      if (parsed.essayId) setActiveEssayId(parsed.essayId);
      const restoredFilter = restoreCatalogFilter(parsed);
      if (restoredFilter) setFilter(restoredFilter);
    };
    applyHash();
    window.addEventListener('hashchange', applyHash);
    return () => window.removeEventListener('hashchange', applyHash);
  }, [data]);

  // Global keyboard shortcuts ('/' or Ctrl/Cmd+K)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (searchOpen || pickerOpen || walletOpen || selectedFilm || e.isComposing) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [searchOpen, pickerOpen, walletOpen, selectedFilm]);

  const navigate = useCallback((view: ViewRoute) => {
    setActiveView(view);
    window.history.replaceState(null, '', view === 'catalog' ? buildCatalogHash(filter) : `#${view}`);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [filter]);

  const exploreCatalog = useCallback((patch?: Partial<CatalogFilter>) => {
    const next = { ...DEFAULT_FILTER, ...(patch || {}) };
    setSelectedFilm(null);
    setFilter(next);
    setActiveView('catalog');
    window.history.replaceState(null, '', buildCatalogHash(next));
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleSelectEssay = useCallback((id: string) => {
    setActiveEssayId(id);
    setActiveView('essays');
    window.history.replaceState(null, '', `#essays/${id}`);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const openFilm = useCallback((film: FilmRecord, mode: 'card' | 'ticket' = 'card', scope: 'catalog' | 'all' = 'all') => {
    setModalInitialMode(mode);
    setFilmNavigationScope(scope);
    setSelectedFilm(film);
    window.history.replaceState(null, '', `#film/${film.doubanId}`);
  }, []);

  const closeFilm = useCallback(() => {
    setSelectedFilm(null);
    const nextHash =
      activeView === 'catalog'
        ? buildCatalogHash(filter)
        : activeView === 'essays' && activeEssayId
          ? `#essays/${activeEssayId}`
          : `#${activeView}`;
    window.history.replaceState(null, '', nextHash);
  }, [activeView, activeEssayId, filter]);

  const handleToggleWallet = useCallback((id: string) => {
    const exists = walletIds.includes(id);
    toggleWallet(id);
    const film = data?.films.find((f) => f.doubanId === id);
    if (film) {
      showToast(exists ? `已从票夹移出《${film.title}》` : `已撕下《${film.title}》票根并存入票夹`);
    }
  }, [walletIds, toggleWallet, data, showToast]);

  const handleFilterByTag = useCallback((tag: string) => {
    exploreCatalog({ special: tag });
  }, [exploreCatalog]);

  const handleJumpWatchlist = useCallback(() => {
    setWatchlistNonce((n) => n + 1);
    setActiveView('magazine');
    window.history.replaceState(null, '', '#magazine');
    setTimeout(() => {
      document.getElementById('curated-features')?.scrollIntoView({ behavior: 'auto' });
    }, 80);
  }, []);

  const navigationFilms = useMemo(() => filterCatalogFilms(data?.films ?? [], filmNavigationScope === 'catalog' ? filter : DEFAULT_FILTER), [data, filmNavigationScope, filter]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center px-6">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 rounded-md mx-auto flex items-center justify-center font-serif font-bold text-lg animate-pulse" style={{ backgroundColor: 'var(--accent)', color: '#fff' }}>
            蓝
          </div>
          <p className="font-mono text-xs tracking-widest uppercase" style={{ color: 'var(--ink-muted)' }}>
            正在铺开晴空海盐馆藏总目……
          </p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center px-6">
        <div className="max-w-md p-6 rounded-lg border text-center space-y-2" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
          <h1 className="font-serif font-bold text-lg" style={{ color: 'var(--coral)' }}>馆藏数据暂不可用</h1>
          <p className="text-xs" style={{ color: 'var(--ink-soft)' }}>{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        activeView={activeView}
        onNavigate={navigate}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenPicker={() => setPickerOpen(true)}
        onOpenWallet={() => setWalletOpen(true)}
        walletCount={walletIds.length}
        theme={theme}
        onToggleTheme={toggleTheme}
        snapshotDate={data.analytics.snapshotDate}
      />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {activeView === 'magazine' && (
          <MagazineView
            films={data.films}
            watchlist={data.watchlist}
            analytics={data.analytics}
            walletIds={walletIds}
            watchedWatchlistIds={watchedWlIds}
            onToggleWatchlistDone={toggleWlDone}
            onSelectFilm={(f) => openFilm(f, 'card')}
            onOpenPicker={() => setPickerOpen(true)}
            onExploreCatalog={exploreCatalog}
            onOpenEssay={handleSelectEssay}
            focusWatchlistNonce={watchlistNonce}
          />
        )}

        {activeView === 'catalog' && (
          <CatalogView
            films={data.films}
            analytics={data.analytics}
            filter={filter}
            onChangeFilter={(next) => {
              setFilter(next);
              window.history.replaceState(null, '', buildCatalogHash(next));
            }}
            onResetFilter={() => {
              setFilter(DEFAULT_FILTER);
              window.history.replaceState(null, '', '#catalog');
            }}
            walletIds={walletIds}
            onSelectFilm={(f) => openFilm(f, 'card', 'catalog')}
          />
        )}

        {activeView === 'essays' && (
          <EssaysView
            essays={data.essays}
            activeEssayId={activeEssayId}
            onSelectEssay={handleSelectEssay}
            films={data.films}
            walletIds={walletIds}
            onSelectFilm={(f) => openFilm(f, 'ticket')}
          />
        )}

        {activeView === 'atlas' && (
          <AtlasView
            analytics={data.analytics}
            theme={theme}
            onExploreCatalog={exploreCatalog}
          />
        )}
      </main>

      <Footer
        totalFilms={data.analytics.kpis.total}
        commentsCount={data.analytics.kpis.commentsCount}
        snapshotDate={data.analytics.snapshotDate}
      />

      <FilmDetailModal
        film={selectedFilm}
        allFilms={data.films}
        waves={data.analytics.waves}
        essays={data.essays}
        navigationFilms={navigationFilms}
        navigationLabel={filmNavigationScope === 'catalog' ? '当前筛选片库' : '全馆日期倒序'}
        onNavigateFilm={(f, mode) => openFilm(f, mode, filmNavigationScope)}
        onOpenEssay={(id) => {
          setSelectedFilm(null);
          handleSelectEssay(id);
        }}
        isCollected={selectedFilm ? walletIds.includes(selectedFilm.doubanId) : false}
        onToggleWallet={handleToggleWallet}
        onClose={closeFilm}
        onSelectFilm={(f) => openFilm(f, 'card')}
        onFilterByTag={handleFilterByTag}
        initialMode={modalInitialMode}
      />

      <RandomPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        films={data.films}
        watchlist={data.watchlist}
        onPickFilm={(f) => openFilm(f, 'ticket')}
        onJumpWatchlist={handleJumpWatchlist}
      />

      <CommandPalette
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        films={data.films}
        watchlist={data.watchlist}
        essays={data.essays}
        onSelectFilm={(f) => openFilm(f, 'card')}
        onSelectEssay={handleSelectEssay}
        onJumpWatchlist={handleJumpWatchlist}
      />

      <WalletDrawer
        open={walletOpen}
        onClose={() => setWalletOpen(false)}
        walletIds={walletIds}
        films={data.films}
        onSelectFilm={(f) => openFilm(f, 'ticket')}
        onRemove={handleToggleWallet}
        onClear={() => {
          clearWallet();
          showToast('票夹已清空');
        }}
      />

      {toast && (
        <div
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-md border text-xs font-mono shadow-xl animate-enter"
          style={{
            backgroundColor: 'var(--bg-card)',
            borderColor: 'var(--accent)',
            color: 'var(--ink)',
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}
export default App;

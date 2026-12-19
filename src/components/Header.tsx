import { Search, Ticket, Sun, Moon, Sparkles } from 'lucide-react';
import type { ThemeMode, ViewRoute } from '../types/cinema';

interface HeaderProps {
  activeView: ViewRoute;
  onNavigate: (view: ViewRoute) => void;
  onOpenSearch: () => void;
  onOpenPicker: () => void;
  onOpenWallet: () => void;
  walletCount: number;
  theme: ThemeMode;
  onToggleTheme: () => void;
  snapshotDate?: string;
}

const NAV_ITEMS: Array<{ id: ViewRoute; label: string; en: string }> = [
  { id: 'magazine', label: '策展刊物', en: 'ISSUE' },
  { id: 'catalog', label: '全部片库', en: 'REELS' },
  { id: 'essays', label: '场刊阅览', en: 'NOTES' },
  { id: 'atlas', label: '观影年鉴', en: 'ATLAS' },
];

export function Header({
  activeView,
  onNavigate,
  onOpenSearch,
  onOpenPicker,
  onOpenWallet,
  walletCount,
  theme,
  onToggleTheme,
}: HeaderProps) {
  return (
    <header
      className="sticky top-0 z-40 border-b backdrop-blur-md no-print"
      style={{
        backgroundColor: 'var(--glass-header)',
        borderColor: 'var(--border)',
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        {/* Brand seal */}
        <button
          type="button"
          onClick={() => onNavigate('magazine')}
          className="flex items-center gap-3 text-left shrink-0 group"
          aria-label="返回策展刊物首页"
        >
          <span
            className="w-9 h-9 rounded-md flex items-center justify-center font-serif font-bold text-lg relative transition-transform group-hover:scale-105"
            style={{
              backgroundColor: 'var(--accent)',
              color: '#F6FAFD',
              boxShadow: '0 6px 16px -8px var(--accent)',
            }}
          >
            蓝
            <span
              className="w-2 h-2 rounded-full absolute -top-0.5 -right-0.5 ring-2"
              style={{ backgroundColor: 'var(--coral)', '--tw-ring-color': 'var(--bg)' } as React.CSSProperties}
            />
          </span>
          <span className="leading-tight">
            <span className="block font-serif font-bold text-base sm:text-lg tracking-wide" style={{ color: 'var(--ink)' }}>
              潮蓝映志
            </span>
            <span
              className="block font-mono text-[10px] tracking-[0.18em] uppercase"
              style={{ color: 'var(--ink-muted)' }}
            >
              CERULEAN REEL
            </span>
          </span>
        </button>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-1" aria-label="馆藏展厅">
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className="relative px-3.5 py-2 text-sm font-medium rounded-md transition-colors"
                style={{
                  color: active ? 'var(--accent)' : 'var(--ink-soft)',
                  backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                }}
              >
                {item.label}
                {active && (
                  <span
                    className="absolute left-3 right-3 -bottom-[1px] h-[2px] rounded-full"
                    style={{ backgroundColor: 'var(--accent)' }}
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onOpenSearch}
            className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-md border text-xs transition-colors hover:opacity-90"
            style={{
              backgroundColor: 'var(--bg-card)',
              borderColor: 'var(--border)',
              color: 'var(--ink-muted)',
            }}
            title="全馆检索 (/)"
          >
            <Search className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">检索片库与场刊</span>
            <kbd
              className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono rounded border"
              style={{ borderColor: 'var(--border)', color: 'var(--ink-soft)' }}
            >
              /
            </kbd>
          </button>

          <button
            type="button"
            onClick={onOpenPicker}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md border text-xs font-medium transition-colors"
            style={{
              borderColor: 'var(--border-strong)',
              backgroundColor: 'var(--accent-soft)',
              color: 'var(--accent)',
            }}
            title="今夜替我排片"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">今夜排片</span>
          </button>

          <button
            type="button"
            onClick={onOpenWallet}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-mono transition-colors"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--bg-card)',
              color: 'var(--ink-soft)',
            }}
            title="已撕票夹"
          >
            <Ticket className="w-3.5 h-3.5" style={{ color: 'var(--coral)' }} />
            <span className="tabular-nums">{walletCount}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs transition-colors"
            style={{
              borderColor: 'var(--border)',
              backgroundColor: 'var(--bg-card)',
              color: 'var(--ink-soft)',
            }}
            title={theme === 'day' ? '切换为湘南夏夜蓝调' : '切换为晴空海盐明调'}
            aria-label="切换明暗主题"
          >
            {theme === 'day' ? <Sun className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} /> : <Moon className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />}
            <span className="hidden xl:inline">{theme === 'day' ? '晴空·海盐' : '湘南夏夜'}</span>
          </button>
        </div>
      </div>

      {/* Mobile Nav */}
      <div
        className="md:hidden border-t px-2 py-1.5 flex items-center justify-around"
        style={{ borderColor: 'var(--border)' }}
      >
        {NAV_ITEMS.map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className="px-3 py-1 rounded text-xs font-medium"
              style={{
                color: active ? 'var(--accent)' : 'var(--ink-soft)',
                backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
              }}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </header>
  );
}

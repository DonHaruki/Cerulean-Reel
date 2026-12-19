import { ExternalLink } from 'lucide-react';

interface FooterProps {
  totalFilms?: number;
  commentsCount?: number;
  snapshotDate?: string;
}

export function Footer({ totalFilms = 765, commentsCount = 522, snapshotDate }: FooterProps) {
  return (
    <footer
      className="mt-20 border-t no-print"
      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-soft)' }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <span className="font-serif font-bold text-base" style={{ color: 'var(--ink)' }}>
                潮蓝映志 · Cerulean Reel
              </span>
              <span className="font-mono text-[10px] tracking-widest uppercase px-2 py-0.5 rounded-full" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}>
                Ocean Side Archive
              </span>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
              收录 2022.03 – 2026.12 共 {totalFilms} 部影像记录 · {commentsCount} 篇纸面短评。仅供自用与亲友浏览，已谢绝搜索引擎与 AI 抓取。
            </p>
          </div>

          <div className="flex flex-col sm:items-end gap-2">
            <a
              href="https://donharuki.github.io/Vermillion-Red/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md border text-xs font-medium transition-all hover:-translate-y-0.5"
              style={{
                backgroundColor: 'var(--bg-card)',
                borderColor: 'var(--border-strong)',
                color: 'var(--ink)',
              }}
            >
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: '#B8332A' }} />
              <span>姊妹馆 · 朱红音志（Vermillion-Red）</span>
              <ExternalLink className="w-3 h-3" style={{ color: 'var(--ink-muted)' }} />
            </a>
            <span className="font-mono text-[11px]" style={{ color: 'var(--ink-muted)' }}>
              小明（DonHaruki）整理{snapshotDate ? ` · 快照 ${snapshotDate}` : ''}
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}

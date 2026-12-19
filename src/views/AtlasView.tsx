import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LineChart,
  Line,
  Legend,
  Cell,
  ReferenceLine,
} from 'recharts';
import type { AnalyticsData, CatalogFilter, ThemeMode } from '../types/cinema';

interface AtlasViewProps {
  analytics: AnalyticsData;
  theme: ThemeMode;
  onExploreCatalog: (patch: Partial<CatalogFilter>) => void;
}

const MIGRATION_COLORS = ['#0284C7', '#1D4ED8', '#D94E4E', '#C98A1C', '#0D9488', '#6366F1', '#94A3B8'];

export function AtlasView({ analytics, theme, onExploreCatalog }: AtlasViewProps) {
  const isNight = theme === 'night';
  const axisColor = isNight ? '#8AA6C1' : '#5B738A';
  const gridColor = isNight ? 'rgba(125,211,252,0.12)' : 'rgba(14,79,128,0.1)';
  const tooltipStyle = {
    backgroundColor: isNight ? '#10243A' : '#FFFFFF',
    borderColor: isNight ? 'rgba(56,189,248,0.35)' : 'rgba(2,132,199,0.28)',
    color: isNight ? '#ECF5FD' : '#0F2436',
    borderRadius: '6px',
    fontSize: '12px',
  };

  return (
    <div className="space-y-10 animate-enter">
      {/* Header */}
      <div className="space-y-2">
        <div className="font-mono text-[11px] tracking-[0.2em] uppercase" style={{ color: 'var(--accent)' }}>
          APPENDIX ATLAS · 观影年鉴与数据附录
        </div>
        <h1 className="font-serif font-bold text-3xl sm:text-4xl" style={{ color: 'var(--ink)' }}>
          五年放映刻度与审美地图
        </h1>
        <p className="text-sm max-w-2xl" style={{ color: 'var(--ink-muted)' }}>
          全部数据由本地 {analytics.kpis.total} 部结构化底稿实时聚合。点击任意月份柱条、年份或产区标签，可直达海报墙对应切片。
        </p>
      </div>

      {/* Row 1: Seasonality + Rating Deflation vs Coming-of-Age V-curve */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="p-5 sm:p-6 rounded-lg border space-y-4" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-serif font-bold text-lg" style={{ color: 'var(--ink)' }}>
                寒暑假双峰节律（{analytics.kpis.breakSeasonPct}%）
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                高亮为寒暑假窗口（1–2 / 7–9 / 12 月），点击任意月份直达片库
              </p>
            </div>
            <span className="font-mono text-[10px] px-2 py-0.5 rounded" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}>
              CLICK BAR
            </span>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.seasonality}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 11 }} axisLine={{ stroke: gridColor }} />
                <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar
                  dataKey="count"
                  name="标记部数"
                  radius={[4, 4, 0, 0]}
                  cursor="pointer"
                  onClick={(entry) => {
                    if (entry && entry.month) {
                      onExploreCatalog({ month: String(entry.month) });
                    }
                  }}
                >
                  {analytics.seasonality.map((row) => (
                    <Cell
                      key={row.month}
                      fill={
                        row.season === '暑假'
                          ? '#0284C7'
                          : row.season === '寒假'
                          ? '#0D9488'
                          : isNight
                          ? '#335370'
                          : '#B7CFE3'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="p-5 sm:p-6 rounded-lg border space-y-4" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
          <div>
            <h2 className="font-serif font-bold text-lg" style={{ color: 'var(--ink)' }}>
              五年审美通缩 × 临界青春逆势反弹
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
              全库均分 4.16→3.80 收紧的同时，临界青春子集在 2026 走出 V 型回升
            </p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={analytics.yearly}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="year" tick={{ fill: axisColor, fontSize: 11 }} axisLine={{ stroke: gridColor }} />
                <YAxis domain={[3.5, 4.5]} tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line
                  type="monotone"
                  dataKey="avg"
                  name="全库均分"
                  stroke="#0284C7"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                  activeDot={{ r: 6, onClick: (_, p) => p && onExploreCatalog({ year: String((p as unknown as { payload: { year: string } }).payload.year) }) }}
                />
                <Line
                  type="monotone"
                  dataKey="comingOfAgeAvg"
                  name="临界青春均分"
                  stroke="#D94E4E"
                  strokeWidth={2.5}
                  strokeDasharray="5 3"
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Row 2: Geo migration + Rating distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-8 p-5 sm:p-6 rounded-lg border space-y-4" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
          <div>
            <h2 className="font-serif font-bold text-lg" style={{ color: 'var(--ink)' }}>
              文化地理五年大迁徙
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
              2022 港片霸屏 → 2023–24 日本主导 → 2026 美国 / 大陆 / 意大利三路回归
            </p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.geoMigration}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis dataKey="year" tick={{ fill: axisColor, fontSize: 11 }} />
                <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                {analytics.geoMigrationKeys.map((key, idx) => (
                  <Bar key={key} dataKey={key} stackId="geo" fill={MIGRATION_COLORS[idx % MIGRATION_COLORS.length]} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-4 p-5 sm:p-6 rounded-lg border space-y-4" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
          <div>
            <h2 className="font-serif font-bold text-lg" style={{ color: 'var(--ink)' }}>
              星级对称钟形
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
              5★ 与 3★ 数量绝对对称，点击柱条筛片库
            </p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.ratingDistribution} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                <XAxis type="number" tick={{ fill: axisColor, fontSize: 11 }} />
                <YAxis dataKey="star" type="category" tick={{ fill: axisColor, fontSize: 11 }} width={40} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar
                  dataKey="count"
                  name="影片数"
                  radius={[0, 4, 4, 0]}
                  cursor="pointer"
                  onClick={(entry) => {
                    if (!entry) return;
                    const r = Number(entry.rating);
                    if (r === 0) onExploreCatalog({ rating: 'unrated' });
                    else if (r <= 2) onExploreCatalog({ rating: 'low' });
                    else onExploreCatalog({ rating: String(r) });
                  }}
                >
                  {analytics.ratingDistribution.map((row) => (
                    <Cell
                      key={row.star}
                      fill={
                        row.rating === 5
                          ? '#D94E4E'
                          : row.rating === 4
                          ? '#0284C7'
                          : row.rating === 3
                          ? '#0D9488'
                          : '#94A3B8'
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Row 3: Comment DNA Scissor Gap + Region Drill-down Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 p-5 sm:p-6 rounded-lg border space-y-4" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-serif font-bold text-lg" style={{ color: 'var(--ink)' }}>
                短评语义 DNA 均分排行
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                温情与物哀是五星软肋，视觉与叙事逻辑则更常伴随严苛打分
              </p>
            </div>
            <button
              type="button"
              onClick={() => onExploreCatalog({ special: 'formal_cut' })}
              className="text-[11px] font-mono underline shrink-0"
              style={{ color: 'var(--accent)' }}
            >
              看 8.6% 形式切片 →
            </button>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.commentDna} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} horizontal={false} />
                <XAxis type="number" domain={[3.4, 4.7]} tick={{ fill: axisColor, fontSize: 11 }} />
                <YAxis dataKey="label" type="category" tick={{ fill: axisColor, fontSize: 11 }} width={92} />
                <Tooltip contentStyle={tooltipStyle} />
                <ReferenceLine x={analytics.kpis.avgRating} stroke="#D94E4E" strokeDasharray="4 3" />
                <Bar dataKey="avg" name="该维度均分" radius={[0, 4, 4, 0]}>
                  {analytics.commentDna.map((row) => (
                    <Cell key={row.label} fill={row.avg >= analytics.kpis.avgRating ? '#0284C7' : '#94A3B8'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="lg:col-span-5 p-5 sm:p-6 rounded-lg border space-y-4" style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border)' }}>
          <h2 className="font-serif font-bold text-lg" style={{ color: 'var(--ink)' }}>
            产区体量 × 满意度
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b font-mono text-[10px] uppercase" style={{ borderColor: 'var(--border)', color: 'var(--ink-muted)' }}>
                  <th className="py-2 text-left">产区</th>
                  <th className="py-2 text-right">部数</th>
                  <th className="py-2 text-right">均分</th>
                  <th className="py-2 text-right">五星率</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--border)' }}>
                {analytics.geoStats.slice(0, 9).map((g) => (
                  <tr
                    key={g.country}
                    onClick={() => onExploreCatalog({ country: g.country })}
                    className="cursor-pointer transition hover:bg-sky-500/5"
                  >
                    <td className="py-2 font-medium" style={{ color: 'var(--accent)' }}>{g.country}</td>
                    <td className="py-2 text-right font-mono tabular-nums" style={{ color: 'var(--ink-soft)' }}>{g.count}</td>
                    <td className="py-2 text-right font-mono tabular-nums font-semibold" style={{ color: g.avg >= 4.15 ? 'var(--coral)' : 'var(--ink)' }}>
                      {g.avg.toFixed(2)}
                    </td>
                    <td className="py-2 text-right font-mono tabular-nums" style={{ color: 'var(--ink-muted)' }}>{g.fiveRate}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

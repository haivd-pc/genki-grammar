import { ArrowRight, BarChart3 } from 'lucide-react';
import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { NavTarget, StudyStoreState } from '../types/grammar';
import {
  buildWeeklyCompletionChartData,
  type WeeklyCompletionPoint,
} from '../utils/weeklyChart';

interface WeeklyProgressChartProps {
  studyState: StudyStoreState;
  onNavigate: (target: NavTarget) => void;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: WeeklyCompletionPoint }>;
  dailyGoal: number;
}

function WeeklyChartTooltip({ active, payload, dailyGoal }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="bg-surface border border-hairline-strong rounded-xl px-3.5 py-2.5 shadow-sm text-xs space-y-1">
      <p className="font-medium text-ink">
        {point.fullDayLabel} · <span className="tabular-nums">{point.shortDate}</span>
        {point.isToday && (
          <span className="ml-1.5 text-indigo-ink font-semibold">(Hôm nay)</span>
        )}
      </p>
      <p className="text-ink-secondary tabular-nums">
        Đã hoàn thành:{' '}
        <strong
          className={
            point.meetsGoal
              ? 'text-sage-ink font-semibold'
              : point.completed > 0
                ? 'text-indigo-ink font-semibold'
                : 'text-ink font-semibold'
          }
        >
          {point.completed} mục
        </strong>
      </p>
      <p className="text-[11px] text-ink-muted tabular-nums">
        {point.meetsGoal
          ? `Đạt mục tiêu ${dailyGoal} mục/ngày`
          : point.completed > 0
            ? `Còn ${Math.max(0, dailyGoal - point.completed)} mục để đạt mục tiêu (${dailyGoal}/ngày)`
            : `Chưa có mục nào được đánh dấu “Đã nắm”`}
      </p>
    </div>
  );
}

export function WeeklyProgressChart({
  studyState,
  onNavigate,
}: WeeklyProgressChartProps) {
  const summary = useMemo(
    () => buildWeeklyCompletionChartData(studyState),
    [studyState]
  );

  const formattedAverage = summary.dailyAverage.toLocaleString('vi-VN', {
    maximumFractionDigits: 1,
  });

  return (
    <section
      aria-label="Biểu đồ tiến độ hoàn thành ngữ pháp 7 ngày qua"
      className="bg-surface paper-sheet border border-hairline rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-5 h-full"
    >
      {/* Header Row: Title + Quiet 7-Day Metrics */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-indigo-ink shrink-0" aria-hidden="true" />
            <h2 className="font-serif text-lg font-semibold text-ink">
              Tiến độ hoàn thành 7 ngày qua
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-ink-secondary">
            Số mục ngữ pháp được đánh dấu “Đã nắm” mỗi ngày so với mục tiêu học tập của bạn.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs tabular-nums">
          <div>
            <span className="text-ink-muted">Tổng 7 ngày: </span>
            <strong className="font-semibold text-ink">
              {summary.totalCompleted7Days} mục
            </strong>
          </div>
          <div>
            <span className="text-ink-muted">Trung bình: </span>
            <strong className="font-semibold text-ink">
              {formattedAverage} mục/ngày
            </strong>
          </div>
          <div>
            <span className="text-ink-muted">Cao nhất: </span>
            <strong className="font-semibold text-indigo-ink">
              {summary.bestDayCount} mục
            </strong>
          </div>
        </div>
      </div>

      {/* Recharts 7-Day Vertical Bar Chart */}
      <div
        data-testid="weekly-progress-chart"
        className="w-full h-[232px] pt-1"
      >
        <ResponsiveContainer width="100%" height={232} minWidth={0}>
          <BarChart
            data={summary.points}
            margin={{ top: 14, right: 12, left: -18, bottom: 2 }}
            barCategoryGap="24%"
          >
            <CartesianGrid
              vertical={false}
              stroke="#EDE0E3"
              strokeDasharray="3 3"
            />
            <XAxis
              dataKey="axisLabel"
              axisLine={{ stroke: '#EDE0E3' }}
              tickLine={false}
              tick={{ fill: '#766770', fontSize: 12 }}
              dy={6}
            />
            <YAxis
              allowDecimals={false}
              domain={[0, summary.yAxisMax]}
              axisLine={false}
              tickLine={false}
              tick={{ fill: '#9B8C95', fontSize: 11 }}
              width={40}
            />
            <Tooltip
              cursor={{ fill: 'rgba(245, 236, 238, 0.55)', radius: 6 }}
              content={<WeeklyChartTooltip dailyGoal={summary.dailyGoal} />}
            />
            <ReferenceLine
              y={summary.dailyGoal}
              stroke="#995B24"
              strokeDasharray="4 4"
              strokeOpacity={0.75}
              label={{
                value: `Mục tiêu: ${summary.dailyGoal}`,
                position: 'insideTopRight',
                fill: '#995B24',
                fontSize: 11,
                fontWeight: 500,
              }}
            />
            <Bar
              dataKey="completed"
              name="Mục đã nắm"
              radius={[6, 6, 0, 0]}
              maxBarSize={44}
              animationDuration={320}
              background={{ fill: '#FAF5F5', radius: 6 }}
            >
              {summary.points.map((point) => {
                const fill = point.meetsGoal
                  ? '#2D6A50'
                  : point.isToday
                    ? '#B3283F'
                    : '#D56A7D';
                return <Cell key={point.dateKey} fill={fill} />;
              })}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Legend & Action Footer */}
      <div className="pt-2 border-t border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-sage-ink inline-block" aria-hidden="true" />
            Đạt mục tiêu ngày
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-xs bg-indigo-ink inline-block" aria-hidden="true" />
            Hôm nay
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-xs inline-block"
              style={{ backgroundColor: '#D56A7D' }}
              aria-hidden="true"
            />
            Các ngày trước
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-3.5 border-t border-dashed border-ochre-ink inline-block"
              aria-hidden="true"
            />
            Mục tiêu ({summary.dailyGoal}/ngày)
          </span>
        </div>

        {summary.totalCompleted7Days === 0 ? (
          <button
            type="button"
            onClick={() => onNavigate({ tab: 'grammarA', itemId: 'A-L01-01' })}
            className="inline-flex items-center gap-1 font-medium text-indigo-ink hover:underline self-start sm:self-auto whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Bắt đầu mục đầu tiên</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </button>
        ) : (
          <span className="text-ink-muted tabular-nums">
            Có hoạt động hoàn thành trong{' '}
            <strong className="font-medium text-ink">{summary.activeDays}/7 ngày</strong>
            {summary.bestDayLabel ? ` · Đỉnh: ${summary.bestDayLabel}` : ''}
          </span>
        )}
      </div>
    </section>
  );
}

import type { StudyStoreState } from '../types/grammar';
import { DEFAULT_DAILY_GOAL, formatShortDateVi, getLocalDateKey } from './bookmarks';

const VI_WEEKDAY_SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'] as const;
const VI_WEEKDAY_FULL = [
  'Chủ nhật',
  'Thứ 2',
  'Thứ 3',
  'Thứ 4',
  'Thứ 5',
  'Thứ 6',
  'Thứ 7',
] as const;

export interface WeeklyCompletionPoint {
  dateKey: string;
  dayLabel: string;
  fullDayLabel: string;
  shortDate: string;
  axisLabel: string;
  completed: number;
  completedIds: string[];
  isToday: boolean;
  meetsGoal: boolean;
}

export interface WeeklyCompletionChartSummary {
  points: WeeklyCompletionPoint[];
  dailyGoal: number;
  totalCompleted7Days: number;
  activeDays: number;
  dailyAverage: number;
  bestDayCount: number;
  bestDayLabel: string | null;
  yAxisMax: number;
}

export function buildWeeklyCompletionChartData(
  state: StudyStoreState,
  now = Date.now()
): WeeklyCompletionChartSummary {
  const completions = state.dailyCompletions ?? {};
  const dailyGoal =
    typeof state.dailyGoal === 'number' && Number.isFinite(state.dailyGoal) && state.dailyGoal >= 1
      ? Math.round(state.dailyGoal)
      : DEFAULT_DAILY_GOAL;

  const points: WeeklyCompletionPoint[] = [];
  let totalCompleted7Days = 0;
  let activeDays = 0;
  let bestDayCount = 0;
  let bestDayLabel: string | null = null;

  for (let offset = 6; offset >= 0; offset--) {
    const d = new Date(now);
    d.setHours(12, 0, 0, 0);
    d.setDate(d.getDate() - offset);

    const ts = d.getTime();
    const dateKey = getLocalDateKey(ts);
    const completedIds = completions[dateKey] ?? [];
    const completed = completedIds.length;
    const isToday = offset === 0;
    const dayIdx = d.getDay();
    const dayLabel = isToday ? 'Nay' : VI_WEEKDAY_SHORT[dayIdx];
    const fullDayLabel = VI_WEEKDAY_FULL[dayIdx];
    const shortDate = formatShortDateVi(ts);
    const axisLabel = isToday ? 'Hôm nay' : `${VI_WEEKDAY_SHORT[dayIdx]} ${shortDate}`;

    totalCompleted7Days += completed;
    if (completed > 0) activeDays += 1;
    if (completed > bestDayCount) {
      bestDayCount = completed;
      bestDayLabel = isToday ? `Hôm nay (${shortDate})` : `${fullDayLabel} (${shortDate})`;
    }

    points.push({
      dateKey,
      dayLabel,
      fullDayLabel,
      shortDate,
      axisLabel,
      completed,
      completedIds,
      isToday,
      meetsGoal: completed >= dailyGoal,
    });
  }

  const dailyAverage = Math.round((totalCompleted7Days / 7) * 10) / 10;
  const peak = Math.max(bestDayCount, dailyGoal);
  const yAxisMax = Math.max(4, peak + 1);

  return {
    points,
    dailyGoal,
    totalCompleted7Days,
    activeDays,
    dailyAverage,
    bestDayCount,
    bestDayLabel,
    yAxisMax,
  };
}

import type { DashboardWidgetKey } from '@/lib/widgets/types';

type WidgetEnabledRow = {
  widget_key: string;
  is_enabled: boolean;
};

/**
 * 설정이 아직 없으면 기존처럼 fetch를 유지한다.
 * ready(또는 캐시로 칸이 생긴) 뒤에만 OFF 위젯을 건너뛴다.
 */
export function isDashboardWidgetEnabled(
  configs: ReadonlyArray<WidgetEnabledRow>,
  status: 'idle' | 'loading' | 'ready' | 'error',
  key: DashboardWidgetKey,
): boolean {
  if (configs.length === 0) {
    return status !== 'ready';
  }
  return configs.some((c) => c.widget_key === key && c.is_enabled);
}

export function isDashboardTravelDataNeeded(
  configs: ReadonlyArray<WidgetEnabledRow>,
  status: 'idle' | 'loading' | 'ready' | 'error',
): boolean {
  return (
    isDashboardWidgetEnabled(configs, status, 'travel') ||
    isDashboardWidgetEnabled(configs, status, 'travel_diary') ||
    isDashboardWidgetEnabled(configs, status, 'travel_quick_record')
  );
}

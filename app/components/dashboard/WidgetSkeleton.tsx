'use client';

/** 그리드 칸을 최종 크기로 잡아 두는 로딩 플레이스홀더 (레이아웃 점프 방지) */
export function WidgetSkeleton({ label }: { label?: string }) {
  return (
    <div
      className="flex h-full min-h-[var(--widget-min-h,8rem)] w-full flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white/80 p-4"
      aria-busy="true"
      aria-label={label || 'Loading widget'}
    >
      <div className="h-4 w-1/3 animate-pulse rounded-md bg-slate-200/90" />
      <div className="h-3 w-2/3 animate-pulse rounded-md bg-slate-100" />
      <div className="min-h-0 flex-1 animate-pulse rounded-xl bg-slate-100/90" />
    </div>
  );
}

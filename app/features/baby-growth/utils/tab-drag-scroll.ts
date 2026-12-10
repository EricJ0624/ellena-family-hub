import type { MouseEvent, MutableRefObject, PointerEvent as ReactPointerEvent } from 'react';

/** PC에서 탭 줄을 가로로 끌어 스크롤한다. 짧은 클릭은 탭 선택으로 남긴다. */
export function startHorizontalTabDrag(
  e: ReactPointerEvent<HTMLDivElement>,
  el: HTMLDivElement | null,
  movedRef: MutableRefObject<boolean>,
): void {
  if (e.pointerType !== 'mouse' || e.button !== 0 || !el) return;
  movedRef.current = false;
  const pointerId = e.pointerId;
  const startX = e.clientX;
  const startScroll = el.scrollLeft;
  try {
    el.setPointerCapture(pointerId);
  } catch {
    /* ignore */
  }
  const onMove = (ev: globalThis.PointerEvent) => {
    if (ev.pointerId !== pointerId) return;
    const dx = ev.clientX - startX;
    if (!movedRef.current && Math.abs(dx) < 4) return;
    movedRef.current = true;
    el.scrollLeft = startScroll - dx;
  };
  const onUp = (ev: globalThis.PointerEvent) => {
    if (ev.pointerId !== pointerId) return;
    window.removeEventListener('pointermove', onMove, true);
    window.removeEventListener('pointerup', onUp, true);
    window.removeEventListener('pointercancel', onUp, true);
    if (!movedRef.current) return;
    window.setTimeout(() => {
      movedRef.current = false;
    }, 0);
  };
  window.addEventListener('pointermove', onMove, true);
  window.addEventListener('pointerup', onUp, true);
  window.addEventListener('pointercancel', onUp, true);
}

export function suppressClickAfterTabDrag(
  e: MouseEvent,
  movedRef: MutableRefObject<boolean>,
): void {
  if (!movedRef.current) return;
  movedRef.current = false;
  e.preventDefault();
  e.stopPropagation();
}

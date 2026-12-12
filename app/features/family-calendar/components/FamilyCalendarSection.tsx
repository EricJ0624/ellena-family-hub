/**
 * 가족 일정(Family Calendar) 섹션 컴포넌트
 */

'use client';

import React, { useState, useMemo, useCallback, useEffect, useLayoutEffect, memo, useRef, startTransition } from 'react';
import { flushSync } from 'react-dom';
import { Calendar, CalendarDays, Plus, X } from 'lucide-react';
import type { FamilyEvent } from '../types';
import { useFamilyCalendar } from '../hooks/useFamilyCalendar';
import { openCalendarEventModal } from '../calendar-event-modal-store';
import type { CalendarEventSubmitPayload } from './CalendarEventModal';
import { CalendarCelebrateOverlay } from './CalendarCelebrateOverlay';
import { getCommonTranslation } from '@/lib/translations/common';
import type { LangCode } from '@/lib/language-fonts';
import { intlLocaleForLang } from '@/lib/language-fonts';
import type { UiTheme } from '@/lib/ui-theme';
import {
  isKidsCongratsFrame,
  kidsCongratsVariant,
  kidsStickerFromTitles,
} from '../kids-decorations';
import { firstCalendarStickerEmoji, normalizeCalendarStickerEmoji } from '../calendar-sticker-emoji';
import {
  localDateInZone,
  msUntilNextLocalDate,
  reminderFireAt,
  resolveEventTimeZone,
  visibleReminderFireDay,
} from '../event-clock';
import { normalizeRemindOffsets, toDateOnly } from '../remind-offsets';
import { supabase } from '@/lib/supabase';

function reminderOffsetLine(
  offsets: unknown,
  labels: {
    event_remind_1d: string;
    event_remind_3d: string;
    event_remind_1w: string;
    event_remind_2w: string;
    event_remind_1m: string;
  },
): string | null {
  const text: Record<number, string> = {
    1: labels.event_remind_1d,
    3: labels.event_remind_3d,
    7: labels.event_remind_1w,
    14: labels.event_remind_2w,
    30: labels.event_remind_1m,
  };
  const days = normalizeRemindOffsets(offsets);
  if (days.length === 0) return null;
  return days.map((day) => text[day]).join(' · ');
}

function eventDayDismissKey(groupId: string) {
  return `hearth-calendar-event-day-dismissed:${groupId}`;
}

function bannerDismissKey(groupId: string) {
  return `hearth-calendar-reminder-banner-dismissed:${groupId}`;
}

function readIdSet(storageKey: string): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.localStorage.getItem(storageKey);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.map((id) => String(id)));
  } catch {
    return new Set();
  }
}

function writeIdSet(storageKey: string, ids: Set<string>) {
  window.localStorage.setItem(storageKey, JSON.stringify([...ids]));
}

function eventDayDismissId(eventId: string, eventDate: string) {
  return `${eventId}:${eventDate}`;
}

function bannerDismissId(eventId: string, offsetDays: number, fireDate: string) {
  return `${eventId}:${offsetDays}:${fireDate}`;
}

function dateFromKey(eventDate: string): Date | null {
  const match = eventDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

type CelebrateItem = {
  eventId: string;
  offsetDays: number | null;
  title: string;
  stickerEmoji: string | null;
};

function birthdayFrameForTitle(title: string, seed: string): string | null {
  const src = kidsStickerFromTitles([title], seed);
  return isKidsCongratsFrame(src) ? src : null;
}

function birthdayFrameForItems(items: CelebrateItem[], eventDate: string): string | null {
  for (const item of items) {
    const src = birthdayFrameForTitle(item.title, eventDate || item.eventId);
    if (src) return src;
  }
  return null;
}

function celebrateFromItems(
  built: { eventDate: string; items: CelebrateItem[] },
  formatLong: (date: Date) => string,
  fallbackLabel: string,
) {
  const parsedDate = built.eventDate ? dateFromKey(built.eventDate) : null;
  return {
    eventDate: built.eventDate,
    eventDateLabel: parsedDate ? formatLong(parsedDate) : fallbackLabel,
    items: built.items,
    birthdayFrameSrc: birthdayFrameForItems(built.items, built.eventDate),
  };
}

type ReminderBanner = {
  eventId: string;
  offsetDays: number;
  fireDate: string;
  eventDate: string;
  title: string;
  dateLabel: string;
  stickerEmoji: string | null;
};

function eventDayCelebrateItems(
  events: FamilyEvent[],
  now: Date,
  zoneFor: (event: FamilyEvent) => string,
  dismissed: Set<string>,
  fallbackTitle: string,
): { eventDate: string; items: CelebrateItem[] } | null {
  const groups = new Map<string, CelebrateItem[]>();
  for (const event of events) {
    const eventId = String(event.id);
    if (!isSavedEventId(eventId)) continue;
    const eventDate = toDateOnly(event.event_date);
    if (!eventDate) continue;
    if (localDateInZone(now, zoneFor(event)) !== eventDate) continue;
    if (dismissed.has(eventDayDismissId(eventId, eventDate))) continue;
    const list = groups.get(eventDate) ?? [];
    list.push({
      eventId,
      offsetDays: null,
      title: event.title?.trim() || fallbackTitle,
      stickerEmoji: normalizeCalendarStickerEmoji(event.sticker_emoji),
    });
    groups.set(eventDate, list);
  }
  const eventDate = [...groups.keys()].sort()[0];
  if (!eventDate) return null;
  return { eventDate, items: groups.get(eventDate) ?? [] };
}

function sameCelebrateItems(prev: CelebrateItem[], next: CelebrateItem[]) {
  return (
    prev.length === next.length &&
    next.every((item, index) => {
      const before = prev[index];
      return (
        before?.eventId === item.eventId &&
        before.title === item.title &&
        before.stickerEmoji === item.stickerEmoji
      );
    })
  );
}

function sameReminderBanners(prev: ReminderBanner[], next: ReminderBanner[]) {
  return (
    prev.length === next.length &&
    next.every((item, index) => {
      const before = prev[index];
      return (
        before?.eventId === item.eventId &&
        before.offsetDays === item.offsetDays &&
        before.title === item.title &&
        before.dateLabel === item.dateLabel &&
        before.stickerEmoji === item.stickerEmoji
      );
    })
  );
}

function pulseEventIdFromSearch(search: string): string {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  return params.get('pulseEvent')?.trim() || params.get('celebrate')?.trim() || '';
}

function isSavedEventId(eventId: string) {
  return !/^\d+$/.test(eventId);
}

/** Family 테마 월별 위젯 배경. JS month는 0부터. */
const KIDS_MONTH_BG: Partial<Record<number, string>> = {
  0: '/family-calendar/backgrounds/calendar-jan-bg.png?v=2',
  1: '/family-calendar/backgrounds/calendar-feb-bg.png?v=1',
  2: '/family-calendar/backgrounds/calendar-mar-bg.png?v=3',
  3: '/family-calendar/backgrounds/calendar-apr-bg.png?v=1',
  4: '/family-calendar/backgrounds/calendar-may-bg.png?v=1',
  5: '/family-calendar/backgrounds/calendar-jun-bg.png?v=1',
  6: '/family-calendar/backgrounds/calendar-jul-bg.png?v=1',
  7: '/family-calendar/backgrounds/calendar-aug-bg.png?v=2',
  8: '/family-calendar/backgrounds/calendar-sep-bg.png?v=1',
  9: '/family-calendar/backgrounds/calendar-oct-bg.png?v=1',
  10: '/family-calendar/backgrounds/calendar-nov-bg.png?v=1',
  11: '/family-calendar/backgrounds/calendar-dec-bg.png?v=2',
};

/** 설계된 달의 바탕. 장식 PNG 뒤만 바꾸고, 요일 글자가 읽히도록 밝게 둔다. */
const KIDS_MONTH_WASH: Partial<Record<number, string>> = {
  0: 'linear-gradient(180deg, rgba(236,246,252,0.96) 0%, rgba(210,232,246,0.92) 36%, rgba(190,222,240,0.86) 68%, rgba(226,240,248,0.94) 100%)',
  1: 'linear-gradient(180deg, rgba(228,242,252,0.97) 0%, rgba(214,234,250,0.95) 22%, rgba(255,220,232,0.93) 46%, rgba(248,198,216,0.9) 100%)',
  2: 'linear-gradient(180deg, rgba(246,252,236,0.97) 0%, rgba(236,246,214,0.94) 34%, rgba(255,248,226,0.92) 68%, rgba(252,244,228,0.95) 100%)',
  3: 'linear-gradient(180deg, rgba(245,252,238,0.97) 0%, rgba(232,246,219,0.94) 36%, rgba(255,242,229,0.91) 70%, rgba(249,246,232,0.95) 100%)',
  4: 'linear-gradient(180deg, rgba(244,252,240,0.97) 0%, rgba(228,246,224,0.94) 36%, rgba(255,236,232,0.9) 70%, rgba(246,248,236,0.95) 100%)',
  5: 'linear-gradient(180deg, rgba(232,246,236,0.97) 0%, rgba(210,232,214,0.93) 40%, rgba(196,220,200,0.9) 72%, rgba(220,236,222,0.95) 100%)',
  6: 'linear-gradient(180deg, rgba(230,246,252,0.97) 0%, rgba(214,236,246,0.94) 38%, rgba(255,244,230,0.9) 72%, rgba(236,246,250,0.95) 100%)',
  7: 'linear-gradient(180deg, rgba(255,250,230,0.97) 0%, rgba(255,242,214,0.94) 40%, rgba(255,232,210,0.9) 72%, rgba(255,246,230,0.95) 100%)',
  8: 'linear-gradient(180deg, rgba(255,248,233,0.97) 0%, rgba(255,237,214,0.94) 40%, rgba(255,226,205,0.91) 72%, rgba(255,241,225,0.95) 100%)',
  9: 'linear-gradient(180deg, rgba(255,246,236,0.97) 0%, rgba(255,232,214,0.94) 40%, rgba(255,220,200,0.9) 72%, rgba(255,236,220,0.95) 100%)',
  10: 'linear-gradient(180deg, rgba(255,252,236,0.97) 0%, rgba(255,244,200,0.94) 40%, rgba(250,230,170,0.9) 72%, rgba(255,246,214,0.95) 100%)',
  11: 'linear-gradient(180deg, rgba(226,238,250,0.97) 0%, rgba(196,220,242,0.94) 38%, rgba(176,208,236,0.9) 70%, rgba(214,230,246,0.96) 100%)',
};

/** 레이아웃은 공통, 색·그라데이션만 테마별 — 모듈 상수로 매 렌더 할당을 막음 */
const CALENDAR_SKINS = {
  kids_friendly: {
    sectionBg: 'linear-gradient(180deg, rgba(237,233,254,0.92) 0%, rgba(221,214,254,0.85) 30%, rgba(252,231,243,0.75) 70%, rgba(254,215,170,0.5) 100%)',
    navBg: 'rgba(255,255,255,0.9)',
    navTitle: 'linear-gradient(90deg, #5b4b82 0%, #4a6d8c 28%, #4a7a6e 52%, #7a6a3d 76%, #7a5360 100%)',
    addBg: 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)',
    cellIdle: 'rgba(255,255,255,0.8)',
    cellEvent: 'linear-gradient(135deg, #ede9fe 0%, #fce7f3 100%)',
    cellIdleShadow: '0 2px 8px rgba(180,160,220,0.2)',
    cellText: '#1e293b',
    cellEventText: '#7c3aed',
    selectedBg: 'linear-gradient(135deg, #7c3aed 0%, #5b21b6 100%)',
  },
  highend_glass: {
    sectionBg: 'transparent',
    navBg: 'rgba(255,255,255,0.16)',
    navTitle: 'linear-gradient(90deg, #67e8f9 0%, #f9a8d4 100%)',
    addBg: 'linear-gradient(135deg, #22d3ee 0%, #818cf8 100%)',
    cellIdle: 'rgba(255,255,255,0.14)',
    cellEvent: 'rgba(165,243,252,0.28)',
    cellIdleShadow: 'none',
    cellText: '#f1f5f9',
    cellEventText: '#a5f3fc',
    selectedBg: '#22d3ee',
  },
  default: {
    sectionBg: 'linear-gradient(180deg, #faf5ff 0%, #f8fafc 40%, #e0f2fe 100%)',
    navBg: 'rgba(255,255,255,0.92)',
    navTitle: 'linear-gradient(90deg, #6366f1 0%, #7c3aed 100%)',
    addBg: 'linear-gradient(135deg, #7c3aed 0%, #5b21b6 100%)',
    cellIdle: '#fff',
    cellEvent: 'linear-gradient(135deg, #e0e7ff 0%, #ddd6fe 100%)',
    cellIdleShadow: '0 1px 2px rgba(0,0,0,0.05)',
    cellText: '#1e293b',
    cellEventText: '#7c3aed',
    selectedBg: 'linear-gradient(135deg, #7c3aed 0%, #5b21b6 100%)',
  },
} as const;

function calendarSkin(theme: UiTheme) {
  return CALENDAR_SKINS[theme] ?? CALENDAR_SKINS.default;
}

type CalendarSkin = (typeof CALENDAR_SKINS)[keyof typeof CALENDAR_SKINS];

const MONTH_SLIDE_MS = 280;

function whenTransformEnds(el: HTMLElement, ms: number, onDone: () => void) {
  let finished = false;
  let timer = 0;
  const done = () => {
    if (finished) return;
    finished = true;
    el.removeEventListener('transitionend', onEnd);
    window.clearTimeout(timer);
    onDone();
  };
  const onEnd = (event: TransitionEvent) => {
    if (event.propertyName !== 'transform' || event.target !== el) return;
    done();
  };
  el.addEventListener('transitionend', onEnd);
  timer = window.setTimeout(done, ms + 50);
}

type CalendarGridCell =
  | { type: 'empty' }
  | {
      type: 'day';
      date: Date;
      day: number;
      isToday: boolean;
      eventCount: number;
      kidsEmoji: string | null;
      kidsSticker: string | null;
    };

type CalendarMonthPage = {
  cells: CalendarGridCell[];
  year: number;
  month: number;
  weekRows: number;
};

function ReminderBannerCard({
  banner,
  onOpen,
  onDismiss,
}: {
  banner: ReminderBanner;
  onOpen: () => void;
  onDismiss: () => void;
}) {
  const startX = useRef<number | null>(null);
  const dragX = useRef(0);
  const swiped = useRef(false);
  const [offsetX, setOffsetX] = useState(0);

  const onPointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    swiped.current = false;
    startX.current = event.clientX;
    dragX.current = 0;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* 포인터가 이미 놓인 경우 */
    }
  };

  const onPointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (startX.current == null) return;
    const dx = event.clientX - startX.current;
    dragX.current = dx;
    if (Math.abs(dx) > 8) swiped.current = true;
    setOffsetX(dx);
  };

  const onPointerUp = () => {
    if (startX.current == null) return;
    startX.current = null;
    if (Math.abs(dragX.current) >= 36) {
      onDismiss();
      return;
    }
    setOffsetX(0);
  };

  return (
    <button
      type="button"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onClick={(event) => {
        if (swiped.current) {
          event.preventDefault();
          swiped.current = false;
          return;
        }
        onOpen();
      }}
      className="flex w-full touch-pan-y items-center gap-[1.6cqmin] rounded-2xl bg-white/95 px-[2.2cqmin] py-[1.3cqmin] text-left shadow-md ring-1 ring-violet-300"
      style={offsetX === 0 ? undefined : { transform: `translateX(${offsetX}px)` }}
    >
      <span className="shrink-0 text-[4.2cqmin] leading-none" aria-hidden>
        {banner.stickerEmoji || '📅'}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[3.4cqmin] font-bold leading-tight text-violet-900">
          {banner.title}
        </span>
        <span className="block truncate text-[2.8cqmin] font-medium leading-tight text-violet-700">
          {banner.dateLabel}
        </span>
      </span>
    </button>
  );
}

const CalendarMonthGrid = memo(function CalendarMonthGrid({
  calendarPages,
  selectedDate,
  isKidsTheme,
  uiTheme,
  skin,
  weekDays,
  addLabel,
  monthTitles,
  onPrevMonth,
  onNextMonth,
  onSelectDate,
  onAdd,
  reminderBanners,
  onReminderOpen,
  onReminderDismiss,
  pulseDateKey,
  pulseNonce,
}: {
  calendarPages: CalendarMonthPage[];
  selectedDate: Date | null;
  isKidsTheme: boolean;
  uiTheme: UiTheme;
  skin: CalendarSkin;
  weekDays: string[];
  addLabel: string;
  monthTitles: string[];
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onSelectDate: (date: Date) => void;
  onAdd: () => void;
  reminderBanners: ReminderBanner[];
  onReminderOpen: (banner: ReminderBanner) => void;
  onReminderDismiss: (banner: ReminderBanner) => void;
  pulseDateKey: string | null;
  pulseNonce: number;
}) {
  const calendarGrid = calendarPages[1] ?? { cells: [], year: 0, month: 0, weekRows: 4 };
  const [rocketTick, setRocketTick] = useState(0);
  const handleAddClick = () => {
    if (isKidsTheme) setRocketTick((tick) => tick + 1);
    onAdd();
  };
  const monthBgSrc = isKidsTheme ? KIDS_MONTH_BG[calendarGrid.month] : undefined;
  const monthBg = !!monthBgSrc;
  const monthWash = monthBg ? (KIDS_MONTH_WASH[calendarGrid.month] ?? skin.sectionBg) : skin.sectionBg;
  const monthPadL = '4cqmin';
  const monthPadR = '4.5cqmin';
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    axis: 'none' | 'x';
  } | null>(null);
  const suppressClickRef = useRef(false);
  const animatingRef = useRef(false);
  const offsetRef = useRef(0);

  const pageWidth = () => viewportRef.current?.clientWidth ?? 0;

  const alignTrack = (resetPosition: boolean) => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!viewport || !track) return;
    const width = viewport.clientWidth;
    if (width <= 0) return;
    track.style.width = `${width * 3}px`;
    Array.from(track.children).forEach((node) => {
      if (!(node instanceof HTMLElement)) return;
      node.style.flex = `0 0 ${width}px`;
      node.style.width = `${width}px`;
    });
    if (resetPosition) {
      offsetRef.current = -width;
      track.style.transition = 'none';
      track.style.transform = `translate3d(${-width}px,0,0)`;
    }
  };

  const placeTrack = (targetPx: number, animateMs: number) => {
    const track = trackRef.current;
    if (!track) return;
    offsetRef.current = targetPx;
    track.style.transition = animateMs > 0 ? `transform ${animateMs}ms cubic-bezier(0.22, 1, 0.36, 1)` : 'none';
    track.style.transform = `translate3d(${targetPx}px,0,0)`;
  };

  const finishSlide = (mode: 'snap' | 'next' | 'prev') => {
    if (mode !== 'snap') {
      flushSync(() => {
        if (mode === 'next') onNextMonth();
        else onPrevMonth();
      });
    }
    alignTrack(true);
    animatingRef.current = false;
  };

  useLayoutEffect(() => {
    alignTrack(true);
    const viewport = viewportRef.current;
    if (!viewport) return;
    const observer = new ResizeObserver(() => {
      if (dragRef.current || animatingRef.current) return;
      alignTrack(true);
    });
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [calendarGrid.year, calendarGrid.month]);

  const runMonthSlide = (targetPx: number, mode: 'snap' | 'next' | 'prev') => {
    const width = pageWidth();
    if (width <= 0) {
      finishSlide(mode);
      return;
    }
    const distance = Math.abs(targetPx - offsetRef.current);
    if (distance < 1) {
      finishSlide(mode);
      return;
    }
    const track = trackRef.current;
    if (!track) {
      finishSlide(mode);
      return;
    }
    const duration = Math.round(Math.max(160, Math.min(MONTH_SLIDE_MS, (distance / width) * MONTH_SLIDE_MS)));
    animatingRef.current = true;
    placeTrack(targetPx, duration);
    whenTransformEnds(track, duration, () => finishSlide(mode));
  };

  const onSlidePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (animatingRef.current) {
      suppressClickRef.current = true;
      return;
    }
    suppressClickRef.current = false;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    offsetRef.current = -pageWidth();
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      axis: 'none',
    };
  };

  const onSlidePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId || animatingRef.current) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (drag.axis === 'none') {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dy) >= Math.abs(dx)) {
        dragRef.current = null;
        suppressClickRef.current = true;
        return;
      }
      drag.axis = 'x';
      suppressClickRef.current = true;
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        /* 포인터가 이미 놓인 경우 */
      }
    }
    const width = pageWidth();
    const clamped = Math.max(-width, Math.min(width, dx));
    placeTrack(-width + clamped, 0);
  };

  const onSlidePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (drag.axis !== 'x') return;
    const dx = event.clientX - drag.startX;
    const width = pageWidth();
    const threshold = Math.max(28, Math.min(56, width * 0.2));
    if (Math.abs(dx) < threshold) {
      runMonthSlide(-width, 'snap');
      return;
    }
    const toNext = dx < 0;
    runMonthSlide(toNext ? -2 * width : 0, toNext ? 'next' : 'prev');
  };

  const onSlidePointerLeave = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) return;
    onSlidePointerUp(event);
  };

  const onSlideClickCapture = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!suppressClickRef.current) return;
    suppressClickRef.current = false;
    event.preventDefault();
    event.stopPropagation();
  };

  const onMonthKeyDown = (event: React.KeyboardEvent<HTMLHeadingElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    if (animatingRef.current) return;
    const width = pageWidth();
    const toNext = event.key === 'ArrowRight';
    runMonthSlide(toNext ? -2 * width : 0, toNext ? 'next' : 'prev');
  };

  return (
    <div className="calendar-widget-cq-frame">
      <section
        className={`content-section calendar-widget-section calendar-widget-section--frame${
          isKidsTheme ? ' relative' : ''
        }`}
        style={
          monthBg
            ? {
                backgroundColor: 'transparent',
                backgroundImage: `url('${monthBgSrc}'), ${monthWash}`,
                backgroundRepeat: 'no-repeat',
                backgroundPosition: 'center',
                backgroundSize: '100% 100%',
              }
            : skin.sectionBg !== 'transparent'
              ? { background: skin.sectionBg }
              : undefined
        }
      >
        <div className="section-body calendar-section-body" style={{ gap: monthBg && calendarGrid.month === 0 ? '1cqmin' : '2.2cqmin' }}>
          {reminderBanners.length > 0 ? (
            <div className="relative z-[6] flex shrink-0 flex-col gap-[0.8cqmin]">
              {reminderBanners.map((banner) => (
                <ReminderBannerCard
                  key={`${banner.eventId}:${banner.offsetDays}`}
                  banner={banner}
                  onOpen={() => onReminderOpen(banner)}
                  onDismiss={() => onReminderDismiss(banner)}
                />
              ))}
            </div>
          ) : null}
          <div
            className="calendar-month-block min-h-0"
            style={{ flex: '1 1 0%', minHeight: 0 }}
          >
            <div
              ref={viewportRef}
              className="relative z-[5] flex min-h-0 w-full flex-1 touch-pan-y select-none flex-col overflow-hidden"
              onPointerDown={onSlidePointerDown}
              onPointerMove={onSlidePointerMove}
              onPointerUp={onSlidePointerUp}
              onPointerCancel={onSlidePointerUp}
              onPointerLeave={onSlidePointerLeave}
              onClickCapture={onSlideClickCapture}
            >
              <div ref={trackRef} className="flex h-full min-h-0 w-[300%] shrink-0">
                {calendarPages.map((page, pageIndex) => (
                  <div
                    key={`${page.year}-${page.month}`}
                    className="flex h-full w-1/3 shrink-0 flex-col"
                    style={{ gap: monthBg && page.month === 0 ? '0.8cqmin' : '2.2cqmin' }}
                    inert={pageIndex === 1 ? undefined : true}
                    aria-hidden={pageIndex === 1 ? undefined : true}
                  >
            <div
              className={`relative z-[5] flex shrink-0 items-center justify-center ${monthBg ? 'mx-auto w-[54%] max-w-[68%] self-center' : ''}`}
              style={{
                background: monthBg ? 'transparent' : skin.navBg,
                borderRadius: '999px',
                padding: monthBg ? '1.15cqmin 1.7cqmin' : '1.4cqmin 1.8cqmin',
                boxShadow: monthBg ? 'none' : '0 2px 10px rgba(15,23,42,0.12)',
              }}
            >
              <h4
                tabIndex={pageIndex === 1 ? 0 : -1}
                aria-keyshortcuts={pageIndex === 1 ? 'ArrowLeft ArrowRight' : undefined}
                onKeyDown={pageIndex === 1 ? onMonthKeyDown : undefined}
                className="relative z-[1] m-0 whitespace-nowrap text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60"
                style={{
                  fontSize: monthBg ? '6.2cqmin' : '6.4cqmin',
                  fontWeight: 800,
                  backgroundImage: skin.navTitle,
                  backgroundColor: 'transparent',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                  backgroundClip: 'text',
                }}
              >
                {(monthTitles[pageIndex] ?? '').split('\uE000').map((part, index) => (
                  <span key={index} className={index > 0 ? 'ml-[0.7em]' : undefined}>
                    {part}
                  </span>
                ))}
              </h4>
            </div>
            <div
              className="calendar-grid-wrap relative z-[5]"
              style={
                monthBg
                  ? {
                      paddingLeft: page.month === 0 ? '4cqmin' : monthPadL,
                      paddingRight: page.month === 0 ? '7.5cqmin' : monthPadR,
                    }
                  : undefined
              }
            >
              <div
                className="calendar-grid"
                style={{
                  gap: '1cqmin',
                  gridTemplateRows: `auto repeat(${page.weekRows}, minmax(0, 1fr))`,
                }}
              >
                {weekDays.map((day, i) => (
                  <div
                    key={i}
                    className={`calendar-weekday ${
                      i === 0
                        ? 'calendar-weekday--sun'
                        : i === 6
                          ? 'calendar-weekday--sat'
                          : 'calendar-weekday--mid'
                    }`}
                    style={{
                      background: 'transparent',
                      fontSize: monthBg ? '3.8cqmin' : undefined,
                      marginBottom: monthBg ? '1.2cqmin' : undefined,
                    }}
                  >
                    {day}
                  </div>
                ))}
                {page.cells.map((cell, i) => {
                  if (cell.type === 'empty') {
                    return <div key={`empty-${i}`} aria-hidden />;
                  }
                  const dateKey =
                    cell.date.getFullYear() +
                    '-' +
                    String(cell.date.getMonth() + 1).padStart(2, '0') +
                    '-' +
                    String(cell.date.getDate()).padStart(2, '0');
                  const isPulsing = pulseDateKey === dateKey;
                  const isSelected = selectedDate && selectedDate.getTime() === cell.date.getTime();
                  const congratsFrame = isKidsTheme && isKidsCongratsFrame(cell.kidsSticker);
                  const congratsVariant = congratsFrame && cell.kidsSticker
                    ? kidsCongratsVariant(cell.kidsSticker)
                    : null;
                  return (
                    <button
                      key={isPulsing ? `pulse-${pulseNonce}` : cell.day}
                      type="button"
                      onClick={() => onSelectDate(cell.date)}
                      data-date-key={dateKey}
                      data-congrats={congratsVariant ?? undefined}
                      style={{
                        background: congratsFrame
                          ? isSelected
                            ? 'rgba(124,58,237,0.16)'
                            : cell.isToday
                              ? 'rgba(251,191,36,0.2)'
                              : 'transparent'
                          : isSelected
                            ? skin.selectedBg
                            : cell.isToday
                              ? (uiTheme === 'highend_glass' ? 'rgba(251, 191, 36, 0.85)' : 'linear-gradient(135deg, #fbbf24 0%, #f59e0b 100%)')
                              : cell.eventCount > 0
                                ? skin.cellEvent
                                : skin.cellIdle,
                        color: congratsFrame
                          ? isSelected
                            ? '#5b21b6'
                            : '#1e293b'
                          : isSelected || cell.isToday ? '#fff' : cell.eventCount > 0 ? skin.cellEventText : skin.cellText,
                        fontWeight: cell.isToday || isSelected || cell.eventCount > 0 ? '700' : '500',
                        boxShadow: congratsFrame
                          ? isSelected
                            ? '0 0 0 0.35cqmin #7c3aed'
                            : 'none'
                          : uiTheme === 'highend_glass'
                            ? 'none'
                            : isSelected
                              ? '0 4px 12px rgba(124, 58, 237, 0.4), inset 0 -2px 4px rgba(0,0,0,0.15)'
                              : cell.isToday
                                ? '0 4px 12px rgba(245, 158, 11, 0.4), inset 0 -2px 4px rgba(0,0,0,0.15)'
                                : cell.eventCount > 0
                                  ? '0 2px 6px rgba(124, 58, 237, 0.2)'
                                  : skin.cellIdleShadow,
                        borderRadius: '14px',
                      }}
                      className={`calendar-day-cell focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60${
                        congratsFrame ? ' calendar-day-cell--congrats' : ''
                      }${isPulsing ? ' calendar-day-cell--remind-pulse' : ''}`}
                    >
                      {congratsFrame && cell.kidsSticker ? (
                        <>
                          <img
                            src={cell.kidsSticker}
                            alt=""
                            aria-hidden
                            className="calendar-day-cell-congrats-frame"
                          />
                          <span className="calendar-day-cell-congrats-num">{cell.day}</span>
                          {cell.kidsEmoji ? (
                            <span
                              aria-hidden
                              className="pointer-events-none absolute left-1/2 top-[62%] z-[2] -translate-x-1/2 text-[3cqmin] leading-none drop-shadow-[0_0_0.45cqmin_#fff]"
                            >
                              {cell.kidsEmoji}
                            </span>
                          ) : null}
                        </>
                      ) : (
                        <>
                          <span>{cell.day}</span>
                          {cell.kidsEmoji ? (
                            <span
                              aria-hidden
                              className="mt-[0.2cqmin] flex h-[3.2cqmin] w-[3.2cqmin] items-center justify-center text-[3cqmin] leading-none"
                            >
                              {cell.kidsEmoji}
                            </span>
                          ) : cell.kidsSticker ? (
                            <img
                              src={cell.kidsSticker}
                              alt=""
                              aria-hidden
                              className="mt-[0.2cqmin] h-[3.2cqmin] w-[3.2cqmin] bg-transparent object-contain"
                            />
                          ) : (
                            cell.eventCount > 0 && (
                              <span
                                className={`calendar-day-cell-count ${
                                  isSelected || cell.isToday ? 'text-white/90' : 'text-violet-600'
                                }`}
                              >
                                {cell.eventCount}개
                              </span>
                            )
                          )}
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div
            className="relative z-[2] w-full"
            style={monthBg ? { paddingLeft: `calc(${monthPadL} + 5cqmin)`, paddingRight: `calc(${monthPadR} + 5cqmin)` } : undefined}
          >
            {isKidsTheme && rocketTick > 0 ? (
              <img
                key={rocketTick}
                src="/family-calendar/emojis/rocket.webp"
                alt=""
                aria-hidden
                className="calendar-kids-rocket pointer-events-none absolute left-1/2 z-[6] w-[16cqmin] bg-transparent"
              />
            ) : null}
            <button
              type="button"
              onClick={handleAddClick}
              className="calendar-kids-add-btn relative z-[2] w-full rounded-full border-0 outline-none appearance-none transition-transform duration-200 hover:-translate-y-0.5 focus:outline-none focus-visible:outline-none"
              style={{
                padding: monthBg ? '2.2cqmin 2.4cqmin' : '2.8cqmin 3cqmin',
                borderRadius: '999px',
                background: skin.addBg,
                color: '#fff',
                fontWeight: 700,
                fontSize: monthBg ? '3.5cqmin' : '4.2cqmin',
                border: 'none',
                outline: 'none',
                boxShadow: 'none',
                WebkitAppearance: 'none',
                appearance: 'none',
                WebkitTapHighlightColor: 'transparent',
                overflow: 'hidden',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '1.5cqmin',
              }}
            >
              <Plus className="calendar-add-btn-icon" style={monthBg ? { width: '4.6cqmin', height: '4.6cqmin' } : undefined} />
              {addLabel}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
});

interface FamilyCalendarSectionProps {
  events: FamilyEvent[];
  onEventsChange: (events: FamilyEvent[]) => void;
  userId: string;
  currentGroupId: string | null;
  getCurrentKey: () => string;
  CryptoService: {
    encrypt: (data: any, key: string) => string;
    decrypt: (cipher: string, key: string) => any;
  };
  sanitizeInput: (input: string | null | undefined, maxLength?: number) => string;
  eventAuthorNames: Record<string, string>;
  familyRoleByUserId: Record<string, 'mom' | 'dad' | 'son' | 'daughter' | 'grandpa' | 'grandma' | 'other' | null>;
  getFamilyRoleEmoji: (role: 'mom' | 'dad' | 'son' | 'daughter' | 'grandpa' | 'grandma' | 'other' | null) => string;
  getFamilyRoleLabel: (lang: any, role: 'mom' | 'dad' | 'son' | 'daughter' | 'grandpa' | 'grandma' | 'other' | null) => string;
  lang: any;
  /** 대시보드에서 내려줌 — 내부 useGroup 금지(memo가 깨져 위젯 클릭 시 전체 재렌더됨) */
  uiTheme: UiTheme;
  /**
   * 채팅 위젯에서 "일정 추가" 클릭 시 이 컴포넌트가 소유한 캘린더 모달을 열어주는 함수를 외부에 노출.
   * page.tsx에서 ref를 생성해 내려주면, 마운트 후 ref.current에 함수가 채워진다.
   * (메모·렌더 사이클에 영향 없도록 ref 패턴 사용)
   */
  openFromChatRef?: React.MutableRefObject<((titlePrefill: string) => void) | undefined>;
  translations: {
    section_title_calendar: string;
    calendar_sun: string;
    calendar_mon: string;
    calendar_tue: string;
    calendar_wed: string;
    calendar_thu: string;
    calendar_fri: string;
    calendar_sat: string;
    calendar_day_events_title: string;
    event_add_title: string;
    event_edit_title: string;
    event_update_btn: string;
    event_start_date: string;
    event_end_date: string;
    event_end_unset: string;
    event_single_date: string;
    event_picker_start: string;
    event_picker_end: string;
    event_picker_year_month: string;
    event_title_label: string;
    event_title_placeholder: string;
    event_desc_label: string;
    event_desc_placeholder: string;
    event_emoji_label: string;
    event_emoji_health: string;
    event_emoji_kids: string;
    event_emoji_together: string;
    event_emoji_celebrate: string;
    event_repeat_label: string;
    event_repeat_none: string;
    event_repeat_monthly: string;
    event_repeat_yearly: string;
    event_remind_label: string;
    event_remind_1d: string;
    event_remind_3d: string;
    event_remind_1w: string;
    event_remind_2w: string;
    event_remind_1m: string;
    calendar_celebrate_confirm: string;
    event_submit_btn: string;
    event_title_required: string;
    event_date_invalid: string;
    event_title_invalid: string;
    event_author: string;
    event_no_events: string;
    event_add_hint: string;
    event_save_failed: string;
    delete_failed_retry: string;
    me: string;
    unknown: string;
    cancel: string;
    close: string;
    delete: string;
    delete_confirm: string;
    edit?: string;
  };
}

export const FamilyCalendarSection = memo(function FamilyCalendarSection({
  events: eventsSeed,
  onEventsChange,
  userId,
  currentGroupId,
  getCurrentKey,
  CryptoService,
  sanitizeInput,
  eventAuthorNames,
  familyRoleByUserId,
  getFamilyRoleEmoji,
  getFamilyRoleLabel,
  lang,
  uiTheme,
  translations: t,
  openFromChatRef,
}: FamilyCalendarSectionProps) {
  const [events, setEvents] = useState(eventsSeed);
  const persistEvents = useCallback(
    (next: FamilyEvent[]) => {
      setEvents(next);
      onEventsChange(next);
    },
    [onEventsChange],
  );
  const eventsSeedRef = useRef(eventsSeed);
  eventsSeedRef.current = eventsSeed;
  useEffect(() => {
    setEvents(eventsSeedRef.current);
  }, [currentGroupId]);
  const intlLocale = intlLocaleForLang(lang as LangCode);
  const formatMonthYear = useCallback(
    (y: number, mZeroBased: number) => {
      const date = new Date(y, mZeroBased, 1);
      const year = date.toLocaleDateString(intlLocale, { year: 'numeric' });
      const month = date.toLocaleDateString(intlLocale, { month: 'long' });
      const combined = date.toLocaleDateString(intlLocale, { year: 'numeric', month: 'long' });
      const yearAt = combined.indexOf(year);
      const monthAt = combined.indexOf(month);
      if (yearAt < 0 || monthAt < 0) return combined;
      return yearAt < monthAt ? `${year}\uE000${month}` : `${month}\uE000${year}`;
    },
    [intlLocale],
  );
  const formatLongDate = useCallback(
    (d: Date) => d.toLocaleDateString(intlLocale, { year: 'numeric', month: 'long', day: 'numeric' }),
    [intlLocale],
  );

  const isKidsTheme = uiTheme === 'kids_friendly';
  const skin = calendarSkin(uiTheme);

  const isKidsThemeRef = useRef(isKidsTheme);
  isKidsThemeRef.current = isKidsTheme;
  const translationsRef = useRef(t);
  translationsRef.current = t;
  const sanitizeInputRef = useRef(sanitizeInput);
  sanitizeInputRef.current = sanitizeInput;
  const submitEventRef = useRef<(payload: CalendarEventSubmitPayload) => void>(() => {});
  const eventsRef = useRef(events);
  eventsRef.current = events;

  type CelebrateState = {
    eventDate: string;
    eventDateLabel: string;
    items: CelebrateItem[];
    birthdayFrameSrc: string | null;
  };
  const [celebrate, setCelebrate] = useState<CelebrateState | null>(null);
  const [reminderBanners, setReminderBanners] = useState<ReminderBanner[]>([]);
  const [bannerDismissTick, setBannerDismissTick] = useState(0);
  const [pulseDateKey, setPulseDateKey] = useState<string | null>(null);
  const [pulseNonce, setPulseNonce] = useState(0);
  const [sendReadyTick, setSendReadyTick] = useState(0);
  const [residenceCountry, setResidenceCountry] = useState<string | null>(null);
  const [creatorCountries, setCreatorCountries] = useState<Record<string, string>>({});
  const formatLongDateRef = useRef(formatLongDate);
  formatLongDateRef.current = formatLongDate;
  const pulseDateAfterMonthRef = useRef<string | null>(null);
  const pendingPulseIdRef = useRef<string | null>(null);

  const clearPulseQuery = useCallback(() => {
    if (typeof window === 'undefined') return;
    try {
      const url = new URL(window.location.href);
      if (!url.searchParams.has('celebrate') && !url.searchParams.has('pulseEvent')) return;
      url.searchParams.delete('celebrate');
      url.searchParams.delete('pulseEvent');
      const next = `${url.pathname}${url.search}${url.hash}`;
      window.history.replaceState(window.history.state, '', next);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    if (!currentGroupId) return;
    const dismissed = readIdSet(eventDayDismissKey(currentGroupId));
    const group = eventDayCelebrateItems(
      events,
      new Date(),
      (event) =>
        resolveEventTimeZone(
          event.event_timezone,
          event.created_by ? creatorCountries[event.created_by] : null,
        ),
      dismissed,
      t.section_title_calendar,
    );
    if (!group) {
      setCelebrate((prev) => (prev ? null : prev));
      return;
    }
    const next = celebrateFromItems(
      { eventDate: group.eventDate, items: group.items },
      formatLongDate,
      '',
    );
    setCelebrate((prev) => {
      if (
        prev &&
        prev.eventDate === next.eventDate &&
        prev.eventDateLabel === next.eventDateLabel &&
        prev.birthdayFrameSrc === next.birthdayFrameSrc &&
        sameCelebrateItems(prev.items, next.items)
      ) {
        return prev;
      }
      return next;
    });
  }, [currentGroupId, events, creatorCountries, formatLongDate, t.section_title_calendar, sendReadyTick]);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    void supabase
      .from('profiles')
      .select('country_code')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled) setResidenceCountry(data?.country_code ? String(data.country_code) : null);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    const ids = [...new Set(events.map((event) => event.created_by).filter((id): id is string => !!id))];
    if (ids.length === 0) return;
    let cancelled = false;
    void supabase
      .from('profiles')
      .select('id, country_code')
      .in('id', ids)
      .then(({ data }) => {
        if (cancelled) return;
        const next: Record<string, string> = {};
        for (const row of data || []) {
          if (row.country_code) next[String(row.id)] = String(row.country_code);
        }
        setCreatorCountries((prev) => {
          const prevKeys = Object.keys(prev);
          const nextKeys = Object.keys(next);
          if (prevKeys.length === nextKeys.length && nextKeys.every((key) => prev[key] === next[key])) return prev;
          return next;
        });
      });
    return () => {
      cancelled = true;
    };
  }, [events]);

  useEffect(() => {
    const now = Date.now();
    let wait = Number.POSITIVE_INFINITY;
    for (const event of events) {
      const eventDate = toDateOnly(event.event_date);
      if (!eventDate) continue;
      const zone = resolveEventTimeZone(
        event.event_timezone,
        event.created_by ? creatorCountries[event.created_by] : null,
      );
      for (const offset of normalizeRemindOffsets(event.remind_offsets)) {
        const fire = reminderFireAt(eventDate, event.event_time, zone, offset);
        if (!fire) continue;
        const delta = fire.getTime() - now;
        if (delta > 0 && delta < wait) wait = delta;
      }
      const untilMidnight = msUntilNextLocalDate(new Date(now), zone);
      if (untilMidnight != null && untilMidnight < wait) wait = untilMidnight;
    }
    if (!Number.isFinite(wait)) return;
    const id = window.setTimeout(() => setSendReadyTick((tick) => tick + 1), Math.min(wait, 2_147_000_000));
    return () => window.clearTimeout(id);
  }, [events, creatorCountries, sendReadyTick]);

  useEffect(() => {
    if (!currentGroupId) {
      setReminderBanners((prev) => (prev.length === 0 ? prev : []));
      return;
    }
    const dismissed = readIdSet(bannerDismissKey(currentGroupId));
    const next: ReminderBanner[] = [];
    for (const event of events) {
      const eventId = String(event.id);
      if (!isSavedEventId(eventId)) continue;
      const eventDate = toDateOnly(event.event_date);
      if (!eventDate) continue;
      const zone = resolveEventTimeZone(
        event.event_timezone,
        event.created_by ? creatorCountries[event.created_by] : null,
      );
      for (const offset of normalizeRemindOffsets(event.remind_offsets)) {
        const fireDate = visibleReminderFireDay(eventDate, event.event_time, zone, offset);
        if (!fireDate || dismissed.has(bannerDismissId(eventId, offset, fireDate))) continue;
        const parsed = dateFromKey(eventDate);
        next.push({
          eventId,
          offsetDays: offset,
          fireDate,
          eventDate,
          title: event.title?.trim() || t.section_title_calendar,
          dateLabel: parsed ? formatLongDate(parsed) : eventDate,
          stickerEmoji: normalizeCalendarStickerEmoji(event.sticker_emoji),
        });
      }
    }
    setReminderBanners((prev) => (sameReminderBanners(prev, next) ? prev : next));
  }, [currentGroupId, events, creatorCountries, formatLongDate, t.section_title_calendar, sendReadyTick, bannerDismissTick]);

  const handleCelebrateConfirm = useCallback(async () => {
    const current = celebrate;
    if (current && current.items.length > 0 && currentGroupId) {
      const dismissed = readIdSet(eventDayDismissKey(currentGroupId));
      for (const item of current.items) {
        dismissed.add(eventDayDismissId(item.eventId, current.eventDate));
      }
      writeIdSet(eventDayDismissKey(currentGroupId), dismissed);
    }
    setCelebrate(null);
    clearPulseQuery();

    if (!currentGroupId || !current) return;
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) return;
      await fetch('/api/notifications', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          groupId: currentGroupId,
          entityIds: current.items.map((item) => item.eventId),
          eventType: 'CALENDAR_EVENT_REMINDER',
        }),
      });
    } catch {
      /* ignore */
    }
  }, [celebrate, clearPulseQuery, currentGroupId]);

  const fireConfetti = useCallback(() => {
    import('canvas-confetti').then(({ default: confetti }) => {
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { x: 0.5, y: 0.6 },
        colors: ['#7c3aed', '#db2777', '#fbbf24', '#34d399', '#60a5fa'],
        ticks: 200,
      });
    });
  }, []);

  const fireUpdateConfetti = useCallback(() => {
    import('canvas-confetti').then(({ default: confetti }) => {
      const canvas = document.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.cssText =
        'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:10050';
      document.body.appendChild(canvas);
      const fire = confetti.create(canvas, { resize: true, useWorker: false });
      const colors = ['#7c3aed', '#db2777', '#fbbf24', '#34d399', '#60a5fa'];
      const sparkle = (x: number, y: number) => {
        fire({
          particleCount: 32,
          spread: 360,
          startVelocity: 22,
          origin: { x, y },
          colors,
          ticks: 140,
          gravity: 0.85,
          scalar: 1.15,
          shapes: ['star'],
        });
      };
      sparkle(0.28, 0.22);
      sparkle(0.72, 0.2);
      setTimeout(() => sparkle(0.5, 0.16), 180);
      setTimeout(() => {
        fire.reset();
        canvas.remove();
      }, 2500);
    });
  }, []);

  const [calendarMonth, setCalendarMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const selectedDateRef = useRef(selectedDate);
  selectedDateRef.current = selectedDate;
  const calendarMonthRef = useRef(calendarMonth);
  calendarMonthRef.current = calendarMonth;

  const pulseClearRef = useRef<number | null>(null);
  const playPulse = useCallback((eventDate: string) => {
    setPulseDateKey(eventDate);
    setPulseNonce((nonce) => nonce + 1);
    if (pulseClearRef.current != null) window.clearTimeout(pulseClearRef.current);
    pulseClearRef.current = window.setTimeout(() => {
      pulseClearRef.current = null;
      setPulseDateKey((current) => (current === eventDate ? null : current));
    }, 1500);
  }, []);

  const focusEventDate = useCallback((eventDate: string) => {
    const parsed = dateFromKey(eventDate);
    if (!parsed) return;
    const shown = calendarMonthRef.current;
    if (shown.getFullYear() !== parsed.getFullYear() || shown.getMonth() !== parsed.getMonth()) {
      pulseDateAfterMonthRef.current = eventDate;
      setCalendarMonth(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
      return;
    }
    playPulse(eventDate);
  }, [playPulse]);

  useEffect(() => {
    const target = pulseDateAfterMonthRef.current;
    if (!target) return;
    const parsed = dateFromKey(target);
    if (!parsed) return;
    if (calendarMonth.getFullYear() !== parsed.getFullYear() || calendarMonth.getMonth() !== parsed.getMonth()) return;
    pulseDateAfterMonthRef.current = null;
    playPulse(target);
  }, [calendarMonth, playPulse]);

  const tryPulsePending = useCallback(() => {
    const eventId = pendingPulseIdRef.current;
    if (!eventId) return;
    const event = eventsRef.current.find((item) => String(item.id) === eventId);
    const eventDate = toDateOnly(event?.event_date);
    if (!eventDate) return;
    pendingPulseIdRef.current = null;
    focusEventDate(eventDate);
    clearPulseQuery();
  }, [clearPulseQuery, focusEventDate]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const eventId = pulseEventIdFromSearch(window.location.search);
    if (eventId && isSavedEventId(eventId)) pendingPulseIdRef.current = eventId;
    tryPulsePending();
  }, [events, tryPulsePending]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; url?: string } | null;
      if (!data || data.type !== 'NOTIFICATION_OPEN' || typeof data.url !== 'string') return;
      let parsed: URL;
      try {
        parsed = new URL(data.url, window.location.origin);
      } catch {
        return;
      }
      const eventId = pulseEventIdFromSearch(parsed.search);
      if (!eventId || !isSavedEventId(eventId)) return;
      pendingPulseIdRef.current = eventId;
      tryPulsePending();
    };
    navigator.serviceWorker?.addEventListener('message', onMessage);
    return () => navigator.serviceWorker?.removeEventListener('message', onMessage);
  }, [tryPulsePending]);

  const markReminderRead = useCallback(async (eventId: string) => {
    if (!currentGroupId) return;
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) return;
      await fetch('/api/notifications', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          groupId: currentGroupId,
          entityIds: [eventId],
          eventType: 'CALENDAR_EVENT_REMINDER',
        }),
      });
    } catch {
      /* ignore */
    }
  }, [currentGroupId]);

  const handleReminderOpen = useCallback((banner: ReminderBanner) => {
    void markReminderRead(banner.eventId);
    focusEventDate(banner.eventDate);
  }, [focusEventDate, markReminderRead]);

  const handleReminderDismiss = useCallback((banner: ReminderBanner) => {
    if (!currentGroupId) return;
    const dismissed = readIdSet(bannerDismissKey(currentGroupId));
    dismissed.add(bannerDismissId(banner.eventId, banner.offsetDays, banner.fireDate));
    writeIdSet(bannerDismissKey(currentGroupId), dismissed);
    setBannerDismissTick((tick) => tick + 1);
  }, [currentGroupId]);

  const { addEvent, updateEvent, deleteEvent } = useFamilyCalendar({
    currentGroupId,
    userId,
    getCurrentKey,
    CryptoService,
    onEventsChange: persistEvents,
    currentEvents: events,
  });

  const eventMatchesDate = useCallback((e: FamilyEvent, dateKey: string): boolean => {
    if (e.repeat_type === 'monthly') {
      const dayMatch = dateKey.substring(8, 10);
      return e.day === dayMatch.replace(/^0/, '');
    } else if (e.repeat_type === 'yearly') {
      const monthDay = dateKey.substring(5, 10);
      const [mm, dd] = monthDay.split('-');
      const MONTH_NAMES = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
      const monthName = MONTH_NAMES[parseInt(mm, 10) - 1] ?? '';
      return e.month === monthName && e.day === dd.replace(/^0/, '');
    } else {
      // 기간 이벤트: end_date > event_date 이면 범위 전체에 표시
      if (e.end_date && e.end_date > e.event_date) {
        return dateKey >= e.event_date && dateKey <= e.end_date;
      }
      return e.event_date === dateKey;
    }
  }, []);

  const calendarPages = useMemo(() => {
    const today = new Date();
    const todayKey =
      today.getFullYear() +
      '-' +
      String(today.getMonth() + 1).padStart(2, '0') +
      '-' +
      String(today.getDate()).padStart(2, '0');
    const buildPage = (monthDate: Date): CalendarMonthPage => {
      const y = monthDate.getFullYear();
      const m = monthDate.getMonth();
      const firstDay = new Date(y, m, 1).getDay();
      const daysInMonth = new Date(y, m + 1, 0).getDate();
      const cells: CalendarGridCell[] = [];

      for (let i = 0; i < firstDay; i++) cells.push({ type: 'empty' });

      for (let d = 1; d <= daysInMonth; d++) {
        const date = new Date(y, m, d);
        const key = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
        const matched = (events || []).filter((e) => eventMatchesDate(e, key));
        const kidsEmoji = isKidsTheme && matched.length > 0 ? firstCalendarStickerEmoji(matched) : null;
        // 생일(congrats) 프레임은 선택 이모지와 공존. 그 외 자동 스티커는 이모지 없을 때만.
        const titles = isKidsTheme && matched.length > 0 ? matched.map((e) => e.title) : [];
        const autoSticker = titles.length > 0 ? kidsStickerFromTitles(titles, key) : null;
        const kidsSticker =
          autoSticker && isKidsCongratsFrame(autoSticker)
            ? autoSticker
            : !kidsEmoji
              ? autoSticker
              : null;
        cells.push({
          type: 'day',
          date,
          day: d,
          isToday: key === todayKey,
          eventCount: matched.length,
          kidsEmoji,
          kidsSticker,
        });
      }

      return { cells, year: y, month: m, weekRows: Math.max(4, Math.ceil(cells.length / 7)) };
    };

    return [-1, 0, 1].map((offset) =>
      buildPage(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + offset, 1)),
    );
  }, [calendarMonth, events, eventMatchesDate, isKidsTheme]);

  const eventsOnSelectedDate = useMemo(() => {
    if (!selectedDate) return [];
    const key =
      selectedDate.getFullYear() +
      '-' +
      String(selectedDate.getMonth() + 1).padStart(2, '0') +
      '-' +
      String(selectedDate.getDate()).padStart(2, '0');
    return (events || []).filter((e) => eventMatchesDate(e, key));
  }, [selectedDate, events, eventMatchesDate]);

  const openCreateEventModal = (initialDate: Date, prefillTitle?: string) => {
    openCalendarEventModal({
      isKidsTheme: isKidsThemeRef.current,
      initialDate,
      editingEvent: null,
      translations: translationsRef.current,
      sanitizeInput: (input, maxLength) => sanitizeInputRef.current(input, maxLength),
      prefillTitle,
      countryCode: residenceCountry,
      lang,
      onSubmit: (payload) => submitEventRef.current(payload),
    });
  };

  const openEventModal = useCallback(() => {
    openCreateEventModal(selectedDateRef.current || new Date());
  }, []);

  const handlePrevMonth = useCallback(() => {
    setCalendarMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  }, []);

  const handleNextMonth = useCallback(() => {
    setCalendarMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  }, []);

  const openEditEventModal = (event: FamilyEvent) => {
    if (event.created_by != null && String(event.created_by).trim() !== String(userId).trim()) {
      return;
    }
    const idStr = String(event.id);
    if (/^\d+$/.test(idStr)) {
      return;
    }
    const d = event.event_date ? new Date(event.event_date + 'T12:00:00') : selectedDate || new Date();
    openCalendarEventModal({
      isKidsTheme: isKidsThemeRef.current,
      initialDate: d,
      editingEvent: event,
      translations: translationsRef.current,
      sanitizeInput: (input, maxLength) => sanitizeInputRef.current(input, maxLength),
      countryCode: residenceCountry,
      lang,
      onSubmit: (payload) => submitEventRef.current(payload),
    });
  };

  const handleEventSubmit = (payload: CalendarEventSubmitPayload) => {

    if (payload.editingEventId) {
      const previousEvents = events;
      const nextEvents = events.map((e) =>
        String(e.id) === payload.editingEventId
          ? {
              ...e,
              month: payload.month,
              day: payload.day,
              title: payload.title,
              desc: payload.desc,
              event_date: payload.event_date,
              end_date: payload.end_date,
              repeat_type: payload.repeat_type,
              sticker_emoji: payload.sticker_emoji,
              remind_offsets: payload.remind_offsets,
              event_time: payload.event_time,
              event_timezone: payload.event_timezone,
            }
          : e,
      );
      startTransition(() => {
        persistEvents(nextEvents);
      });
      if (isKidsThemeRef.current) {
        requestAnimationFrame(() => {
          window.setTimeout(fireUpdateConfetti, 0);
        });
      }

      updateEvent({
        id: payload.editingEventId,
        month: payload.month,
        day: payload.day,
        title: payload.title,
        desc: payload.desc,
        event_date: payload.event_date,
        end_date: payload.end_date,
        repeat_type: payload.repeat_type,
        sticker_emoji: payload.sticker_emoji,
        remind_offsets: payload.remind_offsets,
        event_time: payload.event_time,
        event_timezone: payload.event_timezone,
      }).catch((error) => {
        console.error('일정 수정 실패, 복구 중:', error);
        persistEvents(previousEvents);
      });
      return;
    }

    const newEventId = Date.now();
    const newEvent: FamilyEvent = {
      id: newEventId,
      month: payload.month,
      day: payload.day,
      title: payload.title,
      desc: payload.desc,
      event_date: payload.event_date,
      end_date: payload.end_date,
      repeat_type: payload.repeat_type,
      sticker_emoji: payload.sticker_emoji,
      remind_offsets: payload.remind_offsets,
      event_time: payload.event_time,
      event_timezone: payload.event_timezone,
      created_by: userId,
      created_at: new Date(newEventId).toISOString(),
    };

    startTransition(() => {
      persistEvents([newEvent, ...events]);
    });

    if (isKidsThemeRef.current) {
      setTimeout(fireConfetti, 500);
    }

    addEvent(newEvent).catch((error) => {
      console.error('일정 저장 실패, 복구 중:', error);
      persistEvents(events.filter((e) => e.id !== newEvent.id));
    });
  };
  submitEventRef.current = handleEventSubmit;

  if (openFromChatRef) {
    openFromChatRef.current = (titlePrefill: string) => {
      openCreateEventModal(new Date(), titlePrefill);
    };
  }

  const handleDeleteEvent = async (eventId: number | string) => {
    if (!confirm(t.delete_confirm)) return;

    const eventToDelete = events.find((e) => e.id === eventId);

    // 작성자만 삭제 가능
    if (eventToDelete && eventToDelete.created_by != null && String(eventToDelete.created_by).trim() !== String(userId).trim()) {
      alert('작성자만 삭제할 수 있습니다.');
      return;
    }

    // 낙관적 업데이트
    const previousEvents = events;
    persistEvents(events.filter((e) => e.id !== eventId));

    try {
      await deleteEvent(eventId);
    } catch (error) {
      console.error('일정 삭제 실패, 복구 중:', error);
      if (eventToDelete) {
        persistEvents([...previousEvents].sort((a, b) => {
          const monthOrder: { [key: string]: number } = {
            JAN: 1,
            FEB: 2,
            MAR: 3,
            APR: 4,
            MAY: 5,
            JUN: 6,
            JUL: 7,
            AUG: 8,
            SEP: 9,
            OCT: 10,
            NOV: 11,
            DEC: 12,
          };
          const monthDiff = (monthOrder[a.month] || 0) - (monthOrder[b.month] || 0);
          if (monthDiff !== 0) return monthDiff;
          return parseInt(a.day) - parseInt(b.day);
        }));
      }
      alert(t.delete_failed_retry);
    }
  };

  const weekDays = useMemo(
    () => [t.calendar_sun, t.calendar_mon, t.calendar_tue, t.calendar_wed, t.calendar_thu, t.calendar_fri, t.calendar_sat],
    [t],
  );
  const hasSelection = selectedDate != null;
  const monthTitles = useMemo(
    () => calendarPages.map((page) => formatMonthYear(page.year, page.month).toUpperCase()),
    [calendarPages, formatMonthYear],
  );

  return (
      <div
        className={`calendar-widget-stack relative${
          hasSelection ? ' calendar-widget-stack--expanded' : ''
        }`}
      >
        {celebrate && celebrate.items[0] ? (
          <div className="pointer-events-none absolute inset-x-0 top-0 z-[40] h-[var(--widget-scale-box-h,var(--widget-min-h,auto))] overflow-hidden [container-type:size]">
            <CalendarCelebrateOverlay
              eventId={celebrate.items[0].eventId}
              title={celebrate.items[0].title}
              eventDateLabel={celebrate.eventDateLabel}
              stickerEmoji={celebrate.items[0].stickerEmoji}
              birthdayFrameSrc={celebrate.birthdayFrameSrc}
              items={celebrate.items}
              confirmLabel={t.calendar_celebrate_confirm}
              onConfirm={() => {
                void handleCelebrateConfirm();
              }}
            />
          </div>
        ) : null}
        {/* 상세 패널은 프레임 밖(아래)으로 분리해 날짜 셀 CQ 스케일 유지 */}
        <CalendarMonthGrid
          calendarPages={calendarPages}
          selectedDate={selectedDate}
          isKidsTheme={isKidsTheme}
          uiTheme={uiTheme}
          skin={skin}
          weekDays={weekDays}
          addLabel={t.event_add_title}
          monthTitles={monthTitles}
          onPrevMonth={handlePrevMonth}
          onNextMonth={handleNextMonth}
          onSelectDate={setSelectedDate}
          onAdd={openEventModal}
          reminderBanners={reminderBanners}
          onReminderOpen={handleReminderOpen}
          onReminderDismiss={handleReminderDismiss}
          pulseDateKey={pulseDateKey}
          pulseNonce={pulseNonce}
        />

            {selectedDate && (
              <div className="calendar-detail-panel">
                <div className="calendar-detail-header">
                  <h4 className="calendar-detail-title">
                    <CalendarDays className="calendar-detail-title-icon" />
                    {t.calendar_day_events_title.replace(/\{date\}/g, formatLongDate(selectedDate))}
                  </h4>
                  <button
                    type="button"
                    onClick={() => setSelectedDate(null)}
                    className="calendar-detail-close-btn transition-all duration-200 hover:border-slate-300 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60"
                  >
                    <X className="calendar-nav-btn-icon" />
                    {t.close}
                  </button>
                </div>
                {eventsOnSelectedDate.length > 0 ? (
                  <div className="calendar-detail-events">
                    {eventsOnSelectedDate.map((e) => {
                      const reminderLine = reminderOffsetLine(e.remind_offsets, t);
                      return (
                      <div
                        key={e.id}
                        className="calendar-event-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_24px_rgba(124,58,237,0.12)]"
                      >
                        <div className="flex items-start justify-between" style={{ gap: '2.5cqmin' }}>
                          <div className="min-w-0 flex-1">
                            <h5 className="calendar-event-card-title">
                              {e.event_time ? <span className="mr-[0.4em]">{e.event_time}</span> : null}
                              {e.title}
                              {reminderLine ? (
                                <span className="ml-[0.35em] align-middle font-normal text-slate-500">
                                  <span aria-hidden="true">🔔 </span>
                                  <span>({reminderLine})</span>
                                </span>
                              ) : null}
                            </h5>
                            {(e.repeat_type === 'monthly' || e.repeat_type === 'yearly') && (
                              <p className="calendar-event-card-meta text-violet-600">
                                {e.repeat_type === 'monthly' ? t.event_repeat_monthly : t.event_repeat_yearly}
                              </p>
                            )}
                            {e.created_by == null ? (
                              <p className="calendar-event-card-meta text-slate-500">
                                {t.event_author}: {getCommonTranslation(lang, 'former_member')}
                              </p>
                            ) : (
                              <p className="calendar-event-card-meta text-slate-500">
                                {t.event_author}:{' '}
                                {e.created_by === userId ? t.me : eventAuthorNames[e.created_by] ?? t.unknown}
                                {familyRoleByUserId[e.created_by]
                                  ? ` ${getFamilyRoleEmoji(familyRoleByUserId[e.created_by])} ${getFamilyRoleLabel(lang, familyRoleByUserId[e.created_by])}`
                                  : ''}
                              </p>
                            )}
                            {e.desc && (
                              <p className="calendar-event-card-desc">{e.desc}</p>
                            )}
                            {e.created_at && (
                              <p className="calendar-event-card-meta mb-0 text-slate-400" style={{ marginTop: '1.5cqmin' }}>
                                등록: {new Date(e.created_at).toLocaleString('ko-KR')}
                              </p>
                            )}
                          </div>
                          {e.created_by != null && String(e.created_by).trim() === String(userId).trim() && (
                            <div className="flex shrink-0 flex-col gap-1">
                              <button
                                type="button"
                                onClick={() => openEditEventModal(e)}
                                className="cursor-pointer rounded-md border-none bg-transparent text-violet-600 hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/60"
                                style={{ padding: '1.5cqmin' }}
                                aria-label={t.edit || '수정'}
                              >
                                <svg className="calendar-nav-btn-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteEvent(e.id)}
                                className="cursor-pointer rounded-md border-none bg-transparent text-red-500 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400/60"
                                style={{ padding: '1.5cqmin' }}
                                aria-label={t.delete}
                              >
                                <svg className="calendar-nav-btn-icon" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                                </svg>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="calendar-detail-empty">
                    <Calendar className="calendar-detail-empty-icon" />
                    <p className="calendar-detail-empty-text">{t.event_no_events}</p>
                    <p className="calendar-detail-empty-hint">{t.event_add_hint}</p>
                  </div>
                )}
              </div>
            )}
      </div>
  );
});

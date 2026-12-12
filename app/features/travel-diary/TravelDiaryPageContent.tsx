'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useRouter } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useGroup } from '@/app/contexts/GroupContext';
import { useLanguage } from '@/app/contexts/LanguageContext';
import { getTravelDiaryTranslation } from '@/lib/translations/travel-diary';
import type {
  TravelTrip,
  TravelAccommodation,
  TravelAttraction,
  TravelDining,
  TravelExpense,
  TravelItinerary,
  TravelPlaceFeedback,
  TravelTransport,
} from '@/lib/modules/travel-planner/types';
import { intlLocaleForLang } from '@/lib/language-fonts';
import { parseShowMap, type TravelDiaryEntry } from '@/lib/modules/travel-planner/diary-types';
import { buildGoogleMapsViewUrl } from '@/lib/modules/travel-planner/google-maps-embed';
import { buildUnifiedItineraries } from '@/lib/modules/travel-planner/unified-itinerary';
import {
  buildDiaryTimelineSlots,
  buildHiddenDiarySlots,
  type DiaryTimelineSlot,
} from '@/lib/modules/travel-planner/diary-timeline';
import { canWriteDiary } from '@/lib/modules/travel-planner/diary-eligibility';
import { listAttachments, type UploadedAttachment } from '@/lib/feature-attachments-client';
import { DiaryEntryCard } from '@/app/features/travel-diary/components/DiaryEntryCard';
import { DiaryHiddenSlotList } from '@/app/features/travel-diary/components/DiaryHiddenSlotList';
import { DiaryHorizontalPager } from '@/app/features/travel-diary/components/DiaryHorizontalPager';
import { TravelFieldRecordHost } from '@/app/features/travel-planner/components/TravelFieldRecordHost';
import { getTravelTranslation } from '@/lib/translations/travel';
import { captureElementToJpeg, waitForElementImages } from '@/lib/share/capture-element';
import { shareButtonLabel, shareResult } from '@/lib/share/share-result';
import {
  buildSharePlaceStaticMapUrl,
  buildShareRouteStaticMapUrl,
  fetchShareStaticMapBlobUrl,
} from '@/lib/share/share-static-map';
import { fetchFieldTrackPath } from '@/lib/modules/travel-planner/field-track-path';

const API = '/api/v1/travel';
const VIEW_MODE_KEY = 'ellena-travel-diary-view';

type ShareParts = { photos: boolean; map: boolean; receipts: boolean; amount: boolean };

const SHARE_PARTS_DEFAULT: ShareParts = { photos: true, map: false, receipts: false, amount: true };

function expenseForDiarySlot(
  slot: DiaryTimelineSlot,
  feedbackBySource: Map<string, TravelPlaceFeedback>,
  expenses: TravelExpense[],
  expenseBySource: Map<string, TravelExpense>,
): TravelExpense | null {
  const fb =
    slot.source_kind && slot.source_id
      ? feedbackBySource.get(`${slot.source_kind}:${slot.source_id}`) ?? null
      : null;
  return (
    (fb?.travel_expense_id ? expenses.find((item) => item.id === fb.travel_expense_id) ?? null : null) ??
    (slot.source_kind && slot.source_id
      ? expenseBySource.get(`${slot.source_kind}:${slot.source_id}`) ?? null
      : null)
  );
}

function slotHasDiaryExpense(expense: TravelExpense | null): boolean {
  const amount = Number(expense?.amount);
  return Number.isFinite(amount) && amount > 0;
}

function slotCanShareDiaryMap(slot: DiaryTimelineSlot): boolean {
  if (!parseShowMap(slot.entry?.show_map)) return false;
  const lat = Number(slot.latitude);
  const lng = Number(slot.longitude);
  if (slot.latitude != null && slot.longitude != null && Number.isFinite(lat) && Number.isFinite(lng)) {
    return true;
  }
  return slot.field_record_kind === 'route' && Boolean(slot.field_track_id);
}

function ShareOption({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 accent-violet-600"
      />
      {label}
    </label>
  );
}

function localTodayYmd(): string {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

const SHARE_BATCH = 8;

type DiaryViewMode = 'vertical' | 'horizontal';

type TravelDiaryPageContentProps = {
  /** 페이지 모드에서는 URL의 tripId. 패널 모드에서는 대시보드 state. */
  tripId?: string;
  /** 새 다이어리 작성 폼. tripId가 있으면 무시. */
  openAdd?: boolean;
  /** 있으면 패널 닫기. 없으면 대시보드 다이어리 위젯으로 이동. */
  onClose?: () => void;
  /** 있으면 패널 안에서 여행 전환. 없으면 /travel/diary 라우팅. */
  onTripChange?: (tripId: string) => void;
};

type PlannerBundle = {
  accommodations: TravelAccommodation[];
  dining: TravelDining[];
  attractions: TravelAttraction[];
  transports: TravelTransport[];
  itineraries: TravelItinerary[];
};

export function TravelDiaryPageContent({
  tripId = '',
  openAdd = false,
  onClose,
  onTripChange,
}: TravelDiaryPageContentProps) {
  const router = useRouter();
  const tripIdParam = tripId.trim() ? tripId.trim() : null;
  const showAddForm = openAdd && !tripIdParam;
  const handleClose = useCallback(() => {
    if (onClose) onClose();
    else router.push('/dashboard?focus=travel_diary');
  }, [onClose, router]);
  const openTrip = useCallback((id: string, mode: 'push' | 'replace' = 'push') => {
    if (onTripChange) {
      onTripChange(id);
      return;
    }
    const href = `/travel/diary?tripId=${encodeURIComponent(id)}`;
    if (mode === 'replace') router.replace(href);
    else router.push(href);
  }, [onTripChange, router]);
  const { currentGroupId, currentGroup, uiTheme } = useGroup();
  const { lang } = useLanguage();
  const isFamilyTheme = uiTheme === 'kids_friendly';
  const isNightShell = uiTheme === 'highend_glass';
  /** Family·High-end: 어두운 앱 셸 위 밝은 카드 */
  const isDarkPage = isFamilyTheme || isNightShell;
  const t = useCallback(
    (key: Parameters<typeof getTravelDiaryTranslation>[1]) => getTravelDiaryTranslation(lang, key),
    [lang],
  );

  const [trip, setTrip] = useState<TravelTrip | null>(null);
  const [entries, setEntries] = useState<TravelDiaryEntry[]>([]);
  const [hiddenEntries, setHiddenEntries] = useState<TravelDiaryEntry[]>([]);
  const [feedback, setFeedback] = useState<TravelPlaceFeedback[]>([]);
  const [expenses, setExpenses] = useState<TravelExpense[]>([]);
  const [planner, setPlanner] = useState<PlannerBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [hidingAll, setHidingAll] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareSlotKey, setShareSlotKey] = useState<string | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);
  const [shareMapBlobs, setShareMapBlobs] = useState<Record<string, string>>({});
  const [shareReady, setShareReady] = useState(false);
  const [shareTargets, setShareTargets] = useState<DiaryTimelineSlot[] | null>(null);
  const [shareSingle, setShareSingle] = useState(false);
  const [shareInclude, setShareInclude] = useState<ShareParts>(SHARE_PARTS_DEFAULT);
  const [shareReceiptExpenseIds, setShareReceiptExpenseIds] = useState<Set<string>>(() => new Set());
  const shareFilesRef = useRef<File[] | null>(null);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [savingTitle, setSavingTitle] = useState(false);
  const [viewMode, setViewMode] = useState<DiaryViewMode>('vertical');
  const [showAddItinerary, setShowAddItinerary] = useState(false);
  const [addDay, setAddDay] = useState('');
  const [addTitle, setAddTitle] = useState('');
  const [addStart, setAddStart] = useState('');
  const [addEnd, setAddEnd] = useState('');
  const [addingItinerary, setAddingItinerary] = useState(false);
  const addingItineraryRef = useRef(false);
  const [diaryTitle, setDiaryTitle] = useState('');
  const [diaryDestination, setDiaryDestination] = useState('');
  const [diaryStart, setDiaryStart] = useState('');
  const [diaryEnd, setDiaryEnd] = useState('');
  const [creatingDiary, setCreatingDiary] = useState(false);
  const creatingDiaryRef = useRef(false);
  const [entryPhotos, setEntryPhotos] = useState<Map<string, UploadedAttachment[]> | null>(null);
  const shownTripRef = useRef<string | null>(null);
  const channelsRef = useRef<ReturnType<typeof supabase.channel>[]>([]);

  const loadAll = useCallback(async () => {
    if (!currentGroupId || !tripIdParam) {
      setTrip(null);
      setEntries([]);
      setHiddenEntries([]);
      setFeedback([]);
      setExpenses([]);
      setPlanner(null);
      setEntryPhotos(null);
      setLoading(false);
      return;
    }
    const firstPaint = shownTripRef.current !== tripIdParam;
    if (firstPaint) setLoading(true);
    try {
      const { data: session } = await supabase.auth.getSession();
      const token = session.session?.access_token;
      if (!token) return;
      const headers = { Authorization: `Bearer ${token}` };
      const gid = currentGroupId;
      const tid = tripIdParam;

      const tripP = fetch(`${API}/trips/${tid}?groupId=${gid}`, { headers });
      const entP = fetch(`${API}/trips/${tid}/diary-entries?groupId=${gid}&includeDeleted=1`, { headers });
      const itP = fetch(`${API}/trips/${tid}/itineraries?groupId=${gid}`, { headers });
      const fbP = fetch(`${API}/trips/${tid}/place-feedback?groupId=${gid}`, { headers });
      const expP = fetch(`${API}/trips/${tid}/expenses?groupId=${gid}`, { headers });
      const accP = fetch(`${API}/trips/${tid}/accommodations?groupId=${gid}`, { headers });
      const dinP = fetch(`${API}/trips/${tid}/dining?groupId=${gid}`, { headers });
      const attP = fetch(`${API}/trips/${tid}/attractions?groupId=${gid}`, { headers });
      const trP = fetch(`${API}/trips/${tid}/transports?groupId=${gid}`, { headers });

      const [tripRes, entRes, itRes] = await Promise.all([tripP, entP, itP]);
      const tripJson = await tripRes.json();
      const entJson = await entRes.json();
      const itJson = await itRes.json();
      if (!tripRes.ok) throw new Error(tripJson.error);

      const nextEntries = Array.isArray(entJson.data) ? (entJson.data as TravelDiaryEntry[]) : [];
      const photoIds = nextEntries.map((entry) => entry.id).filter((id) => Boolean(id));

      setTrip(tripJson.data);
      setEntries(nextEntries);
      setHiddenEntries(Array.isArray(entJson.hidden) ? entJson.hidden : []);
      setPlanner({
        accommodations: [],
        dining: [],
        attractions: [],
        transports: [],
        itineraries: (itJson.data ?? []) as TravelItinerary[],
      });
      shownTripRef.current = tripIdParam;
      setLoading(false);

      const [fbRes, expRes, accRes, dinRes, attRes, trRes] = await Promise.all([fbP, expP, accP, dinP, attP, trP]);
      const fbJson = await fbRes.json();
      const expJson = await expRes.json();
      setFeedback(Array.isArray(fbJson.data) ? fbJson.data : []);
      setExpenses(Array.isArray(expJson.data) ? (expJson.data as TravelExpense[]) : []);
      setPlanner({
        accommodations: ((await accRes.json()).data ?? []) as TravelAccommodation[],
        dining: ((await dinRes.json()).data ?? []) as TravelDining[],
        attractions: ((await attRes.json()).data ?? []) as TravelAttraction[],
        transports: ((await trRes.json()).data ?? []) as TravelTransport[],
        itineraries: (itJson.data ?? []) as TravelItinerary[],
      });

      const photoMap = new Map<string, UploadedAttachment[]>();
      if (photoIds.length > 0) {
        try {
          const rows = await listAttachments({
            groupId: gid,
            entityType: 'travel_diary_entry',
            entityIds: photoIds,
          });
          for (const row of rows) {
            const bucket = photoMap.get(row.entity_id) ?? [];
            bucket.push(row);
            photoMap.set(row.entity_id, bucket);
          }
        } catch (photoError) {
          console.error(photoError);
        }
      }
      setEntryPhotos(photoMap);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [currentGroupId, tripIdParam]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!currentGroupId) return;
    const gid = currentGroupId;
    const ch1 = supabase
      .channel(`travel_diary_entries:${gid}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'travel_diary_entries', filter: `group_id=eq.${gid}` },
        () => void loadAll(),
      )
      .subscribe();
    const ch2 = supabase
      .channel(`travel_diary_feedback:${gid}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'travel_place_feedback', filter: `group_id=eq.${gid}` },
        () => void loadAll(),
      )
      .subscribe();
    channelsRef.current = [ch1, ch2];
    return () => {
      channelsRef.current.forEach((ch) => supabase.removeChannel(ch));
      channelsRef.current = [];
    };
  }, [currentGroupId, loadAll]);

  const unifiedItems = useMemo(() => {
    if (!planner) return [];
    return buildUnifiedItineraries({
      ...planner,
      itineraryVisibleOnly: false,
    });
  }, [planner]);

  const timelineSlots = useMemo(() => {
    if (!planner) return [];
    return buildDiaryTimelineSlots(unifiedItems, entries, hiddenEntries);
  }, [planner, unifiedItems, entries, hiddenEntries]);

  const hiddenSlots = useMemo(() => {
    if (!planner) return [];
    return buildHiddenDiarySlots(unifiedItems, hiddenEntries);
  }, [planner, unifiedItems, hiddenEntries]);

  const waitFrames = () =>
    new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });

  const captureVisibleSlots = useCallback(
    async (slots: DiaryTimelineSlot[], parts: ShareParts, single: boolean) => {
      if (!trip || shareBusy || slots.length === 0) return;
      setShareBusy(true);
      setShareError(null);
      shareFilesRef.current = null;
      setShareReady(false);
      const createdBlobs: string[] = [];
      try {
        const captured: File[] = [];
        for (const slot of slots) {
          let mapBlob: string | null = null;
          if (single && parts.map && parseShowMap(slot.entry?.show_map)) {
            const mapUrls: string[] = [];
            if (slot.field_record_kind === 'route' && slot.field_track_id && currentGroupId) {
              try {
                const { data } = await supabase.auth.getSession();
                const token = data.session?.access_token;
                if (token) {
                  const track = await fetchFieldTrackPath(String(slot.field_track_id), currentGroupId, {
                    Authorization: `Bearer ${token}`,
                  });
                  const routeUrl = buildShareRouteStaticMapUrl(
                    track.path.map((point) => ({ latitude: point.lat, longitude: point.lng })),
                  );
                  if (routeUrl && routeUrl.length <= 8000) mapUrls.push(routeUrl);
                }
              } catch {
                /* 경로 사진이 없으면 장소 지도로 넘어간다 */
              }
            }
            if (slot.latitude != null && slot.longitude != null) {
              const placeUrl = buildSharePlaceStaticMapUrl({
                latitude: slot.latitude,
                longitude: slot.longitude,
              });
              if (placeUrl) mapUrls.push(placeUrl);
            }
            for (const mapUrl of mapUrls) {
              mapBlob = await fetchShareStaticMapBlobUrl(mapUrl);
              if (mapBlob) {
                createdBlobs.push(mapBlob);
                break;
              }
            }
          }
          flushSync(() => {
            setShareInclude(parts);
            setShareSlotKey(slot.key);
            setShareMapBlobs(mapBlob ? { [slot.key]: mapBlob } : {});
          });
          await waitFrames();
          const el = cardRefs.current[slot.key];
          if (el) {
            el.scrollIntoView({ block: 'center', inline: 'center' });
            await waitFrames();
            await waitForElementImages(el);
          }
          const file = el
            ? await captureElementToJpeg(el, `${trip.title}-${slot.day_date}-${slot.title}`)
            : null;
          flushSync(() => {
            setShareSlotKey(null);
            setShareMapBlobs({});
          });
          if (!file) {
            setShareError(t('share_failed'));
            return;
          }
          captured.push(file);
        }
        shareFilesRef.current = captured;
        setShareReady(true);
      } catch (err) {
        console.error('[travel-diary] share:', err);
        setShareError(t('share_failed'));
      } finally {
        setShareSlotKey(null);
        setShareMapBlobs({});
        createdBlobs.forEach((url) => URL.revokeObjectURL(url));
        setShareBusy(false);
      }
    },
    [t, trip, shareBusy, currentGroupId],
  );

  const openShare = (slots: DiaryTimelineSlot[], single: boolean) => {
    if (shareBusy || slots.length === 0) return;
    shareFilesRef.current = null;
    setShareReady(false);
    setShareError(null);
    setShareInclude(SHARE_PARTS_DEFAULT);
    setShareReceiptExpenseIds(new Set());
    setShareSingle(single);
    setShareTargets(slots);
  };

  const closeShare = () => {
    if (shareBusy) return;
    shareFilesRef.current = null;
    setShareReady(false);
    setShareSingle(false);
    setShareTargets(null);
  };

  const toggleSharePart = (key: keyof ShareParts, next: boolean) => {
    shareFilesRef.current = null;
    setShareReady(false);
    setShareInclude((prev) => ({ ...prev, [key]: next }));
  };

  const sendPreparedShare = async () => {
    const files = shareFilesRef.current;
    if (!trip || shareBusy || !files?.length) return;
    setShareBusy(true);
    try {
      const batch = files.slice(0, SHARE_BATCH);
      const rest = files.slice(SHARE_BATCH);
      const oneCard = shareSingle && shareTargets?.length === 1 ? shareTargets[0] : null;
      const mapUrl =
        oneCard && shareInclude.map && parseShowMap(oneCard.entry?.show_map)
          ? buildGoogleMapsViewUrl({
              title: oneCard.title,
              address: oneCard.address,
              place_id: oneCard.place_id,
              latitude: oneCard.latitude,
              longitude: oneCard.longitude,
            })
          : null;
      const result = await shareResult({
        title: trip.title,
        files: batch,
        saveFile: false,
        omitTitle: true,
        ...(mapUrl ? { mapUrl, preferCaption: true } : {}),
      });
      if (result === 'shared' || result === 'copied' || result === 'downloaded') {
        const next = rest.length > 0 ? rest : null;
        shareFilesRef.current = next;
        setShareReady(Boolean(next));
        if (!next) setShareTargets(null);
        return;
      }
      shareFilesRef.current = files;
      setShareReady(true);
    } catch (err) {
      console.error('[travel-diary] share:', err);
    } finally {
      setShareBusy(false);
    }
  };

  useEffect(() => {
    try {
      const saved = localStorage.getItem(VIEW_MODE_KEY);
      if (saved === 'horizontal' || saved === 'vertical') setViewMode(saved);
    } catch {
      /* 저장소를 쓸 수 없는 환경 */
    }
  }, []);

  const chooseViewMode = (mode: DiaryViewMode) => {
    setViewMode(mode);
    try {
      localStorage.setItem(VIEW_MODE_KEY, mode);
    } catch {
      /* 저장소를 쓸 수 없는 환경 */
    }
  };

  const feedbackBySource = useMemo(() => {
    const m = new Map<string, TravelPlaceFeedback>();
    for (const f of feedback) {
      m.set(`${f.source_kind}:${f.source_id}`, f);
    }
    return m;
  }, [feedback]);

  const expenseBySource = useMemo(() => {
    const m = new Map<string, TravelExpense>();
    for (const e of expenses) {
      if (!e.source_kind || !e.source_id) continue;
      const key = `${e.source_kind}:${e.source_id}`;
      const prev = m.get(key);
      if (!prev || e.diary_origin) m.set(key, e);
    }
    return m;
  }, [expenses]);

  useEffect(() => {
    if (!shareTargets || !currentGroupId) return;
    const expenseIds = [
      ...new Set(
        shareTargets
          .map((slot) => expenseForDiarySlot(slot, feedbackBySource, expenses, expenseBySource)?.id)
          .filter((id): id is string => Boolean(id)),
      ),
    ];
    if (expenseIds.length === 0) return;
    let cancelled = false;
    void listAttachments({
      groupId: currentGroupId,
      entityType: 'travel_expense',
      entityIds: expenseIds,
    })
      .then((rows) => {
        if (cancelled) return;
        setShareReceiptExpenseIds(new Set(rows.map((row) => row.entity_id)));
      })
      .catch(() => {
        if (!cancelled) setShareReceiptExpenseIds(new Set());
      });
    return () => {
      cancelled = true;
    };
  }, [shareTargets, currentGroupId, feedbackBySource, expenses, expenseBySource]);

  const tripCurrency = (trip?.currency || 'KRW').trim().toUpperCase() || 'KRW';
  const moneyLocale = intlLocaleForLang(lang);

  const canWrite = trip ? canWriteDiary(trip) : false;

  const beginEditTitle = () => {
    if (!trip || !canWrite) return;
    setTitleDraft(trip.title);
    setEditingTitle(true);
  };

  const cancelEditTitle = () => {
    setEditingTitle(false);
    setTitleDraft('');
  };

  const saveTitle = async () => {
    if (!trip || !currentGroupId || !tripIdParam || savingTitle) return;
    const next = titleDraft.trim();
    if (!next) {
      window.alert(t('trip_title_empty'));
      return;
    }
    if (next === trip.title) {
      cancelEditTitle();
      return;
    }
    setSavingTitle(true);
    try {
      const { data: session } = await supabase.auth.getSession();
      const token = session.session?.access_token;
      if (!token) return;
      const res = await fetch(`${API}/trips/${tripIdParam}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ groupId: currentGroupId, title: next }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        window.alert(typeof body?.error === 'string' ? body.error : t('save_failed'));
        return;
      }
      const body = (await res.json()) as { trip?: TravelTrip };
      const updated = body.trip;
      if (updated) {
        setTrip(updated);
      } else {
        setTrip((prev) => (prev ? { ...prev, title: next } : prev));
      }
      setEditingTitle(false);
      setTitleDraft('');
    } finally {
      setSavingTitle(false);
    }
  };

  const saveSlot = async (
    slot: (typeof timelineSlots)[0],
    payload: {
      note: string;
      mood_tags: string[];
      rating: number | null;
      is_revisit: boolean;
      actual_expense: number | null;
      currency?: string;
      collage_style?: 'film' | 'postal';
      show_map?: boolean;
    },
  ): Promise<{ entryId: string | null; expenseId: string | null } | null> => {
    if (!currentGroupId || !tripIdParam) return null;
    const { data: session } = await supabase.auth.getSession();
    const token = session.session?.access_token;
    if (!token) return null;
    const res = await fetch(`${API}/trips/${tripIdParam}/diary-entries`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        groupId: currentGroupId,
        id: slot.entry?.id,
        source_kind: slot.source_kind,
        source_id: slot.source_id,
        day_date: slot.day_date,
        note: payload.note,
        mood_tags: payload.mood_tags,
        rating: payload.rating,
        is_revisit: payload.is_revisit,
        actual_expense: payload.actual_expense,
        ...(payload.currency ? { currency: payload.currency } : {}),
        place_title: slot.title,
        collage_style: payload.collage_style,
        show_map: payload.show_map,
      }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error);
    await loadAll();
    return {
      entryId: json.data?.id ?? null,
      expenseId: json.data?.travel_expense_id ?? null,
    };
  };

  const renameSlotTitle = async (slot: (typeof timelineSlots)[0], title: string) => {
    if (!currentGroupId || !slot.source_kind || !slot.source_id) return;
    const next = title.trim();
    if (!next || next === slot.title) return;
    const { data: session } = await supabase.auth.getSession();
    const token = session.session?.access_token;
    if (!token) throw new Error('auth');

    const body: Record<string, unknown> = { groupId: currentGroupId };
    let path = '';
    if (slot.source_kind === 'itinerary') {
      path = `itineraries/${slot.source_id}`;
      body.title = next;
    } else if (
      slot.source_kind === 'attraction' ||
      slot.source_kind === 'dining' ||
      slot.source_kind === 'accommodation'
    ) {
      path =
        slot.source_kind === 'attraction'
          ? `attractions/${slot.source_id}`
          : slot.source_kind === 'dining'
            ? `dining/${slot.source_id}`
            : `accommodations/${slot.source_id}`;
      body.name = next;
    } else if (slot.source_kind === 'transport') {
      path = `transports/${slot.source_id}`;
      const parts = next.split(/\s*(?:→|->)\s*/);
      if (parts.length >= 2 && parts[0]?.trim() && parts[1]?.trim()) {
        body.departure = parts[0].trim();
        body.arrival = parts.slice(1).join(' → ').trim();
      } else {
        body.departure = next;
        body.arrival = null;
      }
    } else {
      return;
    }

    const res = await fetch(`${API}/${path}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || 'rename');
    await loadAll();
  };

  const saveCollage = async (payload: {
    entryId: string;
    collage_attachment_ids?: (string | null)[];
    collage_style?: 'film' | 'postal';
    photo_focus?: Record<string, { y: number }>;
  }) => {
    if (!currentGroupId) return;
    const { data: session } = await supabase.auth.getSession();
    const token = session.session?.access_token;
    if (!token) throw new Error('auth');
    const body: Record<string, unknown> = { groupId: currentGroupId };
    if (payload.collage_attachment_ids !== undefined) {
      body.collage_attachment_ids = payload.collage_attachment_ids;
    }
    if (payload.collage_style !== undefined) {
      body.collage_style = payload.collage_style;
    }
    if (payload.photo_focus !== undefined) {
      body.photo_focus = payload.photo_focus;
    }
    const res = await fetch(`${API}/diary-entries/${payload.entryId}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error);
    const saved = json.data as TravelDiaryEntry | undefined;
    if (saved?.id) {
      setEntries((prev) => prev.map((row) => (row.id === saved.id ? { ...row, ...saved } : row)));
    }
  };

  const hideSlot = async (slot: (typeof timelineSlots)[0]) => {
    if (!currentGroupId || !tripIdParam) return;
    const { data: session } = await supabase.auth.getSession();
    const token = session.session?.access_token;
    if (!token) throw new Error('auth');
    const res = await fetch(`${API}/trips/${tripIdParam}/diary-entries`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        groupId: currentGroupId,
        hide: true,
        id: slot.entry?.id,
        source_kind: slot.source_kind,
        source_id: slot.source_id,
        day_date: slot.day_date,
      }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error);
    await loadAll();
  };

  /** 다이어리에서만 전체삭제(복구 불가). 플래너 일정·여행은 유지, 위젯 목록에서는 제거. */
  const hideAllSlots = async () => {
    if (!canWrite || hidingAll || !currentGroupId || !tripIdParam) {
      return;
    }
    if (!window.confirm(t('hide_all_confirm'))) return;
    setHidingAll(true);
    try {
      const { data: session } = await supabase.auth.getSession();
      const token = session.session?.access_token;
      if (!token) throw new Error('auth');
      const res = await fetch(`${API}/trips/${tripIdParam}/diary-entries`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ groupId: currentGroupId, hideAll: true }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || t('hide_all_failed'));
      handleClose();
    } catch (e) {
      console.error(e);
      alert(t('hide_all_failed'));
      await loadAll();
    } finally {
      setHidingAll(false);
    }
  };

  const openAddItinerary = () => {
    setAddDay((trip?.start_date || localTodayYmd()).slice(0, 10));
    setAddTitle('');
    setAddStart('');
    setAddEnd('');
    setShowAddItinerary(true);
  };

  const submitAddItinerary = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!currentGroupId || !tripIdParam || addingItineraryRef.current) return;
    const day = addDay.trim().slice(0, 10);
    const title = addTitle.trim();
    if (!day || !title) {
      alert(getTravelTranslation(lang, 'alert_itinerary_required'));
      return;
    }
    addingItineraryRef.current = true;
    setAddingItinerary(true);
    try {
      const { data: session } = await supabase.auth.getSession();
      const token = session.session?.access_token;
      if (!token) throw new Error('auth');
      const res = await fetch(`${API}/trips/${tripIdParam}/itineraries`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          groupId: currentGroupId,
          day_date: day,
          title,
          place_type: 'other',
          start_time: addStart.trim() || undefined,
          end_time: addEnd.trim() || undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || getTravelTranslation(lang, 'itinerary_add_failed'));
      setShowAddItinerary(false);
      setAddTitle('');
      setAddStart('');
      setAddEnd('');
      await loadAll();
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : getTravelTranslation(lang, 'itinerary_add_failed'));
    } finally {
      addingItineraryRef.current = false;
      setAddingItinerary(false);
    }
  };

  const restoreSlot = async (slot: (typeof hiddenSlots)[0]) => {
    if (!currentGroupId || !slot.entry?.id) return;
    const { data: session } = await supabase.auth.getSession();
    const token = session.session?.access_token;
    if (!token) throw new Error('auth');
    const res = await fetch(`${API}/diary-entries/${slot.entry.id}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ groupId: currentGroupId, restore: true }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error);
    await loadAll();
  };

  const renderSlotCard = (slot: (typeof timelineSlots)[number]) => {
    const fb =
      slot.source_kind && slot.source_id
        ? feedbackBySource.get(`${slot.source_kind}:${slot.source_id}`) ?? null
        : null;
    const linkedExpense = expenseForDiarySlot(slot, feedbackBySource, expenses, expenseBySource);
    return (
      <DiaryEntryCard
        key={slot.key}
        slot={slot}
        groupId={currentGroupId ?? ''}
        feedback={fb}
        linkedExpense={linkedExpense}
        entryPhotos={entryPhotos}
        fitFrame={shareSlotKey === slot.key ? false : viewMode === 'horizontal'}
        shareCapture={shareSlotKey === slot.key}
        shareInclude={shareSlotKey === slot.key ? shareInclude : undefined}
        shareMapSrc={shareMapBlobs[slot.key] ?? null}
        shareBusy={shareBusy}
        captureRef={(el) => {
          cardRefs.current[slot.key] = el;
        }}
        onShare={() => {
          openShare([slot], true);
        }}
        tripCurrency={tripCurrency}
        moneyLocale={moneyLocale}
        labels={{
          note_placeholder: t('note_placeholder'),
          mood_label: t('mood_label'),
          mood_group_basic: t('mood_group_basic'),
          mood_group_enjoy: t('mood_group_enjoy'),
          mood_group_meh: t('mood_group_meh'),
          mood_group_scene: t('mood_group_scene'),
          mood_group_place: t('mood_group_place'),
          photos_label: t('photos_label'),
          photos_uploading: t('photos_uploading'),
          photos_adjust: t('photos_adjust'),
          slot_title_label: t('slot_title_label'),
          title_required: t('title_required'),
          rating_label: t('rating_label'),
          revisit_label: t('revisit_label'),
          expense_label: t('expense_label'),
          currency_choose: t('currency_choose'),
          currency_required: t('currency_required'),
          receipt_upload: t('receipt_upload'),
          receipt_need_expense: t('receipt_need_expense'),
          receipt_upload_failed: t('receipt_upload_failed'),
          save: t('save'),
          saved: t('saved'),
          save_disabled_uploading: t('save_disabled_uploading'),
          save_disabled_photo_focus: t('save_disabled_photo_focus'),
          save_disabled_saving: t('save_disabled_saving'),
          edit: t('edit'),
          cancel: t('cancel'),
          save_failed: t('save_failed'),
          upload_failed: t('upload_failed'),
          photos_close: t('photos_close'),
          photos_slots_label: t('photos_slots_label'),
          photos_slots_hint: t('photos_slots_hint'),
          photos_slot_remove: t('photos_slot_remove'),
          photos_drag: t('photos_drag'),
          photos_delete_confirm: t('photos_delete_confirm'),
          photos_style_label: t('photos_style_label'),
          photos_style_film: t('photos_style_film'),
          photos_style_postal: t('photos_style_postal'),
          photos_album: t('photos_album'),
          photos_album_empty: t('photos_album_empty'),
          photos_album_add: t('photos_album_add'),
          photo_focus_title: t('photo_focus_title'),
          photo_focus_hint: t('photo_focus_hint'),
          photo_focus_confirm: t('photo_focus_confirm'),
          photo_focus_skip: t('photo_focus_skip'),
          map_label: t('map_label'),
          map_add: t('map_add'),
          map_remove: t('map_remove'),
          hide: t('hide'),
          hide_failed: t('hide_failed'),
          hide_confirm: t('hide_confirm'),
          share: shareButtonLabel(lang),
        }}
        onSave={(p) => saveSlot(slot, p)}
        onCollageSave={saveCollage}
        onRenameTitle={(title) => renameSlotTitle(slot, title)}
        onHide={() => hideSlot(slot)}
      />
    );
  };

  if (!currentGroupId) {
    return (
      <div
        className={[
          'flex min-h-screen items-center justify-center p-6',
          isDarkPage ? 'bg-app-shell-inner text-slate-300' : 'bg-gradient-to-b from-slate-50 to-sky-50/50 text-slate-500',
        ].join(' ')}
      >
        {t('select_group')}
      </div>
    );
  }

  const submitCreateDiary = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!currentGroupId || creatingDiaryRef.current) return;
    const title = diaryTitle.trim();
    const start = diaryStart.trim().slice(0, 10);
    const end = diaryEnd.trim().slice(0, 10);
    if (!title || !start || !end) {
      alert(getTravelTranslation(lang, 'alert_trip_required'));
      return;
    }
    if (new Date(end) < new Date(start)) {
      alert(getTravelTranslation(lang, 'alert_end_after_start'));
      return;
    }
    creatingDiaryRef.current = true;
    setCreatingDiary(true);
    try {
      const { data: session } = await supabase.auth.getSession();
      const token = session.session?.access_token;
      if (!token) throw new Error('auth');
      const res = await fetch(`${API}/trips`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          groupId: currentGroupId,
          title,
          destination: diaryDestination.trim() || undefined,
          start_date: start,
          end_date: end,
          diary_enabled: true,
          planner_hidden: true,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || t('add_diary_failed'));
      const createdId = json.data?.id as string | undefined;
      if (!createdId) throw new Error(t('add_diary_failed'));
      openTrip(createdId, 'replace');
    } catch (e: unknown) {
      alert(e instanceof Error ? e.message : t('add_diary_failed'));
    } finally {
      creatingDiaryRef.current = false;
      setCreatingDiary(false);
    }
  };

  if (!tripIdParam) {
    return (
      <div
        className={[
          'min-h-screen p-4 sm:p-6',
          isDarkPage
            ? 'bg-app-shell-inner text-slate-50'
            : 'bg-gradient-to-b from-slate-50 via-white to-sky-50/40 text-slate-800',
        ].join(' ')}
      >
        <div className="mx-auto max-w-2xl">
          <button
            type="button"
            onClick={handleClose}
            className={[
              'mb-4 inline-flex cursor-pointer items-center gap-1 rounded-lg border-0 bg-transparent text-sm font-medium',
              isDarkPage ? 'text-slate-300 hover:text-white' : 'text-slate-500 hover:text-slate-800',
            ].join(' ')}
          >
            <ChevronLeft className="h-4 w-4" />
            {t('back')}
          </button>
          {showAddForm && currentGroupId ? (
            <form
              onSubmit={(event) => void submitCreateDiary(event)}
              className={[
                'rounded-xl border p-4',
                isDarkPage ? 'border-white/15 bg-white/5' : 'border-slate-200 bg-white',
              ].join(' ')}
            >
              <h1 className={['m-0 text-lg font-bold', isDarkPage ? 'text-white' : 'text-slate-800'].join(' ')}>
                {t('add_diary')}
              </h1>
              <label className={['mt-4 block text-xs font-medium', isDarkPage ? 'text-slate-300' : 'text-slate-600'].join(' ')}>
                {getTravelTranslation(lang, 'label_title')}
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={diaryTitle}
                  onChange={(event) => setDiaryTitle(event.target.value)}
                  placeholder={getTravelTranslation(lang, 'placeholder_trip_title')}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                />
              </label>
              <label className={['mt-3 block text-xs font-medium', isDarkPage ? 'text-slate-300' : 'text-slate-600'].join(' ')}>
                {getTravelTranslation(lang, 'label_destination')}
                <input
                  type="text"
                  maxLength={200}
                  value={diaryDestination}
                  onChange={(event) => setDiaryDestination(event.target.value)}
                  placeholder={getTravelTranslation(lang, 'placeholder_destination')}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                />
              </label>
              <label className={['mt-3 block text-xs font-medium', isDarkPage ? 'text-slate-300' : 'text-slate-600'].join(' ')}>
                {getTravelTranslation(lang, 'label_start_date')}
                <input
                  type="date"
                  required
                  value={diaryStart}
                  onChange={(event) => setDiaryStart(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                />
              </label>
              <label className={['mt-3 block text-xs font-medium', isDarkPage ? 'text-slate-300' : 'text-slate-600'].join(' ')}>
                {getTravelTranslation(lang, 'label_end_date')}
                <input
                  type="date"
                  required
                  value={diaryEnd}
                  onChange={(event) => setDiaryEnd(event.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                />
              </label>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  disabled={creatingDiary}
                  onClick={handleClose}
                  className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 disabled:opacity-60"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  disabled={creatingDiary}
                  className="cursor-pointer rounded-lg border-0 bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                >
                  {creatingDiary ? t('loading') : t('save')}
                </button>
              </div>
            </form>
          ) : (
            <p className={['text-sm', isDarkPage ? 'text-slate-300' : 'text-slate-500'].join(' ')}>
              {currentGroupId ? t('trip_required') : t('select_group')}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={[
        'min-h-screen p-4 sm:p-6',
        isDarkPage
          ? 'bg-app-shell-inner text-slate-50'
          : 'bg-gradient-to-b from-slate-50 via-white to-sky-50/40 text-slate-800',
      ].join(' ')}
    >
      <div className="mx-auto max-w-2xl">
        <button
          type="button"
          onClick={handleClose}
          className={[
            'mb-4 inline-flex cursor-pointer items-center gap-1 rounded-lg border-0 bg-transparent text-sm font-medium',
            isDarkPage
              ? 'text-slate-300 hover:text-white'
              : 'text-slate-500 hover:text-slate-800',
          ].join(' ')}
        >
          <ChevronLeft className="h-4 w-4" />
          {t('back')}
        </button>

        <div className="flex flex-wrap items-center gap-3">
          <h1
            className={[
              'm-0 text-xl font-bold tracking-tight',
              isDarkPage ? 'text-white' : 'text-slate-800',
            ].join(' ')}
          >
            {t('diary_page_title')}
          </h1>
          {trip ? (
            <button
              type="button"
              onClick={() => {
                openShare(timelineSlots, false);
              }}
              disabled={shareBusy}
              className={[
                'inline-flex cursor-pointer items-center rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60',
                isDarkPage
                  ? 'border-pink-300/40 bg-white/95 text-pink-600 hover:bg-white'
                  : 'border-slate-200 bg-white text-pink-600 hover:border-pink-200 hover:bg-pink-50',
              ].join(' ')}
            >
              {shareBusy ? t('loading') : shareButtonLabel(lang)}
            </button>
          ) : null}
          {shareError ? <p className="m-0 w-full text-xs text-red-600">{shareError}</p> : null}
          {canWrite ? (
            <button
              type="button"
              onClick={() => void hideAllSlots()}
              disabled={hidingAll}
              className={[
                'inline-flex cursor-pointer items-center rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60',
                isDarkPage
                  ? 'border-rose-300/40 bg-white/95 text-rose-600 hover:bg-white'
                  : 'border-slate-200 bg-white text-rose-600 hover:border-rose-200 hover:bg-rose-50',
              ].join(' ')}
            >
              {hidingAll ? t('loading') : t('hide_all')}
            </button>
          ) : null}
        </div>
        {trip && (
          <div className="mt-1">
            {editingTitle ? (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={titleDraft}
                  onChange={(e) => setTitleDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void saveTitle();
                    }
                    if (e.key === 'Escape') {
                      e.preventDefault();
                      cancelEditTitle();
                    }
                  }}
                  disabled={savingTitle}
                  maxLength={200}
                  autoFocus
                  aria-label={t('edit')}
                  className={[
                    'min-w-0 flex-1 rounded-lg border px-3 py-1.5 text-sm font-medium outline-none focus:ring-2',
                    isDarkPage
                      ? 'border-white/20 bg-white/10 text-white focus:ring-cyan-400/40'
                      : 'border-slate-200 bg-white text-slate-800 focus:ring-sky-400/40',
                  ].join(' ')}
                />
                <button
                  type="button"
                  onClick={() => void saveTitle()}
                  disabled={savingTitle}
                  className={[
                    'rounded-lg px-2.5 py-1.5 text-xs font-semibold text-white disabled:opacity-60',
                    isDarkPage ? 'bg-cyan-500 hover:bg-cyan-400' : 'bg-sky-600 hover:bg-sky-500',
                  ].join(' ')}
                >
                  {savingTitle ? t('loading') : t('save')}
                </button>
                <button
                  type="button"
                  onClick={cancelEditTitle}
                  disabled={savingTitle}
                  className={[
                    'rounded-lg border px-2.5 py-1.5 text-xs font-medium disabled:opacity-60',
                    isDarkPage
                      ? 'border-white/20 text-slate-300 hover:bg-white/10'
                      : 'border-slate-200 text-slate-500 hover:bg-slate-50',
                  ].join(' ')}
                >
                  {t('cancel')}
                </button>
              </div>
            ) : (
              <p
                className={[
                  'flex flex-wrap items-center gap-2 text-sm',
                  isFamilyTheme
                    ? 'text-cyan-200/85'
                    : isNightShell
                      ? 'text-sky-200/75'
                      : 'text-slate-500',
                ].join(' ')}
              >
                <span className="min-w-0 break-words">
                  {trip.title}
                  {currentGroup?.name ? ` · ${currentGroup.name}` : ''}
                </span>
                {canWrite ? (
                  <button
                    type="button"
                    onClick={beginEditTitle}
                    className={[
                      'shrink-0 rounded-md border px-2 py-0.5 text-xs font-medium transition-colors',
                      isDarkPage
                        ? 'border-white/20 text-slate-300 hover:bg-white/10 hover:text-white'
                        : 'border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-800',
                    ].join(' ')}
                  >
                    {t('edit')}
                  </button>
                ) : null}
              </p>
            )}
          </div>
        )}

        <TravelFieldRecordHost
          groupId={currentGroupId}
          tripId={tripIdParam}
          mode="page"
          enabled={Boolean(tripIdParam)}
          labels={{
            checkin: getTravelTranslation(lang, 'field_checkin'),
            route_start: getTravelTranslation(lang, 'field_route_start'),
            route_stop: getTravelTranslation(lang, 'field_route_stop'),
            need_active_trip: getTravelTranslation(lang, 'field_need_active_trip'),
            recording: getTravelTranslation(lang, 'field_recording'),
            recording_keep_open: getTravelTranslation(lang, 'field_recording_keep_open'),
          }}
          pickLabels={{
            title: getTravelTranslation(lang, 'field_pick_title'),
            create: getTravelTranslation(lang, 'field_pick_create'),
            attach_hint: getTravelTranslation(lang, 'field_pick_attach'),
            cancel: getTravelTranslation(lang, 'field_pick_cancel'),
          }}
          onSaved={() => void loadAll()}
          onOpenTripDiary={(tid) => {
            if (tid === tripIdParam) {
              void loadAll();
              return;
            }
            openTrip(tid);
          }}
        />

        {loading ? (
          <p className={['mt-8 text-sm', isDarkPage ? 'text-slate-300' : 'text-slate-500'].join(' ')}>
            {t('loading')}
          </p>
        ) : !canWrite ? (
          <p className={['mt-8 text-sm', isDarkPage ? 'text-violet-200' : 'text-violet-600'].join(' ')}>
            {t('cannot_write')}
          </p>
        ) : (
          <>
          <div className="mt-4">
            {showAddItinerary ? (
              <form
                onSubmit={(event) => void submitAddItinerary(event)}
                className={[
                  'rounded-xl border p-3',
                  isDarkPage ? 'border-white/15 bg-white/5' : 'border-slate-200 bg-white',
                ].join(' ')}
              >
                <p className={['text-sm font-semibold', isDarkPage ? 'text-white' : 'text-slate-800'].join(' ')}>
                  {getTravelTranslation(lang, 'add_itinerary')}
                </p>
                <label className={['mt-3 block text-xs font-medium', isDarkPage ? 'text-slate-300' : 'text-slate-600'].join(' ')}>
                  {getTravelTranslation(lang, 'label_date')}
                  <input
                    type="date"
                    required
                    value={addDay}
                    onChange={(event) => setAddDay(event.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                  />
                </label>
                <label className={['mt-3 block text-xs font-medium', isDarkPage ? 'text-slate-300' : 'text-slate-600'].join(' ')}>
                  {getTravelTranslation(lang, 'label_title')}
                  <input
                    type="text"
                    required
                    maxLength={200}
                    value={addTitle}
                    onChange={(event) => setAddTitle(event.target.value)}
                    placeholder={getTravelTranslation(lang, 'placeholder_itinerary_title')}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                  />
                </label>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <label className={['block text-xs font-medium', isDarkPage ? 'text-slate-300' : 'text-slate-600'].join(' ')}>
                    {getTravelTranslation(lang, 'label_start_time')}
                    <input
                      type="time"
                      value={addStart}
                      onChange={(event) => setAddStart(event.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                    />
                  </label>
                  <label className={['block text-xs font-medium', isDarkPage ? 'text-slate-300' : 'text-slate-600'].join(' ')}>
                    {getTravelTranslation(lang, 'label_end_time')}
                    <input
                      type="time"
                      value={addEnd}
                      onChange={(event) => setAddEnd(event.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                    />
                  </label>
                </div>
                <div className="mt-3 flex justify-end gap-2">
                  <button
                    type="button"
                    disabled={addingItinerary}
                    onClick={() => setShowAddItinerary(false)}
                    className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 disabled:opacity-60"
                  >
                    {t('cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={addingItinerary}
                    className="cursor-pointer rounded-lg border-0 bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
                  >
                    {addingItinerary ? t('loading') : t('save')}
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                onClick={openAddItinerary}
                className="cursor-pointer rounded-lg border-0 bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white"
              >
                + {getTravelTranslation(lang, 'add_itinerary')}
              </button>
            )}
          </div>
          {timelineSlots.length === 0 && hiddenSlots.length === 0 ? (
          <p className={['mt-8 text-sm', isDarkPage ? 'text-slate-300' : 'text-slate-600'].join(' ')}>
            {t('no_slots')}
          </p>
          ) : null}
          {timelineSlots.length > 0 ? (
            <div
              role="group"
              aria-label={t('view_mode')}
              className={[
                'mt-6 inline-flex rounded-lg border p-0.5',
                isDarkPage ? 'border-white/20 bg-white/5' : 'border-slate-200 bg-white',
              ].join(' ')}
            >
              {(['vertical', 'horizontal'] as const).map((mode) => {
                const active = viewMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={active}
                    onClick={() => chooseViewMode(mode)}
                    className={[
                      'cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors',
                      active
                        ? isDarkPage
                          ? 'bg-white text-slate-900'
                          : 'bg-sky-600 text-white'
                        : isDarkPage
                          ? 'text-slate-300 hover:bg-white/10'
                          : 'text-slate-600 hover:bg-slate-50',
                    ].join(' ')}
                  >
                    {mode === 'vertical' ? t('view_vertical') : t('view_horizontal')}
                  </button>
                );
              })}
            </div>
          ) : null}
          {timelineSlots.length > 0 ? (
            <DiaryHorizontalPager
              layout={viewMode}
              label={t('view_horizontal')}
              isDark={isDarkPage}
              pinIndex={
                shareSlotKey
                  ? timelineSlots.findIndex((slot) => slot.key === shareSlotKey)
                  : null
              }
            >
              {timelineSlots.map((slot) => renderSlotCard(slot))}
            </DiaryHorizontalPager>
          ) : null}
          {hiddenSlots.length > 0 ? (
            <DiaryHiddenSlotList
              slots={hiddenSlots}
              sectionTitle={t('hidden_section')}
              restoreLabel={t('restore')}
              restoreFailedLabel={t('restore_failed')}
              onRestore={restoreSlot}
            />
          ) : null}
          </>
        )}
      </div>
      {shareTargets ? (
        <div
          className="fixed inset-0 z-[1210] flex items-end justify-center bg-black/40 p-4 sm:items-center"
          onClick={closeShare}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-4 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <p className="m-0 text-sm font-medium text-slate-800">{t('share_pick')}</p>
            <div className="mt-3 flex flex-col gap-2">
              {shareTargets.some((slot) => {
                const id = slot.entry?.id;
                return Boolean(id && (entryPhotos?.get(id) ?? []).length > 0);
              }) ? (
                <ShareOption
                  label={t('photos_label')}
                  checked={shareInclude.photos}
                  disabled={shareBusy}
                  onChange={(next) => toggleSharePart('photos', next)}
                />
              ) : null}
              {shareTargets.some((slot) =>
                slotHasDiaryExpense(
                  expenseForDiarySlot(slot, feedbackBySource, expenses, expenseBySource),
                ),
              ) ? (
                <ShareOption
                  label={t('expense_label')}
                  checked={shareInclude.amount}
                  disabled={shareBusy}
                  onChange={(next) => toggleSharePart('amount', next)}
                />
              ) : null}
              {shareTargets.some((slot) => {
                const id = expenseForDiarySlot(slot, feedbackBySource, expenses, expenseBySource)?.id;
                return Boolean(id && shareReceiptExpenseIds.has(id));
              }) ? (
                <ShareOption
                  label={t('receipt_label')}
                  checked={shareInclude.receipts}
                  disabled={shareBusy}
                  onChange={(next) => toggleSharePart('receipts', next)}
                />
              ) : null}
              {shareSingle && shareTargets.some((slot) => slotCanShareDiaryMap(slot)) ? (
                <ShareOption
                  label={t('map_label')}
                  checked={shareInclude.map}
                  disabled={shareBusy}
                  onChange={(next) => {
                    if (next && !window.confirm(t('share_map_confirm'))) return;
                    toggleSharePart('map', next);
                  }}
                />
              ) : null}
            </div>
            <button
              type="button"
              disabled={shareBusy}
              onClick={() => {
                const oneCard = shareTargets.length === 1;
                if (shareReady && shareFilesRef.current?.length) {
                  void sendPreparedShare();
                  return;
                }
                void (async () => {
                  await captureVisibleSlots(shareTargets, shareInclude, shareSingle);
                  if (oneCard) await sendPreparedShare();
                })();
              }}
              className="mt-4 inline-flex w-full cursor-pointer items-center justify-center rounded-lg bg-violet-600 px-3 py-2.5 text-sm font-medium text-white hover:bg-violet-700 disabled:opacity-60"
            >
              {shareBusy
                ? t('loading')
                : shareTargets.length === 1 || shareReady
                  ? t('share_send')
                  : t('share_load')}
            </button>
            <button
              type="button"
              disabled={shareBusy}
              onClick={closeShare}
              className="mt-2 inline-flex w-full cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              {t('cancel')}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

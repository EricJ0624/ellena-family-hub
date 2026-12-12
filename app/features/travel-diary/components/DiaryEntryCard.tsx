'use client';

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Pencil, Share2, Star, Trash2 } from 'lucide-react';
import type { DiaryTimelineSlot } from '@/lib/modules/travel-planner/diary-timeline';
import type { TravelExpense, TravelPlaceFeedback } from '@/lib/modules/travel-planner/types';
import { formatMoneyAmount } from '@/lib/format-currency';
import { formatCurrencyOptionLabel, getTopCurrencyCodes } from '@/lib/currencies';
import { SearchableSelect } from '@/app/components/SearchableSelect';
import { fetchLocationCurrency } from '@/lib/modules/travel-planner/default-trip-currency';
import {
  deleteAttachment,
  getAttachmentsForEntity,
  sha256HexOfFile,
  uploadFeatureAttachments,
  validateAttachmentFile,
  type UploadedAttachment,
} from '@/lib/feature-attachments-client';
import { findExistingAlbumItemId } from '@/lib/family-album-match';
import { portraitAttachments } from '@/lib/portrait-attachments';
import {
  emptyCollageSlots,
  mergePhotoFocus,
  parseCollageStyle,
  parsePhotoFocus,
  placeNewAttachmentsInEmptySlots,
  resolveCollageSlots,
  type CollageSlotIds,
  type DiaryCollageStyle,
  type PhotoFocusMap,
} from '@/lib/modules/travel-planner/diary-collage';
import { supabase } from '@/lib/supabase';
import { parseShowMap } from '@/lib/modules/travel-planner/diary-types';
import { canShowDiaryPlaceMap } from '@/lib/modules/travel-planner/google-maps-embed';
import { DiaryPhotoCollage } from './DiaryPhotoCollage';
import { DiaryPhotoFocusModal } from './DiaryPhotoFocusModal';
import { DiaryPhotoGalleryModal } from './DiaryPhotoGalleryModal';
import { DiaryPlaceMapPreview } from './DiaryPlaceMapPreview';
import { FamilyLogShareMapImage } from '@/app/features/family-log/components/FamilyLogShareMapImage';
import { FieldTrackRouteMap } from '@/app/features/travel-planner/components/FieldTrackRouteMap';
import { FamilyAlbumPickerModal } from './FamilyAlbumPickerModal';
import { useGroup } from '@/app/contexts/GroupContext';
import {
  diaryBodyClass,
  diaryCardShellClass,
  diaryDateClass,
  diaryTitleClass,
} from '@/lib/modules/travel-planner/diary-entry-theme';

const MOOD_GROUPS = [
  { id: 'basic', emojis: ['😊', '🍜', '📸', '🌧️', '❤️', '🚶', '☀️'] },
  { id: 'enjoy', emojis: ['🤩', '😍', '👍', '💎', '😌'] },
  { id: 'meh', emojis: ['😐', '😞', '👎'] },
  { id: 'scene', emojis: ['💸', '💰', '👥', '🤫', '⏳', '🎫', '👶', '🥵', '🥶'] },
  { id: 'place', emojis: ['🏨', '☕', '🏛️', '🏖️', '⛰️', '🚆', '✈️', '🌃', '🎡', '🛍️'] },
] as const;
const BASIC_MOODS = MOOD_GROUPS[0].emojis;
const EXTRA_MOOD_GROUPS = MOOD_GROUPS.filter((group) => group.id !== 'basic');
const MOOD_OPTIONS = MOOD_GROUPS.flatMap((group) => group.emojis);
const MOOD_OPTION_SET = new Set<string>(MOOD_OPTIONS);
const MOOD_LIMIT = 12;

type Labels = {
  note_placeholder: string;
  mood_label: string;
  mood_group_basic: string;
  mood_group_enjoy: string;
  mood_group_meh: string;
  mood_group_scene: string;
  mood_group_place: string;
  photos_label: string;
  photos_uploading: string;
  photos_adjust: string;
  slot_title_label: string;
  title_required: string;
  rating_label: string;
  revisit_label: string;
  expense_label: string;
  currency_choose: string;
  currency_required: string;
  receipt_upload: string;
  receipt_need_expense: string;
  receipt_upload_failed: string;
  save: string;
  saved: string;
  save_disabled_uploading: string;
  save_disabled_photo_focus: string;
  save_disabled_saving: string;
  edit: string;
  share: string;
  cancel: string;
  save_failed: string;
  upload_failed: string;
  photos_close: string;
  photos_slots_label: string;
  photos_slots_hint: string;
  photos_slot_remove: string;
  photos_drag: string;
  photos_delete_confirm: string;
  photos_style_label: string;
  photos_style_film: string;
  photos_style_postal: string;
  photos_album: string;
  photos_album_empty: string;
  photos_album_add: string;
  photo_focus_title: string;
  photo_focus_hint: string;
  photo_focus_confirm: string;
  photo_focus_skip: string;
  map_label: string;
  map_add: string;
  map_remove: string;
  hide: string;
  hide_failed: string;
  hide_confirm: string;
};

type Props = {
  slot: DiaryTimelineSlot;
  groupId: string;
  feedback?: TravelPlaceFeedback | null;
  linkedExpense?: TravelExpense | null;
  tripCurrency: string;
  moneyLocale: string;
  labels: Labels;
  onSave: (payload: {
    note: string;
    mood_tags: string[];
    rating: number | null;
    is_revisit: boolean;
    actual_expense: number | null;
    currency?: string;
    collage_style?: DiaryCollageStyle;
    show_map?: boolean;
  }) => Promise<{ entryId: string | null; expenseId: string | null } | null>;
  onCollageSave: (payload: {
    entryId: string;
    collage_attachment_ids?: CollageSlotIds;
    collage_style?: DiaryCollageStyle;
    photo_focus?: PhotoFocusMap;
  }) => Promise<void>;
  onRenameTitle?: (title: string) => Promise<void>;
  onHide?: () => Promise<void>;
  entryPhotos?: Map<string, UploadedAttachment[]> | null;
  /** 가로 보기: 카드 높이에 맞춰 내용을 줄이고 안쪽 스크롤은 쓰지 않는다. */
  fitFrame?: boolean;
  /** 공유 JPG 캡처. 편집·삭제·공유 버튼을 숨기고 지도를 그림으로 넣는다. */
  shareCapture?: boolean;
  /** 캡처 중에만 적용. 체크된 항목만 그림에 남긴다. */
  shareInclude?: { photos: boolean; map: boolean; receipts: boolean; amount: boolean };
  shareMapSrc?: string | null;
  onShare?: () => void;
  shareBusy?: boolean;
  captureRef?: (el: HTMLDivElement | null) => void;
};

function FrameFit({
  enabled,
  plain = false,
  children,
}: {
  enabled: boolean;
  plain?: boolean;
  children: React.ReactNode;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    if (!enabled) {
      setScale((prev) => (prev === 1 ? prev : 1));
      return;
    }
    const frame = frameRef.current;
    const inner = innerRef.current;
    if (!frame || !inner) return;
    const measure = () => {
      const available = frame.clientHeight;
      const needed = inner.scrollHeight;
      if (available <= 0 || needed <= 0) return;
      const next = Math.min(1, available / needed);
      setScale((prev) => (Math.abs(prev - next) < 0.015 ? prev : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    observer.observe(inner);
    return () => observer.disconnect();
  }, [enabled]);

  const scaled = enabled && scale < 0.995;

  if (plain) return <>{children}</>;

  return (
    <div ref={frameRef} className={enabled ? 'min-h-0 flex-1 overflow-hidden' : 'contents'}>
      <div
        ref={innerRef}
        className={enabled ? undefined : 'contents'}
        style={
          scaled
            ? { transform: `scale(${scale})`, transformOrigin: 'top center' }
            : undefined
        }
      >
        {children}
      </div>
    </div>
  );
}

function expenseInputValue(linkedExpense?: TravelExpense | null): string {
  if (linkedExpense == null) return '';
  const n = Number(linkedExpense.amount);
  if (!Number.isFinite(n) || n <= 0) return '';
  return String(n);
}

function savedExpenseCurrency(linkedExpense?: TravelExpense | null): string {
  if (!expenseInputValue(linkedExpense)) return '';
  return (linkedExpense?.currency || '').trim().toUpperCase();
}

function defaultEditableCurrency(
  linkedExpense: TravelExpense | null | undefined,
  tripCurrency: string,
  fieldRecordKind: DiaryTimelineSlot['field_record_kind'],
): string {
  const saved = savedExpenseCurrency(linkedExpense);
  if (saved) return saved;
  if (fieldRecordKind === 'checkin') return '';
  return (tripCurrency || 'KRW').trim().toUpperCase() || 'KRW';
}

type PendingReceipt = {
  localId: string;
  file: File;
  previewUrl: string;
};

function revokePendingReceipts(items: PendingReceipt[]) {
  for (const item of items) {
    try {
      URL.revokeObjectURL(item.previewUrl);
    } catch {
      /* ignore */
    }
  }
}

export function DiaryEntryCard({
  slot,
  groupId,
  feedback,
  linkedExpense,
  tripCurrency,
  moneyLocale,
  labels,
  onSave,
  onCollageSave,
  onRenameTitle,
  onHide,
  entryPhotos = null,
  fitFrame = false,
  shareCapture = false,
  shareInclude,
  shareMapSrc = null,
  onShare,
  shareBusy = false,
  captureRef,
}: Props) {
  const { uiTheme } = useGroup();
  const isFamilyTheme = uiTheme === 'kids_friendly';
  const isNightShell = uiTheme === 'highend_glass';
  const themeOpts = { isFamilyTheme, isNightShell };
  const labelMutedClass = isNightShell ? 'text-slate-300' : 'text-slate-600';
  const emptyStarClass = isNightShell
    ? 'fill-transparent text-white/25'
    : 'fill-transparent text-slate-300';
  const entry = slot.entry;
  const [note, setNote] = useState(entry?.note ?? '');
  const [moods, setMoods] = useState<string[]>(entry?.mood_tags ?? []);
  const [moodPanelOpen, setMoodPanelOpen] = useState(false);
  const [moodPanelPos, setMoodPanelPos] = useState<{ top: number; left: number; maxHeight: number } | null>(null);
  const moodAnchorRef = useRef<HTMLButtonElement>(null);
  const moodPanelRef = useRef<HTMLDivElement>(null);
  const [rating, setRating] = useState<number | null>(feedback?.rating ?? null);
  const [isRevisit, setIsRevisit] = useState(Boolean(feedback?.is_revisit));
  const [expense, setExpense] = useState(expenseInputValue(linkedExpense));
  const [currency, setCurrency] = useState(() =>
    defaultEditableCurrency(linkedExpense, tripCurrency, slot.field_record_kind),
  );
  const currencyTouchedRef = useRef(false);
  const [saving, setSaving] = useState(false);
  const [acting, setActing] = useState(false);
  const [savedFlash, setSavedFlash] = useState(false);
  const [attachments, setAttachments] = useState<UploadedAttachment[]>([]);
  const [receipts, setReceipts] = useState<UploadedAttachment[]>([]);
  const [pendingReceipts, setPendingReceipts] = useState<PendingReceipt[]>([]);
  const [pendingReceiptDeleteIds, setPendingReceiptDeleteIds] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [mode, setMode] = useState<'view' | 'edit'>(entry?.id ? 'view' : 'edit');
  const [collageStyle, setCollageStyle] = useState<DiaryCollageStyle>(
    parseCollageStyle(entry?.collage_style),
  );
  const [showMapPref, setShowMapPref] = useState(() => parseShowMap(entry?.show_map));
  const [slotIds, setSlotIds] = useState<CollageSlotIds>(() => emptyCollageSlots());
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [galleryZoomId, setGalleryZoomId] = useState<string | null>(null);
  const [albumOpen, setAlbumOpen] = useState(false);
  const [photoFocus, setPhotoFocus] = useState<PhotoFocusMap>(() =>
    parsePhotoFocus(entry?.photo_focus),
  );
  const [focusQueue, setFocusQueue] = useState<UploadedAttachment[]>([]);
  const [manualFocus, setManualFocus] = useState<UploadedAttachment | null>(null);
  const [titleDraft, setTitleDraft] = useState(slot.title);
  const slotsCustomized = useRef(entry?.collage_attachment_ids != null);
  const slotIdsRef = useRef<CollageSlotIds>(emptyCollageSlots());
  const photoFocusRef = useRef<PhotoFocusMap>(parsePhotoFocus(entry?.photo_focus));
  const focusQueueRef = useRef<UploadedAttachment[]>([]);
  const manualFocusRef = useRef<UploadedAttachment | null>(null);
  const attachmentLoadGen = useRef(0);
  const syncedPhotoEntryRef = useRef<string | null>(null);
  const removedPhotoIdsRef = useRef<Set<string>>(new Set());
  const fileRef = useRef<HTMLInputElement>(null);
  const receiptFileRef = useRef<HTMLInputElement>(null);
  const pendingReceiptsRef = useRef<PendingReceipt[]>([]);
  const entryId = entry?.id ?? null;

  const focusCurrent = manualFocus ?? focusQueue[0] ?? null;
  const portraitSetupOpen = focusQueue.length > 0 || Boolean(manualFocus);

  useEffect(() => {
    pendingReceiptsRef.current = pendingReceipts;
  }, [pendingReceipts]);

  useEffect(() => {
    return () => {
      revokePendingReceipts(pendingReceiptsRef.current);
    };
  }, []);

  useEffect(() => {
    setNote(entry?.note ?? '');
    setMoods(entry?.mood_tags ?? []);
  }, [entry?.id, entry?.note, entry?.mood_tags]);

  useEffect(() => {
    setMode((current) => {
      if (!entry?.id) return 'edit';
      if (current === 'edit') return 'edit';
      return 'view';
    });
  }, [entry?.id]);

  useEffect(() => {
    if (mode === 'edit') return;
    setTitleDraft(slot.title);
  }, [slot.title, mode]);

  useEffect(() => {
    setRating(feedback?.rating ?? null);
    setIsRevisit(Boolean(feedback?.is_revisit));
  }, [feedback?.id, feedback?.rating, feedback?.is_revisit]);

  useEffect(() => {
    if (mode === 'edit') return;
    setExpense(expenseInputValue(linkedExpense));
    currencyTouchedRef.current = false;
    setCurrency(defaultEditableCurrency(linkedExpense, tripCurrency, slot.field_record_kind));
  }, [linkedExpense?.id, linkedExpense?.amount, linkedExpense?.currency, mode, tripCurrency, slot.field_record_kind]);

  useEffect(() => {
    if (mode !== 'edit') return;
    if (slot.field_record_kind !== 'checkin') return;
    if (savedExpenseCurrency(linkedExpense)) return;
    const lat = slot.latitude;
    const lng = slot.longitude;
    if (lat == null || lng == null || !Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) {
      return;
    }
    let cancelled = false;
    void fetchLocationCurrency(Number(lat), Number(lng)).then((code) => {
      if (cancelled || currencyTouchedRef.current) return;
      setCurrency(code ?? '');
    });
    return () => {
      cancelled = true;
    };
  }, [
    mode,
    slot.field_record_kind,
    slot.latitude,
    slot.longitude,
    slot.key,
    linkedExpense?.id,
    linkedExpense?.currency,
    linkedExpense?.amount,
  ]);

  useEffect(() => {
    if (mode === 'edit') return;
    setCollageStyle(parseCollageStyle(entry?.collage_style));
    setShowMapPref(parseShowMap(entry?.show_map));
    const nextFocus = parsePhotoFocus(entry?.photo_focus);
    setPhotoFocus(nextFocus);
    photoFocusRef.current = nextFocus;
    slotsCustomized.current = entry?.collage_attachment_ids != null;
  }, [mode, entry?.id, entry?.collage_style, entry?.collage_attachment_ids, entry?.show_map, entry?.photo_focus]);

  useEffect(() => {
    photoFocusRef.current = photoFocus;
  }, [photoFocus]);

  useEffect(() => {
    if (!entryId) {
      syncedPhotoEntryRef.current = null;
      removedPhotoIdsRef.current = new Set();
      setAttachments([]);
      return;
    }
    if (!entryPhotos) return;
    const switched = syncedPhotoEntryRef.current !== entryId;
    if (switched) removedPhotoIdsRef.current = new Set();
    syncedPhotoEntryRef.current = entryId;
    const removed = removedPhotoIdsRef.current;
    const fromParent = (entryPhotos.get(entryId) ?? []).filter((item) => !removed.has(item.id));
    setAttachments((prev) => {
      if (switched) return fromParent;
      const parentIds = new Set(fromParent.map((item) => item.id));
      if (prev.some((item) => !parentIds.has(item.id))) return prev;
      return fromParent;
    });
  }, [entryId, entryPhotos]);

  useEffect(() => {
    if (!linkedExpense?.id) {
      setReceipts([]);
      return;
    }
    void getAttachmentsForEntity({
      groupId,
      entityType: 'travel_expense',
      entityId: linkedExpense.id,
    })
      .then(setReceipts)
      .catch(() => setReceipts([]));
  }, [groupId, linkedExpense?.id]);

  const reloadReceipts = async (expenseId?: string | null) => {
    const id = expenseId || linkedExpense?.id;
    if (!id) {
      setReceipts([]);
      return;
    }
    try {
      const rows = await getAttachmentsForEntity({
        groupId,
        entityType: 'travel_expense',
        entityId: id,
      });
      setReceipts(rows);
    } catch {
      setReceipts([]);
    }
  };

  const clearPendingReceipts = () => {
    revokePendingReceipts(pendingReceiptsRef.current);
    pendingReceiptsRef.current = [];
    setPendingReceipts([]);
    setPendingReceiptDeleteIds([]);
  };

  const parseExpenseAmount = (): number | null => {
    const exp = expense.trim() === '' ? null : Number(expense.replace(/,/g, ''));
    if (exp == null || !Number.isFinite(exp) || exp <= 0) return null;
    return exp;
  };

  const hasExpenseAmount = parseExpenseAmount() != null;

  const visibleSavedReceipts = useMemo(
    () => receipts.filter((att) => !pendingReceiptDeleteIds.includes(att.id)),
    [receipts, pendingReceiptDeleteIds],
  );

  const onPickReceipt = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    if (!hasExpenseAmount) {
      alert(labels.receipt_need_expense);
      return;
    }
    for (const file of files) {
      const err = validateAttachmentFile(file);
      if (err) {
        alert(err);
        return;
      }
    }
    const next: PendingReceipt[] = files.map((file) => ({
      localId: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    setPendingReceipts((prev) => [...prev, ...next]);
  };

  const removePendingReceipt = (localId: string) => {
    setPendingReceipts((prev) => {
      const target = prev.find((item) => item.localId === localId);
      if (target) revokePendingReceipts([target]);
      return prev.filter((item) => item.localId !== localId);
    });
  };

  const onDeleteSavedReceipt = (attachmentId: string) => {
    setPendingReceiptDeleteIds((prev) =>
      prev.includes(attachmentId) ? prev : [...prev, attachmentId],
    );
  };

  const startReceiptAttach = () => {
    if (!hasExpenseAmount) {
      alert(labels.receipt_need_expense);
      return;
    }
    if (!currency.trim()) {
      alert(labels.currency_required);
      return;
    }
    receiptFileRef.current?.click();
  };

  useEffect(() => {
    slotIdsRef.current = slotIds;
  }, [slotIds]);

  useEffect(() => {
    const ids = attachments.map((item) => item.id);
    const local = slotIdsRef.current;
    const localHas = local.some(Boolean);
    const saved = entry?.collage_attachment_ids ?? null;
    if (slotsCustomized.current) {
      setSlotIds(resolveCollageSlots(ids, localHas ? local : saved));
      return;
    }
    setSlotIds(resolveCollageSlots(ids, saved));
  }, [attachments, entry?.collage_attachment_ids, entry?.id]);

  const visiblePhotos = useMemo(
    () =>
      slotIds
        .map((id) => (id ? attachments.find((item) => item.id === id) : null))
        .filter((item): item is UploadedAttachment => Boolean(item)),
    [slotIds, attachments],
  );

  const attachedImageUrls = useMemo(
    () => attachments.map((item) => item.image_url),
    [attachments],
  );

  const toggleMood = (m: string) => {
    if (!MOOD_OPTION_SET.has(m)) return;
    setMoods((prev) => {
      if (prev.includes(m)) return prev.filter((x) => x !== m);
      if (prev.length >= MOOD_LIMIT) return prev;
      return [...prev, m];
    });
  };

  useEffect(() => {
    if (!moodPanelOpen) return;
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (moodAnchorRef.current?.contains(target) || moodPanelRef.current?.contains(target)) return;
      setMoodPanelOpen(false);
    };
    const close = () => setMoodPanelOpen(false);
    const onScroll = (event: Event) => {
      const target = event.target;
      if (target instanceof Node && moodPanelRef.current?.contains(target)) return;
      close();
    };
    document.addEventListener('pointerdown', onPointer);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [moodPanelOpen]);

  const toggleMoodPanel = () => {
    if (moodPanelOpen) {
      setMoodPanelOpen(false);
      return;
    }
    const rect = moodAnchorRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = 256;
    const margin = 8;
    const left = Math.max(margin, Math.min(rect.left, window.innerWidth - width - margin));
    const spaceBelow = Math.max(0, window.innerHeight - rect.bottom - margin);
    const spaceAbove = Math.max(0, rect.top - margin);
    const maxHeight = Math.min(360, Math.max(96, Math.floor(Math.max(spaceBelow, spaceAbove))));
    let top = spaceBelow >= spaceAbove ? rect.bottom + 4 : rect.top - maxHeight - 4;
    top = Math.max(margin, Math.min(top, window.innerHeight - maxHeight - margin));
    setMoodPanelPos({ top, left, maxHeight });
    setMoodPanelOpen(true);
  };

  const restoreFromSaved = () => {
    setNote(entry?.note ?? '');
    setMoods(entry?.mood_tags ?? []);
    setRating(feedback?.rating ?? null);
    setIsRevisit(Boolean(feedback?.is_revisit));
    setExpense(expenseInputValue(linkedExpense));
    currencyTouchedRef.current = false;
    setCurrency(defaultEditableCurrency(linkedExpense, tripCurrency, slot.field_record_kind));
    setCollageStyle(parseCollageStyle(entry?.collage_style));
    setShowMapPref(parseShowMap(entry?.show_map));
    setTitleDraft(slot.title);
    const nextFocus = parsePhotoFocus(entry?.photo_focus);
    setPhotoFocus(nextFocus);
    photoFocusRef.current = nextFocus;
    slotsCustomized.current = entry?.collage_attachment_ids != null;
    setSlotIds(resolveCollageSlots(attachments.map((item) => item.id), entry?.collage_attachment_ids ?? null));
    manualFocusRef.current = null;
    focusQueueRef.current = [];
    setManualFocus(null);
    setFocusQueue([]);
    clearPendingReceipts();
  };

  const currencyCode = (linkedExpense?.currency || tripCurrency || 'KRW').trim().toUpperCase() || 'KRW';
  const currencyOptions = useMemo(() => {
    const codes = [...getTopCurrencyCodes()];
    const current = currency.trim().toUpperCase();
    if (current && !codes.includes(current)) codes.unshift(current);
    return codes;
  }, [currency]);
  const savedExpenseAmount = Number(linkedExpense?.amount);
  const hasSavedExpense = Number.isFinite(savedExpenseAmount) && savedExpenseAmount > 0;

  const persistCollage = async (
    nextIds: CollageSlotIds | undefined,
    nextStyle: DiaryCollageStyle | undefined,
    targetId = entryId,
  ) => {
    if (!targetId) return;
    try {
      await onCollageSave({
        entryId: targetId,
        collage_attachment_ids: nextIds,
        collage_style: nextStyle,
      });
    } catch {
      alert(labels.save_failed);
    }
  };

  const handleSlotIdsChange = (next: CollageSlotIds) => {
    if (mode !== 'edit') return;
    slotsCustomized.current = true;
    setSlotIds(next);
  };

  const handleStyleChange = (next: DiaryCollageStyle) => {
    setCollageStyle(next);
  };

  const finalSaveBlocked = () =>
    focusQueueRef.current.length > 0 || Boolean(manualFocusRef.current);

  const handleSave = async (opts?: { stayInEdit?: boolean }) => {
    if (uploading) return null;
    if (!opts?.stayInEdit && finalSaveBlocked()) return null;
    const nextTitle = titleDraft.trim();
    if (!opts?.stayInEdit && slot.source_id && !nextTitle) {
      alert(labels.title_required);
      return null;
    }
    const slotsSnapshot = [...slotIdsRef.current];
    const focusSnapshot = { ...photoFocusRef.current };
    const styleSnapshot = collageStyle;
    setSaving(true);
    try {
      const exp = parseExpenseAmount();
      if (exp != null && !currency.trim()) {
        alert(labels.currency_required);
        return null;
      }
      const result = await onSave({
        note,
        mood_tags: moods,
        rating,
        is_revisit: isRevisit,
        actual_expense: exp,
        currency: exp != null ? currency.trim().toUpperCase() : undefined,
        collage_style: styleSnapshot,
        show_map: showMapPref,
      });

      if (!opts?.stayInEdit) {
        const expenseId = result?.expenseId ?? linkedExpense?.id ?? null;
        const pendingFiles = pendingReceiptsRef.current;
        const deleteIds = pendingReceiptDeleteIds;

        if (result?.entryId) {
          await onCollageSave({
            entryId: result.entryId,
            collage_attachment_ids: slotsSnapshot,
            collage_style: styleSnapshot,
            photo_focus: focusSnapshot,
          });
          if (onRenameTitle && slot.source_id && nextTitle && nextTitle !== slot.title) {
            await onRenameTitle(nextTitle);
          }
        }

        if (pendingFiles.length > 0 && !expenseId) {
          alert(labels.receipt_need_expense);
          setSavedFlash(true);
          setTimeout(() => setSavedFlash(false), 1500);
          return result;
        }

        if (expenseId && (pendingFiles.length > 0 || deleteIds.length > 0)) {
          try {
            for (const attachmentId of deleteIds) {
              await deleteAttachment(groupId, attachmentId);
            }
            if (pendingFiles.length > 0) {
              await uploadFeatureAttachments({
                groupId,
                featureType: 'travel',
                entityType: 'travel_expense',
                entityId: expenseId,
                files: pendingFiles.map((item) => item.file),
                maxConcurrent: 2,
                retryCount: 1,
              });
            }
          } catch {
            alert(labels.receipt_upload_failed);
          }
        }

        clearPendingReceipts();
        if (expenseId) {
          await reloadReceipts(expenseId);
        } else {
          setReceipts([]);
        }

        if (result?.entryId) setMode('view');

        setSavedFlash(true);
        setTimeout(() => setSavedFlash(false), 1500);
        return result;
      }

      setSavedFlash(true);
      setTimeout(() => setSavedFlash(false), 1500);
      return result;
    } catch {
      alert(labels.save_failed);
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleHide = async () => {
    if (!onHide) return;
    if (!window.confirm(labels.hide_confirm)) return;
    setActing(true);
    try {
      await onHide();
    } catch {
      alert(labels.hide_failed);
    } finally {
      setActing(false);
    }
  };

  const enqueuePortraitFocus = async (
    rows: UploadedAttachment[],
    previousIds: Set<string>,
  ) => {
    const knownFocus = photoFocusRef.current;
    const candidates = rows.filter((row) => !previousIds.has(row.id) && !knownFocus[row.id]);
    const portraits = await portraitAttachments(candidates);
    if (portraits.length === 0) return;
    const seen = new Set(focusQueueRef.current.map((item) => item.id));
    const next = [...focusQueueRef.current];
    for (const item of portraits) {
      if (!seen.has(item.id)) next.push(item);
    }
    if (next.length === focusQueueRef.current.length) return;
    focusQueueRef.current = next;
    setFocusQueue(next);
  };

  const refreshAttachments = async (targetId: string, previousIds?: Set<string>) => {
    const before = previousIds ?? new Set(attachments.map((item) => item.id));
    const gen = ++attachmentLoadGen.current;
    const rows = await getAttachmentsForEntity({
      groupId,
      entityType: 'travel_diary_entry',
      entityId: targetId,
    });
    if (gen !== attachmentLoadGen.current) return;
    const visibleRows = rows.filter((row) => !removedPhotoIdsRef.current.has(row.id));
    setAttachments(visibleRows);
    const ids = visibleRows.map((row) => row.id);
    const localNext = placeNewAttachmentsInEmptySlots(slotIdsRef.current, before, ids);
    const localChanged = localNext.some((id, index) => id !== slotIdsRef.current[index]);
    if (localChanged) {
      slotsCustomized.current = true;
      slotIdsRef.current = localNext;
      setSlotIds(localNext);
    }
    if (entry?.collage_attachment_ids != null) {
      const savedResolved = resolveCollageSlots(ids, entry.collage_attachment_ids);
      const savedNext = placeNewAttachmentsInEmptySlots(savedResolved, before, ids);
      const savedChanged = savedNext.some((id, index) => id !== savedResolved[index]);
      if (savedChanged) await persistCollage(savedNext, undefined, targetId);
    }
    await enqueuePortraitFocus(visibleRows, before);
  };

  const removeDiaryPhoto = async (attachment: UploadedAttachment) => {
    if (!window.confirm(labels.photos_delete_confirm)) return;
    try {
      await deleteAttachment(groupId, attachment.id);
    } catch {
      alert(labels.upload_failed);
      return;
    }
    removedPhotoIdsRef.current.add(attachment.id);
    setAttachments((prev) => prev.filter((item) => item.id !== attachment.id));
    const nextSlots = slotIdsRef.current.map((id) => (id === attachment.id ? null : id));
    slotsCustomized.current = true;
    slotIdsRef.current = nextSlots;
    setSlotIds(nextSlots);
    const nextFocus = { ...photoFocusRef.current };
    delete nextFocus[attachment.id];
    photoFocusRef.current = nextFocus;
    setPhotoFocus(nextFocus);
    focusQueueRef.current = focusQueueRef.current.filter((item) => item.id !== attachment.id);
    setFocusQueue(focusQueueRef.current);
    if (manualFocusRef.current?.id === attachment.id) {
      manualFocusRef.current = null;
      setManualFocus(null);
    }
  };

  const finishFocusCurrent = () => {
    if (manualFocusRef.current) {
      manualFocusRef.current = null;
      setManualFocus(null);
      return;
    }
    const next = focusQueueRef.current.slice(1);
    focusQueueRef.current = next;
    setFocusQueue(next);
  };

  const onFocusConfirm = (y: number) => {
    if (focusCurrent) {
      const nextFocus = mergePhotoFocus(photoFocusRef.current, focusCurrent.id, y);
      setPhotoFocus(nextFocus);
      photoFocusRef.current = nextFocus;
    }
    finishFocusCurrent();
  };

  const ensureEntryId = async () => {
    if (entryId) return entryId;
    const result = await handleSave({ stayInEdit: true });
    return result?.entryId ?? null;
  };

  const linkAlbumItems = async (targetId: string, albumItemIds: string[], previousIds: Set<string>) => {
    if (albumItemIds.length === 0) return;
    const { data: session } = await supabase.auth.getSession();
    const token = session.session?.access_token;
    if (!token) throw new Error('auth');
    const res = await fetch(`/api/v1/travel/diary-entries/${targetId}/from-album`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ groupId, albumItemIds }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || 'album');
    await refreshAttachments(targetId, previousIds);
  };

  const onPickFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    if (uploading) return;

    const targetId = await ensureEntryId();
    if (!targetId) return;

    setUploading(true);
    try {
      const toUpload = files.filter((file) => validateAttachmentFile(file) === null);
      if (toUpload.length === 0) {
        alert(labels.upload_failed);
        return;
      }
      const before = new Set(attachments.map((item) => item.id));
      const albumIds: string[] = [];
      const fresh: File[] = [];
      const hashes = new Map<File, string>();
      for (const file of toUpload) {
        const hash = await sha256HexOfFile(file);
        hashes.set(file, hash);
        let existingId: string | null = null;
        try {
          existingId = await findExistingAlbumItemId(groupId, file, hash);
        } catch {
          existingId = null;
        }
        if (existingId) albumIds.push(existingId);
        else fresh.push(file);
      }
      const uniqueAlbumIds = [...new Set(albumIds)];
      if (uniqueAlbumIds.length > 0) {
        await linkAlbumItems(targetId, uniqueAlbumIds, before);
      }
      if (fresh.length > 0) {
        const jobs = await uploadFeatureAttachments({
          groupId,
          featureType: 'travel',
          entityType: 'travel_diary_entry',
          entityId: targetId,
          files: fresh,
          contentSha256ForFile: (file) => hashes.get(file),
        });
        if (jobs.some((job) => job.status === 'failed')) {
          alert(labels.upload_failed);
        }
        await refreshAttachments(targetId, before);
      }
    } catch {
      alert(labels.upload_failed);
    } finally {
      setUploading(false);
    }
  };

  const onAlbumConfirm = async (albumItemIds: string[]) => {
    if (uploading) return;
    const targetId = await ensureEntryId();
    if (!targetId) return;
    setUploading(true);
    try {
      const before = new Set(attachments.map((item) => item.id));
      await linkAlbumItems(targetId, albumItemIds, before);
    } catch {
      alert(labels.upload_failed);
    } finally {
      setUploading(false);
    }
  };

  const isView = shareCapture || mode === 'view';
  const selectedMoods = MOOD_OPTIONS.filter((m) => moods.includes(m));
  const placeRef = {
    title: slot.title,
    address: slot.address,
    place_id: slot.place_id,
    latitude: slot.latitude,
    longitude: slot.longitude,
  };
  const routeTrackId =
    slot.field_record_kind === 'route' && slot.field_track_id
      ? String(slot.field_track_id)
      : null;
  const canShowMap = routeTrackId
    ? true
    : canShowDiaryPlaceMap(placeRef, slot.source_kind);
  const displayMap = showMapPref && canShowMap;
  const includePhotos = !shareCapture || (shareInclude?.photos ?? true);
  const includeMap = !shareCapture || (shareInclude?.map ?? true);
  const includeReceipts = !shareCapture || (shareInclude?.receipts ?? true);
  const includeAmount = !shareCapture || (shareInclude?.amount ?? true);
  const viewMap = displayMap && includeMap;
  const showRatingBlock = Boolean(slot.source_kind) && (rating != null || isRevisit);
  const viewLeftMeta = selectedMoods.length > 0 || (viewMap && showRatingBlock);
  const shareMapPhoto = shareCapture && Boolean(shareMapSrc);
  const expenseText = hasSavedExpense
    ? `${labels.expense_label} ${formatMoneyAmount(savedExpenseAmount, currencyCode, moneyLocale)}`
    : null;
  const shareAside =
    shareCapture &&
    !viewMap &&
    !shareMapPhoto &&
    ((includeAmount && Boolean(expenseText)) || (includeReceipts && receipts.length > 0));
  const receiptGrid = (compact: boolean) =>
    includeReceipts && receipts.length > 0 ? (
      <div className={compact ? 'grid grid-cols-2 gap-2' : 'grid grid-cols-4 gap-2'}>
        {receipts.map((att) => {
          const src = att.image_url || att.thumbnail_url;
          if (!src) return null;
          return (
            <a
              key={att.id}
              href={att.image_url}
              target="_blank"
              rel="noopener noreferrer"
              className="block overflow-hidden rounded-md border border-slate-200 bg-slate-50"
            >
              <img
                src={src}
                alt={att.original_filename}
                className={shareCapture ? 'h-[72px] w-full object-cover' : 'h-auto w-full object-contain'}
              />
            </a>
          );
        })}
      </div>
    ) : null;

  return (
    <div
      ref={captureRef}
      className={[
        'rounded-2xl p-4',
        shareCapture ? 'h-auto overflow-visible' : '',
        fitFrame ? 'flex flex-col' : '',
        diaryCardShellClass(themeOpts),
      ].join(' ')}
    >
      <div
        className={
          fitFrame
            ? 'flex h-[min(70dvh,38rem)] min-h-0 flex-col overflow-hidden'
            : 'contents'
        }
      >
      <FrameFit enabled={fitFrame} plain={shareCapture}>
      {!isView && slot.source_id ? (
        <label className="block">
          <span className={['text-xs font-medium', labelMutedClass].join(' ')}>
            {labels.slot_title_label}
          </span>
          <input
            type="text"
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            maxLength={200}
            aria-label={labels.slot_title_label}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-white/80 px-3 py-1.5 text-lg font-semibold text-slate-800"
          />
        </label>
      ) : (
        <div className={['text-lg font-semibold tracking-tight', diaryTitleClass(themeOpts)].join(' ')}>
          {slot.title}
        </div>
      )}
      <div
        className={[
          'mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs font-semibold tabular-nums tracking-wide',
          diaryDateClass(themeOpts),
        ].join(' ')}
      >
        <span>{slot.day_date}</span>
        {slot.start_time ? (
          <span>
            {slot.start_time.substring(0, 5)}
            {slot.end_time ? ` ~ ${slot.end_time.substring(0, 5)}` : ''}
          </span>
        ) : null}
      </div>

      {includePhotos && attachments.length > 0 ? (
        <DiaryPhotoCollage
          photos={visiblePhotos}
          style={collageStyle}
          photosLabel={labels.photos_label}
          photoFocus={photoFocus}
          fullSize={shareCapture}
          onOpen={() => {
            setGalleryZoomId(null);
            setGalleryOpen(true);
          }}
          onSelectPhoto={
            isView
              ? (photo) => {
                  setGalleryZoomId(photo.id);
                  setGalleryOpen(true);
                }
              : undefined
          }
        />
      ) : null}

      {isView ? (
        <>
          {note.trim() ? (
            <p
              className={[
                'mt-3 whitespace-pre-wrap text-sm leading-relaxed',
                diaryBodyClass(themeOpts),
              ].join(' ')}
            >
              {note}
            </p>
          ) : null}

          {viewLeftMeta || viewMap || shareMapPhoto || shareAside ? (
            <div className={`flex items-stretch gap-2${shareCapture ? '' : ' overflow-hidden'}${note.trim() ? ' mt-2' : ' mt-3'}`}>
              <div
                className={[
                  'relative z-10 flex min-w-0 flex-col justify-center gap-1.5 overflow-hidden',
                  fitFrame ? 'max-w-[46%] shrink' : 'w-max max-w-[58%] shrink-0',
                ].join(' ')}
              >
                {selectedMoods.length > 0 ? (
                  <div
                    className={[
                      'flex flex-wrap items-center gap-1.5',
                      fitFrame ? 'max-w-full' : 'w-max max-w-[calc(2rem*5+0.375rem*4)]',
                    ].join(' ')}
                  >
                    {selectedMoods.map((m) => (
                      <span
                        key={m}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-violet-50 text-lg"
                      >
                        {m}
                      </span>
                    ))}
                  </div>
                ) : null}

                {viewMap && showRatingBlock ? (
                  <>
                    {rating != null && (
                      <div
                        className="flex items-center gap-0.5"
                        aria-label={`${labels.rating_label} ${rating}`}
                      >
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            className={[
                              'h-4 w-4',
                              n <= rating
                                ? 'fill-amber-400 text-amber-400'
                                : emptyStarClass,
                            ].join(' ')}
                          />
                        ))}
                      </div>
                    )}
                    {isRevisit && (
                      <span className="rounded-full bg-violet-100 px-2.5 py-0.5 text-xs font-medium text-violet-700">
                        {labels.revisit_label}
                      </span>
                    )}
                  </>
                ) : null}
              </div>
              {shareMapPhoto && shareMapSrc ? (
                <FamilyLogShareMapImage src={shareMapSrc} />
              ) : viewMap ? (
                routeTrackId ? (
                  <FieldTrackRouteMap groupId={groupId} trackId={routeTrackId} />
                ) : (
                  <DiaryPlaceMapPreview place={placeRef} sourceKind={slot.source_kind} />
                )
              ) : shareAside ? (
                <div className="flex min-w-0 flex-1 flex-col justify-center gap-2">
                  {includeAmount && expenseText ? (
                    <div className={['text-sm font-medium', diaryBodyClass(themeOpts)].join(' ')}>
                      {expenseText}
                    </div>
                  ) : null}
                  {receiptGrid(true)}
                </div>
              ) : null}
            </div>
          ) : null}

          {!viewMap && showRatingBlock ? (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {rating != null && (
                <div
                  className="flex items-center gap-0.5"
                  aria-label={`${labels.rating_label} ${rating}`}
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      className={[
                        'h-4 w-4',
                        n <= rating
                          ? 'fill-amber-400 text-amber-400'
                          : emptyStarClass,
                      ].join(' ')}
                    />
                  ))}
                </div>
              )}
              {isRevisit && (
                <span className="rounded-full bg-violet-100 px-2.5 py-0.5 text-xs font-medium text-violet-700">
                  {labels.revisit_label}
                </span>
              )}
            </div>
          ) : null}

          {((includeAmount && expenseText) || (includeReceipts && receipts.length > 0) || !shareCapture) &&
          !shareAside ? (
            <div className="mt-3 flex items-start gap-3">
              <div className="min-w-0 flex-1">
                {includeAmount && expenseText ? (
                  <div className={['text-sm font-medium', diaryBodyClass(themeOpts)].join(' ')}>
                    {expenseText}
                  </div>
                ) : null}
                {includeReceipts && receipts.length > 0 && !(fitFrame && isView) ? (
                  <div className={includeAmount && expenseText ? 'mt-2' : ''}>{receiptGrid(false)}</div>
                ) : null}
              </div>
              {shareCapture ? null : (
                <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                  {onShare ? (
                    <button
                      type="button"
                      disabled={shareBusy}
                      onClick={onShare}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      {labels.share}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => setMode('edit')}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    {labels.edit}
                  </button>
                  <button
                    type="button"
                    disabled={acting}
                    onClick={() => void handleHide()}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {labels.hide}
                  </button>
                </div>
              )}
            </div>
          ) : null}
        </>
      ) : (
        <>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={labels.note_placeholder}
            rows={2}
            className="mt-3 w-full resize-y rounded-lg border border-slate-200 bg-white/80 px-3 py-2 text-sm text-slate-800"
          />

          <div className="mt-3 flex items-stretch gap-2">
            <div className="flex w-max max-w-[58%] min-w-0 shrink-0 flex-col">
              <span className={['text-xs font-medium', labelMutedClass].join(' ')}>
                {labels.mood_label}
              </span>
              <div className="mt-1 grid w-max grid-cols-4 gap-1">
                {BASIC_MOODS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => toggleMood(m)}
                    className={[
                      'cursor-pointer rounded-full border px-2 py-0.5 text-sm',
                      moods.includes(m)
                        ? 'border-violet-400 bg-violet-100'
                        : 'border-slate-200 bg-white',
                    ].join(' ')}
                  >
                    {m}
                  </button>
                ))}
                <button
                  ref={moodAnchorRef}
                  type="button"
                  aria-label={labels.mood_label}
                  aria-expanded={moodPanelOpen}
                  onClick={toggleMoodPanel}
                  className="cursor-pointer rounded-full border border-slate-200 bg-white px-2 py-0.5 text-sm text-slate-600"
                >
                  +
                </button>
              </div>
              {/* 카드 overflow에 잘리지 않도록 버튼 좌표로 띄운다 */}
              {moodPanelOpen && moodPanelPos && typeof document !== 'undefined'
                ? createPortal(
                <div
                  ref={moodPanelRef}
                  style={{ top: moodPanelPos.top, left: moodPanelPos.left, maxHeight: moodPanelPos.maxHeight }}
                  className="fixed z-[10060] w-64 touch-pan-y overflow-x-hidden overflow-y-auto overscroll-y-contain rounded-xl border border-slate-200 bg-white p-2 shadow-lg"
                >
                  {EXTRA_MOOD_GROUPS.map((group, index) => (
                    <div
                      key={group.id}
                      className={index === 0 ? '' : 'mt-1.5 border-t border-slate-100 pt-1.5'}
                    >
                      <p className="mb-1 text-[11px] font-medium text-slate-500">
                        {group.id === 'enjoy'
                          ? labels.mood_group_enjoy
                          : group.id === 'meh'
                            ? labels.mood_group_meh
                            : group.id === 'scene'
                              ? labels.mood_group_scene
                              : labels.mood_group_place}
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {group.emojis.map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => toggleMood(m)}
                            className={[
                              'cursor-pointer rounded-full border px-2 py-0.5 text-sm',
                              moods.includes(m)
                                ? 'border-violet-400 bg-violet-100'
                                : 'border-slate-200 bg-white',
                            ].join(' ')}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>,
                document.body,
              ) : null}
            </div>
            {displayMap ? (
              routeTrackId ? (
                <FieldTrackRouteMap groupId={groupId} trackId={routeTrackId} />
              ) : (
                <DiaryPlaceMapPreview place={placeRef} sourceKind={slot.source_kind} />
              )
            ) : null}
          </div>

          {canShowMap ? (
            <div className="mt-3">
              <span className={['text-xs font-medium', labelMutedClass].join(' ')}>
                {labels.map_label}
              </span>
              <div className="mt-1 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setShowMapPref(true)}
                  className={[
                    'cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium',
                    showMapPref
                      ? 'border-violet-400 bg-violet-100 text-violet-800'
                      : 'border-slate-200 bg-white text-slate-700',
                  ].join(' ')}
                >
                  {labels.map_add}
                </button>
                <button
                  type="button"
                  onClick={() => setShowMapPref(false)}
                  className={[
                    'cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium',
                    !showMapPref
                      ? 'border-violet-400 bg-violet-100 text-violet-800'
                      : 'border-slate-200 bg-white text-slate-700',
                  ].join(' ')}
                >
                  {labels.map_remove}
                </button>
              </div>
            </div>
          ) : null}

          <div className="mt-3">
            <span className={['text-xs font-medium', labelMutedClass].join(' ')}>
              {labels.photos_style_label}
            </span>
            <div className="mt-1 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleStyleChange('film')}
                className={[
                  'cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium',
                  collageStyle === 'film'
                    ? 'border-violet-400 bg-violet-100 text-violet-800'
                    : 'border-slate-200 bg-white text-slate-700',
                ].join(' ')}
              >
                {labels.photos_style_film}
              </button>
              <button
                type="button"
                onClick={() => handleStyleChange('postal')}
                className={[
                  'cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium',
                  collageStyle === 'postal'
                    ? 'border-violet-400 bg-violet-100 text-violet-800'
                    : 'border-slate-200 bg-white text-slate-700',
                ].join(' ')}
              >
                {labels.photos_style_postal}
              </button>
            </div>
          </div>

          {slot.source_kind && (
            <div className={displayMap ? 'mt-3 flex flex-col gap-2' : 'mt-3 grid gap-2 sm:grid-cols-2'}>
              <label className={['text-xs', labelMutedClass].join(' ')}>
                {labels.rating_label}
                <select
                  value={rating ?? ''}
                  onChange={(e) =>
                    setRating(e.target.value ? Number(e.target.value) : null)
                  }
                  className="mt-1 block w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
                >
                  <option value="">—</option>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <label
                className={[
                  'flex items-center gap-2 text-xs',
                  labelMutedClass,
                  displayMap ? '' : ' sm:mt-5',
                ].join(' ')}
              >
                <input
                  type="checkbox"
                  checked={isRevisit}
                  onChange={(e) => setIsRevisit(e.target.checked)}
                />
                {labels.revisit_label}
              </label>
              <label
                className={[
                  'text-xs',
                  labelMutedClass,
                  displayMap ? '' : ' sm:col-span-2',
                ].join(' ')}
              >
                {labels.expense_label}
                <span className="mt-1 flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    value={expense}
                    onChange={(e) => setExpense(e.target.value)}
                    className="block min-w-0 flex-1 rounded-lg border border-slate-200 px-2 py-1.5 text-sm"
                  />
                  <SearchableSelect
                    value={currency}
                    ariaLabel={labels.expense_label}
                    tone={isNightShell ? 'night' : 'default'}
                    onChange={(next) => {
                      currencyTouchedRef.current = true;
                      setCurrency(next.toUpperCase());
                    }}
                    options={[
                      ...(currency === '' ? [{ value: '', label: labels.currency_choose }] : []),
                      ...currencyOptions.map((code) => ({
                        value: code,
                        label: formatCurrencyOptionLabel(code, moneyLocale),
                      })),
                    ]}
                    className={[
                      'max-w-[11rem] shrink-0 rounded-lg border border-slate-200 px-2 py-1.5 text-xs',
                      isNightShell ? 'bg-slate-900 text-slate-200' : 'bg-white text-slate-700',
                    ].join(' ')}
                  />
                </span>
              </label>
              <div className={displayMap ? '' : 'sm:col-span-2'}>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={startReceiptAttach}
                    className={[
                      'rounded-lg border px-3 py-1.5 text-xs font-semibold',
                      hasExpenseAmount
                        ? 'cursor-pointer border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100'
                        : 'cursor-pointer border-slate-200 bg-slate-100 text-slate-400',
                      saving ? 'opacity-60' : '',
                    ].join(' ')}
                    aria-disabled={!hasExpenseAmount}
                  >
                    {labels.receipt_upload}
                  </button>
                  <input
                    ref={receiptFileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/heic"
                    capture="environment"
                    multiple
                    className="hidden"
                    onChange={onPickReceipt}
                  />
                </div>
                {(visibleSavedReceipts.length > 0 || pendingReceipts.length > 0) ? (
                  <div className="mt-2 grid grid-cols-4 gap-2">
                    {visibleSavedReceipts.map((att) => (
                      <div key={att.id} className="relative">
                        <a href={att.image_url} target="_blank" rel="noopener noreferrer">
                          <img
                            src={att.image_url || att.thumbnail_url || undefined}
                            alt={att.original_filename}
                            className="max-h-64 w-full rounded-md object-contain"
                          />
                        </a>
                        <button
                          type="button"
                          onClick={() => onDeleteSavedReceipt(att.id)}
                          className="absolute right-1 top-1 h-[18px] w-[18px] cursor-pointer rounded-full border-0 bg-[rgba(239,68,68,0.95)] text-[10px] text-white"
                        >
                          x
                        </button>
                      </div>
                    ))}
                    {pendingReceipts.map((item) => (
                      <div key={item.localId} className="relative">
                        <img
                          src={item.previewUrl}
                          alt={item.file.name}
                          className="max-h-64 w-full rounded-md object-contain ring-2 ring-blue-300"
                        />
                        <button
                          type="button"
                          onClick={() => removePendingReceipt(item.localId)}
                          className="absolute right-1 top-1 h-[18px] w-[18px] cursor-pointer rounded-full border-0 bg-[rgba(239,68,68,0.95)] text-[10px] text-white"
                        >
                          x
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={saving || uploading || portraitSetupOpen}
              title={
                uploading
                  ? labels.save_disabled_uploading
                  : portraitSetupOpen
                    ? labels.save_disabled_photo_focus
                    : saving
                      ? labels.save_disabled_saving
                      : undefined
              }
              onClick={() => void handleSave()}
              className="cursor-pointer rounded-lg border-0 bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 disabled:hover:bg-slate-300"
            >
              {savedFlash ? labels.saved : labels.save}
            </button>
            <button
              type="button"
              disabled={uploading || saving}
              onClick={() => fileRef.current?.click()}
              className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              {uploading ? labels.photos_uploading : labels.photos_label}
            </button>
            <button
              type="button"
              disabled={uploading}
              onClick={() => setAlbumOpen(true)}
              className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              {labels.photos_album}
            </button>
            {entryId && (
              <button
                type="button"
                disabled={saving || uploading || portraitSetupOpen}
                onClick={() => {
                  restoreFromSaved();
                  setMode('view');
                }}
                className={[
                  'cursor-pointer rounded-lg border-0 bg-transparent px-2 py-1.5 text-xs font-medium',
                  isNightShell
                    ? 'text-slate-400 hover:text-white'
                    : 'text-slate-500 hover:text-slate-800',
                ].join(' ')}
              >
                {labels.cancel}
              </button>
            )}
            <button
              type="button"
              disabled={acting}
              onClick={() => void handleHide()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {labels.hide}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => void onPickFiles(e)}
            />
          </div>
        </>
      )}

      </FrameFit>
      </div>
      {fitFrame && isView && includeReceipts && receipts.length > 0 ? (
        <div className="mt-3">{receiptGrid(false)}</div>
      ) : null}
      <DiaryPhotoGalleryModal
        open={galleryOpen}
        onClose={() => {
          setGalleryOpen(false);
          setGalleryZoomId(null);
        }}
        attachments={attachments}
        initialZoomId={isView ? galleryZoomId : null}
        slotIds={slotIds}
        photoFocus={photoFocus}
        editable={!isView}
        adjustLabel={labels.photos_adjust}
        onAdjustFocus={(attachment) => {
          setGalleryOpen(false);
          manualFocusRef.current = attachment;
          setManualFocus(attachment);
        }}
        labels={{
          photosLabel: labels.photos_label,
          closeLabel: labels.photos_close,
          slotsLabel: labels.photos_slots_label,
          slotsHint: labels.photos_slots_hint,
          slotRemove: labels.photos_slot_remove,
          dragLabel: labels.photos_drag,
          deleteLabel: labels.photos_delete_confirm,
        }}
        onDeletePhoto={isView ? undefined : (attachment) => void removeDiaryPhoto(attachment)}
        onSlotIdsChange={handleSlotIdsChange}
      />

      <DiaryPhotoFocusModal
        open={mode === 'edit' && Boolean(focusCurrent)}
        imageUrl={focusCurrent?.image_url || focusCurrent?.thumbnail_url || ''}
        initialY={focusCurrent ? photoFocus[focusCurrent.id]?.y ?? 50 : 50}
        title={labels.photo_focus_title}
        hint={labels.photo_focus_hint}
        confirmLabel={labels.photo_focus_confirm}
        skipLabel={labels.photo_focus_skip}
        onConfirm={onFocusConfirm}
        onSkip={finishFocusCurrent}
      />

      <FamilyAlbumPickerModal
        open={albumOpen}
        onClose={() => setAlbumOpen(false)}
        groupId={groupId}
        attachedImageUrls={attachedImageUrls}
        labels={{
          title: labels.photos_album,
          close: labels.photos_close,
          empty: labels.photos_album_empty,
          add: labels.photos_album_add,
        }}
        onConfirm={onAlbumConfirm}
      />
    </div>
  );
}

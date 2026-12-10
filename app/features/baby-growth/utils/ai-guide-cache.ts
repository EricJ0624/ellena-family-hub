/** 아이별 AI guide 배너 캐시 (localStorage, 주 1회 갱신 판정용) */

const AI_GUIDE_CACHE_KEY = 'sfh_baby_ai_guide';

export const AI_GUIDE_REFRESH_MS = 7 * 24 * 60 * 60 * 1000;

export type AiGuideLangResult = {
  text: string;
  fetchedAt: number;
};

export type AiGuideCacheEntry = {
  text: string;
  fetchedAt: number;
  lang?: string;
  byLang?: Record<string, AiGuideLangResult>;
};

export type AiGuideCacheMap = Record<string, AiGuideCacheEntry>;

function parseLangResults(raw: unknown): Record<string, AiGuideLangResult> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: Record<string, AiGuideLangResult> = {};
  for (const [lang, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!value || typeof value !== 'object') continue;
    const text = (value as AiGuideLangResult).text;
    if (typeof text !== 'string' || text.length === 0) continue;
    const fetchedAt = Number((value as AiGuideLangResult).fetchedAt);
    out[lang] = { text, fetchedAt: Number.isFinite(fetchedAt) ? fetchedAt : 0 };
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function looksLikeKoreanText(text: string): boolean {
  return (text.match(/[\uac00-\ud7af]/g)?.length ?? 0) >= 8;
}

/** 해당 언어로 저장된 결과. 언어 정보가 없는 예전 캐시는 한국어로만 재사용한다. */
export function aiGuideResultForLang(
  entry: AiGuideCacheEntry | undefined,
  lang: string,
): AiGuideLangResult | null {
  if (!entry) return null;
  const saved = entry.byLang?.[lang];
  const hit = saved?.text
    ? saved
    : entry.lang === lang && entry.text
      ? { text: entry.text, fetchedAt: entry.fetchedAt }
      : !entry.lang && !entry.byLang && lang === 'ko' && entry.text
        ? { text: entry.text, fetchedAt: entry.fetchedAt }
        : null;
  if (!hit) return null;
  if (lang !== 'ko' && looksLikeKoreanText(hit.text)) return null;
  return hit;
}

export function mergeAiGuideLang(
  prev: AiGuideCacheEntry | undefined,
  lang: string,
  text: string,
  fetchedAt: number,
): AiGuideCacheEntry {
  const byLang: Record<string, AiGuideLangResult> = { ...(prev?.byLang ?? {}) };
  if (prev && !prev.byLang && prev.text) {
    const prevLang = prev.lang ?? 'ko';
    if (!byLang[prevLang]) byLang[prevLang] = { text: prev.text, fetchedAt: prev.fetchedAt };
  }
  byLang[lang] = { text, fetchedAt };
  return { text, fetchedAt, lang, byLang };
}

export function removeAiGuideLang(
  prev: AiGuideCacheEntry | undefined,
  lang: string,
): AiGuideCacheEntry | null {
  if (!prev) return null;
  const byLang: Record<string, AiGuideLangResult> = { ...(prev.byLang ?? {}) };
  if (!prev.byLang && prev.text) {
    byLang[prev.lang ?? 'ko'] = { text: prev.text, fetchedAt: prev.fetchedAt };
  }
  delete byLang[lang];
  const remaining = Object.entries(byLang);
  if (remaining.length === 0) return null;
  const [keepLang, keep] = remaining[0]!;
  return { text: keep.text, fetchedAt: keep.fetchedAt, lang: keepLang, byLang };
}

function storageKey(groupId: string): string {
  return `${AI_GUIDE_CACHE_KEY}:${groupId}`;
}

function parseMap(raw: string | null): AiGuideCacheMap {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: AiGuideCacheMap = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === 'string' && v.length > 0) {
        // 구 sessionStorage: babyId → text
        out[k] = { text: v, fetchedAt: Date.now() };
        continue;
      }
      if (
        v &&
        typeof v === 'object' &&
        typeof (v as AiGuideCacheEntry).text === 'string' &&
        (v as AiGuideCacheEntry).text.length > 0
      ) {
        const fetchedAt = Number((v as AiGuideCacheEntry).fetchedAt);
        const lang = typeof (v as AiGuideCacheEntry).lang === 'string' ? (v as AiGuideCacheEntry).lang : undefined;
        const byLang = parseLangResults((v as AiGuideCacheEntry).byLang);
        out[k] = {
          text: (v as AiGuideCacheEntry).text,
          fetchedAt: Number.isFinite(fetchedAt) ? fetchedAt : 0,
          ...(lang ? { lang } : {}),
          ...(byLang ? { byLang } : {}),
        };
      }
    }
    return out;
  } catch {
    return {};
  }
}

/** sessionStorage 구버전 → localStorage 1회 이전 */
function migrateSessionLegacy(groupId: string): void {
  if (typeof window === 'undefined') return;
  try {
    const lsKey = storageKey(groupId);
    if (localStorage.getItem(lsKey)) return;
    const raw = sessionStorage.getItem(`${AI_GUIDE_CACHE_KEY}:${groupId}`);
    if (!raw) return;
    const map = parseMap(raw);
    if (Object.keys(map).length === 0) return;
    localStorage.setItem(lsKey, JSON.stringify(map));
    sessionStorage.removeItem(`${AI_GUIDE_CACHE_KEY}:${groupId}`);
  } catch {
    /* ignore */
  }
}

export function readAiGuideCache(groupId: string | null): AiGuideCacheMap {
  if (!groupId || typeof window === 'undefined') return {};
  try {
    migrateSessionLegacy(groupId);
    return parseMap(localStorage.getItem(storageKey(groupId)));
  } catch {
    return {};
  }
}

export function writeAiGuideCache(groupId: string | null, map: AiGuideCacheMap): void {
  if (!groupId || typeof window === 'undefined') return;
  try {
    localStorage.setItem(storageKey(groupId), JSON.stringify(map));
  } catch {
    /* ignore */
  }
}

export function textsFromCache(map: AiGuideCacheMap, lang: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [id, entry] of Object.entries(map)) {
    const saved = aiGuideResultForLang(entry, lang);
    if (saved?.text) out[id] = saved.text;
  }
  return out;
}

export function isAiGuideStale(fetchedAt: number | undefined, now = Date.now()): boolean {
  if (fetchedAt == null || !Number.isFinite(fetchedAt)) return true;
  return now - fetchedAt >= AI_GUIDE_REFRESH_MS;
}

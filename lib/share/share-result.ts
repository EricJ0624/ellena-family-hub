/**
 * 기기 공유 시트. 클릭 핸들러에서만 호출한다.
 * 공개 링크는 만들지 않고, 글에서 URL·API 경로는 뺀다.
 */

import type { LangCode } from '@/lib/language-fonts';

const SHARE_LABEL: Record<LangCode, string> = {
  ko: '공유',
  en: 'Share',
  ja: '共有',
  'zh-CN': '分享',
  'zh-TW': '分享',
  es: 'Compartir',
  fr: 'Partager',
  de: 'Teilen',
  it: 'Condividi',
  pt: 'Partilhar',
};

export function shareButtonLabel(lang: LangCode): string {
  return SHARE_LABEL[lang];
}

const MAX_FILES = 8;
const MAX_IMAGE_BYTES = 18 * 1024 * 1024;

function isAbort(err: unknown): boolean {
  return err instanceof DOMException && err.name === 'AbortError';
}

function isNotAllowed(err: unknown): boolean {
  return err instanceof DOMException && (err.name === 'NotAllowedError' || err.name === 'SecurityError');
}

function safeTitle(raw: string): string {
  const cleaned = raw
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, 80);
  return cleaned || 'Ellena';
}

function safeText(raw: string): string {
  return raw
    .split('\n')
    .map((line) => line.replace(/https?:\/\/\S+/gi, '').replace(/\/api\/\S+/g, '').trim())
    .filter(Boolean)
    .join('\n')
    .slice(0, 3500);
}

/** 공유 글에 넣을 수 있는 구글 맵 보기 주소. API 키·Static Maps URL은 넣지 않는다. */
export function isGoogleMapsViewUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.replace(/^www\./, '');
    if (host === 'google.com' && parsed.pathname.startsWith('/maps')) return true;
    if (host === 'maps.google.com') return true;
    return false;
  } catch {
    return false;
  }
}

function downloadFile(file: File) {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function sharePayload(opts: { title?: string; text?: string; files?: File[] }): ShareData {
  const data: ShareData = {};
  if (opts.title) data.title = opts.title;
  if (opts.text) data.text = opts.text;
  if (opts.files?.length) data.files = opts.files;
  return data;
}

export async function shareResult(opts: {
  title: string;
  text?: string;
  files?: File[];
  /** 저장된 좌표/주소의 구글 맵 보기 주소. 검증된 경우만 글 끝에 붙인다. */
  mapUrl?: string | null;
  /** false면 공유 시트를 못 열 때 파일을 저장하지 않는다. 기본은 저장. */
  saveFile?: boolean;
  /** true면 파일과 글을 같이 넘기기를 먼저 시도한다. */
  preferCaption?: boolean;
  /** true면 공유 시트 title을 넣지 않는다. 카카오가 제목 말풍선을 따로 만드는 경우. */
  omitTitle?: boolean;
}): Promise<'shared' | 'copied' | 'downloaded' | 'cancelled' | 'needs-gesture'> {
  const title = opts.omitTitle ? '' : safeTitle(opts.title);
  const body = safeText(opts.text ?? '');
  const mapUrl = opts.mapUrl && isGoogleMapsViewUrl(opts.mapUrl) ? opts.mapUrl.trim() : '';
  const text = [body, mapUrl].filter(Boolean).join('\n').slice(0, 3500);
  const files = (opts.files ?? []).filter((file) => file.size > 0).slice(0, MAX_FILES);
  const saveFile = opts.saveFile !== false;
  const canShareFn = typeof navigator.canShare === 'function' ? navigator.canShare.bind(navigator) : null;
  const hasShare = typeof navigator.share === 'function';

  if (files.length > 0 && hasShare) {
    const payloads: ShareData[] = [];
    const withTitle = title ? { title } : {};
    if (opts.preferCaption && text) payloads.push(sharePayload({ ...withTitle, text, files }));
    payloads.push(sharePayload({ ...withTitle, files }));
    if (!opts.preferCaption && text) payloads.push(sharePayload({ ...withTitle, text, files }));
    let blocked = false;
    let attempted = false;
    for (const payload of payloads) {
      if (canShareFn && !canShareFn(payload)) continue;
      attempted = true;
      try {
        await navigator.share(payload);
        return 'shared';
      } catch (err) {
        if (isAbort(err)) return 'cancelled';
        if (isNotAllowed(err)) {
          blocked = true;
          continue;
        }
      }
    }
    if (!attempted) {
      try {
        await navigator.share(sharePayload({ ...withTitle, files }));
        return 'shared';
      } catch (err) {
        if (isAbort(err)) return 'cancelled';
        if (isNotAllowed(err)) blocked = true;
      }
    }
    if (blocked) return 'needs-gesture';
  }

  if (files.length > 0 && saveFile) {
    for (const file of files) downloadFile(file);
    return 'downloaded';
  }
  if (files.length > 0 && hasShare) return 'needs-gesture';

  if (text && typeof navigator.share === 'function') {
    try {
      await navigator.share(sharePayload({ title: title || undefined, text }));
      return 'shared';
    } catch (err) {
      if (isAbort(err)) return 'cancelled';
    }
  }

  if (text && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return 'copied';
    } catch {
      /* 클립보드를 쓸 수 없으면 조용히 끝낸다 */
    }
  }
  return 'cancelled';
}

/** 이미 로그인한 화면의 사진을 파일로만 만든다. 주소는 공유 글에 넣지 않는다. */
export async function imageFilesFromUrls(urls: string[]): Promise<File[]> {
  const files: File[] = [];
  let total = 0;
  const seen = new Set<string>();
  for (const raw of urls) {
    if (files.length >= MAX_FILES) break;
    const url = raw.trim();
    if (!url || url === 'expired' || seen.has(url)) continue;
    seen.add(url);
    try {
      const res = await fetch(url, { credentials: 'include' });
      if (!res.ok) continue;
      const blob = await res.blob();
      if (!blob.type.startsWith('image/') || blob.size <= 0) continue;
      if (total + blob.size > MAX_IMAGE_BYTES) continue;
      total += blob.size;
      const ext = blob.type.includes('png') ? 'png' : blob.type.includes('webp') ? 'webp' : 'jpg';
      files.push(new File([blob], `photo-${files.length + 1}.${ext}`, { type: blob.type }));
    } catch {
      /* 한 장이 실패해도 나머지는 공유한다 */
    }
  }
  return files;
}

/** 클릭 핸들러에서만 호출. 공개 링크는 만들지 않는다. */

import html2canvas from 'html2canvas-pro';

async function waitImage(img: HTMLImageElement, ms = 8000): Promise<void> {
  if (!img.complete) {
    await new Promise<void>((resolve) => {
      const done = () => {
        window.clearTimeout(timer);
        img.removeEventListener('load', done);
        img.removeEventListener('error', done);
        resolve();
      };
      const timer = window.setTimeout(done, ms);
      img.addEventListener('load', done);
      img.addEventListener('error', done);
    });
  }
  if (img.naturalWidth <= 0) return;
  try {
    await img.decode();
  } catch {
    /* 깨진 그림은 빈 칸으로 두고 캡처는 계속한다 */
  }
}

export async function waitForElementImages(root: HTMLElement): Promise<void> {
  const images = Array.from(root.querySelectorAll('img'));
  await Promise.all(images.map((img) => waitImage(img)));
}

async function withQuietColorParse<T>(run: () => Promise<T>): Promise<T> {
  const original = console.error;
  console.error = (...args: unknown[]) => {
    const text = args.map(String).join(' ');
    if (text.includes('unsupported color function')) return;
    original.apply(console, args);
  };
  try {
    return await run();
  } finally {
    console.error = original;
  }
}

function mediaRawUrl(src: string): string {
  try {
    const parsed = new URL(src, window.location.origin);
    if (parsed.origin === window.location.origin && parsed.pathname.startsWith('/api/media/file')) {
      parsed.searchParams.set('raw', '1');
      return `${parsed.pathname}?${parsed.searchParams.toString()}`;
    }
  } catch {
    /* 상대 경로가 아니면 그대로 둔다 */
  }
  if (src.startsWith('/api/media/file')) {
    if (/[?&]raw=1(?:&|$)/.test(src)) return src;
    return `${src}${src.includes('?') ? '&' : '?'}raw=1`;
  }
  return src;
}

async function blobUrlForImageSrc(src: string): Promise<string | null> {
  if (!src || src === 'expired' || src.startsWith('blob:')) return src.startsWith('blob:') ? src : null;
  const fetchUrl = mediaRawUrl(src);
  try {
    const res = await fetch(fetchUrl, { credentials: 'include' });
    if (!res.ok) return null;
    const blob = await res.blob();
    if (!blob.type.startsWith('image/') || blob.size <= 0) return null;
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

async function rewireImagesToSameOriginBlobs(root: HTMLElement): Promise<() => void> {
  const images = Array.from(root.querySelectorAll('img'));
  const originals = images.map((img) => img.getAttribute('src') || img.src);
  const created: string[] = [];
  await Promise.all(
    images.map(async (img, index) => {
      const src = originals[index] ?? '';
      if (!src || src.startsWith('blob:')) return;
      const blobUrl = await blobUrlForImageSrc(src);
      if (!blobUrl) return;
      if (blobUrl.startsWith('blob:') && blobUrl !== src) created.push(blobUrl);
      img.removeAttribute('crossorigin');
      img.src = blobUrl;
    }),
  );
  await waitForElementImages(root);
  return () => {
    images.forEach((img, index) => {
      const original = originals[index];
      if (original) img.src = original;
    });
    created.forEach((url) => URL.revokeObjectURL(url));
  };
}

export async function captureElementToJpeg(
  el: HTMLElement,
  fileName: string,
): Promise<File | null> {
  const restore = await rewireImagesToSameOriginBlobs(el);
  try {
    const canvas = await withQuietColorParse(() =>
      html2canvas(el, {
        scale: 2,
        useCORS: true,
        allowTaint: false,
        backgroundColor: '#ffffff',
        logging: false,
        imageTimeout: 20_000,
        ignoreElements: (node) => node.tagName === 'CANVAS',
      }),
    );
    const blob = await new Promise<Blob | null>((resolve) => {
      try {
        canvas.toBlob((next) => resolve(next), 'image/jpeg', 0.92);
      } catch {
        resolve(null);
      }
    });
    if (!blob || blob.size <= 0) return null;
    const safe = fileName.replace(/[\\/:*?"<>|]+/g, '_').trim().slice(0, 60) || 'family-log';
    return new File([blob], `${safe}.jpg`, { type: 'image/jpeg' });
  } finally {
    restore();
  }
}

/** 공유 이미지용 Static Maps. 일정표 URL 생성기는 그대로 둔다. */

function mapsApiKey(): string {
  return (
    (typeof process !== 'undefined' ? process.env.NEXT_PUBLIC_GOOGLE_MAP_API_KEY : undefined) || ''
  ).trim();
}

function finite(value: unknown, limit: number): number | null {
  if (value == null || value === '') return null;
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n) || Math.abs(n) > limit) return null;
  return n;
}

export type ShareMapPoint = { latitude: number; longitude: number };

function samplePoints(points: ShareMapPoint[], max: number): ShareMapPoint[] {
  if (points.length <= max) return points;
  const out: ShareMapPoint[] = [];
  const step = (points.length - 1) / (max - 1);
  for (let i = 0; i < max; i += 1) out.push(points[Math.round(i * step)]!);
  return out;
}

function staticMapParams(zoom: string | null): URLSearchParams | null {
  const key = mapsApiKey();
  if (!key) return null;
  const params = new URLSearchParams();
  params.set('size', '640x360');
  params.set('scale', '2');
  params.set('maptype', 'roadmap');
  if (zoom) params.set('zoom', zoom);
  params.set('key', key);
  return params;
}

export function buildSharePlaceStaticMapUrl(point: ShareMapPoint): string | null {
  const lat = finite(point.latitude, 90);
  const lng = finite(point.longitude, 180);
  const params = staticMapParams('15');
  if (lat == null || lng == null || !params) return null;
  params.append('markers', `color:0xD88C75|${lat},${lng}`);
  return `https://maps.googleapis.com/maps/api/staticmap?${params.toString()}`;
}

/** 좌표가 없을 때 장소 이름·주소로 정적 지도를 만든다. */
export function buildShareQueryStaticMapUrl(query: string): string | null {
  const q = query.trim();
  const params = staticMapParams('15');
  if (!q || !params) return null;
  params.set('center', q);
  params.append('markers', q);
  return `https://maps.googleapis.com/maps/api/staticmap?${params.toString()}`;
}

export function buildShareRouteStaticMapUrl(points: ShareMapPoint[]): string | null {
  const params = staticMapParams(null);
  if (!params) return null;
  const cleaned = points
    .map((point) => {
      const latitude = finite(point.latitude, 90);
      const longitude = finite(point.longitude, 180);
      if (latitude == null || longitude == null) return null;
      return { latitude, longitude };
    })
    .filter((point): point is ShareMapPoint => Boolean(point));
  if (cleaned.length === 0) return null;
  if (cleaned.length === 1) return buildSharePlaceStaticMapUrl(cleaned[0]!);
  const sampled = samplePoints(cleaned, 24);
  const path = sampled.map((point) => `${point.latitude},${point.longitude}`).join('|');
  params.append('path', `color:0x2563EBFF|weight:4|${path}`);
  const start = sampled[0]!;
  const end = sampled[sampled.length - 1]!;
  params.append('markers', `color:0x22c55e|${start.latitude},${start.longitude}`);
  params.append('markers', `color:0xef4444|${end.latitude},${end.longitude}`);
  return `https://maps.googleapis.com/maps/api/staticmap?${params.toString()}`;
}

async function isShareMapImage(blob: Blob): Promise<boolean> {
  if (blob.size < 400) return false;
  if (blob.type.startsWith('image/') && blob.type !== 'image/gif') return true;
  const head = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
  const png = head[0] === 0x89 && head[1] === 0x50;
  const jpeg = head[0] === 0xff && head[1] === 0xd8;
  const webp = head[0] === 0x52 && head[1] === 0x49 && head[2] === 0x46 && head[3] === 0x46;
  return png || jpeg || webp;
}

export async function fetchShareStaticMapBlobUrl(url: string | null): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    if (!(await isShareMapImage(blob))) return null;
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

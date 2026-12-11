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

export function buildSharePlaceStaticMapUrl(point: ShareMapPoint): string | null {
  const lat = finite(point.latitude, 90);
  const lng = finite(point.longitude, 180);
  const key = mapsApiKey();
  if (lat == null || lng == null || !key) return null;
  const params = new URLSearchParams();
  params.set('size', '640x360');
  params.set('scale', '2');
  params.set('maptype', 'roadmap');
  params.set('zoom', '15');
  params.set('key', key);
  params.append('markers', `color:0xD88C75|${lat},${lng}`);
  return `https://maps.googleapis.com/maps/api/staticmap?${params.toString()}`;
}

export function buildShareRouteStaticMapUrl(points: ShareMapPoint[]): string | null {
  const key = mapsApiKey();
  if (!key) return null;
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
  const params = new URLSearchParams();
  params.set('size', '640x360');
  params.set('scale', '2');
  params.set('maptype', 'roadmap');
  params.set('key', key);
  const path = sampled.map((point) => `${point.latitude},${point.longitude}`).join('|');
  params.append('path', `color:0x2563EBFF|weight:4|${path}`);
  const start = sampled[0]!;
  const end = sampled[sampled.length - 1]!;
  params.append('markers', `color:0x22c55e|${start.latitude},${start.longitude}`);
  params.append('markers', `color:0xef4444|${end.latitude},${end.longitude}`);
  return `https://maps.googleapis.com/maps/api/staticmap?${params.toString()}`;
}

export async function fetchShareStaticMapBlobUrl(url: string | null): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    if (!blob.type.startsWith('image/') || blob.size < 400) return null;
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

import type { FFmpeg, ProgressEventCallback } from '@ffmpeg/ffmpeg';

/** 쇼룸 미리보기 저장 API·버킷과 동일 (20MB) */
export const SHOWROOM_VIDEO_MAX_BYTES = 20 * 1024 * 1024;

export type ShowroomVideoPreparePhase = 'loading' | 'converting' | 'compressing';

export class ShowroomVideoPrepareError extends Error {
  readonly code: 'unsupported' | 'convert_failed' | 'still_too_large';

  constructor(code: ShowroomVideoPrepareError['code'], message: string) {
    super(message);
    this.name = 'ShowroomVideoPrepareError';
    this.code = code;
  }
}

const CORE_BASE = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/umd';
const AUDIO_BITRATE = 96_000;
const METADATA_TIMEOUT_MS = 8_000;

type ScalePass = {
  height: number;
  /** 목표 대비 비트레이트 배수 (반복 시 낮춤) */
  bitrateFactor: number;
};

const PASSES: ScalePass[] = [
  { height: 720, bitrateFactor: 1 },
  { height: 540, bitrateFactor: 0.75 },
  { height: 480, bitrateFactor: 0.55 },
  { height: 360, bitrateFactor: 0.4 },
];

let ffmpegSingleton: FFmpeg | null = null;
let ffmpegLoading: Promise<FFmpeg> | null = null;
let progressHandler: ProgressEventCallback | null = null;

function lowerName(file: File): string {
  return file.name.toLowerCase();
}

function isMovFile(file: File): boolean {
  const type = file.type.toLowerCase();
  return type === 'video/quicktime' || lowerName(file).endsWith('.mov');
}

function isAllowedContainer(file: File): boolean {
  const type = file.type.toLowerCase();
  if (type === 'video/mp4' || type === 'video/webm' || type === 'video/quicktime') return true;
  const name = lowerName(file);
  return name.endsWith('.mp4') || name.endsWith('.webm') || name.endsWith('.mov');
}

function canUploadAsIs(file: File): boolean {
  if (file.size <= 0 || file.size > SHOWROOM_VIDEO_MAX_BYTES) return false;
  if (isMovFile(file)) return false;
  const type = file.type.toLowerCase();
  if (type === 'video/mp4' || type === 'video/webm') return true;
  const name = lowerName(file);
  return name.endsWith('.mp4') || name.endsWith('.webm');
}

function inputExtension(file: File): string {
  if (isMovFile(file)) return 'mov';
  if (file.type === 'video/webm' || lowerName(file).endsWith('.webm')) return 'webm';
  if (file.type === 'video/mp4' || lowerName(file).endsWith('.mp4')) return 'mp4';
  return 'bin';
}

async function readDurationSeconds(file: File): Promise<number | null> {
  if (typeof document === 'undefined') return null;
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    let settled = false;
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    const finish = (value: number | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      URL.revokeObjectURL(url);
      video.removeAttribute('src');
      video.load();
      resolve(value);
    };

    const timeoutId = window.setTimeout(() => finish(null), METADATA_TIMEOUT_MS);
    video.onloadedmetadata = () => {
      const duration = video.duration;
      if (Number.isFinite(duration) && duration > 0) finish(duration);
      else finish(null);
    };
    video.onerror = () => finish(null);
    video.src = url;
  });
}

function targetVideoBitrate(durationSec: number, factor: number): number {
  const budgetBits = SHOWROOM_VIDEO_MAX_BYTES * 8 * 0.88;
  const perSecond = budgetBits / Math.max(durationSec, 1);
  const video = Math.floor((perSecond - AUDIO_BITRATE) * factor);
  return Math.max(120_000, video);
}

async function getFfmpeg(
  onPhase?: (phase: ShowroomVideoPreparePhase, ratio?: number) => void,
  getPhase?: () => ShowroomVideoPreparePhase,
): Promise<FFmpeg> {
  if (!ffmpegSingleton?.loaded) {
    if (!ffmpegLoading) {
      ffmpegLoading = (async () => {
        onPhase?.('loading');
        const { FFmpeg } = await import('@ffmpeg/ffmpeg');
        const { toBlobURL } = await import('@ffmpeg/util');
        const ffmpeg = new FFmpeg();
        await ffmpeg.load({
          coreURL: await toBlobURL(`${CORE_BASE}/ffmpeg-core.js`, 'text/javascript'),
          wasmURL: await toBlobURL(`${CORE_BASE}/ffmpeg-core.wasm`, 'application/wasm'),
        });
        ffmpegSingleton = ffmpeg;
        return ffmpeg;
      })();
    }
    try {
      await ffmpegLoading;
    } catch (error) {
      ffmpegLoading = null;
      ffmpegSingleton = null;
      throw error;
    } finally {
      ffmpegLoading = null;
    }
  }

  const ffmpeg = ffmpegSingleton;
  if (!ffmpeg?.loaded) {
    throw new ShowroomVideoPrepareError('convert_failed', 'ffmpeg not loaded');
  }

  if (progressHandler) {
    ffmpeg.off('progress', progressHandler);
  }
  progressHandler = ({ progress }) => {
    const ratio = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : undefined;
    const phase = getPhase?.() ?? 'converting';
    onPhase?.(phase === 'compressing' ? 'compressing' : 'converting', ratio);
  };
  ffmpeg.on('progress', progressHandler);
  return ffmpeg;
}

async function transcodePass(
  ffmpeg: FFmpeg,
  inputName: string,
  outputName: string,
  pass: ScalePass,
  durationSec: number | null,
): Promise<Uint8Array> {
  const bitrate = durationSec
    ? targetVideoBitrate(durationSec, pass.bitrateFactor)
    : Math.floor(800_000 * pass.bitrateFactor);
  const maxrate = Math.floor(bitrate * 1.15);
  const bufsize = Math.floor(bitrate * 2);
  const kbps = Math.max(120, Math.floor(bitrate / 1000));
  const maxKbps = Math.max(kbps, Math.floor(maxrate / 1000));
  const bufKbps = Math.max(maxKbps, Math.floor(bufsize / 1000));

  await ffmpeg.deleteFile(outputName).catch(() => undefined);
  const code = await ffmpeg.exec([
    '-i',
    inputName,
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-profile:v',
    'baseline',
    '-level',
    '3.1',
    '-pix_fmt',
    'yuv420p',
    '-vf',
    `scale=-2:min(${pass.height}\\,ih)`,
    '-b:v',
    `${kbps}k`,
    '-maxrate',
    `${maxKbps}k`,
    '-bufsize',
    `${bufKbps}k`,
    '-c:a',
    'aac',
    '-b:a',
    '96k',
    '-ac',
    '2',
    '-ar',
    '44100',
    '-movflags',
    '+faststart',
    '-y',
    outputName,
  ]);
  if (code !== 0) {
    throw new ShowroomVideoPrepareError('convert_failed', 'ffmpeg exec failed');
  }
  const data = await ffmpeg.readFile(outputName);
  if (typeof data === 'string') {
    throw new ShowroomVideoPrepareError('convert_failed', 'unexpected string output');
  }
  return data;
}

/**
 * 쇼룸 업로드 전: .mov 등은 mp4로 변환하고, 20MB 초과면 재인코딩으로 맞춤.
 * 이미 mp4/webm 이고 20MB 이하면 원본을 그대로 반환한다.
 */
export async function prepareShowroomVideoForUpload(
  file: File,
  onPhase?: (phase: ShowroomVideoPreparePhase, ratio?: number) => void,
): Promise<File> {
  if (!isAllowedContainer(file)) {
    throw new ShowroomVideoPrepareError('unsupported', 'unsupported video type');
  }
  if (canUploadAsIs(file)) {
    return file;
  }

  const { fetchFile } = await import('@ffmpeg/util');
  let activePhase: ShowroomVideoPreparePhase = 'converting';
  let ffmpeg: FFmpeg;
  try {
    ffmpeg = await getFfmpeg(onPhase, () => activePhase);
  } catch (error) {
    if (error instanceof ShowroomVideoPrepareError) throw error;
    throw new ShowroomVideoPrepareError('convert_failed', 'ffmpeg load failed');
  }

  const ext = inputExtension(file);
  const inputName = `showroom-in.${ext}`;
  const outputName = 'showroom-out.mp4';
  const durationSec = await readDurationSeconds(file);

  try {
    await ffmpeg.writeFile(inputName, await fetchFile(file));
    onPhase?.('converting', 0);

    let lastSize = 0;
    for (let index = 0; index < PASSES.length; index += 1) {
      const pass = PASSES[index]!;
      activePhase = index === 0 ? 'converting' : 'compressing';
      if (index > 0) onPhase?.('compressing', index / PASSES.length);
      const data = await transcodePass(ffmpeg, inputName, outputName, pass, durationSec);
      lastSize = data.byteLength;
      if (data.byteLength > 0 && data.byteLength <= SHOWROOM_VIDEO_MAX_BYTES) {
        const copy = new Uint8Array(data.byteLength);
        copy.set(data);
        const base = file.name.replace(/\.[^.]+$/i, '') || 'showroom';
        return new File([copy], `${base}.mp4`, { type: 'video/mp4', lastModified: Date.now() });
      }
    }

    throw new ShowroomVideoPrepareError(
      'still_too_large',
      `still ${lastSize} bytes after compress`,
    );
  } catch (error) {
    if (error instanceof ShowroomVideoPrepareError) throw error;
    throw new ShowroomVideoPrepareError('convert_failed', 'transcode failed');
  } finally {
    await ffmpeg.deleteFile(inputName).catch(() => undefined);
    await ffmpeg.deleteFile(outputName).catch(() => undefined);
  }
}

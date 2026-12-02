const COMPRESS_MAX_DIMENSION = 1280;
const COMPRESS_QUALITY = 0.72;
const COMPRESS_MIN_BYTES = 200 * 1024;
const COMPRESS_TARGET_MAX_BYTES = 350 * 1024;
const COMPRESS_MIME = 'image/webp';

/**
 * Nén ảnh client-side trước upload (WebP, cạnh dài ≤1280, mục tiêu ~350KB).
 * Trả về file gốc nếu không nén được hoặc không tiết kiệm dung lượng.
 */
export async function compressImageFile(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif' || file.type === 'image/svg+xml') {
    return file;
  }
  if (file.size < COMPRESS_MIN_BYTES) {
    return file;
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('decode_failed'));
      el.src = objectUrl;
    });

    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    if (!srcW || !srcH) return file;

    const longest = Math.max(srcW, srcH);
    const scale = longest > COMPRESS_MAX_DIMENSION ? COMPRESS_MAX_DIMENSION / longest : 1;
    const targetW = Math.round(srcW * scale);
    const targetH = Math.round(srcH * scale);

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const encodeBlob = async (mime: string, quality: number): Promise<Blob | null> =>
      new Promise((resolve) => {
        canvas.toBlob((b) => resolve(b), mime, quality);
      });

    const qualitySteps = [COMPRESS_QUALITY, 0.64, 0.56, 0.48];
    let blob: Blob | null = null;
    for (const quality of qualitySteps) {
      // eslint-disable-next-line no-await-in-loop
      blob = await encodeBlob(COMPRESS_MIME, quality);
      if (!blob) continue;
      if (blob.size <= COMPRESS_TARGET_MAX_BYTES) break;
    }

    if (!blob) {
      blob = await encodeBlob('image/jpeg', 0.68);
    }
    if (!blob) return file;
    if (blob.size >= file.size) return file;

    const baseName = (file.name || 'image').replace(/\.[^.]+$/, '');
    const outputExt = blob.type === 'image/webp' ? 'webp' : 'jpg';
    const outputType = blob.type || 'image/jpeg';
    return new File([blob], `${baseName}.${outputExt}`, { type: outputType, lastModified: Date.now() });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function readImageDimensions(file: File): Promise<{ width: number; height: number } | null> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const size = await new Promise<{ width: number; height: number }>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
      img.onerror = () => reject(new Error('Cannot read image dimensions'));
      img.src = objectUrl;
    });
    return size;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

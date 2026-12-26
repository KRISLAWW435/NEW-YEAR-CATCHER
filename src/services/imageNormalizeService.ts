export interface NormalizedImageResult {
  dataUrl: string;
  width: number;
  height: number;
  sizeBytes: number;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Не удалось декодировать изображение'));
    img.src = src;
  });
}

function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return 0;
  const base64 = dataUrl.slice(commaIdx + 1);
  return Math.round((base64.length * 3) / 4);
}

/**
 * Normalizes any uploaded image onto a canvas of exact game/Figma dimensions
 * without distorting aspect ratio:
 * - 'contain': centers sprite inside a transparent square canvas
 * - 'cover': fills a 4:3 background canvas smoothly
 */
export async function normalizeImageToTargetSize(
  sourceUrl: string,
  targetWidth: number,
  targetHeight: number,
  fitMode: 'contain' | 'cover',
  scale = 1,
  offsetY = 0
): Promise<NormalizedImageResult> {
  const img = await loadImage(sourceUrl);
  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D недоступен');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (fitMode === 'cover') {
    ctx.fillStyle = '#EAF4FA';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    const ratio = Math.max(targetWidth / img.naturalWidth, targetHeight / img.naturalHeight) * scale;
    const drawW = img.naturalWidth * ratio;
    const drawH = img.naturalHeight * ratio;
    const dx = (targetWidth - drawW) / 2;
    const dy = (targetHeight - drawH) / 2 + offsetY;
    ctx.drawImage(img, dx, dy, drawW, drawH);
  } else {
    ctx.clearRect(0, 0, targetWidth, targetHeight);
    const paddingFactor = 0.92;
    const ratio =
      Math.min(targetWidth / img.naturalWidth, targetHeight / img.naturalHeight) *
      paddingFactor *
      scale;
    const drawW = img.naturalWidth * ratio;
    const drawH = img.naturalHeight * ratio;
    const dx = (targetWidth - drawW) / 2;
    const dy = (targetHeight - drawH) / 2 + offsetY;
    ctx.drawImage(img, dx, dy, drawW, drawH);
  }

  const dataUrl = canvas.toDataURL('image/png');
  return {
    dataUrl,
    width: targetWidth,
    height: targetHeight,
    sizeBytes: estimateDataUrlBytes(dataUrl),
  };
}

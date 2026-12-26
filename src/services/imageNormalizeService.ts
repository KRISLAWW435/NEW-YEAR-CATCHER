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
 * Flood-fills near-white pixels starting only from the 4 outer edges,
 * turning the backdrop transparent while preserving white interiors
 * (such as a snowman body or penguin belly enclosed by a dark outline).
 */
function removeEdgeWhiteBackground(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const total = width * height;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const isNearWhite = (idx: number): boolean => {
    const p = idx * 4;
    if (data[p + 3] < 16) return true;
    const r = data[p];
    const g = data[p + 1];
    const b = data[p + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    return r >= 232 && g >= 232 && b >= 232 && max - min <= 22;
  };

  const enqueue = (x: number, y: number) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const idx = y * width + x;
    if (visited[idx] || !isNearWhite(idx)) return;
    visited[idx] = 1;
    queue[tail++] = idx;
  };

  for (let x = 0; x < width; x++) {
    enqueue(x, 0);
    enqueue(x, height - 1);
  }
  for (let y = 0; y < height; y++) {
    enqueue(0, y);
    enqueue(width - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    data[idx * 4 + 3] = 0;
    const x = idx % width;
    const y = (idx - x) / width;
    enqueue(x - 1, y);
    enqueue(x + 1, y);
    enqueue(x, y - 1);
    enqueue(x, y + 1);
  }

  // Soft 1px edge feathering to prevent white halo on dark backgrounds
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      if (visited[idx]) continue;
      const p = idx * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const touchesBg =
        visited[idx - 1] || visited[idx + 1] || visited[idx - width] || visited[idx + width];
      if (touchesBg && r >= 200 && g >= 200 && b >= 200) {
        data[p + 3] = Math.round(data[p + 3] * 0.35);
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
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
  offsetY = 0,
  removeEdgeWhiteBg = false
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
    if (removeEdgeWhiteBg) {
      removeEdgeWhiteBackground(ctx, targetWidth, targetHeight);
    }
  }

  const dataUrl = canvas.toDataURL('image/png');
  return {
    dataUrl,
    width: targetWidth,
    height: targetHeight,
    sizeBytes: estimateDataUrlBytes(dataUrl),
  };
}

export interface ContrastCheckResult {
  level: 'good' | 'medium' | 'low';
  label: string;
  ratio: number;
  bgLuminance: number;
  spriteLuminance: number;
  tip: string;
}

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image_load_failed'));
    img.src = src;
  });
}

function relLuminance(r: number, g: number, b: number): number {
  const srgb = [r, g, b].map((c) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * srgb[0] + 0.7152 * srgb[1] + 0.0722 * srgb[2];
}

function avgColorDelta(
  a: [number, number, number],
  b: [number, number, number]
): number {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Estimates how clearly a sprite reads on top of the student's Step 2 background.
 */
export async function analyzeSpriteContrast(
  spriteUrl: string,
  bgUrl: string,
  slotId: string
): Promise<ContrastCheckResult> {
  try {
    const [spriteImg, bgImg] = await Promise.all([loadImg(spriteUrl), loadImg(bgUrl)]);

    const size = 64;
    const bgCanvas = document.createElement('canvas');
    bgCanvas.width = size;
    bgCanvas.height = size;
    const bgCtx = bgCanvas.getContext('2d');

    const spCanvas = document.createElement('canvas');
    spCanvas.width = size;
    spCanvas.height = size;
    const spCtx = spCanvas.getContext('2d');

    if (!bgCtx || !spCtx) {
      throw new Error('no_ctx');
    }

    bgCtx.drawImage(bgImg, 0, 0, size, size);
    // Focus on lower area for player, center area for falling objects
    const yStart = slotId === 'player' ? Math.floor(size * 0.52) : Math.floor(size * 0.2);
    const yEnd = slotId === 'player' ? Math.floor(size * 0.94) : Math.floor(size * 0.78);
    const bgData = bgCtx.getImageData(8, yStart, size - 16, yEnd - yStart).data;

    let bgR = 0;
    let bgG = 0;
    let bgB = 0;
    let bgL = 0;
    let bgCount = 0;

    for (let i = 0; i < bgData.length; i += 4) {
      bgR += bgData[i];
      bgG += bgData[i + 1];
      bgB += bgData[i + 2];
      bgL += relLuminance(bgData[i], bgData[i + 1], bgData[i + 2]);
      bgCount++;
    }
    const bgAvgRgb: [number, number, number] = [
      bgR / Math.max(1, bgCount),
      bgG / Math.max(1, bgCount),
      bgB / Math.max(1, bgCount),
    ];
    const bgLum = bgL / Math.max(1, bgCount);

    spCtx.clearRect(0, 0, size, size);
    spCtx.drawImage(spriteImg, 0, 0, size, size);
    const spData = spCtx.getImageData(0, 0, size, size).data;

    let spR = 0;
    let spG = 0;
    let spB = 0;
    let spL = 0;
    let spCount = 0;
    let highDiffCount = 0;

    for (let i = 0; i < spData.length; i += 4) {
      if (spData[i + 3] < 80) continue;
      const r = spData[i];
      const g = spData[i + 1];
      const b = spData[i + 2];
      spR += r;
      spG += g;
      spB += b;
      spL += relLuminance(r, g, b);
      if (avgColorDelta([r, g, b], bgAvgRgb) > 78) highDiffCount++;
      spCount++;
    }

    if (spCount === 0) {
      return {
        level: 'low',
        label: 'Не удалось увидеть картинку',
        ratio: 1,
        bgLuminance: bgLum,
        spriteLuminance: bgLum,
        tip: 'Попробуй перезагрузить PNG с прозрачным фоном.',
      };
    }

    const spLum = spL / spCount;
    const spAvgRgb: [number, number, number] = [spR / spCount, spG / spCount, spB / spCount];
    const lumRatio = (Math.max(bgLum, spLum) + 0.05) / (Math.min(bgLum, spLum) + 0.05);
    const colorDelta = avgColorDelta(spAvgRgb, bgAvgRgb);
    const distinctShare = highDiffCount / spCount;

    const score = lumRatio * 0.55 + colorDelta / 95 + distinctShare * 1.4;

    if (score >= 2.25) {
      return {
        level: 'good',
        label: 'Отлично читается',
        ratio: Number(lumRatio.toFixed(1)),
        bgLuminance: bgLum,
        spriteLuminance: spLum,
        tip: 'Супер! Силуэт сразу заметен на твоём фоне.',
      };
    }
    if (score >= 1.55) {
      return {
        level: 'medium',
        label: 'Читается неплохо',
        ratio: Number(lumRatio.toFixed(1)),
        bgLuminance: bgLum,
        spriteLuminance: spLum,
        tip:
          bgLum > 0.5
            ? 'Фон светлый — добавь герою тёмный шарф или яркую обводку, чтобы стал ещё чётче!'
            : 'Сделай силуэт чуть светлее или теплее, чтобы ловить было проще!',
      };
    }
    return {
      level: 'low',
      label: 'Сливается с фоном',
      ratio: Number(lumRatio.toFixed(1)),
      bgLuminance: bgLum,
      spriteLuminance: spLum,
      tip:
        bgLum > 0.5
          ? 'Слишком похоже на снег — сделай силуэт ярче или добавь тёмную обводку!'
          : 'Похоже на тёмный фон — добавь светлую обводку или тёплый акцент!',
    };
  } catch {
    return {
      level: 'medium',
      label: 'Проверь глазами на фоне',
      ratio: 2.0,
      bgLuminance: 0.5,
      spriteLuminance: 0.5,
      tip: 'Посмотри на картинку поверх фона: хорошо ли виден силуэт?',
    };
  }
}

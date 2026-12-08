// Converts a front-camera video frame into an 8-bit 4-color GameBoy green monochrome Base64 image

const GAMEBOY_PALETTE: ReadonlyArray<[number, number, number]> = [
  [15, 56, 15],   // #0F380F darkest olive
  [48, 98, 48],   // #306230 dark green
  [139, 172, 15], // #8BAC0F light olive
  [155, 188, 15], // #9BBC0F brightest LCD green
];

// 4x4 Bayer ordered dithering matrix for authentic 8-bit GameBoy pixel shading
const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

export function convertVideoFrameToGameBoyPixel(
  video: HTMLVideoElement,
  targetWidth = 96,
  targetHeight = 72,
): string {
  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '';

  const vw = video.videoWidth || 320;
  const vh = video.videoHeight || 240;

  // Center-crop to match 4:3 target aspect ratio and mirror front camera naturally
  const targetRatio = targetWidth / targetHeight;
  const sourceRatio = vw / vh;
  let sx = 0;
  let sy = 0;
  let sw = vw;
  let sh = vh;

  if (sourceRatio > targetRatio) {
    sw = vh * targetRatio;
    sx = (vw - sw) / 2;
  } else if (sourceRatio < targetRatio) {
    sh = vw / targetRatio;
    sy = (vh - sh) / 2;
  }

  ctx.save();
  ctx.translate(targetWidth, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video, sx, sy, sw, sh, 0, 0, targetWidth, targetHeight);
  ctx.restore();

  const imgData = ctx.getImageData(0, 0, targetWidth, targetHeight);
  const data = imgData.data;

  for (let y = 0; y < targetHeight; y++) {
    for (let x = 0; x < targetWidth; x++) {
      const idx = (y * targetWidth + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];

      // Perceptual luminance (0..255)
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const ditherOffset = ((BAYER_4X4[y % 4][x % 4] / 16) - 0.5) * 46;
      const adjusted = Math.max(0, Math.min(255, lum + ditherOffset));

      // Quantize cleanly into 4 GameBoy shades
      const level = Math.min(3, Math.floor((adjusted / 256) * 4));
      const [pr, pg, pb] = GAMEBOY_PALETTE[level];
      data[idx] = pr;
      data[idx + 1] = pg;
      data[idx + 2] = pb;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL('image/png');
}

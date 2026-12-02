import { MAX_AVATAR_BYTES } from './imageFile';

/** Область кропу в пікселях вихідного зображення (так її віддає react-easy-crop). */
export type CropArea = { x: number; y: number; width: number; height: number };

/** Сторона квадрата, який іде на сервер. Сервер усе одно зводить аватарку до 320×320. */
export const AVATAR_OUTPUT_SIZE = 512;

const JPEG_QUALITY = 0.92;

/** PNG лишаємо PNG (прозорість), усе інше віддаємо JPEG. */
export function outputMimeFor(sourceDataUrl: string): 'image/png' | 'image/jpeg' {
  return sourceDataUrl.startsWith('data:image/png') ? 'image/png' : 'image/jpeg';
}

/** Розмір декодованого файлу в data URL (base64 без заголовка й службових `=`). */
export function dataUrlBytes(dataUrl: string): number {
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.floor((base64.length * 3) / 4) - padding;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Не вдалося завантажити зображення'));
    image.src = src;
  });
}

function drawCrop(image: HTMLImageElement, area: CropArea, size: number, mime: string): string {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas недоступний');
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, area.x, area.y, area.width, area.height, 0, 0, size, size);
  return canvas.toDataURL(mime, JPEG_QUALITY);
}

/**
 * Вирізає вибрану область у квадрат `size`×`size` і віддає data URL для POST /user/avatar.
 * Якщо PNG виходить більшим за ліміт сервера, перекодовує в JPEG.
 */
export async function cropImageToDataUrl(
  source: string,
  area: CropArea,
  size = AVATAR_OUTPUT_SIZE,
  maxBytes = MAX_AVATAR_BYTES,
): Promise<string> {
  const image = await loadImage(source);
  const mime = outputMimeFor(source);
  const result = drawCrop(image, area, size, mime);
  if (mime === 'image/png' && dataUrlBytes(result) > maxBytes) return drawCrop(image, area, size, 'image/jpeg');
  return result;
}

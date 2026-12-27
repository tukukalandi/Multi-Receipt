import heic2any from 'heic2any';

export type ImageOutputExt = 'png' | 'jpg' | 'jpeg' | 'webp' | 'svg';
export type SvgMode = 'embed' | 'trace';

export function getFileExt(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx + 1).toLowerCase() : '';
}

export function stripFileExt(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(0, idx) : name;
}

export function isHeicFile(file: File): boolean {
  const ext = getFileExt(file.name);
  const type = file.type.toLowerCase();
  return (
    ext === 'heic' ||
    ext === 'heif' ||
    type === 'image/heic' ||
    type === 'image/heif'
  );
}

export function isJfifFile(file: File): boolean {
  const ext = getFileExt(file.name);
  return ext === 'jfif' || file.type.toLowerCase() === 'image/jfif';
}

export function isWebpFile(file: File): boolean {
  const ext = getFileExt(file.name);
  return ext === 'webp' || file.type.toLowerCase() === 'image/webp';
}

export function isSvgFile(file: File): boolean {
  const ext = getFileExt(file.name);
  return ext === 'svg' || file.type.toLowerCase() === 'image/svg+xml';
}

export function isSupportedImageFile(file: File): boolean {
  if (file.type.startsWith('image/')) return true;
  const ext = getFileExt(file.name);
  return [
    'png',
    'jpg',
    'jpeg',
    'jfif',
    'webp',
    'svg',
    'heic',
    'heif',
    'gif',
    'bmp',
    'avif',
  ].includes(ext);
}

export async function decodeHeicToBlob(
  file: File,
  targetMime: 'image/jpeg' | 'image/png' = 'image/jpeg',
  quality = 0.92
): Promise<Blob> {
  const result = await heic2any({
    blob: file,
    toType: targetMime,
    quality,
  });
  return Array.isArray(result) ? result[0] : result;
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error('Failed to read image data.'));
    reader.readAsDataURL(blob);
  });
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode this image file.'));
    img.src = src;
  });
}

/**
 * Decodes any supported image (including HEIC/HEIF, JFIF, WEBP, SVG, PNG, JPG)
 * into a browser-renderable Blob + DataURL + natural dimensions.
 */
export async function loadAnyImage(file: File): Promise<{
  blob: Blob;
  dataUrl: string;
  width: number;
  height: number;
  img: HTMLImageElement;
}> {
  let usableBlob: Blob = file;
  if (isHeicFile(file)) {
    usableBlob = await decodeHeicToBlob(file, 'image/png', 0.95);
  }
  const dataUrl = await blobToDataUrl(usableBlob);
  const img = await loadImageElement(dataUrl);
  return {
    blob: usableBlob,
    dataUrl,
    width: img.naturalWidth || img.width || 800,
    height: img.naturalHeight || img.height || 600,
    img,
  };
}

/**
 * Converts a canvas image to a monochrome run-length vectorized SVG (ideal for logos/signatures/line art).
 */
export function traceCanvasToVectorSvg(
  canvas: HTMLCanvasElement,
  threshold = 160,
  fgColor = '#111827'
): string {
  const maxDim = 220;
  const scale = Math.min(1, maxDim / Math.max(canvas.width, canvas.height));
  const w = Math.max(1, Math.round(canvas.width * scale));
  const h = Math.max(1, Math.round(canvas.height * scale));

  const tmp = document.createElement('canvas');
  tmp.width = w;
  tmp.height = h;
  const tctx = tmp.getContext('2d');
  if (!tctx) {
    throw new Error('Canvas context unavailable for SVG tracing.');
  }
  tctx.fillStyle = '#ffffff';
  tctx.fillRect(0, 0, w, h);
  tctx.drawImage(canvas, 0, 0, w, h);

  const imgData = tctx.getImageData(0, 0, w, h).data;
  const rects: string[] = [];

  for (let y = 0; y < h; y++) {
    let runStart = -1;
    for (let x = 0; x <= w; x++) {
      let isDark = false;
      if (x < w) {
        const idx = (y * w + x) * 4;
        const lum =
          0.299 * imgData[idx] +
          0.587 * imgData[idx + 1] +
          0.114 * imgData[idx + 2];
        const alpha = imgData[idx + 3];
        isDark = alpha > 40 && lum < threshold;
      }
      if (isDark && runStart === -1) {
        runStart = x;
      } else if (!isDark && runStart !== -1) {
        const runLen = x - runStart;
        rects.push(`<rect x="${runStart}" y="${y}" width="${runLen}" height="1"/>`);
        runStart = -1;
      }
    }
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${canvas.width}" height="${canvas.height}" shape-rendering="crispEdges">`,
    `<g fill="${fgColor}">`,
    rects.join(''),
    `</g>`,
    `</svg>`,
  ].join('\n');
}

export function createEmbeddedSvg(
  pngDataUrl: string,
  width: number,
  height: number
): string {
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">`,
    `<image href="${pngDataUrl}" xlink:href="${pngDataUrl}" width="${width}" height="${height}"/>`,
    `</svg>`,
  ].join('\n');
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

/**
 * Strips script tags and inline event handlers from untrusted HTML (e.g. EPUB chapters).
 */
export function sanitizeHtml(rawHtml: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, 'text/html');
  doc.querySelectorAll('script, style, iframe, object, embed, link, meta').forEach((el) => el.remove());
  doc.querySelectorAll('*').forEach((el) => {
    Array.from(el.attributes).forEach((attr) => {
      if (attr.name.toLowerCase().startsWith('on')) {
        el.removeAttribute(attr.name);
      }
      if (
        (attr.name === 'href' || attr.name === 'src') &&
        attr.value.trim().toLowerCase().startsWith('javascript:')
      ) {
        el.removeAttribute(attr.name);
      }
    });
  });
  return doc.body.innerHTML;
}

export function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

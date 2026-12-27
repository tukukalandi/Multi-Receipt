import React, { useState, useCallback, useEffect } from 'react';
import { PDFDocument, PageSizes, rgb } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  UploadCloud,
  File as FileIcon,
  Download,
  Settings,
  FileText,
  Loader2,
  Info,
  Printer,
  ExternalLink,
  Scissors,
  ZoomIn,
} from 'lucide-react';
import { cn } from '../lib/utils';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

type LayoutOption = 'stack-4-fit' | 'stack-6-fit' | 'grid-2x2';

interface PreviewPage {
  pageNumber: number;
  url: string;
}

interface ContentBounds {
  x0: number; // 0..1 from left
  x1: number; // 0..1 from left
  y0: number; // 0..1 from top
  y1: number; // 0..1 from top
  found: boolean;
}

/**
 * Renders a PDF page onto an offscreen canvas and detects the tight normalized
 * bounding box of all non-white pixels so empty top/bottom/side margins can be
 * trimmed without clipping a single character of the receipt.
 */
async function detectPageContentBounds(
  pdfJsPage: pdfjsLib.PDFPageProxy
): Promise<ContentBounds> {
  const viewport = pdfJsPage.getViewport({ scale: 1.5 });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return { x0: 0, x1: 1, y0: 0, y1: 1, found: false };
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await pdfJsPage.render({ canvas, canvasContext: ctx, viewport }).promise;

  const { width, height } = canvas;
  const data = ctx.getImageData(0, 0, width, height).data;

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;

  // Threshold slightly below pure white to ignore faint scanner dust while preserving light text
  const threshold = 245;

  for (let y = 0; y < height; y++) {
    const rowOffset = y * width * 4;
    for (let x = 0; x < width; x++) {
      const idx = rowOffset + x * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const a = data[idx + 3];
      if (a > 20 && (r < threshold || g < threshold || b < threshold)) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    return { x0: 0, x1: 1, y0: 0, y1: 1, found: false };
  }

  return {
    x0: minX / width,
    x1: (maxX + 1) / width,
    y0: minY / height,
    y1: (maxY + 1) / height,
    found: true,
  };
}

/**
 * Renders a rotated PDF page at high resolution and crops it cleanly to the ink bounds.
 */
async function renderCroppedPagePng(
  pdfJsPage: pdfjsLib.PDFPageProxy,
  bounds: ContentBounds,
  padPx = 18
): Promise<{ bytes: Uint8Array; width: number; height: number }> {
  const viewport = pdfJsPage.getViewport({ scale: 2.5 });
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = Math.max(1, Math.floor(viewport.width));
  srcCanvas.height = Math.max(1, Math.floor(viewport.height));
  const sctx = srcCanvas.getContext('2d');
  if (!sctx) throw new Error('Canvas context unavailable.');

  sctx.fillStyle = '#ffffff';
  sctx.fillRect(0, 0, srcCanvas.width, srcCanvas.height);
  await pdfJsPage.render({ canvas: srcCanvas, canvasContext: sctx, viewport }).promise;

  const sx = bounds.found ? Math.max(0, Math.floor(bounds.x0 * srcCanvas.width) - padPx) : 0;
  const sy = bounds.found ? Math.max(0, Math.floor(bounds.y0 * srcCanvas.height) - padPx) : 0;
  const ex = bounds.found
    ? Math.min(srcCanvas.width, Math.ceil(bounds.x1 * srcCanvas.width) + padPx)
    : srcCanvas.width;
  const ey = bounds.found
    ? Math.min(srcCanvas.height, Math.ceil(bounds.y1 * srcCanvas.height) + padPx)
    : srcCanvas.height;

  const cw = Math.max(1, ex - sx);
  const ch = Math.max(1, ey - sy);
  const outCanvas = document.createElement('canvas');
  outCanvas.width = cw;
  outCanvas.height = ch;
  const octx = outCanvas.getContext('2d');
  if (!octx) throw new Error('Canvas context unavailable.');

  octx.fillStyle = '#ffffff';
  octx.fillRect(0, 0, cw, ch);
  octx.drawImage(srcCanvas, sx, sy, cw, ch, 0, 0, cw, ch);

  const blob = await new Promise<Blob>((resolve, reject) => {
    outCanvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Failed to render receipt.'))), 'image/png');
  });

  return {
    bytes: new Uint8Array(await blob.arrayBuffer()),
    width: cw,
    height: ch,
  };
}

/**
 * Renders every page of the generated output PDF into crisp PNG data URLs
 * so users always see the complete full receipts without blank iframe issues.
 */
async function renderOutputPreviews(pdfBytes: Uint8Array): Promise<PreviewPage[]> {
  const copy = pdfBytes.slice();
  const pdf = await pdfjsLib.getDocument({ data: copy }).promise;
  const previews: PreviewPage[] = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale: 1.6 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: ctx, viewport }).promise;

    previews.push({
      pageNumber: i,
      url: canvas.toDataURL('image/png'),
    });
  }

  return previews;
}

export default function MultiReceipt() {
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [layout, setLayout] = useState<LayoutOption>('stack-4-fit');
  const [autoCrop, setAutoCrop] = useState(true);
  const [showCutLines, setShowCutLines] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const [previewPages, setPreviewPages] = useState<PreviewPage[]>([]);
  const [totalInputPages, setTotalInputPages] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (outputUrl) URL.revokeObjectURL(outputUrl);
    };
  }, [outputUrl]);

  const setSelectedFile = (selected: File) => {
    if (selected.type !== 'application/pdf' && !selected.name.toLowerCase().endsWith('.pdf')) {
      setError('Please upload a valid PDF file.');
      return;
    }
    if (outputUrl) URL.revokeObjectURL(outputUrl);
    setFile(selected);
    setOutputUrl(null);
    setPreviewPages([]);
    setTotalInputPages(0);
    setError(null);
  };

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const onDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.[0]) {
      setSelectedFile(e.dataTransfer.files[0]);
    }
  }, [outputUrl]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) {
      setSelectedFile(e.target.files[0]);
      e.target.value = '';
    }
  };

  const processPdf = async () => {
    if (!file) return;

    setIsProcessing(true);
    setError(null);
    setStatusText('Reading uploaded PDF...');
    if (outputUrl) URL.revokeObjectURL(outputUrl);
    setOutputUrl(null);
    setPreviewPages([]);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const srcBytes = new Uint8Array(arrayBuffer);

      // Load with pdf-lib (vector preservation) and pdfjs-dist (exact ink bounding box scan)
      const pdfDoc = await PDFDocument.load(srcBytes.slice());
      const pdfJsDoc = await pdfjsLib.getDocument({ data: srcBytes.slice() }).promise;
      const newPdfDoc = await PDFDocument.create();
      const srcPages = pdfDoc.getPages();
      const pageCount = srcPages.length;
      setTotalInputPages(pageCount);

      if (pageCount === 0) {
        throw new Error('The uploaded PDF has no pages.');
      }

      type PreparedReceipt =
        | { kind: 'vector'; embedded: Awaited<ReturnType<typeof newPdfDoc.embedPage>>; width: number; height: number }
        | { kind: 'image'; embedded: Awaited<ReturnType<typeof newPdfDoc.embedPng>>; width: number; height: number };

      const prepared: PreparedReceipt[] = [];

      for (let i = 0; i < pageCount; i++) {
        setStatusText(`Analyzing receipt ${i + 1} of ${pageCount}...`);
        const srcPage = srcPages[i];
        const jsPage = await pdfJsDoc.getPage(i + 1);
        const rotationAngle = ((srcPage.getRotation().angle % 360) + 360) % 360;

        if (!autoCrop) {
          const embedded = await newPdfDoc.embedPage(srcPage);
          prepared.push({
            kind: 'vector',
            embedded,
            width: embedded.width,
            height: embedded.height,
          });
          continue;
        }

        const bounds = await detectPageContentBounds(jsPage);

        if (rotationAngle === 0 && bounds.found) {
          // Keep 100% vector quality while trimming only outer empty whitespace
          const box = srcPage.getCropBox();
          const padX = Math.max(8, box.width * 0.015);
          const padY = Math.max(8, box.height * 0.02);

          const left = Math.max(box.x, box.x + bounds.x0 * box.width - padX);
          const right = Math.min(box.x + box.width, box.x + bounds.x1 * box.width + padX);
          const top = Math.min(box.y + box.height, box.y + (1 - bounds.y0) * box.height + padY);
          const bottom = Math.max(box.y, box.y + (1 - bounds.y1) * box.height - padY);

          const bboxWidth = right - left;
          const bboxHeight = top - bottom;

          if (bboxWidth > 5 && bboxHeight > 5) {
            const embedded = await newPdfDoc.embedPage(srcPage, {
              left,
              right,
              bottom,
              top,
            });
            prepared.push({
              kind: 'vector',
              embedded,
              width: bboxWidth,
              height: bboxHeight,
            });
          } else {
            const embedded = await newPdfDoc.embedPage(srcPage);
            prepared.push({
              kind: 'vector',
              embedded,
              width: embedded.width,
              height: embedded.height,
            });
          }
        } else if (rotationAngle !== 0 && bounds.found) {
          // Safe fallback for rotated scanned PDFs so orientation is always upright and unclipped
          const cropped = await renderCroppedPagePng(jsPage, bounds);
          const embedded = await newPdfDoc.embedPng(cropped.bytes);
          prepared.push({
            kind: 'image',
            embedded,
            width: cropped.width,
            height: cropped.height,
          });
        } else {
          const embedded = await newPdfDoc.embedPage(srcPage);
          prepared.push({
            kind: 'vector',
            embedded,
            width: embedded.width,
            height: embedded.height,
          });
        }
      }

      setStatusText('Arranging full receipts onto A4 pages...');
      const perPage = layout === 'stack-6-fit' ? 6 : 4;

      for (let i = 0; i < prepared.length; i += perPage) {
        const outPage = newPdfDoc.addPage(PageSizes.A4);
        const { width: a4Width, height: a4Height } = outPage.getSize();
        const batch = prepared.slice(i, i + perPage);

        if (layout === 'stack-4-fit' || layout === 'stack-6-fit') {
          const slots = layout === 'stack-4-fit' ? 4 : 6;
          const sectionHeight = a4Height / slots;
          const outerPadX = 16;
          const innerPadY = layout === 'stack-4-fit' ? 12 : 8;

          batch.forEach((item, index) => {
            const availWidth = a4Width - outerPadX * 2;
            const availHeight = sectionHeight - innerPadY * 2;

            // Preserve full aspect ratio so left & right copies are completely visible
            const scale = Math.min(availWidth / item.width, availHeight / item.height);
            const scaledWidth = item.width * scale;
            const scaledHeight = item.height * scale;

            const x = outerPadX + (availWidth - scaledWidth) / 2;
            const slotBottom = a4Height - sectionHeight * (index + 1);
            const y = slotBottom + innerPadY + (availHeight - scaledHeight) / 2;

            if (item.kind === 'vector') {
              outPage.drawPage(item.embedded, {
                x,
                y,
                width: scaledWidth,
                height: scaledHeight,
              });
            } else {
              outPage.drawImage(item.embedded, {
                x,
                y,
                width: scaledWidth,
                height: scaledHeight,
              });
            }

            // Optional crisp border box around each receipt slot + dashed cut line
            if (showCutLines) {
              outPage.drawRectangle({
                x: outerPadX,
                y: slotBottom + 3,
                width: availWidth,
                height: sectionHeight - 6,
                borderColor: rgb(0.84, 0.84, 0.84),
                borderWidth: 0.6,
              });

              if (index < slots - 1) {
                const lineY = slotBottom;
                outPage.drawLine({
                  start: { x: 8, y: lineY },
                  end: { x: a4Width - 8, y: lineY },
                  thickness: 0.75,
                  color: rgb(0.65, 0.65, 0.65),
                  dashArray: [5, 4],
                });
              }
            }
          });
        } else {
          // 2x2 Grid on A4
          const sectionWidth = a4Width / 2;
          const sectionHeight = a4Height / 2;
          const margin = 12;

          batch.forEach((item, index) => {
            const col = index % 2;
            const row = Math.floor(index / 2);
            const availWidth = sectionWidth - margin * 2;
            const availHeight = sectionHeight - margin * 2;

            const scale = Math.min(availWidth / item.width, availHeight / item.height);
            const scaledWidth = item.width * scale;
            const scaledHeight = item.height * scale;

            const x = col * sectionWidth + margin + (availWidth - scaledWidth) / 2;
            const y =
              a4Height -
              (row + 1) * sectionHeight +
              margin +
              (availHeight - scaledHeight) / 2;

            if (item.kind === 'vector') {
              outPage.drawPage(item.embedded, {
                x,
                y,
                width: scaledWidth,
                height: scaledHeight,
              });
            } else {
              outPage.drawImage(item.embedded, {
                x,
                y,
                width: scaledWidth,
                height: scaledHeight,
              });
            }
          });

          if (showCutLines) {
            outPage.drawLine({
              start: { x: a4Width / 2, y: 0 },
              end: { x: a4Width / 2, y: a4Height },
              thickness: 0.75,
              color: rgb(0.65, 0.65, 0.65),
              dashArray: [5, 4],
            });
            outPage.drawLine({
              start: { x: 0, y: a4Height / 2 },
              end: { x: a4Width, y: a4Height / 2 },
              thickness: 0.75,
              color: rgb(0.65, 0.65, 0.65),
              dashArray: [5, 4],
            });
          }
        }
      }

      setStatusText('Building crisp sheet previews...');
      const pdfBytes = await newPdfDoc.save();
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      setOutputUrl(url);

      const renderedPreviews = await renderOutputPreviews(pdfBytes);
      setPreviewPages(renderedPreviews);
      setStatusText('');
    } catch (err) {
      console.error(err);
      setError(
        err instanceof Error
          ? err.message
          : 'An error occurred while processing the PDF.'
      );
      setStatusText('');
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePrint = () => {
    if (previewPages.length === 0) return;

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) {
      document.body.removeChild(iframe);
      return;
    }

    const pagesHtml = previewPages
      .map(
        (p) =>
          `<div class="sheet"><img src="${p.url}" alt="A4 Receipt Sheet ${p.pageNumber}" /></div>`
      )
      .join('');

    doc.open();
    doc.write(`<!doctype html>
<html>
<head>
  <title>Print Receipts</title>
  <style>
    @page { size: A4 portrait; margin: 0; }
    html, body { margin: 0; padding: 0; background: #fff; }
    .sheet { width: 210mm; height: 297mm; page-break-after: always; display: flex; align-items: center; justify-content: center; overflow: hidden; }
    .sheet:last-child { page-break-after: auto; }
    img { width: 100%; height: 100%; object-fit: contain; display: block; }
  </style>
</head>
<body>${pagesHtml}</body>
</html>`);
    doc.close();

    iframe.onload = () => {
      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => {
          if (document.body.contains(iframe)) {
            document.body.removeChild(iframe);
          }
        }, 1500);
      }, 200);
    };
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
      {/* Left Column: Upload & Options */}
      <div className="lg:col-span-4 space-y-5">
        <section className="bg-white p-5 sm:p-6 rounded-2xl border border-neutral-200">
          <h2 className="text-lg font-bold flex items-center gap-2 mb-4 text-neutral-900">
            <UploadCloud size={20} className="text-red-600" />
            <span>Upload Receipt PDF</span>
          </h2>

          <div
            className={cn(
              'border-2 border-dashed rounded-xl p-7 text-center transition-colors cursor-pointer',
              isDragging
                ? 'border-red-500 bg-red-50'
                : 'border-neutral-300 hover:border-red-400 bg-neutral-50/70',
              file && 'border-red-200 bg-red-50/30'
            )}
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
            onClick={() => document.getElementById('file-upload')?.click()}
          >
            <input
              id="file-upload"
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={handleFileChange}
            />

            {file ? (
              <div className="flex flex-col items-center justify-center space-y-2.5">
                <div className="w-12 h-12 bg-red-100 text-red-600 rounded-full flex items-center justify-center">
                  <FileIcon size={24} />
                </div>
                <div className="max-w-full">
                  <p className="font-semibold text-neutral-900 text-sm truncate">{file.name}</p>
                  <p className="text-xs text-neutral-500 mt-0.5 tabular-nums">
                    {(file.size / 1024 / 1024).toFixed(2)} MB
                  </p>
                </div>
                <button
                  type="button"
                  className="text-xs text-red-600 hover:text-red-700 font-semibold mt-1"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (outputUrl) URL.revokeObjectURL(outputUrl);
                    setFile(null);
                    setOutputUrl(null);
                    setPreviewPages([]);
                    setTotalInputPages(0);
                  }}
                >
                  Remove File
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center space-y-2.5">
                <div className="w-12 h-12 bg-white border border-neutral-200 text-neutral-400 rounded-full flex items-center justify-center">
                  <UploadCloud size={22} />
                </div>
                <p className="font-semibold text-neutral-800 text-sm">
                  Click to upload or drag &amp; drop
                </p>
                <p className="text-xs text-neutral-500">India Post receipt PDFs (single or multi-page)</p>
              </div>
            )}
          </div>

          {error && (
            <div className="mt-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-start gap-2">
              <Info size={15} className="mt-0.5 shrink-0" />
              <p>{error}</p>
            </div>
          )}
        </section>

        <section className="bg-white p-5 sm:p-6 rounded-2xl border border-neutral-200">
          <h2 className="text-lg font-bold flex items-center gap-2 mb-4 text-neutral-900">
            <Settings size={20} className="text-red-600" />
            <span>Layout Options</span>
          </h2>

          <div className="space-y-3">
            <label
              className={cn(
                'flex items-start p-3.5 border rounded-xl cursor-pointer transition-all',
                layout === 'stack-4-fit'
                  ? 'border-red-600 bg-red-50/50 ring-1 ring-red-600'
                  : 'border-neutral-200 hover:border-neutral-300'
              )}
            >
              <input
                type="radio"
                name="layout"
                value="stack-4-fit"
                checked={layout === 'stack-4-fit'}
                onChange={(e) => setLayout(e.target.value as LayoutOption)}
                className="w-4 h-4 mt-0.5 text-red-600 border-neutral-300 focus:ring-red-600"
              />
              <div className="ml-3 flex-1 flex gap-3">
                <div>
                  <span className="block text-sm font-semibold text-neutral-900">
                    Stack 4 (Full Receipt Width)
                  </span>
                  <span className="block text-xs text-neutral-500 mt-0.5">
                    4 complete side-by-side receipts stacked clearly on one A4 page.
                  </span>
                </div>
                <div className="w-8 h-10 border-2 border-neutral-300 rounded shrink-0 flex flex-col p-0.5 gap-0.5">
                  <div className="bg-red-400 flex-1 rounded-[1px]" />
                  <div className="bg-red-400 flex-1 rounded-[1px]" />
                  <div className="bg-red-400 flex-1 rounded-[1px]" />
                  <div className="bg-red-400 flex-1 rounded-[1px]" />
                </div>
              </div>
            </label>

            <label
              className={cn(
                'flex items-start p-3.5 border rounded-xl cursor-pointer transition-all',
                layout === 'stack-6-fit'
                  ? 'border-red-600 bg-red-50/50 ring-1 ring-red-600'
                  : 'border-neutral-200 hover:border-neutral-300'
              )}
            >
              <input
                type="radio"
                name="layout"
                value="stack-6-fit"
                checked={layout === 'stack-6-fit'}
                onChange={(e) => setLayout(e.target.value as LayoutOption)}
                className="w-4 h-4 mt-0.5 text-red-600 border-neutral-300 focus:ring-red-600"
              />
              <div className="ml-3 flex-1 flex gap-3">
                <div>
                  <span className="block text-sm font-semibold text-neutral-900">
                    Stack 6 (Full Receipt Width)
                  </span>
                  <span className="block text-xs text-neutral-500 mt-0.5">
                    6 complete side-by-side receipts stacked neatly on one A4 page.
                  </span>
                </div>
                <div className="w-8 h-10 border-2 border-neutral-300 rounded shrink-0 flex flex-col p-0.5 gap-[2px]">
                  <div className="bg-red-400 flex-1 rounded-[1px]" />
                  <div className="bg-red-400 flex-1 rounded-[1px]" />
                  <div className="bg-red-400 flex-1 rounded-[1px]" />
                  <div className="bg-red-400 flex-1 rounded-[1px]" />
                  <div className="bg-red-400 flex-1 rounded-[1px]" />
                  <div className="bg-red-400 flex-1 rounded-[1px]" />
                </div>
              </div>
            </label>

            <label
              className={cn(
                'flex items-start p-3.5 border rounded-xl cursor-pointer transition-all',
                layout === 'grid-2x2'
                  ? 'border-red-600 bg-red-50/50 ring-1 ring-red-600'
                  : 'border-neutral-200 hover:border-neutral-300'
              )}
            >
              <input
                type="radio"
                name="layout"
                value="grid-2x2"
                checked={layout === 'grid-2x2'}
                onChange={(e) => setLayout(e.target.value as LayoutOption)}
                className="w-4 h-4 mt-0.5 text-red-600 border-neutral-300 focus:ring-red-600"
              />
              <div className="ml-3 flex-1 flex gap-3">
                <div>
                  <span className="block text-sm font-semibold text-neutral-900">
                    4 Pages in 1 (2×2 Grid)
                  </span>
                  <span className="block text-xs text-neutral-500 mt-0.5">
                    Places 4 receipts in a 2×2 grid on one A4 sheet.
                  </span>
                </div>
                <div className="w-8 h-10 border-2 border-neutral-300 rounded shrink-0 grid grid-cols-2 grid-rows-2 p-0.5 gap-0.5">
                  <div className="bg-red-400 rounded-[1px]" />
                  <div className="bg-red-400 rounded-[1px]" />
                  <div className="bg-red-400 rounded-[1px]" />
                  <div className="bg-red-400 rounded-[1px]" />
                </div>
              </div>
            </label>
          </div>

          <div className="mt-4 pt-4 border-t border-neutral-100 space-y-2.5">
            <label className="flex items-start gap-2.5 text-xs text-neutral-700 cursor-pointer">
              <input
                type="checkbox"
                checked={autoCrop}
                onChange={(e) => setAutoCrop(e.target.checked)}
                className="mt-0.5 rounded accent-red-600"
              />
              <span>
                <strong className="text-neutral-900 flex items-center gap-1">
                  <ZoomIn size={13} className="text-red-600" />
                  Auto-trim blank margins (Full Receipt Zoom)
                </strong>
                <span className="text-neutral-500 block mt-0.5">
                  Removes empty white space below the receipt so both left &amp; right copies print large, crisp, and complete.
                </span>
              </span>
            </label>

            <label className="flex items-center gap-2.5 text-xs text-neutral-700 cursor-pointer">
              <input
                type="checkbox"
                checked={showCutLines}
                onChange={(e) => setShowCutLines(e.target.checked)}
                className="rounded accent-red-600"
              />
              <span className="font-medium text-neutral-800 inline-flex items-center gap-1">
                <Scissors size={13} className="text-neutral-500" />
                Add borders &amp; dashed cut guides
              </span>
            </label>
          </div>

          <button
            type="button"
            onClick={processPdf}
            disabled={!file || isProcessing}
            className="mt-5 w-full py-3.5 px-4 bg-red-600 hover:bg-red-700 disabled:bg-neutral-300 disabled:text-neutral-500 text-white font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors"
          >
            {isProcessing ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                <span>{statusText || 'Processing...'}</span>
              </>
            ) : (
              <span>Generate Printable PDF</span>
            )}
          </button>
        </section>
      </div>

      {/* Right Column: Full Visual A4 Sheet Preview, Print & Download */}
      <div className="lg:col-span-8">
        <section className="bg-white p-5 sm:p-6 rounded-2xl border border-neutral-200 h-full flex flex-col min-h-[560px]">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-neutral-100">
            <div>
              <h2 className="text-lg font-bold flex items-center gap-2 text-neutral-900">
                <FileText size={20} className="text-red-600" />
                <span>Full Receipt Preview &amp; Print</span>
              </h2>
              {previewPages.length > 0 && (
                <p className="text-xs text-neutral-500 mt-0.5 tabular-nums">
                  {totalInputPages} receipt{totalInputPages === 1 ? '' : 's'} arranged onto{' '}
                  {previewPages.length} A4 sheet{previewPages.length === 1 ? '' : 's'} (
                  {layout === 'stack-4-fit'
                    ? 'Stack 4'
                    : layout === 'stack-6-fit'
                      ? 'Stack 6'
                      : '2×2 Grid'}
                  )
                </p>
              )}
            </div>

            {outputUrl && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrint}
                  disabled={previewPages.length === 0}
                  className="bg-neutral-900 hover:bg-neutral-800 text-white py-2 px-3.5 rounded-lg font-semibold flex items-center gap-1.5 text-xs sm:text-sm transition-colors"
                >
                  <Printer size={16} />
                  <span>Print Now</span>
                </button>
                <a
                  href={outputUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-white hover:bg-neutral-50 text-neutral-800 py-2 px-3.5 rounded-lg font-semibold flex items-center gap-1.5 border border-neutral-300 text-xs sm:text-sm transition-colors"
                >
                  <ExternalLink size={15} />
                  <span>Open PDF</span>
                </a>
                <a
                  href={outputUrl}
                  download={`Reformatted_${file?.name || 'Receipts.pdf'}`}
                  className="bg-red-600 hover:bg-red-700 text-white py-2 px-4 rounded-lg font-semibold flex items-center gap-1.5 text-xs sm:text-sm transition-colors"
                >
                  <Download size={16} />
                  <span>Download</span>
                </a>
              </div>
            )}
          </div>

          <div className="flex-1 bg-neutral-100 rounded-xl border border-neutral-200 p-4 sm:p-6 overflow-y-auto max-h-[820px]">
            {previewPages.length > 0 ? (
              <div className="space-y-6">
                {previewPages.map((sheet) => (
                  <div key={sheet.pageNumber} className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold text-neutral-600 tabular-nums">
                      <span>
                        A4 Sheet {sheet.pageNumber} of {previewPages.length}
                      </span>
                      <span>Full width · Ready to print</span>
                    </div>
                    <div className="bg-white rounded-lg border border-neutral-300 shadow-sm overflow-hidden">
                      <img
                        src={sheet.url}
                        alt={`A4 Sheet ${sheet.pageNumber} showing full receipts`}
                        className="w-full h-auto block"
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="h-full min-h-[440px] text-center p-8 flex flex-col items-center justify-center">
                <div className="w-16 h-16 bg-neutral-200 rounded-full flex items-center justify-center mb-4 text-neutral-400">
                  <FileText size={32} strokeWidth={1.5} />
                </div>
                <h3 className="text-neutral-900 font-bold mb-1.5">Ready to Process</h3>
                <p className="text-neutral-500 text-sm max-w-md">
                  Upload your postal receipt PDF and choose <strong>Stack 4</strong> or{' '}
                  <strong>Stack 6</strong>. Each receipt will be auto-trimmed of blank margins and displayed here in full so you can view and print easily.
                </p>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

import React, { useState, useCallback, useRef } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import JSZip from 'jszip';
import {
  UploadCloud,
  Download,
  Loader2,
  Info,
  FileImage,
  Archive,
  Trash2,
  FileText,
  Sliders,
} from 'lucide-react';
import { cn } from '../lib/utils';
import { formatBytes, stripFileExt } from '../lib/imageUtils';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface RenderedPage {
  pageNumber: number;
  url: string;
  blob: Blob;
  width: number;
  height: number;
  size: number;
}

export default function PdfToJpg() {
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [pages, setPages] = useState<RenderedPage[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [format, setFormat] = useState<'jpg' | 'png'>('jpg');
  const [scale, setScale] = useState<number>(2);
  const [quality, setQuality] = useState<number>(0.92);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const acceptFile = (incoming: File) => {
    if (incoming.type !== 'application/pdf' && !incoming.name.toLowerCase().endsWith('.pdf')) {
      setError('Please upload a valid PDF file.');
      return;
    }
    pages.forEach((p) => URL.revokeObjectURL(p.url));
    setPages([]);
    setFile(incoming);
    setError(null);
    setProgress(0);
    setTotalPages(0);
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
      acceptFile(e.dataTransfer.files[0]);
    }
  }, [pages]);

  const convertPdf = async () => {
    if (!file) return;
    setIsProcessing(true);
    setError(null);
    pages.forEach((p) => URL.revokeObjectURL(p.url));
    setPages([]);
    setProgress(0);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      setTotalPages(pdf.numPages);

      const rendered: RenderedPage[] = [];
      const mimeType = format === 'jpg' ? 'image/jpeg' : 'image/png';

      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas context unavailable.');

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        await page.render({ canvas, canvasContext: ctx, viewport }).promise;

        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (b) => (b ? resolve(b) : reject(new Error(`Failed to render page ${i}.`))),
            mimeType,
            format === 'jpg' ? quality : undefined
          );
        });

        rendered.push({
          pageNumber: i,
          url: URL.createObjectURL(blob),
          blob,
          width: canvas.width,
          height: canvas.height,
          size: blob.size,
        });

        setProgress(Math.round((i / pdf.numPages) * 100));
      }

      setPages(rendered);
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Failed to convert PDF pages to images.');
    } finally {
      setIsProcessing(false);
    }
  };

  const downloadZip = async () => {
    if (!file || pages.length === 0) return;
    const zip = new JSZip();
    const base = stripFileExt(file.name);
    pages.forEach((p) => {
      zip.file(`${base}-page-${String(p.pageNumber).padStart(2, '0')}.${format}`, p.blob);
    });
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(zipBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${base}-images.zip`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const baseName = file ? stripFileExt(file.name) : 'page';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Left Controls */}
      <div className="lg:col-span-4 space-y-5">
        <section className="bg-white p-6 rounded-2xl border border-neutral-200 space-y-4">
          <h2 className="text-lg font-bold flex items-center gap-2 text-neutral-900">
            <FileImage size={20} className="text-amber-600" />
            <span>PDF to JPG Converter</span>
          </h2>

          <div
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
            onClick={() => fileInputRef.current?.click()}
            className={cn(
              'border-2 border-dashed rounded-xl p-7 text-center cursor-pointer transition-colors',
              isDragging
                ? 'border-amber-500 bg-amber-50'
                : 'border-neutral-300 hover:border-amber-400 bg-neutral-50'
            )}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => e.target.files?.[0] && acceptFile(e.target.files[0])}
            />
            {file ? (
              <div className="space-y-2">
                <div className="w-12 h-12 mx-auto rounded-full bg-amber-100 text-amber-700 flex items-center justify-center">
                  <FileText size={24} />
                </div>
                <p className="text-sm font-semibold text-neutral-900 truncate">{file.name}</p>
                <p className="text-xs text-neutral-500">{formatBytes(file.size)}</p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    pages.forEach((p) => URL.revokeObjectURL(p.url));
                    setPages([]);
                    setFile(null);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700 mt-1"
                >
                  <Trash2 size={13} />
                  Remove
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <UploadCloud size={28} className="mx-auto text-neutral-400" />
                <p className="text-sm font-semibold text-neutral-800">Upload a PDF file</p>
                <p className="text-xs text-neutral-500">Every page renders to a crisp image</p>
              </div>
            )}
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
              <Info size={15} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </section>

        <section className="bg-white p-6 rounded-2xl border border-neutral-200 space-y-4">
          <h3 className="text-sm font-bold flex items-center gap-2 text-neutral-900">
            <Sliders size={16} className="text-neutral-500" />
            <span>Output Options</span>
          </h3>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Image Format</label>
            <div className="grid grid-cols-2 gap-2">
              {(['jpg', 'png'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setFormat(fmt)}
                  className={cn(
                    'py-2 rounded-lg text-xs font-semibold uppercase border transition-colors',
                    format === fmt
                      ? 'bg-amber-600 text-white border-amber-600'
                      : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                  )}
                >
                  .{fmt}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1.5">Resolution</label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { val: 1, label: 'Standard' },
                { val: 2, label: 'High (2×)' },
                { val: 3, label: 'Print (3×)' },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => setScale(opt.val)}
                  className={cn(
                    'py-2 rounded-lg text-xs font-semibold border transition-colors',
                    scale === opt.val
                      ? 'bg-neutral-900 text-white border-neutral-900'
                      : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {format === 'jpg' && (
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-semibold text-neutral-700">JPG Quality</span>
                <span className="font-bold text-amber-700 tabular-nums">{Math.round(quality * 100)}%</span>
              </div>
              <input
                type="range"
                min="0.6"
                max="1"
                step="0.02"
                value={quality}
                onChange={(e) => setQuality(parseFloat(e.target.value))}
                className="w-full accent-amber-600 cursor-pointer"
              />
            </div>
          )}

          <button
            type="button"
            onClick={convertPdf}
            disabled={!file || isProcessing}
            className="w-full py-3 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:bg-neutral-300 disabled:text-neutral-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            {isProcessing ? (
              <>
                <Loader2 size={17} className="animate-spin" />
                Rendering {progress}%...
              </>
            ) : (
              <>
                <FileImage size={17} />
                Convert PDF to {format.toUpperCase()}
              </>
            )}
          </button>
        </section>
      </div>

      {/* Right Preview Grid */}
      <div className="lg:col-span-8">
        <section className="bg-white p-6 rounded-2xl border border-neutral-200 min-h-[480px] flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-lg font-bold text-neutral-900">Converted Pages</h3>
              {pages.length > 0 && (
                <p className="text-xs text-neutral-500 tabular-nums">
                  {pages.length} of {totalPages} pages ready
                </p>
              )}
            </div>
            {pages.length > 1 && (
              <button
                type="button"
                onClick={downloadZip}
                className="py-2 px-4 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold flex items-center gap-2 transition-colors"
              >
                <Archive size={15} />
                Download All as ZIP
              </button>
            )}
          </div>

          {pages.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 overflow-y-auto pr-1">
              {pages.map((p) => (
                <div
                  key={p.pageNumber}
                  className="bg-neutral-50 border border-neutral-200 rounded-xl p-3 flex flex-col gap-2.5"
                >
                  <div className="aspect-[3/4] bg-white rounded-lg border border-neutral-200 overflow-hidden flex items-center justify-center">
                    <img
                      src={p.url}
                      alt={`Page ${p.pageNumber}`}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-neutral-800 tabular-nums">
                      Page {p.pageNumber}
                    </span>
                    <span className="text-neutral-500 tabular-nums">
                      {p.width}×{p.height} · {formatBytes(p.size)}
                    </span>
                  </div>
                  <a
                    href={p.url}
                    download={`${baseName}-page-${String(p.pageNumber).padStart(2, '0')}.${format}`}
                    className="w-full py-2 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Download size={14} />
                    Download .{format.toUpperCase()}
                  </a>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-10 bg-neutral-50 rounded-xl border border-dashed border-neutral-200">
              <FileImage size={36} className="text-neutral-300 mb-3" />
              <p className="text-sm font-semibold text-neutral-700">No pages rendered yet</p>
              <p className="text-xs text-neutral-500 mt-1 max-w-sm">
                Upload a PDF document on the left and click Convert to preview and download each page as JPG or PNG.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

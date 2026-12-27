import React, { useState, useCallback, useRef } from 'react';
import JSZip from 'jszip';
import {
  UploadCloud,
  Image as ImageIcon,
  Download,
  Loader2,
  Info,
  Sliders,
  RefreshCw,
  Trash2,
  FileImage,
  Archive,
} from 'lucide-react';
import { cn } from '../lib/utils';
import {
  ImageOutputExt,
  SvgMode,
  createEmbeddedSvg,
  formatBytes,
  isSupportedImageFile,
  loadAnyImage,
  stripFileExt,
  traceCanvasToVectorSvg,
} from '../lib/imageUtils';

export type ImageConverterPreset =
  | 'general'
  | 'webp2png'
  | 'jfif2png'
  | 'png2svg'
  | 'heic2jpg'
  | 'heic2png'
  | 'webp2jpg'
  | 'svgconvert'
  | 'png2jpg'
  | 'png2jpeg'
  | 'jpg2jpeg';

interface ImageConverterProps {
  key?: React.Key;
  initialPreset?: ImageConverterPreset;
}

interface ConvertedItem {
  id: string;
  originalName: string;
  originalSize: number;
  width: number;
  height: number;
  convertedUrl: string;
  convertedBlob: Blob;
  convertedSize: number;
  targetFormat: ImageOutputExt;
}

const PRESET_META: Record<
  ImageConverterPreset,
  { title: string; subtitle: string; target: ImageOutputExt; accept: string }
> = {
  general: {
    title: 'Image Converter',
    subtitle: 'Convert between PNG, JPG, JPEG, WEBP, JFIF, HEIC, and SVG formats in batches.',
    target: 'jpg',
    accept: 'image/*,.jfif,.heic,.heif,.webp,.svg',
  },
  webp2png: {
    title: 'WEBP to PNG Converter',
    subtitle: 'Convert WEBP images to lossless PNG while preserving transparency.',
    target: 'png',
    accept: 'image/webp,.webp,image/*',
  },
  jfif2png: {
    title: 'JFIF to PNG Converter',
    subtitle: 'Turn browser-saved .jfif photos into standard, widely compatible PNG files.',
    target: 'png',
    accept: '.jfif,image/jfif,image/jpeg,image/*',
  },
  png2svg: {
    title: 'PNG to SVG Converter',
    subtitle: 'Convert PNG images into scalable SVG files (vector trace for logos or full-color embed).',
    target: 'svg',
    accept: 'image/png,.png,image/*',
  },
  heic2jpg: {
    title: 'HEIC to JPG Converter',
    subtitle: 'Convert iPhone/iPad HEIC & HEIF photos into standard JPG images privately.',
    target: 'jpg',
    accept: '.heic,.heif,image/heic,image/heif',
  },
  heic2png: {
    title: 'HEIC to PNG Converter',
    subtitle: 'Convert Apple HEIC & HEIF photos into high-quality lossless PNG files.',
    target: 'png',
    accept: '.heic,.heif,image/heic,image/heif',
  },
  webp2jpg: {
    title: 'WEBP to JPG Converter',
    subtitle: 'Convert WEBP web images into universal JPG photos with adjustable quality.',
    target: 'jpg',
    accept: 'image/webp,.webp,image/*',
  },
  svgconvert: {
    title: 'SVG Converter',
    subtitle: 'Convert SVG vectors to PNG, JPG, or WEBP — or wrap raster images into SVG.',
    target: 'png',
    accept: '.svg,image/svg+xml,image/*',
  },
  png2jpg: {
    title: 'PNG to JPG Converter',
    subtitle: 'Convert PNG files to JPG with customizable background fill color.',
    target: 'jpg',
    accept: 'image/png,.png,image/*',
  },
  png2jpeg: {
    title: 'PNG to JPEG Converter',
    subtitle: 'Convert PNG files to .jpeg with adjustable quality.',
    target: 'jpeg',
    accept: 'image/png,.png,image/*',
  },
  jpg2jpeg: {
    title: 'JPG to JPEG Converter',
    subtitle: 'Standardize JPG files into .jpeg format.',
    target: 'jpeg',
    accept: 'image/jpeg,.jpg,.jpeg',
  },
};

export default function ImageConverter({ initialPreset = 'general' }: ImageConverterProps) {
  const meta = PRESET_META[initialPreset];

  const [files, setFiles] = useState<File[]>([]);
  const [convertedItems, setConvertedItems] = useState<ConvertedItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [targetExt, setTargetExt] = useState<ImageOutputExt>(meta.target);
  const [quality, setQuality] = useState<number>(0.92);
  const [bgColor, setBgColor] = useState<string>('#ffffff');
  const [svgMode, setSvgMode] = useState<SvgMode>('embed');
  const [traceThreshold, setTraceThreshold] = useState<number>(160);
  const [svgScale, setSvgScale] = useState<number>(2);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const onDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleFiles = (incomingFiles: FileList | File[]) => {
    const list = Array.from(incomingFiles);
    const valid = list.filter(isSupportedImageFile);

    if (valid.length === 0) {
      setError('Please upload supported image files (PNG, JPG, JPEG, WEBP, JFIF, HEIC, or SVG).');
      return;
    }

    setError(valid.length !== list.length ? 'Some non-image files were skipped.' : null);
    setFiles((prev) => [...prev, ...valid]);
  };

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.length) {
      handleFiles(e.dataTransfer.files);
    }
  }, []);

  const clearAll = () => {
    convertedItems.forEach((it) => URL.revokeObjectURL(it.convertedUrl));
    setFiles([]);
    setConvertedItems([]);
    setError(null);
  };

  const convertSingleImage = async (file: File): Promise<ConvertedItem> => {
    const decoded = await loadAnyImage(file);
    const isInputSvg = file.name.toLowerCase().endsWith('.svg') || file.type === 'image/svg+xml';
    const scaleFactor = isInputSvg && targetExt !== 'svg' ? svgScale : 1;

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(decoded.width * scaleFactor));
    canvas.height = Math.max(1, Math.round(decoded.height * scaleFactor));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas context unavailable.');

    if (targetExt === 'jpg' || targetExt === 'jpeg') {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(decoded.img, 0, 0, canvas.width, canvas.height);

    let outBlob: Blob;
    if (targetExt === 'svg') {
      const svgText =
        svgMode === 'trace'
          ? traceCanvasToVectorSvg(canvas, traceThreshold, '#111827')
          : createEmbeddedSvg(canvas.toDataURL('image/png'), canvas.width, canvas.height);
      outBlob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    } else {
      const mime =
        targetExt === 'png'
          ? 'image/png'
          : targetExt === 'webp'
            ? 'image/webp'
            : 'image/jpeg';
      outBlob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error(`Failed to convert ${file.name}.`))),
          mime,
          targetExt === 'png' ? undefined : quality
        );
      });
    }

    return {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      originalName: file.name,
      originalSize: file.size,
      width: canvas.width,
      height: canvas.height,
      convertedUrl: URL.createObjectURL(outBlob),
      convertedBlob: outBlob,
      convertedSize: outBlob.size,
      targetFormat: targetExt,
    };
  };

  const handleConvert = async () => {
    if (files.length === 0) {
      setError('Please upload at least one image first.');
      return;
    }
    setIsProcessing(true);
    setError(null);
    convertedItems.forEach((it) => URL.revokeObjectURL(it.convertedUrl));

    try {
      const results: ConvertedItem[] = [];
      for (const file of files) {
        results.push(await convertSingleImage(file));
      }
      setConvertedItems(results);
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'An error occurred during conversion.');
    } finally {
      setIsProcessing(false);
    }
  };

  const downloadZip = async () => {
    if (convertedItems.length === 0) return;
    const zip = new JSZip();
    convertedItems.forEach((item, idx) => {
      const base = stripFileExt(item.originalName);
      zip.file(`${base}-${idx + 1}.${item.targetFormat}`, item.convertedBlob);
    });
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(zipBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `converted-images-${targetExt}.zip`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const getOutputName = (originalName: string, ext: ImageOutputExt) =>
    `${stripFileExt(originalName)}.${ext}`;

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-white p-5 rounded-2xl border border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-neutral-900">{meta.title}</h2>
          <p className="text-sm text-neutral-500 mt-0.5">{meta.subtitle}</p>
        </div>
        <span className="text-xs font-semibold text-neutral-600 bg-neutral-100 px-3 py-1.5 rounded-lg whitespace-nowrap self-start sm:self-auto">
          Target: .{targetExt.toUpperCase()}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Controls */}
        <div className="lg:col-span-5 space-y-5">
          {/* Upload Zone */}
          <section className="bg-white p-6 rounded-2xl border border-neutral-200">
            <h3 className="text-base font-bold flex items-center gap-2 mb-3 text-neutral-900">
              <UploadCloud size={18} className="text-violet-600" />
              <span>Upload Images</span>
            </h3>

            <div
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              onDrop={onDrop}
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                'border-2 border-dashed rounded-xl p-8 text-center transition-colors cursor-pointer',
                isDragging
                  ? 'border-violet-500 bg-violet-50'
                  : 'border-neutral-300 hover:border-violet-400 bg-neutral-50'
              )}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept={meta.accept}
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.length) {
                    handleFiles(e.target.files);
                    e.target.value = '';
                  }
                }}
              />
              <div className="flex flex-col items-center space-y-2">
                <div className="w-12 h-12 rounded-full bg-white border border-neutral-200 text-violet-600 flex items-center justify-center">
                  <FileImage size={24} />
                </div>
                <p className="font-semibold text-neutral-800 text-sm">
                  Click or drag &amp; drop images here
                </p>
                <p className="text-xs text-neutral-500">
                  PNG, JPG, JPEG, WEBP, JFIF, HEIC, SVG · Batch supported
                </p>
              </div>
            </div>

            {error && (
              <div className="mt-3 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-start gap-2">
                <Info size={15} className="mt-0.5 shrink-0" />
                <p>{error}</p>
              </div>
            )}
          </section>

          {/* Settings */}
          <section className="bg-white p-6 rounded-2xl border border-neutral-200 space-y-4">
            <h3 className="text-base font-bold flex items-center gap-2 text-neutral-900">
              <Sliders size={18} className="text-violet-600" />
              <span>Conversion Settings</span>
            </h3>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                Output Format
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {(['png', 'jpg', 'jpeg', 'webp', 'svg'] as ImageOutputExt[]).map((ext) => (
                  <button
                    key={ext}
                    type="button"
                    onClick={() => setTargetExt(ext)}
                    className={cn(
                      'py-2 rounded-lg text-xs font-bold uppercase border transition-colors',
                      targetExt === ext
                        ? 'bg-violet-600 text-white border-violet-600'
                        : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                    )}
                  >
                    .{ext}
                  </button>
                ))}
              </div>
            </div>

            {(targetExt === 'jpg' || targetExt === 'jpeg' || targetExt === 'webp') && (
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-semibold text-neutral-700">Output Quality</span>
                  <span className="font-bold text-violet-700 tabular-nums">
                    {Math.round(quality * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="1"
                  step="0.02"
                  value={quality}
                  onChange={(e) => setQuality(parseFloat(e.target.value))}
                  className="w-full accent-violet-600 cursor-pointer"
                />
              </div>
            )}

            {(targetExt === 'jpg' || targetExt === 'jpeg') && (
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">
                  Background Fill (for transparent images)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    className="w-9 h-9 rounded-lg border border-neutral-200 cursor-pointer p-0.5"
                  />
                  {['#ffffff', '#000000', '#f3f4f6'].map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setBgColor(col)}
                      className={cn(
                        'px-2.5 py-1.5 text-xs rounded-lg border font-medium',
                        bgColor === col
                          ? 'border-violet-500 bg-violet-50 text-violet-800'
                          : 'border-neutral-200 text-neutral-700'
                      )}
                    >
                      {col === '#ffffff' ? 'White' : col === '#000000' ? 'Black' : 'Light Gray'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {targetExt === 'svg' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                    SVG Output Mode
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setSvgMode('embed')}
                      className={cn(
                        'py-2 px-3 rounded-lg text-xs font-semibold border transition-colors',
                        svgMode === 'embed'
                          ? 'bg-violet-600 text-white border-violet-600'
                          : 'bg-neutral-50 text-neutral-700 border-neutral-200'
                      )}
                    >
                      Full Color SVG
                    </button>
                    <button
                      type="button"
                      onClick={() => setSvgMode('trace')}
                      className={cn(
                        'py-2 px-3 rounded-lg text-xs font-semibold border transition-colors',
                        svgMode === 'trace'
                          ? 'bg-violet-600 text-white border-violet-600'
                          : 'bg-neutral-50 text-neutral-700 border-neutral-200'
                      )}
                    >
                      Vector Trace (B&amp;W)
                    </button>
                  </div>
                </div>
                {svgMode === 'trace' && (
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-semibold text-neutral-700">Trace Threshold</span>
                      <span className="font-bold text-violet-700 tabular-nums">{traceThreshold}</span>
                    </div>
                    <input
                      type="range"
                      min="60"
                      max="220"
                      value={traceThreshold}
                      onChange={(e) => setTraceThreshold(Number(e.target.value))}
                      className="w-full accent-violet-600"
                    />
                  </div>
                )}
              </div>
            )}

            {initialPreset === 'svgconvert' && targetExt !== 'svg' && (
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                  SVG Raster Scale
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[1, 2, 4].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSvgScale(s)}
                      className={cn(
                        'py-1.5 rounded-lg text-xs font-semibold border',
                        svgScale === s
                          ? 'bg-neutral-900 text-white border-neutral-900'
                          : 'bg-neutral-50 text-neutral-700 border-neutral-200'
                      )}
                    >
                      {s}× Size
                    </button>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleConvert}
              disabled={files.length === 0 || isProcessing}
              className="w-full py-3.5 rounded-xl bg-violet-600 hover:bg-violet-700 disabled:bg-neutral-300 disabled:text-neutral-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              {isProcessing ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  Converting {files.length} image{files.length > 1 ? 's' : ''}...
                </>
              ) : (
                <>
                  <RefreshCw size={17} />
                  Convert to .{targetExt.toUpperCase()}
                  {files.length > 0 ? ` (${files.length})` : ''}
                </>
              )}
            </button>
          </section>

          {files.length > 0 && (
            <section className="bg-white p-5 rounded-2xl border border-neutral-200">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-bold text-neutral-800">
                  Selected ({files.length})
                </span>
                <button
                  type="button"
                  onClick={clearAll}
                  className="text-xs font-semibold text-red-600 hover:text-red-700"
                >
                  Clear all
                </button>
              </div>
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {files.map((file, idx) => (
                  <div
                    key={`${file.name}-${idx}`}
                    className="flex items-center justify-between p-2.5 bg-neutral-50 border border-neutral-200 rounded-lg text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileImage size={15} className="text-violet-600 shrink-0" />
                      <div className="truncate">
                        <p className="font-medium text-neutral-800 truncate">{file.name}</p>
                        <p className="text-neutral-500 tabular-nums">{formatBytes(file.size)}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-1 text-neutral-400 hover:text-red-600 rounded"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Right Preview & Download */}
        <div className="lg:col-span-7">
          <section className="bg-white p-6 rounded-2xl border border-neutral-200 min-h-[500px] flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h3 className="text-base font-bold flex items-center gap-2 text-neutral-900">
                <ImageIcon size={18} className="text-violet-600" />
                <span>Converted Images</span>
              </h3>
              {convertedItems.length > 1 && (
                <button
                  type="button"
                  onClick={downloadZip}
                  className="px-3.5 py-2 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <Archive size={14} />
                  Download All as ZIP
                </button>
              )}
            </div>

            {convertedItems.length > 0 ? (
              <div className="space-y-4 overflow-y-auto pr-1">
                {convertedItems.map((item) => {
                  const pct = Math.round(
                    ((item.convertedSize - item.originalSize) / Math.max(1, item.originalSize)) * 100
                  );
                  const outName = getOutputName(item.originalName, item.targetFormat);
                  return (
                    <div
                      key={item.id}
                      className="p-4 bg-neutral-50 border border-neutral-200 rounded-xl flex flex-col sm:flex-row gap-4 items-center justify-between"
                    >
                      <div className="w-24 h-24 rounded-lg overflow-hidden border border-neutral-300 bg-white shrink-0 flex items-center justify-center">
                        <img
                          src={item.convertedUrl}
                          alt={outName}
                          className="w-full h-full object-contain"
                        />
                      </div>

                      <div className="flex-1 min-w-0 text-center sm:text-left space-y-1">
                        <p className="font-bold text-sm text-neutral-900 truncate">{outName}</p>
                        <p className="text-xs text-neutral-600 tabular-nums">
                          {item.width} × {item.height}px · {formatBytes(item.originalSize)} →{' '}
                          <span className="font-semibold text-neutral-900">
                            {formatBytes(item.convertedSize)}
                          </span>
                        </p>
                        <p className="text-xs font-medium text-neutral-500 tabular-nums">
                          {pct <= 0 ? `${Math.abs(pct)}% smaller` : `+${pct}% size`} · .
                          {item.targetFormat.toUpperCase()}
                        </p>
                      </div>

                      <a
                        href={item.convertedUrl}
                        download={outName}
                        className="w-full sm:w-auto px-4 py-2.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0"
                      >
                        <Download size={14} />
                        Download
                      </a>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-10 bg-neutral-50 rounded-xl border border-dashed border-neutral-200">
                <ImageIcon size={36} className="text-neutral-300 mb-3" />
                <p className="text-sm font-semibold text-neutral-700">Ready to convert images</p>
                <p className="text-xs text-neutral-500 mt-1 max-w-sm">
                  Supports PNG, JPG, JPEG, WEBP, JFIF, HEIC/HEIF, and SVG — with batch conversion and ZIP download.
                </p>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

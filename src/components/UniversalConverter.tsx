import React, { useState, useRef } from 'react';
import mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { Document, Packer, Paragraph, TextRun } from 'docx';
import { marked } from 'marked';
import { PDFDocument, PageSizes } from 'pdf-lib';
// @ts-ignore
import html2pdf from 'html2pdf.js';
import {
  UploadCloud,
  Download,
  Loader2,
  Info,
  FileText,
  ArrowRight,
  Trash2,
  Layers,
  Files,
} from 'lucide-react';
import { cn } from '../lib/utils';
import {
  escapeXml,
  formatBytes,
  getFileExt,
  isSupportedImageFile,
  loadAnyImage,
  sanitizeHtml,
  stripFileExt,
} from '../lib/imageUtils';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export type UniversalMode = 'pdf' | 'document';
type DocTarget = 'pdf' | 'docx' | 'txt' | 'html' | 'md' | 'jpg' | 'png';

interface UniversalConverterProps {
  key?: React.Key;
  mode: UniversalMode;
}

export default function UniversalConverter({ mode }: UniversalConverterProps) {
  const [file, setFile] = useState<File | null>(null);
  const [target, setTarget] = useState<DocTarget>(mode === 'pdf' ? 'docx' : 'pdf');
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const [outputName, setOutputName] = useState('');
  const [outputSize, setOutputSize] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const targetOptions: { id: DocTarget; label: string }[] =
    mode === 'pdf'
      ? [
          { id: 'pdf', label: 'PDF' },
          { id: 'docx', label: 'Word (.docx)' },
          { id: 'jpg', label: 'JPG' },
          { id: 'png', label: 'PNG' },
          { id: 'md', label: 'Markdown (.md)' },
          { id: 'txt', label: 'Text (.txt)' },
        ]
      : [
          { id: 'pdf', label: 'PDF' },
          { id: 'docx', label: 'Word (.docx)' },
          { id: 'html', label: 'HTML' },
          { id: 'md', label: 'Markdown (.md)' },
          { id: 'txt', label: 'Text (.txt)' },
        ];

  const acceptTypes =
    mode === 'pdf'
      ? '.pdf,.docx,.txt,.md,.html,.htm,.png,.jpg,.jpeg,.jfif,.webp,.heic,.heif,.svg'
      : '.docx,.txt,.md,.markdown,.html,.htm,.pdf';

  const acceptFile = (incoming: File) => {
    const ext = getFileExt(incoming.name);
    const allowed =
      mode === 'pdf'
        ? ['pdf', 'docx', 'txt', 'md', 'markdown', 'html', 'htm', 'png', 'jpg', 'jpeg', 'jfif', 'webp', 'heic', 'heif', 'svg']
        : ['docx', 'txt', 'md', 'markdown', 'html', 'htm', 'pdf'];
    if (!allowed.includes(ext)) {
      setError(`Unsupported file type ".${ext || 'unknown'}".`);
      return;
    }
    if (outputUrl) URL.revokeObjectURL(outputUrl);
    setOutputUrl(null);
    setError(null);
    setFile(incoming);
    if (ext === 'pdf' && target === 'pdf') setTarget('docx');
    if (ext !== 'pdf' && (target === 'jpg' || target === 'png')) setTarget('pdf');
  };

  const renderHtmlToPdfBlob = async (html: string, filename: string): Promise<Blob> => {
    const container = document.createElement('div');
    container.style.width = '720px';
    container.style.padding = '24px';
    container.style.fontFamily = 'system-ui, -apple-system, sans-serif';
    container.style.fontSize = '13px';
    container.style.lineHeight = '1.65';
    container.style.color = '#111827';
    container.style.background = '#ffffff';
    container.innerHTML = sanitizeHtml(html);
    document.body.appendChild(container);
    try {
      const worker = html2pdf()
        .set({
          margin: 12,
          filename,
          image: { type: 'jpeg' as const, quality: 0.96 },
          html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
          jsPDF: { unit: 'mm' as const, format: 'a4' as const, orientation: 'portrait' as const },
        })
        .from(container);
      return await worker.outputPdf('blob');
    } finally {
      document.body.removeChild(container);
    }
  };

  const handleConvert = async () => {
    if (!file) return;
    setIsProcessing(true);
    setError(null);
    if (outputUrl) URL.revokeObjectURL(outputUrl);
    setOutputUrl(null);

    try {
      const ext = getFileExt(file.name);
      const base = stripFileExt(file.name);

      // Case 1: Image -> PDF
      if (isSupportedImageFile(file) && target === 'pdf') {
        const decoded = await loadAnyImage(file);
        const canvas = document.createElement('canvas');
        canvas.width = decoded.width;
        canvas.height = decoded.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas unavailable.');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(decoded.img, 0, 0);
        const jpgBlob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Image encode failed.'))), 'image/jpeg', 0.94);
        });
        const pdfDoc = await PDFDocument.create();
        const img = await pdfDoc.embedJpg(new Uint8Array(await jpgBlob.arrayBuffer()));
        const [pw, ph] = decoded.width > decoded.height ? [PageSizes.A4[1], PageSizes.A4[0]] : PageSizes.A4;
        const page = pdfDoc.addPage([pw, ph]);
        const scale = Math.min((pw - 32) / img.width, (ph - 32) / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        page.drawImage(img, { x: (pw - dw) / 2, y: (ph - dh) / 2, width: dw, height: dh });
        const pdfBytes = await pdfDoc.save();
        const blob = new Blob([pdfBytes], { type: 'application/pdf' });
        setOutputUrl(URL.createObjectURL(blob));
        setOutputName(`${base}.pdf`);
        setOutputSize(blob.size);
        return;
      }

      // Case 2: PDF -> JPG / PNG (first page preview or single-page export)
      if (ext === 'pdf' && (target === 'jpg' || target === 'png')) {
        const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
        const page = await pdf.getPage(1);
        const viewport = page.getViewport({ scale: 2 });
        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas unavailable.');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvas, canvasContext: ctx, viewport }).promise;
        const mime = target === 'jpg' ? 'image/jpeg' : 'image/png';
        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Image export failed.'))), mime, 0.92);
        });
        setOutputUrl(URL.createObjectURL(blob));
        setOutputName(`${base}-page-1.${target}`);
        setOutputSize(blob.size);
        return;
      }

      // Extract plain text + HTML from document formats
      let plainText = '';
      let htmlContent = '';

      if (ext === 'pdf') {
        const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
        const pageTexts: string[] = [];
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const content = await page.getTextContent();
          const t = content.items
            .filter((it): it is typeof it & { str: string } => 'str' in it)
            .map((it) => it.str)
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();
          if (t) pageTexts.push(t);
        }
        plainText = pageTexts.join('\n\n');
        htmlContent = pageTexts.map((p) => `<p>${escapeXml(p)}</p>`).join('\n');
      } else if (ext === 'docx') {
        const buf = await file.arrayBuffer();
        const htmlRes = await mammoth.convertToHtml({ arrayBuffer: buf });
        const textRes = await mammoth.extractRawText({ arrayBuffer: buf });
        htmlContent = htmlRes.value;
        plainText = textRes.value.trim();
      } else if (ext === 'md' || ext === 'markdown') {
        plainText = await file.text();
        htmlContent = marked.parse(plainText, { async: false }) as string;
      } else if (ext === 'html' || ext === 'htm') {
        const raw = await file.text();
        htmlContent = sanitizeHtml(raw);
        const doc = new DOMParser().parseFromString(htmlContent, 'text/html');
        plainText = (doc.body.textContent || '').trim();
      } else {
        plainText = await file.text();
        htmlContent = plainText
          .split(/\n{2,}/)
          .map((p) => `<p>${escapeXml(p.trim()).replace(/\n/g, '<br/>')}</p>`)
          .join('\n');
      }

      if (!plainText && !htmlContent) {
        throw new Error('Could not extract readable text from this file.');
      }

      if (target === 'txt') {
        const blob = new Blob([plainText], { type: 'text/plain;charset=utf-8' });
        setOutputUrl(URL.createObjectURL(blob));
        setOutputName(`${base}.txt`);
        setOutputSize(blob.size);
      } else if (target === 'md') {
        const md = plainText
          .split(/\n{2,}/)
          .map((b) => b.trim())
          .filter(Boolean)
          .join('\n\n');
        const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
        setOutputUrl(URL.createObjectURL(blob));
        setOutputName(`${base}.md`);
        setOutputSize(blob.size);
      } else if (target === 'html') {
        const fullHtml = `<!doctype html><html lang="en"><head><meta charset="utf-8"/><title>${escapeXml(base)}</title><style>body{max-width:760px;margin:40px auto;padding:0 20px;font-family:system-ui,sans-serif;line-height:1.6;color:#111827}</style></head><body>${sanitizeHtml(htmlContent)}</body></html>`;
        const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
        setOutputUrl(URL.createObjectURL(blob));
        setOutputName(`${base}.html`);
        setOutputSize(blob.size);
      } else if (target === 'docx') {
        const paras = plainText
          .split(/\n{2,}/)
          .map((p) => p.trim())
          .filter(Boolean)
          .map(
            (p) =>
              new Paragraph({
                children: [new TextRun({ text: p, size: 22 })],
                spacing: { after: 160 },
              })
          );
        const doc = new Document({ sections: [{ children: paras }] });
        const blob = await Packer.toBlob(doc);
        setOutputUrl(URL.createObjectURL(blob));
        setOutputName(`${base}.docx`);
        setOutputSize(blob.size);
      } else if (target === 'pdf') {
        const pdfBlob = await renderHtmlToPdfBlob(htmlContent, `${base}.pdf`);
        setOutputUrl(URL.createObjectURL(pdfBlob));
        setOutputName(`${base}.pdf`);
        setOutputSize(pdfBlob.size);
      }
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Conversion failed.');
    } finally {
      setIsProcessing(false);
    }
  };

  const isPdfMode = mode === 'pdf';
  const accentBtn = isPdfMode ? 'bg-red-600 hover:bg-red-700' : 'bg-cyan-600 hover:bg-cyan-700';

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <section className="bg-white rounded-2xl border border-neutral-200 p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-3">
          <div
            className={cn(
              'w-11 h-11 rounded-xl flex items-center justify-center shrink-0',
              isPdfMode ? 'bg-red-100 text-red-700' : 'bg-cyan-100 text-cyan-700'
            )}
          >
            {isPdfMode ? <Layers size={22} /> : <Files size={22} />}
          </div>
          <div>
            <h2 className="text-xl font-bold text-neutral-900">
              {isPdfMode ? 'All-in-One PDF Converter' : 'All-in-One Document Converter'}
            </h2>
            <p className="text-sm text-neutral-500">
              {isPdfMode
                ? 'Convert PDFs to Word, JPG, PNG, Markdown, or Text — or turn images and documents into PDF.'
                : 'Convert between Word (.docx), PDF, HTML, Markdown (.md), and plain Text (.txt).'}
            </p>
          </div>
        </div>

        <div
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (e.dataTransfer.files?.[0]) acceptFile(e.dataTransfer.files[0]);
          }}
          className="border-2 border-dashed border-neutral-300 hover:border-neutral-400 rounded-2xl p-9 text-center cursor-pointer bg-neutral-50 transition-colors"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept={acceptTypes}
            className="hidden"
            onChange={(e) => e.target.files?.[0] && acceptFile(e.target.files[0])}
          />
          {file ? (
            <div className="space-y-2">
              <FileText size={32} className="mx-auto text-neutral-700" />
              <p className="text-sm font-bold text-neutral-900 truncate">{file.name}</p>
              <p className="text-xs text-neutral-500">
                {getFileExt(file.name).toUpperCase()} · {formatBytes(file.size)}
              </p>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setFile(null);
                  setOutputUrl(null);
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 mt-1"
              >
                <Trash2 size={13} />
                Remove file
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <UploadCloud size={34} className="mx-auto text-neutral-400" />
              <p className="text-sm font-semibold text-neutral-800">
                Click or drag &amp; drop a file to convert
              </p>
              <p className="text-xs text-neutral-500">
                {isPdfMode
                  ? 'Supports PDF, DOCX, TXT, MD, HTML, PNG, JPG, WEBP, JFIF, HEIC, SVG'
                  : 'Supports DOCX, PDF, TXT, Markdown (.md), and HTML'}
              </p>
            </div>
          )}
        </div>

        <div>
          <span className="block text-xs font-bold text-neutral-700 mb-2">Select Output Format</span>
          <div className="flex flex-wrap gap-2">
            {targetOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setTarget(opt.id);
                  setOutputUrl(null);
                }}
                className={cn(
                  'px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold border transition-colors',
                  target === opt.id
                    ? 'bg-neutral-900 text-white border-neutral-900'
                    : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-start gap-2">
            <Info size={16} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="button"
          onClick={handleConvert}
          disabled={!file || isProcessing}
          className={cn(
            'w-full py-3.5 rounded-xl text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:bg-neutral-300 disabled:text-neutral-500',
            accentBtn
          )}
        >
          {isProcessing ? (
            <>
              <Loader2 size={18} className="animate-spin" />
              Converting...
            </>
          ) : (
            <>
              <span>Convert to {target.toUpperCase()}</span>
              <ArrowRight size={17} />
            </>
          )}
        </button>

        {outputUrl && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="text-center sm:text-left min-w-0">
              <p className="text-sm font-bold text-emerald-950 truncate">{outputName}</p>
              <p className="text-xs text-emerald-700 tabular-nums">{formatBytes(outputSize)} · Ready</p>
            </div>
            <a
              href={outputUrl}
              download={outputName}
              className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center gap-2 shrink-0 transition-colors"
            >
              <Download size={16} />
              Download
            </a>
          </div>
        )}
      </section>
    </div>
  );
}

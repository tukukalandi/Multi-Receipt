import React, { useState, useCallback, useRef } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { marked } from 'marked';
import {
  UploadCloud,
  Download,
  Loader2,
  Info,
  FileCode2,
  Copy,
  Check,
  Eye,
  Code,
  FileText,
  Trash2,
} from 'lucide-react';
import { cn } from '../lib/utils';
import { formatBytes, sanitizeHtml, stripFileExt } from '../lib/imageUtils';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PositionedLine {
  y: number;
  maxFontSize: number;
  text: string;
}

export default function PdfToMarkdown() {
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [markdown, setMarkdown] = useState('');
  const [viewMode, setViewMode] = useState<'raw' | 'preview'>('raw');
  const [copied, setCopied] = useState(false);
  const [includePageBreaks, setIncludePageBreaks] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const acceptFile = (incoming: File) => {
    if (incoming.type !== 'application/pdf' && !incoming.name.toLowerCase().endsWith('.pdf')) {
      setError('Please upload a valid PDF file.');
      return;
    }
    setFile(incoming);
    setMarkdown('');
    setError(null);
    setProgress(0);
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
  }, []);

  const extractMarkdown = async () => {
    if (!file) return;
    setIsProcessing(true);
    setError(null);
    setProgress(0);

    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      const allLines: PositionedLine[] = [];
      const pageLineGroups: PositionedLine[][] = [];

      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        const buckets = new Map<number, { fontSize: number; parts: { x: number; str: string }[] }>();

        for (const item of textContent.items) {
          if (!('str' in item) || !item.str.trim()) continue;
          const x = item.transform[4];
          const y = Math.round(item.transform[5] / 3) * 3;
          const fontSize = Math.abs(item.height || item.transform[3] || 11);
          const existing = buckets.get(y);
          if (existing) {
            existing.fontSize = Math.max(existing.fontSize, fontSize);
            existing.parts.push({ x, str: item.str });
          } else {
            buckets.set(y, { fontSize, parts: [{ x, str: item.str }] });
          }
        }

        const pageLines: PositionedLine[] = Array.from(buckets.entries())
          .sort((a, b) => b[0] - a[0])
          .map(([y, group]) => {
            const text = group.parts
              .sort((a, b) => a.x - b.x)
              .map((p) => p.str)
              .join(' ')
              .replace(/\s+/g, ' ')
              .trim();
            return { y, maxFontSize: group.fontSize, text };
          })
          .filter((l) => l.text.length > 0);

        pageLineGroups.push(pageLines);
        allLines.push(...pageLines);
        setProgress(Math.round((i / pdf.numPages) * 100));
      }

      // Compute median font size to infer headings accurately
      const sortedSizes = allLines.map((l) => l.maxFontSize).sort((a, b) => a - b);
      const medianSize = sortedSizes.length ? sortedSizes[Math.floor(sortedSizes.length / 2)] : 11;

      const mdSections: string[] = [];
      pageLineGroups.forEach((lines, idx) => {
        const formatted = lines.map((line) => {
          const text = line.text;
          if (/^[•●▪◦]\s*/.test(text)) {
            return `- ${text.replace(/^[•●▪◦]\s*/, '')}`;
          }
          if (line.maxFontSize >= medianSize * 1.45 && text.length < 120) {
            return `# ${text}`;
          }
          if (line.maxFontSize >= medianSize * 1.2 && text.length < 120) {
            return `## ${text}`;
          }
          return text;
        });

        if (includePageBreaks && pageLineGroups.length > 1) {
          mdSections.push(`<!-- Page ${idx + 1} -->\n\n${formatted.join('\n\n')}`);
        } else {
          mdSections.push(formatted.join('\n\n'));
        }
      });

      const finalMd = mdSections.join(includePageBreaks ? '\n\n---\n\n' : '\n\n').trim();
      if (!finalMd) {
        setError('No selectable text found in this PDF. It may be a scanned image PDF.');
      }
      setMarkdown(finalMd);
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Failed to extract Markdown from PDF.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCopy = async () => {
    if (!markdown) return;
    await navigator.clipboard.writeText(markdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    if (!markdown) return;
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${file ? stripFileExt(file.name) : 'document'}.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const renderedHtml = markdown
    ? sanitizeHtml(marked.parse(markdown, { async: false }) as string)
    : '';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-4 space-y-5">
        <section className="bg-white p-6 rounded-2xl border border-neutral-200 space-y-4">
          <h2 className="text-lg font-bold flex items-center gap-2 text-neutral-900">
            <FileCode2 size={20} className="text-slate-700" />
            <span>PDF to Markdown</span>
          </h2>

          <div
            onDragOver={onDragOver}
            onDragLeave={onDragLeave}
            onDrop={onDrop}
            onClick={() => fileInputRef.current?.click()}
            className={cn(
              'border-2 border-dashed rounded-xl p-7 text-center cursor-pointer transition-colors',
              isDragging
                ? 'border-slate-500 bg-slate-50'
                : 'border-neutral-300 hover:border-slate-400 bg-neutral-50'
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
                <div className="w-12 h-12 mx-auto rounded-full bg-slate-100 text-slate-700 flex items-center justify-center">
                  <FileText size={24} />
                </div>
                <p className="text-sm font-semibold text-neutral-900 truncate">{file.name}</p>
                <p className="text-xs text-neutral-500">{formatBytes(file.size)}</p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setFile(null);
                    setMarkdown('');
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700"
                >
                  <Trash2 size={13} />
                  Remove
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <UploadCloud size={28} className="mx-auto text-neutral-400" />
                <p className="text-sm font-semibold text-neutral-800">Upload a PDF file</p>
                <p className="text-xs text-neutral-500">Detects headings, bullets &amp; paragraphs</p>
              </div>
            )}
          </div>

          <label className="flex items-center gap-2 text-xs text-neutral-700 font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={includePageBreaks}
              onChange={(e) => setIncludePageBreaks(e.target.checked)}
              className="rounded accent-slate-700"
            />
            Insert page dividers (<code>---</code>) between pages
          </label>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
              <Info size={15} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="button"
            onClick={extractMarkdown}
            disabled={!file || isProcessing}
            className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-900 disabled:bg-neutral-300 disabled:text-neutral-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            {isProcessing ? (
              <>
                <Loader2 size={17} className="animate-spin" />
                Extracting {progress}%...
              </>
            ) : (
              <>
                <FileCode2 size={17} />
                Convert to Markdown
              </>
            )}
          </button>
        </section>
      </div>

      <div className="lg:col-span-8">
        <section className="bg-white p-6 rounded-2xl border border-neutral-200 min-h-[500px] flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-1 p-1 bg-neutral-100 rounded-lg">
              <button
                type="button"
                onClick={() => setViewMode('raw')}
                className={cn(
                  'px-3 py-1.5 text-xs font-semibold rounded-md flex items-center gap-1.5 transition-colors',
                  viewMode === 'raw' ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-600'
                )}
              >
                <Code size={14} />
                Markdown
              </button>
              <button
                type="button"
                onClick={() => setViewMode('preview')}
                className={cn(
                  'px-3 py-1.5 text-xs font-semibold rounded-md flex items-center gap-1.5 transition-colors',
                  viewMode === 'preview' ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-600'
                )}
              >
                <Eye size={14} />
                Preview
              </button>
            </div>

            {markdown && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="px-3 py-1.5 rounded-lg border border-neutral-200 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 flex items-center gap-1.5"
                >
                  {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <Download size={14} />
                  Download .md
                </button>
              </div>
            )}
          </div>

          {markdown ? (
            viewMode === 'raw' ? (
              <textarea
                value={markdown}
                onChange={(e) => setMarkdown(e.target.value)}
                className="flex-1 w-full min-h-[400px] p-4 rounded-xl border border-neutral-200 bg-neutral-50 font-mono text-xs sm:text-sm text-neutral-800 leading-relaxed focus:outline-none focus:border-slate-500"
              />
            ) : (
              <div
                className="flex-1 min-h-[400px] overflow-y-auto p-6 rounded-xl border border-neutral-200 bg-white space-y-3 text-sm leading-relaxed text-neutral-800 [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:mt-4 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:mt-3 [&_h3]:text-lg [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_hr]:my-4 [&_hr]:border-neutral-200 [&_code]:bg-neutral-100 [&_code]:px-1 [&_code]:rounded [&_pre]:bg-neutral-900 [&_pre]:text-neutral-100 [&_pre]:p-3 [&_pre]:rounded-lg [&_pre]:overflow-x-auto"
                dangerouslySetInnerHTML={{ __html: renderedHtml }}
              />
            )
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-10 bg-neutral-50 rounded-xl border border-dashed border-neutral-200">
              <FileCode2 size={36} className="text-neutral-300 mb-3" />
              <p className="text-sm font-semibold text-neutral-700">Markdown output will appear here</p>
              <p className="text-xs text-neutral-500 mt-1 max-w-sm">
                Upload a PDF with selectable text to extract clean, editable Markdown with headings and lists.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

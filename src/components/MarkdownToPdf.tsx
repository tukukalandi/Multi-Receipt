import React, { useState, useRef } from 'react';
import { marked } from 'marked';
// @ts-ignore
import html2pdf from 'html2pdf.js';
import {
  UploadCloud,
  Download,
  Loader2,
  Info,
  FileText,
  Printer,
} from 'lucide-react';
import { sanitizeHtml, stripFileExt } from '../lib/imageUtils';

const SAMPLE_MARKDOWN = `# Department Notice

Write or paste your **Markdown** here, or upload a \`.md\` / \`.txt\` file above.

## Summary Points

- Supports headings, **bold**, *italic*, and links
- Formats tables, blockquotes, and code blocks cleanly
- Exports directly to a print-ready A4 PDF

| Item | Quantity | Status |
| :--- | :--- | :--- |
| Postal Forms | 120 | Ready |
| Receipts | 45 | Dispatched |

> Tip: Edit this text directly to preview your PDF layout live before downloading.
`;

export default function MarkdownToPdf() {
  const [markdown, setMarkdown] = useState(SAMPLE_MARKDOWN);
  const [filename, setFilename] = useState('markdown-document');
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [marginMm, setMarginMm] = useState(14);
  const previewRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const renderedHtml = sanitizeHtml(marked.parse(markdown || '', { async: false }) as string);

  const handleFileUpload = async (file: File) => {
    const ext = file.name.toLowerCase();
    if (!ext.endsWith('.md') && !ext.endsWith('.markdown') && !ext.endsWith('.txt')) {
      setError('Please upload a .md, .markdown, or .txt file.');
      return;
    }
    try {
      const text = await file.text();
      setMarkdown(text);
      setFilename(stripFileExt(file.name));
      setError(null);
    } catch {
      setError('Could not read the selected file.');
    }
  };

  const handleExportPdf = async () => {
    if (!markdown.trim() || !previewRef.current) {
      setError('Please enter or upload some Markdown content first.');
      return;
    }
    setIsProcessing(true);
    setError(null);

    try {
      const opt = {
        margin: marginMm,
        filename: `${filename.trim() || 'markdown-document'}.pdf`,
        image: { type: 'jpeg' as const, quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
        jsPDF: { unit: 'mm' as const, format: 'a4' as const, orientation: 'portrait' as const },
      };

      await html2pdf().set(opt).from(previewRef.current).save();
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Failed to export PDF.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className="bg-white rounded-2xl border border-neutral-200 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-wrap">
          <input
            ref={fileInputRef}
            type="file"
            accept=".md,.markdown,.txt,text/markdown,text/plain"
            className="hidden"
            onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0])}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-3.5 py-2 rounded-lg border border-neutral-300 bg-neutral-50 hover:bg-neutral-100 text-xs sm:text-sm font-semibold text-neutral-800 flex items-center gap-2 transition-colors"
          >
            <UploadCloud size={16} />
            Upload .md File
          </button>

          <label className="flex items-center gap-2 text-xs text-neutral-600 font-medium">
            <span>File name:</span>
            <input
              type="text"
              value={filename}
              onChange={(e) => setFilename(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-neutral-300 text-xs text-neutral-900 w-40 focus:outline-none focus:border-teal-500"
            />
          </label>

          <label className="flex items-center gap-2 text-xs text-neutral-600 font-medium tabular-nums">
            <span>Margin: {marginMm}mm</span>
            <input
              type="range"
              min={8}
              max={25}
              value={marginMm}
              onChange={(e) => setMarginMm(Number(e.target.value))}
              className="w-20 accent-teal-600"
            />
          </label>
        </div>

        <button
          type="button"
          onClick={handleExportPdf}
          disabled={isProcessing || !markdown.trim()}
          className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:bg-neutral-300 disabled:text-neutral-500 text-white text-sm font-semibold flex items-center gap-2 transition-colors"
        >
          {isProcessing ? (
            <>
              <Loader2 size={17} className="animate-spin" />
              Exporting PDF...
            </>
          ) : (
            <>
              <Download size={17} />
              Download PDF
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-2">
          <Info size={16} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Split Editor & Live Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white rounded-2xl border border-neutral-200 flex flex-col min-h-[540px] overflow-hidden">
          <div className="px-5 py-3 border-b border-neutral-200 bg-neutral-50 flex items-center gap-2 text-sm font-bold text-neutral-800">
            <FileText size={16} className="text-teal-600" />
            <span>Markdown Editor</span>
          </div>
          <textarea
            value={markdown}
            onChange={(e) => setMarkdown(e.target.value)}
            placeholder="Type or paste Markdown here..."
            className="flex-1 w-full p-5 font-mono text-sm leading-relaxed text-neutral-800 resize-none focus:outline-none"
          />
        </section>

        <section className="bg-white rounded-2xl border border-neutral-200 flex flex-col min-h-[540px] overflow-hidden">
          <div className="px-5 py-3 border-b border-neutral-200 bg-neutral-50 flex items-center gap-2 text-sm font-bold text-neutral-800">
            <Printer size={16} className="text-teal-600" />
            <span>Live A4 PDF Preview</span>
          </div>
          <div className="flex-1 overflow-y-auto p-6 bg-white">
            <div
              ref={previewRef}
              className="text-neutral-900 text-sm leading-relaxed space-y-3 [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:pb-1.5 [&_h1]:border-b [&_h1]:border-neutral-200 [&_h1]:mt-2 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:mt-4 [&_h3]:text-base [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_blockquote]:bg-neutral-50 [&_blockquote]:px-4 [&_blockquote]:py-2.5 [&_blockquote]:rounded-lg [&_blockquote]:text-neutral-700 [&_blockquote]:italic [&_table]:w-full [&_table]:border-collapse [&_th]:border [&_th]:border-neutral-300 [&_th]:bg-neutral-100 [&_th]:px-3 [&_th]:py-1.5 [&_th]:text-left [&_td]:border [&_td]:border-neutral-300 [&_td]:px-3 [&_td]:py-1.5 [&_code]:bg-neutral-100 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-xs [&_pre]:bg-neutral-900 [&_pre]:text-neutral-100 [&_pre]:p-3 [&_pre]:rounded-lg [&_pre]:overflow-x-auto"
              dangerouslySetInnerHTML={{ __html: renderedHtml }}
            />
          </div>
        </section>
      </div>
    </div>
  );
}

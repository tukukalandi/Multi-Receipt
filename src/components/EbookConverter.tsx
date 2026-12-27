import React, { useState, useRef } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import JSZip from 'jszip';
import { marked } from 'marked';
// @ts-ignore
import html2pdf from 'html2pdf.js';
import {
  UploadCloud,
  Download,
  Loader2,
  Info,
  BookOpen,
  FileText,
  Trash2,
  ArrowRight,
} from 'lucide-react';
import { cn } from '../lib/utils';
import { escapeXml, formatBytes, getFileExt, sanitizeHtml, stripFileExt } from '../lib/imageUtils';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export type EbookMode = 'pdf2epub' | 'epub2pdf' | 'ebook';
type EbookOutput = 'epub' | 'pdf' | 'txt' | 'html';

interface EbookConverterProps {
  key?: React.Key;
  initialMode?: EbookMode;
}

async function buildEpubBlob(
  title: string,
  author: string,
  chapters: { title: string; htmlBody: string }[]
): Promise<Blob> {
  const zip = new JSZip();
  const uid = `urn:uuid:${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

  // EPUB spec requires mimetype to be the first, uncompressed entry
  zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' });

  zip.file(
    'META-INF/container.xml',
    `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`
  );

  zip.file(
    'OEBPS/styles.css',
    `body { font-family: Georgia, serif; line-height: 1.6; margin: 1.2em; color: #111827; }
h1, h2, h3 { font-family: system-ui, sans-serif; color: #0f172a; margin-top: 1.2em; }
p { margin: 0.6em 0; text-align: left; }`
  );

  const manifestItems: string[] = [];
  const spineItems: string[] = [];
  const navPoints: string[] = [];

  chapters.forEach((ch, idx) => {
    const fileId = `chap-${idx + 1}`;
    const fileName = `${fileId}.xhtml`;
    manifestItems.push(
      `<item id="${fileId}" href="${fileName}" media-type="application/xhtml+xml"/>`
    );
    spineItems.push(`<itemref idref="${fileId}"/>`);
    navPoints.push(
      `<navPoint id="np-${idx + 1}" playOrder="${idx + 1}">
        <navLabel><text>${escapeXml(ch.title)}</text></navLabel>
        <content src="${fileName}"/>
      </navPoint>`
    );

    const xhtml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head>
  <title>${escapeXml(ch.title)}</title>
  <link rel="stylesheet" type="text/css" href="styles.css"/>
</head>
<body>
  <h2>${escapeXml(ch.title)}</h2>
  ${ch.htmlBody}
</body>
</html>`;
    zip.file(`OEBPS/${fileName}`, xhtml);
  });

  zip.file(
    'OEBPS/toc.ncx',
    `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="${escapeXml(uid)}"/>
    <meta name="dtb:depth" content="1"/>
  </head>
  <docTitle><text>${escapeXml(title)}</text></docTitle>
  <navMap>
    ${navPoints.join('\n')}
  </navMap>
</ncx>`
  );

  zip.file(
    'OEBPS/content.opf',
    `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="2.0" unique-identifier="BookId">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:title>${escapeXml(title)}</dc:title>
    <dc:creator>${escapeXml(author)}</dc:creator>
    <dc:language>en</dc:language>
    <dc:identifier id="BookId">${escapeXml(uid)}</dc:identifier>
  </metadata>
  <manifest>
    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
    <item id="style" href="styles.css" media-type="text/css"/>
    ${manifestItems.join('\n    ')}
  </manifest>
  <spine toc="ncx">
    ${spineItems.join('\n    ')}
  </spine>
</package>`
  );

  return zip.generateAsync({ type: 'blob', mimeType: 'application/epub+zip' });
}

async function parseEpubToChapters(file: File): Promise<{
  title: string;
  chapters: { title: string; html: string; text: string }[];
}> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const containerFile = zip.file('META-INF/container.xml');
  let opfPath = '';

  if (containerFile) {
    const containerXml = await containerFile.async('string');
    const doc = new DOMParser().parseFromString(containerXml, 'application/xml');
    opfPath = doc.querySelector('rootfile')?.getAttribute('full-path') || '';
  }

  let title = stripFileExt(file.name);
  let chapterPaths: string[] = [];

  if (opfPath && zip.file(opfPath)) {
    const opfXml = await zip.file(opfPath)!.async('string');
    const opfDoc = new DOMParser().parseFromString(opfXml, 'application/xml');
    const dcTitle = opfDoc.querySelector('title')?.textContent?.trim();
    if (dcTitle) title = dcTitle;

    const baseDir = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/') + 1) : '';
    const manifest = new Map<string, { href: string; type: string }>();
    opfDoc.querySelectorAll('manifest > item').forEach((item) => {
      const id = item.getAttribute('id') || '';
      const href = item.getAttribute('href') || '';
      const type = item.getAttribute('media-type') || '';
      if (id && href) manifest.set(id, { href: decodeURIComponent(href), type });
    });

    opfDoc.querySelectorAll('spine > itemref').forEach((ref) => {
      const idref = ref.getAttribute('idref') || '';
      const entry = manifest.get(idref);
      if (entry && /html|xhtml|xml/i.test(entry.type || entry.href)) {
        chapterPaths.push(baseDir + entry.href);
      }
    });
  }

  if (chapterPaths.length === 0) {
    chapterPaths = Object.keys(zip.files)
      .filter((p) => /\.(xhtml|html|htm)$/i.test(p) && !p.toLowerCase().includes('toc'))
      .sort();
  }

  const chapters: { title: string; html: string; text: string }[] = [];
  for (let i = 0; i < chapterPaths.length; i++) {
    const entry = zip.file(chapterPaths[i]);
    if (!entry) continue;
    const raw = await entry.async('string');
    const sanitized = sanitizeHtml(raw);
    const tmpDoc = new DOMParser().parseFromString(sanitized, 'text/html');
    const text = (tmpDoc.body.textContent || '').trim();
    if (!text) continue;
    const heading = tmpDoc.querySelector('h1, h2, h3')?.textContent?.trim() || `Chapter ${chapters.length + 1}`;
    chapters.push({ title: heading, html: sanitized, text });
  }

  return { title, chapters };
}

export default function EbookConverter({ initialMode = 'ebook' }: EbookConverterProps) {
  const [mode, setMode] = useState<EbookMode>(initialMode);
  const [file, setFile] = useState<File | null>(null);
  const [targetFormat, setTargetFormat] = useState<EbookOutput>(
    initialMode === 'pdf2epub' ? 'epub' : initialMode === 'epub2pdf' ? 'pdf' : 'epub'
  );
  const [bookTitle, setBookTitle] = useState('');
  const [bookAuthor, setBookAuthor] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const [outputName, setOutputName] = useState('');
  const [previewHtml, setPreviewHtml] = useState('');
  const [chapterCount, setChapterCount] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const hiddenRenderRef = useRef<HTMLDivElement>(null);

  const acceptString =
    mode === 'pdf2epub'
      ? '.pdf,application/pdf'
      : mode === 'epub2pdf'
        ? '.epub,application/epub+zip'
        : '.epub,.pdf,.txt,.md,.markdown,.html,.htm';

  const selectMode = (next: EbookMode) => {
    setMode(next);
    setFile(null);
    setOutputUrl(null);
    setPreviewHtml('');
    setError(null);
    if (next === 'pdf2epub') setTargetFormat('epub');
    else if (next === 'epub2pdf') setTargetFormat('pdf');
  };

  const acceptFile = (incoming: File) => {
    const ext = getFileExt(incoming.name);
    if (mode === 'pdf2epub' && ext !== 'pdf') {
      setError('Please upload a PDF file.');
      return;
    }
    if (mode === 'epub2pdf' && ext !== 'epub') {
      setError('Please upload an EPUB ebook file.');
      return;
    }
    if (!['epub', 'pdf', 'txt', 'md', 'markdown', 'html', 'htm'].includes(ext)) {
      setError('Supported formats: EPUB, PDF, TXT, MD, HTML.');
      return;
    }
    if (outputUrl) URL.revokeObjectURL(outputUrl);
    setOutputUrl(null);
    setPreviewHtml('');
    setError(null);
    setFile(incoming);
    setBookTitle(stripFileExt(incoming.name));
  };

  const convert = async () => {
    if (!file) return;
    setIsProcessing(true);
    setError(null);
    if (outputUrl) URL.revokeObjectURL(outputUrl);
    setOutputUrl(null);

    try {
      const ext = getFileExt(file.name);
      const title = bookTitle.trim() || stripFileExt(file.name);
      const author = bookAuthor.trim() || 'Unknown Author';

      // Extract chapters from input file
      let chapters: { title: string; htmlBody: string; plainText: string }[] = [];

      if (ext === 'pdf') {
        const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const content = await page.getTextContent();
          const lines = content.items
            .filter((it): it is typeof it & { str: string } => 'str' in it)
            .map((it) => it.str)
            .join(' ')
            .replace(/\s+/g, ' ')
            .trim();
          if (lines) {
            chapters.push({
              title: `Page ${i}`,
              htmlBody: `<p>${escapeXml(lines)}</p>`,
              plainText: lines,
            });
          }
        }
      } else if (ext === 'epub') {
        const parsed = await parseEpubToChapters(file);
        chapters = parsed.chapters.map((c) => ({
          title: c.title,
          htmlBody: c.html,
          plainText: c.text,
        }));
      } else if (ext === 'md' || ext === 'markdown') {
        const raw = await file.text();
        const html = sanitizeHtml(marked.parse(raw, { async: false }) as string);
        chapters = [{ title, htmlBody: html, plainText: raw }];
      } else if (ext === 'html' || ext === 'htm') {
        const raw = await file.text();
        const html = sanitizeHtml(raw);
        const doc = new DOMParser().parseFromString(html, 'text/html');
        chapters = [{ title, htmlBody: html, plainText: (doc.body.textContent || '').trim() }];
      } else {
        const raw = await file.text();
        const paras = raw
          .split(/\n{2,}/)
          .map((p) => p.trim())
          .filter(Boolean);
        chapters = [
          {
            title,
            htmlBody: paras.map((p) => `<p>${escapeXml(p).replace(/\n/g, '<br/>')}</p>`).join('\n'),
            plainText: raw,
          },
        ];
      }

      if (chapters.length === 0) {
        throw new Error('No readable text content was found in this file.');
      }

      setChapterCount(chapters.length);
      const combinedHtml = chapters
        .map(
          (ch) =>
            `<article style="margin-bottom:24px;page-break-after:auto;"><h2 style="font-size:18px;font-weight:700;margin-bottom:10px;color:#0f172a;">${escapeXml(ch.title)}</h2>${ch.htmlBody}</article>`
        )
        .join('\n');
      setPreviewHtml(combinedHtml);

      const safeBase = stripFileExt(file.name);

      if (targetFormat === 'epub') {
        const blob = await buildEpubBlob(title, author, chapters);
        setOutputUrl(URL.createObjectURL(blob));
        setOutputName(`${safeBase}.epub`);
      } else if (targetFormat === 'txt') {
        const txt = chapters.map((c) => `${c.title}\n\n${c.plainText}`).join('\n\n---\n\n');
        const blob = new Blob([txt], { type: 'text/plain;charset=utf-8' });
        setOutputUrl(URL.createObjectURL(blob));
        setOutputName(`${safeBase}.txt`);
      } else if (targetFormat === 'html') {
        const fullHtml = `<!doctype html><html lang="en"><head><meta charset="utf-8"/><title>${escapeXml(title)}</title><style>body{max-width:740px;margin:40px auto;padding:0 20px;font-family:Georgia,serif;line-height:1.7;color:#111827}</style></head><body><h1>${escapeXml(title)}</h1>${combinedHtml}</body></html>`;
        const blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
        setOutputUrl(URL.createObjectURL(blob));
        setOutputName(`${safeBase}.html`);
      } else {
        // Export to PDF using html2pdf
        await new Promise((r) => setTimeout(r, 80));
        const target = hiddenRenderRef.current;
        if (!target) throw new Error('PDF preview container unavailable.');
        const worker = html2pdf()
          .set({
            margin: 14,
            filename: `${safeBase}.pdf`,
            image: { type: 'jpeg' as const, quality: 0.96 },
            html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
            jsPDF: { unit: 'mm' as const, format: 'a4' as const, orientation: 'portrait' as const },
          })
          .from(target);
        const pdfBlob: Blob = await worker.outputPdf('blob');
        setOutputUrl(URL.createObjectURL(pdfBlob));
        setOutputName(`${safeBase}.pdf`);
      }
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Conversion failed.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Mode Switcher */}
      <div className="bg-white rounded-2xl border border-neutral-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
            <BookOpen size={20} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-neutral-900">
              {mode === 'pdf2epub'
                ? 'PDF to EPUB Converter'
                : mode === 'epub2pdf'
                  ? 'EPUB to PDF Converter'
                  : 'Ebook Converter'}
            </h2>
            <p className="text-xs text-neutral-500">
              Convert ebooks and documents between EPUB, PDF, HTML, Markdown, and TXT
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 bg-neutral-100 rounded-xl">
          {[
            { id: 'ebook' as const, label: 'All Ebooks' },
            { id: 'pdf2epub' as const, label: 'PDF → EPUB' },
            { id: 'epub2pdf' as const, label: 'EPUB → PDF' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => selectMode(m.id)}
              className={cn(
                'px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap',
                mode === m.id ? 'bg-purple-600 text-white' : 'text-neutral-600 hover:text-neutral-900'
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-5">
          <section className="bg-white p-6 rounded-2xl border border-neutral-200 space-y-4">
            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (e.dataTransfer.files?.[0]) acceptFile(e.dataTransfer.files[0]);
              }}
              className="border-2 border-dashed border-neutral-300 hover:border-purple-400 rounded-xl p-7 text-center cursor-pointer bg-neutral-50 transition-colors"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept={acceptString}
                className="hidden"
                onChange={(e) => e.target.files?.[0] && acceptFile(e.target.files[0])}
              />
              {file ? (
                <div className="space-y-2">
                  <FileText size={28} className="mx-auto text-purple-600" />
                  <p className="text-sm font-semibold text-neutral-900 truncate">{file.name}</p>
                  <p className="text-xs text-neutral-500">{formatBytes(file.size)}</p>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFile(null);
                      setOutputUrl(null);
                      setPreviewHtml('');
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-red-600"
                  >
                    <Trash2 size={13} />
                    Remove
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <UploadCloud size={28} className="mx-auto text-neutral-400" />
                  <p className="text-sm font-semibold text-neutral-800">
                    {mode === 'pdf2epub'
                      ? 'Upload a PDF file'
                      : mode === 'epub2pdf'
                        ? 'Upload an EPUB ebook'
                        : 'Upload EPUB, PDF, TXT, MD, or HTML'}
                  </p>
                  <p className="text-xs text-neutral-500">Converts directly in your browser</p>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label>
                <span className="block text-xs font-semibold text-neutral-700 mb-1">Book Title</span>
                <input
                  type="text"
                  value={bookTitle}
                  onChange={(e) => setBookTitle(e.target.value)}
                  placeholder="Optional title"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300 focus:outline-none focus:border-purple-500"
                />
              </label>
              <label>
                <span className="block text-xs font-semibold text-neutral-700 mb-1">Author</span>
                <input
                  type="text"
                  value={bookAuthor}
                  onChange={(e) => setBookAuthor(e.target.value)}
                  placeholder="Optional author"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-neutral-300 focus:outline-none focus:border-purple-500"
                />
              </label>
            </div>

            <div>
              <span className="block text-xs font-semibold text-neutral-700 mb-1.5">Convert To</span>
              <div className="grid grid-cols-4 gap-2">
                {(['epub', 'pdf', 'txt', 'html'] as EbookOutput[]).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setTargetFormat(fmt)}
                    className={cn(
                      'py-2 rounded-lg text-xs font-bold uppercase border transition-colors',
                      targetFormat === fmt
                        ? 'bg-purple-600 text-white border-purple-600'
                        : 'bg-neutral-50 text-neutral-700 border-neutral-200 hover:bg-neutral-100'
                    )}
                  >
                    .{fmt}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
                <Info size={15} className="shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="button"
              onClick={convert}
              disabled={!file || isProcessing}
              className="w-full py-3 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:bg-neutral-300 disabled:text-neutral-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              {isProcessing ? (
                <>
                  <Loader2 size={17} className="animate-spin" />
                  Converting...
                </>
              ) : (
                <>
                  <span>Convert to {targetFormat.toUpperCase()}</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>

            {outputUrl && (
              <a
                href={outputUrl}
                download={outputName}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Download size={17} />
                Download {outputName}
              </a>
            )}
          </section>
        </div>

        <div className="lg:col-span-7">
          <section className="bg-white p-6 rounded-2xl border border-neutral-200 min-h-[460px] flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-neutral-900">Content Preview</h3>
              {chapterCount > 0 && (
                <span className="text-xs text-neutral-500 font-medium tabular-nums">
                  {chapterCount} {chapterCount === 1 ? 'section' : 'sections'} extracted
                </span>
              )}
            </div>

            {previewHtml ? (
              <div className="flex-1 overflow-y-auto max-h-[540px] p-5 rounded-xl border border-neutral-200 bg-neutral-50/50 text-sm text-neutral-800 leading-relaxed">
                <div
                  ref={hiddenRenderRef}
                  className="bg-white p-6 rounded-lg space-y-4"
                  dangerouslySetInnerHTML={{ __html: previewHtml }}
                />
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-10 bg-neutral-50 rounded-xl border border-dashed border-neutral-200">
                <BookOpen size={36} className="text-neutral-300 mb-3" />
                <p className="text-sm font-semibold text-neutral-700">Ready to convert ebooks</p>
                <p className="text-xs text-neutral-500 mt-1 max-w-sm">
                  Upload a PDF to create a standards-compliant EPUB, or upload an EPUB to export as PDF, HTML, or plain text.
                </p>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

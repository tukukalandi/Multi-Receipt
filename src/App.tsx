/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  FileText,
  Grid,
  FileType,
  Layers,
  Scissors,
  FileCode,
  FileCode2,
  Image as ImageIcon,
  FileSpreadsheet,
  Table as TableIcon,
  Menu,
  X,
  Search,
  ArrowRight,
  ArrowLeft,
  FileImage,
  Receipt,
  LayoutGrid,
  BookOpen,
  Files,
  PenTool,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { cn } from './lib/utils';
import MultiReceipt from './components/MultiReceipt';
import ACG17Receipt from './components/ACG17Receipt';
import PdfToWord from './components/PdfToWord';
import PdfMerger from './components/PdfMerger';
import PdfSplitter from './components/PdfSplitter';
import WordToPdf from './components/WordToPdf';
import ImageConverter from './components/ImageConverter';
import WordToExcel from './components/WordToExcel';
import ExcelToWord from './components/ExcelToWord';
import ImageToPdf from './components/ImageToPdf';
import PdfToJpg from './components/PdfToJpg';
import PdfToMarkdown from './components/PdfToMarkdown';
import MarkdownToPdf from './components/MarkdownToPdf';
import EbookConverter from './components/EbookConverter';
import UniversalConverter from './components/UniversalConverter';

export type Tab =
  | 'home'
  // Image (matches uploaded file order)
  | 'imgconvert'
  | 'webp2png'
  | 'jfif2png'
  | 'png2svg'
  | 'heic2jpg'
  | 'heic2png'
  | 'webp2jpg'
  | 'svgconvert'
  // PDF & Documents (matches uploaded file order)
  | 'pdfconverter'
  | 'docconverter'
  | 'ebookconverter'
  | 'pdf2word'
  | 'pdf2jpg'
  | 'pdf2epub'
  | 'epub2pdf'
  | 'heic2pdf'
  | 'word2pdf'
  | 'jpg2pdf'
  | 'pdf2md'
  | 'md2pdf'
  // Postal & Office Tools
  | 'receipts'
  | 'acg17'
  | 'png2pdf'
  | 'img2pdf'
  | 'pdfmerge'
  | 'pdfsplit'
  | 'word2excel'
  | 'excel2word';

type ToolCategory = 'Image' | 'PDF & Documents' | 'Postal & Office Tools';

interface ToolCardItem {
  id: Exclude<Tab, 'home'>;
  title: string;
  description: string;
  formatLabel: string;
  category: ToolCategory;
  icon: React.ReactNode;
  cardClass: string;
  iconWrapClass: string;
  titleClass: string;
  dividerClass: string;
  accentClass: string;
  arrowClass: string;
  ringClass: string;
  keywords: string;
}

const CATEGORIES: { id: ToolCategory; icon: React.ReactNode }[] = [
  { id: 'Image', icon: <ImageIcon size={19} strokeWidth={2} /> },
  { id: 'PDF & Documents', icon: <FileText size={19} strokeWidth={2} /> },
  { id: 'Postal & Office Tools', icon: <Grid size={19} strokeWidth={2} /> },
];

// All 28 tools as distinct colourful cards, preserving the exact names & order from the uploaded file
const ALL_TOOLS: ToolCardItem[] = [
  // Image (8)
  {
    id: 'imgconvert',
    title: 'Image Converter',
    description: 'Convert between PNG, JPG, JPEG, WEBP, JFIF, HEIC, and SVG with quality & background controls.',
    formatLabel: 'All Image Formats',
    category: 'Image',
    icon: <ImageIcon size={22} />,
    cardClass: 'bg-violet-50 border-violet-200 hover:bg-violet-100/80 hover:border-violet-400',
    iconWrapClass: 'bg-violet-600 text-white shadow-xs',
    titleClass: 'text-violet-950',
    dividerClass: 'border-violet-200/70',
    accentClass: 'text-violet-700',
    arrowClass: 'text-violet-400 group-hover:text-violet-700',
    ringClass: 'focus-visible:ring-violet-500',
    keywords: 'png jpg jpeg webp jfif heic svg image convert',
  },
  {
    id: 'webp2png',
    title: 'WEBP to PNG',
    description: 'Convert WEBP web images to lossless PNG files while preserving transparent backgrounds.',
    formatLabel: 'WEBP → PNG',
    category: 'Image',
    icon: <FileImage size={22} />,
    cardClass: 'bg-purple-50 border-purple-200 hover:bg-purple-100/80 hover:border-purple-400',
    iconWrapClass: 'bg-purple-600 text-white shadow-xs',
    titleClass: 'text-purple-950',
    dividerClass: 'border-purple-200/70',
    accentClass: 'text-purple-700',
    arrowClass: 'text-purple-400 group-hover:text-purple-700',
    ringClass: 'focus-visible:ring-purple-500',
    keywords: 'webp png image transparent',
  },
  {
    id: 'jfif2png',
    title: 'JFIF to PNG',
    description: 'Turn browser-saved .jfif image files into clean, widely compatible PNG images.',
    formatLabel: 'JFIF → PNG',
    category: 'Image',
    icon: <ImageIcon size={22} />,
    cardClass: 'bg-cyan-50 border-cyan-200 hover:bg-cyan-100/80 hover:border-cyan-400',
    iconWrapClass: 'bg-cyan-600 text-white shadow-xs',
    titleClass: 'text-cyan-950',
    dividerClass: 'border-cyan-200/70',
    accentClass: 'text-cyan-700',
    arrowClass: 'text-cyan-400 group-hover:text-cyan-700',
    ringClass: 'focus-visible:ring-cyan-500',
    keywords: 'jfif png image',
  },
  {
    id: 'png2svg',
    title: 'PNG to SVG',
    description: 'Convert PNG images to scalable SVG — choose full-color embed or black-and-white vector trace.',
    formatLabel: 'PNG → SVG',
    category: 'Image',
    icon: <PenTool size={22} />,
    cardClass: 'bg-teal-50 border-teal-200 hover:bg-teal-100/80 hover:border-teal-400',
    iconWrapClass: 'bg-teal-600 text-white shadow-xs',
    titleClass: 'text-teal-950',
    dividerClass: 'border-teal-200/70',
    accentClass: 'text-teal-700',
    arrowClass: 'text-teal-400 group-hover:text-teal-700',
    ringClass: 'focus-visible:ring-teal-500',
    keywords: 'png svg vector trace logo',
  },
  {
    id: 'heic2jpg',
    title: 'HEIC to JPG',
    description: 'Convert iPhone/iPad HEIC and HEIF photos into standard JPG images privately.',
    formatLabel: 'HEIC → JPG',
    category: 'Image',
    icon: <Smartphone size={22} />,
    cardClass: 'bg-sky-50 border-sky-200 hover:bg-sky-100/80 hover:border-sky-400',
    iconWrapClass: 'bg-sky-500 text-white shadow-xs',
    titleClass: 'text-sky-950',
    dividerClass: 'border-sky-200/70',
    accentClass: 'text-sky-700',
    arrowClass: 'text-sky-400 group-hover:text-sky-700',
    ringClass: 'focus-visible:ring-sky-500',
    keywords: 'heic heif jpg jpeg iphone apple photo',
  },
  {
    id: 'heic2png',
    title: 'HEIC to PNG',
    description: 'Decode Apple HEIC & HEIF photos into lossless high-resolution PNG files.',
    formatLabel: 'HEIC → PNG',
    category: 'Image',
    icon: <Smartphone size={22} />,
    cardClass: 'bg-blue-50 border-blue-200 hover:bg-blue-100/80 hover:border-blue-400',
    iconWrapClass: 'bg-blue-500 text-white shadow-xs',
    titleClass: 'text-blue-950',
    dividerClass: 'border-blue-200/70',
    accentClass: 'text-blue-700',
    arrowClass: 'text-blue-400 group-hover:text-blue-700',
    ringClass: 'focus-visible:ring-blue-500',
    keywords: 'heic heif png iphone apple photo',
  },
  {
    id: 'webp2jpg',
    title: 'WEBP to JPG',
    description: 'Convert WEBP pictures into universal JPG photos with adjustable quality.',
    formatLabel: 'WEBP → JPG',
    category: 'Image',
    icon: <FileImage size={22} />,
    cardClass: 'bg-indigo-50 border-indigo-200 hover:bg-indigo-100/80 hover:border-indigo-400',
    iconWrapClass: 'bg-indigo-500 text-white shadow-xs',
    titleClass: 'text-indigo-950',
    dividerClass: 'border-indigo-200/70',
    accentClass: 'text-indigo-700',
    arrowClass: 'text-indigo-400 group-hover:text-indigo-700',
    ringClass: 'focus-visible:ring-indigo-500',
    keywords: 'webp jpg jpeg image',
  },
  {
    id: 'svgconvert',
    title: 'SVG Converter',
    description: 'Rasterize SVG vectors to high-res PNG, JPG, or WEBP — or wrap images into SVG.',
    formatLabel: 'SVG ⇄ PNG / JPG / WEBP',
    category: 'Image',
    icon: <Sparkles size={22} />,
    cardClass: 'bg-emerald-50 border-emerald-200 hover:bg-emerald-100/80 hover:border-emerald-400',
    iconWrapClass: 'bg-emerald-500 text-white shadow-xs',
    titleClass: 'text-emerald-950',
    dividerClass: 'border-emerald-200/70',
    accentClass: 'text-emerald-800',
    arrowClass: 'text-emerald-400 group-hover:text-emerald-700',
    ringClass: 'focus-visible:ring-emerald-500',
    keywords: 'svg png jpg webp vector rasterize',
  },

  // PDF & Documents (12)
  {
    id: 'pdfconverter',
    title: 'PDF Converter',
    description: 'All-in-one PDF hub: convert PDF to Word, JPG, PNG, Markdown, or Text — or files into PDF.',
    formatLabel: 'Multi-Format ↔ PDF',
    category: 'PDF & Documents',
    icon: <Layers size={22} />,
    cardClass: 'bg-red-50 border-red-300/80 hover:bg-red-100/80 hover:border-red-500',
    iconWrapClass: 'bg-red-700 text-white shadow-xs',
    titleClass: 'text-red-950',
    dividerClass: 'border-red-200',
    accentClass: 'text-red-800',
    arrowClass: 'text-red-400 group-hover:text-red-700',
    ringClass: 'focus-visible:ring-red-600',
    keywords: 'pdf converter all in one word jpg png markdown txt',
  },
  {
    id: 'docconverter',
    title: 'Document Converter',
    description: 'Convert between Word (.docx), PDF, HTML, Markdown (.md), and plain Text (.txt).',
    formatLabel: 'DOCX ⇄ PDF ⇄ HTML ⇄ TXT',
    category: 'PDF & Documents',
    icon: <Files size={22} />,
    cardClass: 'bg-cyan-50 border-cyan-300/80 hover:bg-cyan-100/80 hover:border-cyan-500',
    iconWrapClass: 'bg-cyan-700 text-white shadow-xs',
    titleClass: 'text-cyan-950',
    dividerClass: 'border-cyan-200',
    accentClass: 'text-cyan-800',
    arrowClass: 'text-cyan-500 group-hover:text-cyan-800',
    ringClass: 'focus-visible:ring-cyan-600',
    keywords: 'document docx pdf html markdown txt',
  },
  {
    id: 'ebookconverter',
    title: 'Ebook Converter',
    description: 'Convert ebooks and reading files between EPUB, PDF, HTML, Markdown, and TXT.',
    formatLabel: 'EPUB ⇄ PDF ⇄ HTML ⇄ TXT',
    category: 'PDF & Documents',
    icon: <BookOpen size={22} />,
    cardClass: 'bg-purple-50 border-purple-300/80 hover:bg-purple-100/80 hover:border-purple-500',
    iconWrapClass: 'bg-purple-700 text-white shadow-xs',
    titleClass: 'text-purple-950',
    dividerClass: 'border-purple-200',
    accentClass: 'text-purple-800',
    arrowClass: 'text-purple-400 group-hover:text-purple-800',
    ringClass: 'focus-visible:ring-purple-600',
    keywords: 'ebook epub pdf html txt markdown book',
  },
  {
    id: 'pdf2word',
    title: 'PDF to Word',
    description: 'Extract text from PDF documents and convert them into editable Word (.docx) files.',
    formatLabel: 'PDF → DOCX',
    category: 'PDF & Documents',
    icon: <FileType size={22} />,
    cardClass: 'bg-blue-50 border-blue-300/80 hover:bg-blue-100/80 hover:border-blue-500',
    iconWrapClass: 'bg-blue-700 text-white shadow-xs',
    titleClass: 'text-blue-950',
    dividerClass: 'border-blue-200',
    accentClass: 'text-blue-800',
    arrowClass: 'text-blue-400 group-hover:text-blue-700',
    ringClass: 'focus-visible:ring-blue-600',
    keywords: 'pdf word docx document',
  },
  {
    id: 'pdf2jpg',
    title: 'PDF to JPG',
    description: 'Render every PDF page as crisp JPG or PNG images with single or ZIP download.',
    formatLabel: 'PDF → JPG / PNG',
    category: 'PDF & Documents',
    icon: <FileImage size={22} />,
    cardClass: 'bg-yellow-50 border-yellow-300/80 hover:bg-yellow-100/80 hover:border-yellow-500',
    iconWrapClass: 'bg-yellow-500 text-white shadow-xs',
    titleClass: 'text-yellow-950',
    dividerClass: 'border-yellow-300/70',
    accentClass: 'text-yellow-800',
    arrowClass: 'text-yellow-500 group-hover:text-yellow-800',
    ringClass: 'focus-visible:ring-yellow-500',
    keywords: 'pdf jpg jpeg png image pages zip',
  },
  {
    id: 'pdf2epub',
    title: 'PDF to EPUB',
    description: 'Turn PDF documents into standards-compliant EPUB ebooks with title and author.',
    formatLabel: 'PDF → EPUB',
    category: 'PDF & Documents',
    icon: <BookOpen size={22} />,
    cardClass: 'bg-fuchsia-50 border-fuchsia-300/80 hover:bg-fuchsia-100/80 hover:border-fuchsia-500',
    iconWrapClass: 'bg-fuchsia-700 text-white shadow-xs',
    titleClass: 'text-fuchsia-950',
    dividerClass: 'border-fuchsia-200',
    accentClass: 'text-fuchsia-800',
    arrowClass: 'text-fuchsia-400 group-hover:text-fuchsia-800',
    ringClass: 'focus-visible:ring-fuchsia-600',
    keywords: 'pdf epub ebook book',
  },
  {
    id: 'epub2pdf',
    title: 'EPUB to PDF',
    description: 'Extract chapters from EPUB ebooks and export them as a formatted A4 PDF book.',
    formatLabel: 'EPUB → PDF',
    category: 'PDF & Documents',
    icon: <BookOpen size={22} />,
    cardClass: 'bg-rose-50 border-rose-300/80 hover:bg-rose-100/80 hover:border-rose-500',
    iconWrapClass: 'bg-rose-600 text-white shadow-xs',
    titleClass: 'text-rose-950',
    dividerClass: 'border-rose-200',
    accentClass: 'text-rose-800',
    arrowClass: 'text-rose-400 group-hover:text-rose-800',
    ringClass: 'focus-visible:ring-rose-600',
    keywords: 'epub pdf ebook book',
  },
  {
    id: 'heic2pdf',
    title: 'HEIC to PDF',
    description: 'Convert Apple iPhone/iPad HEIC and HEIF photos directly into clean PDF documents.',
    formatLabel: 'HEIC / HEIF → PDF',
    category: 'PDF & Documents',
    icon: <Smartphone size={22} />,
    cardClass: 'bg-pink-50 border-pink-200 hover:bg-pink-100/80 hover:border-pink-400',
    iconWrapClass: 'bg-pink-600 text-white shadow-xs',
    titleClass: 'text-pink-950',
    dividerClass: 'border-pink-200/70',
    accentClass: 'text-pink-700',
    arrowClass: 'text-pink-400 group-hover:text-pink-700',
    ringClass: 'focus-visible:ring-pink-500',
    keywords: 'heic heif pdf iphone apple photo',
  },
  {
    id: 'word2pdf',
    title: 'DOCX to PDF',
    description: 'Convert Microsoft Word (.docx) documents into clean, print-ready PDF files.',
    formatLabel: 'DOCX → PDF',
    category: 'PDF & Documents',
    icon: <FileCode size={22} />,
    cardClass: 'bg-indigo-50 border-indigo-300/80 hover:bg-indigo-100/80 hover:border-indigo-500',
    iconWrapClass: 'bg-indigo-700 text-white shadow-xs',
    titleClass: 'text-indigo-950',
    dividerClass: 'border-indigo-200',
    accentClass: 'text-indigo-800',
    arrowClass: 'text-indigo-400 group-hover:text-indigo-700',
    ringClass: 'focus-visible:ring-indigo-600',
    keywords: 'docx word pdf document',
  },
  {
    id: 'jpg2pdf',
    title: 'JPG to PDF',
    description: 'Convert JPG, JPEG, and JFIF photos or scanned documents into multi-page PDF files.',
    formatLabel: 'JPG / JPEG → PDF',
    category: 'PDF & Documents',
    icon: <FileImage size={22} />,
    cardClass: 'bg-red-50 border-red-200 hover:bg-red-100/80 hover:border-red-400',
    iconWrapClass: 'bg-red-600 text-white shadow-xs',
    titleClass: 'text-red-950',
    dividerClass: 'border-red-200/70',
    accentClass: 'text-red-700',
    arrowClass: 'text-red-400 group-hover:text-red-700',
    ringClass: 'focus-visible:ring-red-500',
    keywords: 'jpg jpeg jfif pdf image',
  },
  {
    id: 'pdf2md',
    title: 'PDF to Markdown',
    description: 'Extract text from PDFs into clean Markdown (.md) with headings, lists, and preview.',
    formatLabel: 'PDF → .MD',
    category: 'PDF & Documents',
    icon: <FileCode2 size={22} />,
    cardClass: 'bg-slate-100 border-slate-300 hover:bg-slate-200/70 hover:border-slate-500',
    iconWrapClass: 'bg-slate-700 text-white shadow-xs',
    titleClass: 'text-slate-900',
    dividerClass: 'border-slate-300/70',
    accentClass: 'text-slate-700',
    arrowClass: 'text-slate-400 group-hover:text-slate-800',
    ringClass: 'focus-visible:ring-slate-600',
    keywords: 'pdf markdown md text',
  },
  {
    id: 'md2pdf',
    title: 'Markdown to PDF',
    description: 'Edit or upload Markdown (.md) with live styled preview and export to A4 PDF.',
    formatLabel: '.MD → PDF',
    category: 'PDF & Documents',
    icon: <FileCode2 size={22} />,
    cardClass: 'bg-emerald-50 border-emerald-300/80 hover:bg-emerald-100/80 hover:border-emerald-500',
    iconWrapClass: 'bg-emerald-700 text-white shadow-xs',
    titleClass: 'text-emerald-950',
    dividerClass: 'border-emerald-200',
    accentClass: 'text-emerald-800',
    arrowClass: 'text-emerald-500 group-hover:text-emerald-800',
    ringClass: 'focus-visible:ring-emerald-600',
    keywords: 'markdown md pdf document editor',
  },

  // Postal & Office Tools (8)
  {
    id: 'receipts',
    title: 'Multi-Receipt Printer',
    description: 'Stack 4 or 6 full India Post receipts cleanly on A4 with auto-trim & direct Print Now.',
    formatLabel: 'PDF · Stack 4 / 6 / 2×2',
    category: 'Postal & Office Tools',
    icon: <Grid size={22} />,
    cardClass: 'bg-amber-50 border-amber-200 hover:bg-amber-100/80 hover:border-amber-400',
    iconWrapClass: 'bg-amber-500 text-white shadow-xs',
    titleClass: 'text-amber-950',
    dividerClass: 'border-amber-200/70',
    accentClass: 'text-amber-800',
    arrowClass: 'text-amber-400 group-hover:text-amber-700',
    ringClass: 'focus-visible:ring-amber-500',
    keywords: 'multi receipt printer a4 stack 4 stack 6 postal',
  },
  {
    id: 'acg17',
    title: 'ACG-17 Receipt',
    description: 'Fill in Department of Posts A.C.G.-17 receipt details with live A4 preview and PDF export.',
    formatLabel: 'Form · A4 PDF',
    category: 'Postal & Office Tools',
    icon: <Receipt size={22} />,
    cardClass: 'bg-orange-50 border-orange-200 hover:bg-orange-100/80 hover:border-orange-400',
    iconWrapClass: 'bg-orange-500 text-white shadow-xs',
    titleClass: 'text-orange-950',
    dividerClass: 'border-orange-200/70',
    accentClass: 'text-orange-800',
    arrowClass: 'text-orange-400 group-hover:text-orange-700',
    ringClass: 'focus-visible:ring-orange-500',
    keywords: 'acg17 acg-17 receipt department of posts form',
  },
  {
    id: 'png2pdf',
    title: 'PNG to PDF',
    description: 'Turn PNG graphics, digital forms, and screenshots into high-resolution A4 PDFs.',
    formatLabel: 'PNG → PDF',
    category: 'Postal & Office Tools',
    icon: <FileImage size={22} />,
    cardClass: 'bg-rose-50 border-rose-200 hover:bg-rose-100/80 hover:border-rose-400',
    iconWrapClass: 'bg-rose-500 text-white shadow-xs',
    titleClass: 'text-rose-950',
    dividerClass: 'border-rose-200/70',
    accentClass: 'text-rose-700',
    arrowClass: 'text-rose-400 group-hover:text-rose-700',
    ringClass: 'focus-visible:ring-rose-500',
    keywords: 'png pdf image',
  },
  {
    id: 'img2pdf',
    title: 'All Images to PDF',
    description: 'Combine mixed JPG, PNG, WEBP, JFIF, HEIC, and SVG images into one sorted PDF.',
    formatLabel: 'Mixed Images → PDF',
    category: 'Postal & Office Tools',
    icon: <ImageIcon size={22} />,
    cardClass: 'bg-fuchsia-50 border-fuchsia-200 hover:bg-fuchsia-100/80 hover:border-fuchsia-400',
    iconWrapClass: 'bg-fuchsia-600 text-white shadow-xs',
    titleClass: 'text-fuchsia-950',
    dividerClass: 'border-fuchsia-200/70',
    accentClass: 'text-fuchsia-700',
    arrowClass: 'text-fuchsia-400 group-hover:text-fuchsia-700',
    ringClass: 'focus-visible:ring-fuchsia-500',
    keywords: 'all images pdf jpg png webp jfif heic',
  },
  {
    id: 'pdfmerge',
    title: 'PDF Merger',
    description: 'Combine multiple separate PDF files into a single organized document.',
    formatLabel: 'Multi PDF → PDF',
    category: 'Postal & Office Tools',
    icon: <Layers size={22} />,
    cardClass: 'bg-sky-50 border-sky-300/80 hover:bg-sky-100/80 hover:border-sky-500',
    iconWrapClass: 'bg-sky-700 text-white shadow-xs',
    titleClass: 'text-sky-950',
    dividerClass: 'border-sky-200',
    accentClass: 'text-sky-800',
    arrowClass: 'text-sky-400 group-hover:text-sky-700',
    ringClass: 'focus-visible:ring-sky-600',
    keywords: 'pdf merge combine join',
  },
  {
    id: 'pdfsplit',
    title: 'PDF Splitter',
    description: 'Extract specific pages or custom page ranges (such as 1–3, 5) from PDFs.',
    formatLabel: 'PDF → Selected Pages',
    category: 'Postal & Office Tools',
    icon: <Scissors size={22} />,
    cardClass: 'bg-teal-50 border-teal-300/80 hover:bg-teal-100/80 hover:border-teal-500',
    iconWrapClass: 'bg-teal-700 text-white shadow-xs',
    titleClass: 'text-teal-950',
    dividerClass: 'border-teal-200',
    accentClass: 'text-teal-800',
    arrowClass: 'text-teal-400 group-hover:text-teal-700',
    ringClass: 'focus-visible:ring-teal-600',
    keywords: 'pdf split extract pages',
  },
  {
    id: 'word2excel',
    title: 'Word to Excel',
    description: 'Extract tables, registers, and lists from Word files into Excel spreadsheets.',
    formatLabel: 'DOCX → XLSX',
    category: 'Postal & Office Tools',
    icon: <FileSpreadsheet size={22} />,
    cardClass: 'bg-green-50 border-green-300/80 hover:bg-green-100/80 hover:border-green-500',
    iconWrapClass: 'bg-green-600 text-white shadow-xs',
    titleClass: 'text-green-950',
    dividerClass: 'border-green-200',
    accentClass: 'text-green-800',
    arrowClass: 'text-green-500 group-hover:text-green-800',
    ringClass: 'focus-visible:ring-green-600',
    keywords: 'word docx excel xlsx table spreadsheet',
  },
  {
    id: 'excel2word',
    title: 'Excel to Word',
    description: 'Convert Excel worksheets into neatly styled, printable Word tables.',
    formatLabel: 'XLSX / XLS → DOCX',
    category: 'Postal & Office Tools',
    icon: <TableIcon size={22} />,
    cardClass: 'bg-lime-50 border-lime-300/80 hover:bg-lime-100/80 hover:border-lime-500',
    iconWrapClass: 'bg-lime-600 text-white shadow-xs',
    titleClass: 'text-lime-950',
    dividerClass: 'border-lime-300/70',
    accentClass: 'text-lime-800',
    arrowClass: 'text-lime-500 group-hover:text-lime-800',
    ringClass: 'focus-visible:ring-lime-600',
    keywords: 'excel xlsx xls word docx table',
  },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('home');
  const [selectedCategory, setSelectedCategory] = useState<'All' | ToolCategory>('All');
  const [homeSearch, setHomeSearch] = useState<string>('');
  const [isMenuOpen, setIsMenuOpen] = useState<boolean>(false);
  const [menuSearch, setMenuSearch] = useState<string>('');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const openTool = (id: Tab) => {
    setActiveTab(id);
    setIsMenuOpen(false);
    setMenuSearch('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const homeFilteredTools = useMemo(() => {
    const q = homeSearch.trim().toLowerCase();
    return ALL_TOOLS.filter((tool) => {
      const matchesCat = selectedCategory === 'All' || tool.category === selectedCategory;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        tool.title.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        tool.category.toLowerCase().includes(q) ||
        tool.formatLabel.toLowerCase().includes(q) ||
        tool.keywords.toLowerCase().includes(q)
      );
    });
  }, [homeSearch, selectedCategory]);

  const menuFilteredTools = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    if (!q) return ALL_TOOLS;
    return ALL_TOOLS.filter(
      (tool) =>
        tool.title.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        tool.category.toLowerCase().includes(q) ||
        tool.formatLabel.toLowerCase().includes(q) ||
        tool.keywords.toLowerCase().includes(q)
    );
  }, [menuSearch]);

  const activeTool = activeTab === 'home' ? undefined : ALL_TOOLS.find((t) => t.id === activeTab);
  const showGroupedOnHome = selectedCategory === 'All' && !homeSearch.trim();

  const renderToolCard = (tool: ToolCardItem) => (
    <button
      key={tool.id}
      type="button"
      onClick={() => openTool(tool.id)}
      className={cn(
        'group border rounded-2xl p-5 text-left flex flex-col h-full transition-all duration-150 hover:shadow-md hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
        tool.cardClass,
        tool.ringClass
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div
          className={cn(
            'w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105',
            tool.iconWrapClass
          )}
        >
          {tool.icon}
        </div>
        <ArrowRight
          size={18}
          className={cn(
            'transition-all duration-150 group-hover:translate-x-0.5 mt-1 shrink-0',
            tool.arrowClass
          )}
        />
      </div>

      <h3 className={cn('text-base font-bold mt-4', tool.titleClass)}>{tool.title}</h3>
      <p className="text-sm text-neutral-700 leading-relaxed mt-1.5 flex-1">{tool.description}</p>

      <div
        className={cn(
          'mt-4 pt-3 border-t flex items-center justify-between gap-2 text-xs',
          tool.dividerClass
        )}
      >
        <span className="text-neutral-700 font-medium truncate">{tool.formatLabel}</span>
        <span
          className={cn(
            'font-semibold whitespace-nowrap shrink-0 group-hover:underline underline-offset-2',
            tool.accentClass
          )}
        >
          Open
        </span>
      </div>
    </button>
  );

  return (
    <div className="min-h-screen bg-neutral-50 flex flex-col font-sans text-neutral-900">
      {/* Top Brand Banner */}
      <header className="bg-red-600 border-b border-red-700 py-5 px-4 sm:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => openTool('home')}
            className="flex items-center text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-300 rounded-xl"
          >
            <div className="w-10 h-10 bg-yellow-400 text-red-700 rounded-xl flex items-center justify-center mr-3.5 shrink-0">
              <FileText size={22} />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white leading-tight">
                Post Office Document &amp; Image Tools
              </h1>
              <p className="text-xs sm:text-sm text-red-100 font-medium mt-0.5">
                Image, PDF, Documents, Ebooks, Receipts &amp; Office Converters
              </p>
            </div>
          </button>

          <p className="text-xs sm:text-sm text-red-50 font-medium bg-red-700/50 px-3 py-1.5 rounded-lg border border-red-500/40 whitespace-nowrap">
            Prepared by Kalandi Charan Sahoo, PA, Dhenkanal RS SO
          </p>
        </div>
      </header>

      {/* Sticky Navigation Bar */}
      <nav className="bg-white border-b border-neutral-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setIsMenuOpen(true)}
              aria-label="Open all converters menu"
              className="py-2 px-3 rounded-lg font-semibold text-xs sm:text-sm flex items-center gap-2 text-neutral-800 bg-neutral-100 hover:bg-neutral-200 transition-colors whitespace-nowrap shrink-0"
            >
              <Menu size={18} className="text-red-600" />
              <span>Menu</span>
            </button>

            <button
              type="button"
              onClick={() => openTool('home')}
              className={cn(
                'py-2 px-3 rounded-lg font-semibold text-xs sm:text-sm flex items-center gap-2 transition-colors whitespace-nowrap shrink-0',
                activeTab === 'home'
                  ? 'bg-red-600 text-white'
                  : 'text-neutral-700 hover:bg-neutral-100'
              )}
            >
              <LayoutGrid size={16} />
              <span>All Tools</span>
            </button>

            <button
              type="button"
              onClick={() => openTool('receipts')}
              className={cn(
                'py-2 px-3 rounded-lg font-semibold text-xs sm:text-sm flex items-center gap-2 transition-colors whitespace-nowrap shrink-0',
                activeTab === 'receipts'
                  ? 'bg-red-600 text-white'
                  : 'text-neutral-700 hover:bg-neutral-100'
              )}
            >
              <Grid size={16} />
              <span>Multi-Receipt Printer</span>
            </button>
          </div>

          {activeTool && (
            <button
              type="button"
              onClick={() => openTool('home')}
              className="hidden md:flex items-center gap-1.5 text-xs font-semibold text-neutral-600 hover:text-red-600 transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeft size={14} />
              <span>Back to all tools</span>
            </button>
          )}
        </div>
      </nav>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-8">
        {activeTab === 'home' ? (
          <div className="space-y-8">
            {/* Home Intro + Search & Category Filter */}
            <section className="flex flex-col gap-5">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                <div className="max-w-2xl">
                  <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900 [text-wrap:balance]">
                    All Converters &amp; Postal Tools
                  </h2>
                  <p className="text-sm sm:text-base text-neutral-600 mt-1.5">
                    Click any card below to open the tool and process files directly in your browser.
                  </p>
                </div>

                <div className="relative w-full lg:w-80 shrink-0">
                  <Search
                    size={17}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
                  />
                  <input
                    type="search"
                    value={homeSearch}
                    onChange={(e) => setHomeSearch(e.target.value)}
                    placeholder="Search WEBP, HEIC, EPUB, PDF..."
                    aria-label="Search converters or tools"
                    className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-neutral-200 rounded-xl focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100 placeholder:text-neutral-400"
                  />
                </div>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {(['All', ...CATEGORIES.map((c) => c.id)] as const).map((cat) => {
                  const isActive = selectedCategory === cat;
                  const count =
                    cat === 'All'
                      ? ALL_TOOLS.length
                      : ALL_TOOLS.filter((t) => t.category === cat).length;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={cn(
                        'px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 tabular-nums',
                        isActive
                          ? 'bg-neutral-900 text-white'
                          : 'bg-white text-neutral-600 border border-neutral-200 hover:text-neutral-900 hover:border-neutral-300'
                      )}
                    >
                      {cat === 'All' ? `All Tools (${count})` : `${cat} (${count})`}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* All Tool Cards */}
            {homeFilteredTools.length === 0 ? (
              <div className="bg-white border border-neutral-200 rounded-2xl py-14 px-6 text-center">
                <p className="text-base font-semibold text-neutral-900">
                  No tools match &ldquo;{homeSearch}&rdquo;
                </p>
                <p className="text-sm text-neutral-500 mt-1">
                  Try searching for Image, PDF, WEBP, HEIC, JFIF, SVG, EPUB, Markdown, Word, or Excel.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setHomeSearch('');
                    setSelectedCategory('All');
                  }}
                  className="mt-4 px-4 py-2 text-sm font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors"
                >
                  Show all tools
                </button>
              </div>
            ) : showGroupedOnHome ? (
              <div className="space-y-9">
                {CATEGORIES.map((category) => {
                  const tools = ALL_TOOLS.filter((t) => t.category === category.id);
                  return (
                    <section key={category.id} aria-labelledby={`cat-${category.id}`}>
                      <div className="flex items-center gap-2.5 mb-4 pb-2 border-b border-neutral-200">
                        <span className="text-neutral-800">{category.icon}</span>
                        <h3
                          id={`cat-${category.id}`}
                          className="text-lg font-bold tracking-tight text-neutral-900"
                        >
                          {category.id}
                        </h3>
                        <span className="text-xs text-neutral-500 font-medium tabular-nums">
                          {tools.length} tools
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                        {tools.map(renderToolCard)}
                      </div>
                    </section>
                  );
                })}
              </div>
            ) : (
              <section>
                <div className="flex items-baseline gap-2.5 mb-4 pb-2 border-b border-neutral-200">
                  <h3 className="text-lg font-bold tracking-tight text-neutral-900">
                    {selectedCategory === 'All' ? 'Search results' : selectedCategory}
                  </h3>
                  <span className="text-xs text-neutral-500 font-medium tabular-nums">
                    {homeFilteredTools.length} {homeFilteredTools.length === 1 ? 'tool' : 'tools'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {homeFilteredTools.map(renderToolCard)}
                </div>
              </section>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            {activeTool && (
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-neutral-200">
                <div className="flex items-center gap-2 text-sm min-w-0">
                  <button
                    type="button"
                    onClick={() => openTool('home')}
                    className="inline-flex items-center gap-1.5 text-neutral-600 hover:text-red-600 font-medium transition-colors whitespace-nowrap shrink-0"
                  >
                    <ArrowLeft size={16} />
                    <span>All Tools</span>
                  </button>
                  <span className="text-neutral-300" aria-hidden="true">/</span>
                  <span className="text-neutral-500 hidden sm:inline whitespace-nowrap">
                    {activeTool.category}
                  </span>
                  <span className="text-neutral-300 hidden sm:inline" aria-hidden="true">/</span>
                  <span className="font-semibold text-neutral-900 truncate">
                    {activeTool.title}
                  </span>
                </div>
                <span className="text-xs text-neutral-500 font-medium whitespace-nowrap">
                  {activeTool.formatLabel}
                </span>
              </div>
            )}

            {/* Tool Workspace */}
            {activeTab === 'receipts' && <MultiReceipt />}
            {activeTab === 'acg17' && <ACG17Receipt />}
            {activeTab === 'jpg2pdf' && <ImageToPdf key="jpg2pdf" initialPreset="jpg" />}
            {activeTab === 'png2pdf' && <ImageToPdf key="png2pdf" initialPreset="png" />}
            {activeTab === 'heic2pdf' && <ImageToPdf key="heic2pdf" initialPreset="heic" />}
            {activeTab === 'img2pdf' && <ImageToPdf key="img2pdf" initialPreset="all" />}
            {activeTab === 'imgconvert' && <ImageConverter key="imgconvert" initialPreset="general" />}
            {activeTab === 'webp2png' && <ImageConverter key="webp2png" initialPreset="webp2png" />}
            {activeTab === 'webp2jpg' && <ImageConverter key="webp2jpg" initialPreset="webp2jpg" />}
            {activeTab === 'jfif2png' && <ImageConverter key="jfif2png" initialPreset="jfif2png" />}
            {activeTab === 'png2svg' && <ImageConverter key="png2svg" initialPreset="png2svg" />}
            {activeTab === 'heic2jpg' && <ImageConverter key="heic2jpg" initialPreset="heic2jpg" />}
            {activeTab === 'heic2png' && <ImageConverter key="heic2png" initialPreset="heic2png" />}
            {activeTab === 'svgconvert' && <ImageConverter key="svgconvert" initialPreset="svgconvert" />}
            {activeTab === 'pdfconverter' && <UniversalConverter key="pdfconverter" mode="pdf" />}
            {activeTab === 'docconverter' && <UniversalConverter key="docconverter" mode="document" />}
            {activeTab === 'pdf2word' && <PdfToWord />}
            {activeTab === 'word2pdf' && <WordToPdf />}
            {activeTab === 'pdf2jpg' && <PdfToJpg />}
            {activeTab === 'pdfmerge' && <PdfMerger />}
            {activeTab === 'pdfsplit' && <PdfSplitter />}
            {activeTab === 'pdf2md' && <PdfToMarkdown />}
            {activeTab === 'md2pdf' && <MarkdownToPdf />}
            {activeTab === 'ebookconverter' && <EbookConverter key="ebook" initialMode="ebook" />}
            {activeTab === 'pdf2epub' && <EbookConverter key="pdf2epub" initialMode="pdf2epub" />}
            {activeTab === 'epub2pdf' && <EbookConverter key="epub2pdf" initialMode="epub2pdf" />}
            {activeTab === 'word2excel' && <WordToExcel />}
            {activeTab === 'excel2word' && <ExcelToWord />}
          </div>
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-neutral-200 bg-white py-4 px-4 sm:px-8 mt-auto">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-neutral-500">
          <span>Prepared by Kalandi Charan Sahoo, PA, Dhenkanal RS SO</span>
          <span>All files are processed locally in your browser</span>
        </div>
      </footer>

      {/* Menu Modal showing all tools as colourful cards */}
      {isMenuOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6">
          <div
            className="fixed inset-0 bg-neutral-900/50 backdrop-blur-xs"
            onClick={() => setIsMenuOpen(false)}
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-label="All converters and tools"
            className="relative w-full max-w-5xl bg-white rounded-2xl shadow-2xl border border-neutral-200 z-10 flex flex-col max-h-[88vh] overflow-hidden"
          >
            <div className="p-5 sm:px-6 border-b border-neutral-200 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-neutral-900">
                  All Tools ({ALL_TOOLS.length})
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Pick any card to switch tools instantly.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsMenuOpen(false)}
                aria-label="Close menu"
                className="p-2 text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 rounded-lg transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-4 sm:px-6 border-b border-neutral-200 bg-neutral-50 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="relative flex-1">
                <Search
                  size={17}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
                />
                <input
                  type="search"
                  value={menuSearch}
                  onChange={(e) => setMenuSearch(e.target.value)}
                  placeholder="Search WEBP, JFIF, HEIC, SVG, EPUB, PDF..."
                  autoFocus
                  className="w-full pl-10 pr-4 py-2 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100"
                />
              </div>
              <button
                type="button"
                onClick={() => openTool('home')}
                className="px-4 py-2 text-sm font-semibold rounded-lg border border-neutral-300 bg-white text-neutral-800 hover:bg-neutral-100 transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
              >
                <LayoutGrid size={16} />
                <span>Home Grid</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
              {menuFilteredTools.length === 0 ? (
                <p className="py-10 text-center text-sm text-neutral-500">
                  No tools found matching &ldquo;{menuSearch}&rdquo;.
                </p>
              ) : (
                CATEGORIES.map((category) => {
                  const items = menuFilteredTools.filter((t) => t.category === category.id);
                  if (items.length === 0) return null;
                  return (
                    <div key={category.id} className="space-y-3">
                      <h3 className="text-xs font-bold text-neutral-600 flex items-center gap-2">
                        {category.icon}
                        <span>{category.id}</span>
                        <span className="text-neutral-400 font-medium tabular-nums">
                          · {items.length}
                        </span>
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {items.map((tool) => {
                          const isCurrent = activeTab === tool.id;
                          return (
                            <button
                              key={tool.id}
                              type="button"
                              onClick={() => openTool(tool.id)}
                              className={cn(
                                'group text-left p-3.5 rounded-xl border transition-all flex items-center gap-3',
                                tool.cardClass,
                                isCurrent && 'ring-2 ring-neutral-900/20'
                              )}
                            >
                              <div
                                className={cn(
                                  'w-10 h-10 rounded-lg flex items-center justify-center shrink-0',
                                  tool.iconWrapClass
                                )}
                              >
                                {tool.icon}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className={cn('font-semibold text-sm truncate', tool.titleClass)}>
                                  {tool.title}
                                </div>
                                <div className="text-xs text-neutral-700 truncate mt-0.5">
                                  {tool.formatLabel}
                                </div>
                              </div>
                              <ArrowRight
                                size={15}
                                className={cn(
                                  'shrink-0 transition-transform group-hover:translate-x-0.5',
                                  tool.arrowClass
                                )}
                              />
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

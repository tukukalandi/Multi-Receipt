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

export type Tab =
  | 'home'
  | 'receipts'
  | 'acg17'
  | 'jpg2pdf'
  | 'png2pdf'
  | 'img2pdf'
  | 'pdf2word'
  | 'word2pdf'
  | 'pdfmerge'
  | 'pdfsplit'
  | 'word2excel'
  | 'excel2word'
  | 'imgconvert';

type ToolCategory =
  | 'Postal Receipts'
  | 'Image to PDF'
  | 'PDF Tools'
  | 'Word & Excel'
  | 'Image Format';

interface ToolItem {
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
}

const CATEGORIES: ToolCategory[] = [
  'Postal Receipts',
  'Image to PDF',
  'PDF Tools',
  'Word & Excel',
  'Image Format',
];

const ALL_TOOLS: ToolItem[] = [
  // Postal Receipts
  {
    id: 'receipts',
    title: 'Multi-Receipt Printer',
    description: 'Arrange multiple postal receipts into 4-in-1, 6-in-1, or 2×2 A4 sheets for paper-saving printing.',
    formatLabel: 'PDF · A4 Layout',
    category: 'Postal Receipts',
    icon: <Grid size={22} />,
    cardClass: 'bg-amber-50 border-amber-200 hover:bg-amber-100/80 hover:border-amber-400',
    iconWrapClass: 'bg-amber-500 text-white shadow-xs',
    titleClass: 'text-amber-950',
    dividerClass: 'border-amber-200/70',
    accentClass: 'text-amber-800',
    arrowClass: 'text-amber-400 group-hover:text-amber-700',
    ringClass: 'focus-visible:ring-amber-500',
  },
  {
    id: 'acg17',
    title: 'ACG-17 Receipt',
    description: 'Fill in Department of Posts A.C.G.-17 receipt details with live A4 preview and instant PDF download.',
    formatLabel: 'Form · A4 PDF',
    category: 'Postal Receipts',
    icon: <Receipt size={22} />,
    cardClass: 'bg-orange-50 border-orange-200 hover:bg-orange-100/80 hover:border-orange-400',
    iconWrapClass: 'bg-orange-500 text-white shadow-xs',
    titleClass: 'text-orange-950',
    dividerClass: 'border-orange-200/70',
    accentClass: 'text-orange-800',
    arrowClass: 'text-orange-400 group-hover:text-orange-700',
    ringClass: 'focus-visible:ring-orange-500',
  },

  // Image to PDF
  {
    id: 'jpg2pdf',
    title: 'JPG / JPEG to PDF',
    description: 'Convert JPG and JPEG photos or scanned documents into crisp, multi-page PDF files with page reordering.',
    formatLabel: 'JPG / JPEG → PDF',
    category: 'Image to PDF',
    icon: <FileImage size={22} />,
    cardClass: 'bg-red-50 border-red-200 hover:bg-red-100/80 hover:border-red-400',
    iconWrapClass: 'bg-red-600 text-white shadow-xs',
    titleClass: 'text-red-950',
    dividerClass: 'border-red-200/70',
    accentClass: 'text-red-700',
    arrowClass: 'text-red-400 group-hover:text-red-700',
    ringClass: 'focus-visible:ring-red-500',
  },
  {
    id: 'png2pdf',
    title: 'PNG to PDF',
    description: 'Turn PNG graphics, digital forms, and screenshots into high-resolution print-ready PDF documents.',
    formatLabel: 'PNG → PDF',
    category: 'Image to PDF',
    icon: <FileImage size={22} />,
    cardClass: 'bg-rose-50 border-rose-200 hover:bg-rose-100/80 hover:border-rose-400',
    iconWrapClass: 'bg-rose-500 text-white shadow-xs',
    titleClass: 'text-rose-950',
    dividerClass: 'border-rose-200/70',
    accentClass: 'text-rose-700',
    arrowClass: 'text-rose-400 group-hover:text-rose-700',
    ringClass: 'focus-visible:ring-rose-500',
  },
  {
    id: 'img2pdf',
    title: 'All Images to PDF',
    description: 'Combine mixed JPG, JPEG, and PNG images into a single sorted PDF with custom margins and page sizes.',
    formatLabel: 'Images → PDF',
    category: 'Image to PDF',
    icon: <ImageIcon size={22} />,
    cardClass: 'bg-fuchsia-50 border-fuchsia-200 hover:bg-fuchsia-100/80 hover:border-fuchsia-400',
    iconWrapClass: 'bg-fuchsia-600 text-white shadow-xs',
    titleClass: 'text-fuchsia-950',
    dividerClass: 'border-fuchsia-200/70',
    accentClass: 'text-fuchsia-700',
    arrowClass: 'text-fuchsia-400 group-hover:text-fuchsia-700',
    ringClass: 'focus-visible:ring-fuchsia-500',
  },

  // PDF Tools
  {
    id: 'pdf2word',
    title: 'PDF to Word',
    description: 'Extract text from PDF documents and convert them into fully editable Microsoft Word files.',
    formatLabel: 'PDF → DOCX',
    category: 'PDF Tools',
    icon: <FileType size={22} />,
    cardClass: 'bg-blue-50 border-blue-200 hover:bg-blue-100/80 hover:border-blue-400',
    iconWrapClass: 'bg-blue-600 text-white shadow-xs',
    titleClass: 'text-blue-950',
    dividerClass: 'border-blue-200/70',
    accentClass: 'text-blue-700',
    arrowClass: 'text-blue-400 group-hover:text-blue-700',
    ringClass: 'focus-visible:ring-blue-500',
  },
  {
    id: 'word2pdf',
    title: 'Word to PDF',
    description: 'Convert Microsoft Word documents into clean, universally viewable PDF files ready to print or share.',
    formatLabel: 'DOCX → PDF',
    category: 'PDF Tools',
    icon: <FileCode size={22} />,
    cardClass: 'bg-indigo-50 border-indigo-200 hover:bg-indigo-100/80 hover:border-indigo-400',
    iconWrapClass: 'bg-indigo-600 text-white shadow-xs',
    titleClass: 'text-indigo-950',
    dividerClass: 'border-indigo-200/70',
    accentClass: 'text-indigo-700',
    arrowClass: 'text-indigo-400 group-hover:text-indigo-700',
    ringClass: 'focus-visible:ring-indigo-500',
  },
  {
    id: 'pdfmerge',
    title: 'PDF Merger',
    description: 'Combine multiple separate PDF files into a single organized document in your preferred order.',
    formatLabel: 'Multi PDF → PDF',
    category: 'PDF Tools',
    icon: <Layers size={22} />,
    cardClass: 'bg-sky-50 border-sky-200 hover:bg-sky-100/80 hover:border-sky-400',
    iconWrapClass: 'bg-sky-600 text-white shadow-xs',
    titleClass: 'text-sky-950',
    dividerClass: 'border-sky-200/70',
    accentClass: 'text-sky-700',
    arrowClass: 'text-sky-400 group-hover:text-sky-700',
    ringClass: 'focus-visible:ring-sky-500',
  },
  {
    id: 'pdfsplit',
    title: 'PDF Splitter',
    description: 'Extract specific pages or custom page ranges (such as 1–3, 5) from large PDF documents.',
    formatLabel: 'PDF → Selected Pages',
    category: 'PDF Tools',
    icon: <Scissors size={22} />,
    cardClass: 'bg-teal-50 border-teal-200 hover:bg-teal-100/80 hover:border-teal-400',
    iconWrapClass: 'bg-teal-600 text-white shadow-xs',
    titleClass: 'text-teal-950',
    dividerClass: 'border-teal-200/70',
    accentClass: 'text-teal-700',
    arrowClass: 'text-teal-400 group-hover:text-teal-700',
    ringClass: 'focus-visible:ring-teal-500',
  },

  // Word & Excel
  {
    id: 'word2excel',
    title: 'Word to Excel',
    description: 'Extract tables, registers, and structured lists from Word files into formatted Excel spreadsheets.',
    formatLabel: 'DOCX → XLSX',
    category: 'Word & Excel',
    icon: <FileSpreadsheet size={22} />,
    cardClass: 'bg-emerald-50 border-emerald-200 hover:bg-emerald-100/80 hover:border-emerald-400',
    iconWrapClass: 'bg-emerald-600 text-white shadow-xs',
    titleClass: 'text-emerald-950',
    dividerClass: 'border-emerald-200/70',
    accentClass: 'text-emerald-800',
    arrowClass: 'text-emerald-400 group-hover:text-emerald-700',
    ringClass: 'focus-visible:ring-emerald-500',
  },
  {
    id: 'excel2word',
    title: 'Excel to Word',
    description: 'Transform Excel worksheets into neatly styled, printable Microsoft Word tables with landscape support.',
    formatLabel: 'XLSX / XLS → DOCX',
    category: 'Word & Excel',
    icon: <TableIcon size={22} />,
    cardClass: 'bg-lime-50 border-lime-300/80 hover:bg-lime-100/80 hover:border-lime-500',
    iconWrapClass: 'bg-lime-600 text-white shadow-xs',
    titleClass: 'text-lime-950',
    dividerClass: 'border-lime-300/70',
    accentClass: 'text-lime-800',
    arrowClass: 'text-lime-500 group-hover:text-lime-800',
    ringClass: 'focus-visible:ring-lime-600',
  },

  // Image Format
  {
    id: 'imgconvert',
    title: 'Image Converter',
    description: 'Convert between PNG, JPG, and JPEG formats with quality sliders and background fill for transparency.',
    formatLabel: 'PNG ⇄ JPG ⇄ JPEG',
    category: 'Image Format',
    icon: <ImageIcon size={22} />,
    cardClass: 'bg-violet-50 border-violet-200 hover:bg-violet-100/80 hover:border-violet-400',
    iconWrapClass: 'bg-violet-600 text-white shadow-xs',
    titleClass: 'text-violet-950',
    dividerClass: 'border-violet-200/70',
    accentClass: 'text-violet-700',
    arrowClass: 'text-violet-400 group-hover:text-violet-700',
    ringClass: 'focus-visible:ring-violet-500',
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
        tool.formatLabel.toLowerCase().includes(q)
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
        tool.formatLabel.toLowerCase().includes(q)
    );
  }, [menuSearch]);

  const activeTool = activeTab === 'home' ? undefined : ALL_TOOLS.find((t) => t.id === activeTab);
  const showGroupedOnHome = selectedCategory === 'All' && !homeSearch.trim();

  const renderToolCard = (tool: ToolItem) => (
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

      <h3 className={cn('text-base font-bold mt-4', tool.titleClass)}>
        {tool.title}
      </h3>
      <p className="text-sm text-neutral-700 leading-relaxed mt-1.5 flex-1">
        {tool.description}
      </p>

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
          Open tool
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
                Receipts, PDF utilities, Word &amp; Excel conversions, and image tools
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
            {/* Home Header + Search & Category Filter */}
            <section className="flex flex-col gap-5">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                <div className="max-w-2xl">
                  <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900 [text-wrap:balance]">
                    Choose a tool to get started
                  </h2>
                  <p className="text-sm sm:text-base text-neutral-600 mt-1.5">
                    All {ALL_TOOLS.length} postal receipt, document, spreadsheet, and image converters run directly in your browser.
                  </p>
                </div>

                {/* Live Search */}
                <div className="relative w-full lg:w-80 shrink-0">
                  <Search
                    size={17}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-400 pointer-events-none"
                  />
                  <input
                    type="search"
                    value={homeSearch}
                    onChange={(e) => setHomeSearch(e.target.value)}
                    placeholder="Search converters or formats..."
                    aria-label="Search converters or formats"
                    className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-neutral-200 rounded-xl focus:outline-none focus:border-red-500 focus:ring-2 focus:ring-red-100 transition-colors placeholder:text-neutral-400"
                  />
                </div>
              </div>

              {/* Interactive Category Filter Controls */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {(['All', ...CATEGORIES] as const).map((cat) => {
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

            {/* All Converter Cards Grid */}
            {homeFilteredTools.length === 0 ? (
              <div className="bg-white border border-neutral-200 rounded-2xl py-14 px-6 text-center">
                <p className="text-base font-semibold text-neutral-900">
                  No tools match &ldquo;{homeSearch}&rdquo;
                </p>
                <p className="text-sm text-neutral-500 mt-1">
                  Try searching for PDF, Word, Excel, JPG, PNG, merge, split, or receipt.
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
                  const tools = ALL_TOOLS.filter((t) => t.category === category);
                  return (
                    <section key={category} aria-labelledby={`cat-${category}`}>
                      <div className="flex items-baseline gap-2.5 mb-4 pb-2 border-b border-neutral-200">
                        <h3
                          id={`cat-${category}`}
                          className="text-lg font-bold tracking-tight text-neutral-900"
                        >
                          {category}
                        </h3>
                        <span className="text-xs text-neutral-500 font-medium tabular-nums">
                          {tools.length} {tools.length === 1 ? 'tool' : 'tools'}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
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
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {homeFilteredTools.map(renderToolCard)}
                </div>
              </section>
            )}
          </div>
        ) : (
          <div className="space-y-5">
            {/* Active Tool Breadcrumb */}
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
            {activeTab === 'img2pdf' && <ImageToPdf key="img2pdf" initialPreset="all" />}
            {activeTab === 'pdf2word' && <PdfToWord />}
            {activeTab === 'word2pdf' && <WordToPdf />}
            {activeTab === 'pdfmerge' && <PdfMerger />}
            {activeTab === 'pdfsplit' && <PdfSplitter />}
            {activeTab === 'imgconvert' && <ImageConverter />}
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

      {/* Slide-out / Modal Converters Menu (Three Lines Button) */}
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
            className="relative w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-neutral-200 z-10 flex flex-col max-h-[88vh] overflow-hidden"
          >
            <div className="p-5 sm:px-6 border-b border-neutral-200 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-neutral-900">All Converters &amp; Tools</h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Jump directly to any tool or return to the home page card grid.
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
                  placeholder="Search PDF, Word, Excel, JPG, PNG, receipt..."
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
                  No converters found matching &ldquo;{menuSearch}&rdquo;.
                </p>
              ) : (
                CATEGORIES.map((category) => {
                  const items = menuFilteredTools.filter((t) => t.category === category);
                  if (items.length === 0) return null;
                  return (
                    <div key={category} className="space-y-3">
                      <h3 className="text-xs font-bold text-neutral-500 tracking-wide">
                        {category} · {items.length}
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                                className={cn('shrink-0 transition-transform group-hover:translate-x-0.5', tool.arrowClass)}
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

'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { 
  ChevronLeft, 
  Bold, 
  Italic, 
  Underline, 
  AlignLeft, 
  AlignCenter, 
  AlignRight, 
  AlignJustify,
  List, 
  ListOrdered, 
  Outdent, 
  Indent, 
  Image as ImageIcon, 
  Link as LinkIcon, 
  Code, 
  Quote, 
  Eraser, 
  Table as TableIcon, 
  Minus,
  Download,
  Eye,
  CheckCircle2,
  Plus,
  Trash2,
  FileText,
  Copy,
  Layers,
  ChevronDown,
  ChevronUp,
  Sparkles
} from 'lucide-react';

interface StealthSignDocumentWriterProps {
  initialFileName?: string;
  initialContent?: string;
  onSaveAndCreate: (doc: { fileName: string; contentHtml: string }) => void;
  onCancel: () => void;
}

const DEFAULT_PAGE_1_HTML = `<h2><strong>MUTUAL NON-DISCLOSURE &amp; SERVICE AGREEMENT</strong></h2>
<p>This Agreement is entered into on <strong>${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</strong> by and between the undersigned parties.</p>
<p><br></p>
<h3><strong>1. Purpose &amp; Confidential Information</strong></h3>
<p>The Disclosing Party agrees to share proprietary materials, strategic roadmaps, and confidential transaction details strictly for evaluation purposes. The Receiving Party agrees to hold all materials in strict confidence with zero external distribution.</p>
<p><br></p>
<h3><strong>2. Digital Execution &amp; Electronic Signatures</strong></h3>
<p>The parties acknowledge that execution via <strong>Stealth Sign</strong> constitutes an enforceable, legally binding contract under eIDAS (EU Regulation No 910/2014) and the US ESIGN Act of 2000. Each digital signature is cryptographically sealed with SHA-256 and anchored to an immutable Merkle audit log.</p>
<p><br></p>
<p><em>[Add signature fields below or proceed to the interactive signer placement canvas]</em></p>`;

export default function StealthSignDocumentWriter({
  initialFileName = 'Confidential_Agreement.pdf',
  initialContent = '',
  onSaveAndCreate,
  onCancel
}: StealthSignDocumentWriterProps) {
  const [fileName, setFileName] = useState(initialFileName);
  const [fontFamily, setFontFamily] = useState('Verdana');
  const [fontSize, setFontSize] = useState('10');
  const [textColor, setTextColor] = useState('#111111');
  const [highlightColor, setHighlightColor] = useState('#ffffff');
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [activePageIndex, setActivePageIndex] = useState<number>(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Parse multi-page content if provided, otherwise initialize with default page 1
  const [pages, setPages] = useState<string[]>(() => {
    if (!initialContent || !initialContent.trim()) {
      return [DEFAULT_PAGE_1_HTML];
    }
    const parts = initialContent.split(/(?:<!--\s*STEALTH_PAGE_BREAK\s*-->|<div[^>]*class=["']stealth-page-break["'][^>]*>.*?<\/div>)/i);
    const cleaned = parts.map(p => p.trim()).filter(p => p.length > 0);
    return cleaned.length > 0 ? cleaned : [initialContent];
  });

  // Array of DOM references to each editable page container
  const pageRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Show temporary toast feedback
  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  }, []);

  // Sync state with DOM refs on blur or input
  const handlePageInput = (index: number) => {
    const el = pageRefs.current[index];
    if (el) {
      setPages(prev => {
        const next = [...prev];
        next[index] = el.innerHTML;
        return next;
      });
    }
  };

  // Execute rich text formatting commands on currently active page
  const execFormat = (command: string, value: string | undefined = undefined) => {
    document.execCommand(command, false, value);
    const activeEl = pageRefs.current[activePageIndex];
    if (activeEl) {
      activeEl.focus();
    }
  };

  const handleFontChange = (font: string) => {
    setFontFamily(font);
    execFormat('fontName', font);
  };

  const handleSizeChange = (size: string) => {
    setFontSize(size);
    const htmlSizeMap: Record<string, string> = {
      '9': '1',
      '10': '2',
      '12': '3',
      '14': '4',
      '18': '5',
      '24': '6',
      '32': '7'
    };
    execFormat('fontSize', htmlSizeMap[size] || '3');
  };

  const handleInsertTable = () => {
    const tableHtml = `
      <table style="width:100%; border-collapse:collapse; margin: 16px 0; border: 1px solid #E5E7EB;">
        <thead>
          <tr style="background:#FAF8F5;">
            <th style="border: 1px solid #E5E7EB; padding: 8px 12px; text-align: left; font-size: 13px;">Item / Clause</th>
            <th style="border: 1px solid #E5E7EB; padding: 8px 12px; text-align: left; font-size: 13px;">Description</th>
            <th style="border: 1px solid #E5E7EB; padding: 8px 12px; text-align: left; font-size: 13px;">Value / Term</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="border: 1px solid #E5E7EB; padding: 8px 12px; font-size: 12px;">Clause 1</td>
            <td style="border: 1px solid #E5E7EB; padding: 8px 12px; font-size: 12px;">Confidential relationship and non-disclosure</td>
            <td style="border: 1px solid #E5E7EB; padding: 8px 12px; font-size: 12px;">Binding</td>
          </tr>
        </tbody>
      </table><p><br></p>
    `;
    execFormat('insertHTML', tableHtml);
  };

  const handleInsertImage = () => {
    const url = prompt('Enter image URL or data URI:');
    if (url) {
      execFormat('insertImage', url);
    }
  };

  const handleInsertLink = () => {
    const url = prompt('Enter URL:');
    if (url) {
      execFormat('createLink', url);
    }
  };

  // Add a new legal page
  const handleAddPage = (afterIndex?: number) => {
    const insertIdx = afterIndex !== undefined ? afterIndex + 1 : pages.length;
    setPages(prev => {
      const next = [...prev];
      next.splice(insertIdx, 0, '<p><br></p>');
      return next;
    });
    setActivePageIndex(insertIdx);
    showToast(`Added Page ${insertIdx + 1} with standard legal margins.`);
    setTimeout(() => {
      pageRefs.current[insertIdx]?.focus();
    }, 100);
  };

  // Remove a page
  const handleRemovePage = (index: number) => {
    if (pages.length <= 1) {
      showToast('Documents must contain at least 1 legal page.');
      return;
    }
    const confirmed = window.confirm(`Are you sure you want to delete Page ${index + 1}?`);
    if (!confirmed) return;

    setPages(prev => {
      const next = prev.filter((_, i) => i !== index);
      return next;
    });
    const newActive = Math.max(0, index - 1);
    setActivePageIndex(newActive);
    showToast(`Deleted Page ${index + 1}.`);
  };

  // Move page position up or down
  const handleMovePage = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= pages.length) return;

    setPages(prev => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[targetIndex];
      next[targetIndex] = temp;
      return next;
    });
    setActivePageIndex(targetIndex);
  };

  // Clear specific page
  const handleClearPage = (index: number) => {
    if (pageRefs.current[index]) {
      pageRefs.current[index]!.innerHTML = '<p><br></p>';
      handlePageInput(index);
      showToast(`Cleared Page ${index + 1}.`);
    }
  };

  // AUTO-POPULATE TEXT ACROSS PAGES ON COPY/PASTE
  // If user copies large contracts from external sources (Word, legal sites, PDFs):
  // We automatically distribute the paragraphs into legal page-sized blocks (~2,000 characters / page)
  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>, pageIndex: number) => {
    const text = e.clipboardData.getData('text/plain');
    const html = e.clipboardData.getData('text/html');

    // Threshold for auto-distribution across legal pages: > 2000 characters or more than 4 major paragraphs
    if (text && (text.length > 2000 || text.split(/\n\s*\n/).length > 4)) {
      e.preventDefault();

      let paragraphs: string[] = [];
      if (html) {
        // Parse HTML to preserve headings, tables, and paragraphs
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = html;
        const pTags = Array.from(tempDiv.querySelectorAll('p, h1, h2, h3, h4, h5, h6, table, ul, ol, blockquote'));
        if (pTags.length > 0) {
          paragraphs = pTags.map(p => p.outerHTML);
        } else {
          paragraphs = text.split(/\n\s*\n/).map(p => `<p>${p.trim().replace(/\n/g, '<br>')}</p>`);
        }
      } else {
        paragraphs = text.split(/\n\s*\n/).map(p => `<p>${p.trim().replace(/\n/g, '<br>')}</p>`);
      }

      // Group paragraphs into page-sized blocks (~1,800 to 2,400 chars each)
      const pageBlocks: string[] = [];
      let currentBlock = '';

      for (const p of paragraphs) {
        if ((currentBlock.length + p.length) > 2200 && currentBlock.length > 0) {
          pageBlocks.push(currentBlock);
          currentBlock = p;
        } else {
          currentBlock += (currentBlock ? '\n' : '') + p;
        }
      }
      if (currentBlock) {
        pageBlocks.push(currentBlock);
      }

      if (pageBlocks.length > 1) {
        setPages(prev => {
          const next = [...prev];
          // Replace current page with first chunk
          next[pageIndex] = pageBlocks[0];
          // Insert subsequent chunks as new legal pages right after
          next.splice(pageIndex + 1, 0, ...pageBlocks.slice(1));
          return next;
        });

        // Update DOM ref for current page
        if (pageRefs.current[pageIndex]) {
          pageRefs.current[pageIndex]!.innerHTML = pageBlocks[0];
        }

        showToast(`✨ Auto-paginated pasted text across ${pageBlocks.length} standard legal pages!`);
        return;
      }
    }
  };

  // Compile all pages together with explicit page break markers for PDF export and canvas editor
  const handleSave = () => {
    // Collect newest content from refs or state
    const compiledPages = pages.map((pageHtml, i) => {
      return pageRefs.current[i]?.innerHTML || pageHtml;
    });

    // Delimit pages using both standard HTML page-break styling and stealth tokens
    const consolidatedHtml = compiledPages.join(
      '\n<!-- STEALTH_PAGE_BREAK -->\n<div class="stealth-page-break" style="page-break-after: always; break-after: page; display: block; height: 0; margin: 0; border: 0;"></div>\n'
    );

    onSaveAndCreate({
      fileName: fileName.trim() || 'Untitled_Document.pdf',
      contentHtml: consolidatedHtml
    });
  };

  return (
    <div className="flex flex-col h-full min-h-[85vh] bg-[#F9FAFB] rounded-2xl border border-[#E5E7EB] overflow-hidden font-sans">
      
      {/* 1. Header Toolbar */}
      <div className="flex items-center justify-between px-4 py-3 bg-white border-b border-[#E5E7EB]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-600 hover:text-black transition cursor-pointer"
            title="Back to Documents"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#111111]">
              Create document
            </h2>
            <p className="text-[11px] text-slate-500 font-mono">
              Multi-page legal contract editor • 1-inch legal margins
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Multi-Page Counter & Quick Add */}
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 border border-slate-200">
            <Layers className="w-3.5 h-3.5 text-slate-600" />
            <span className="text-xs font-bold text-slate-800 font-mono">
              {pages.length} {pages.length === 1 ? 'Page' : 'Pages'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => handleAddPage()}
            className="px-3 py-1.5 rounded-lg bg-neutral-900 hover:bg-black text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-xs"
            title="Add a new legal page"
          >
            <Plus className="w-3.5 h-3.5 text-emerald-400" />
            <span>Add Page</span>
          </button>
        </div>
      </div>

      {/* 2. File Name & Quick Page Navigator Bar */}
      <div className="flex items-center justify-between px-6 py-2.5 bg-white border-b border-[#F3F4F6] gap-4">
        <div className="flex items-center gap-3 flex-1 max-w-lg">
          <label className="text-xs font-semibold text-slate-700 shrink-0">
            File name
          </label>
          <input
            type="text"
            value={fileName}
            onChange={(e) => setFileName(e.target.value)}
            placeholder="Enter document name e.g. NDA_Agreement.pdf"
            className="w-full px-3 py-1.5 text-xs bg-white border border-[#E5E7EB] rounded-lg text-[#111111] focus:outline-none focus:border-slate-800 transition font-mono"
          />
        </div>

        {/* Page Thumbnail Pill Navigator */}
        <div className="flex items-center gap-1.5 overflow-x-auto py-1">
          <span className="text-[10px] uppercase font-bold text-slate-400 font-mono mr-1">
            Jump to:
          </span>
          {pages.map((_, pIdx) => (
            <button
              key={pIdx}
              type="button"
              onClick={() => {
                setActivePageIndex(pIdx);
                pageRefs.current[pIdx]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                pageRefs.current[pIdx]?.focus();
              }}
              className={`px-2.5 py-1 rounded-md text-xs font-mono font-bold transition cursor-pointer flex items-center gap-1 ${
                activePageIndex === pIdx 
                  ? 'bg-black text-white' 
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <span>p.{pIdx + 1}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 3. Formatting Ribbon (Rich text tools) */}
      <div className="flex items-center flex-wrap gap-1 px-4 py-2 bg-white border-b border-[#E5E7EB] text-slate-700 select-none">
        {/* Style presets */}
        <select
          onChange={(e) => execFormat('formatBlock', e.target.value)}
          className="h-8 px-2 text-xs border border-[#E5E7EB] rounded-md bg-white text-[#111111] focus:outline-none"
          defaultValue="p"
        >
          <option value="p">Paragraph</option>
          <option value="h1">Heading 1</option>
          <option value="h2">Heading 2</option>
          <option value="h3">Heading 3</option>
          <option value="blockquote">Quote Block</option>
        </select>

        <div className="h-4 w-px bg-slate-200 mx-1" />

        {/* Basic font styling */}
        <button
          type="button"
          onClick={() => execFormat('bold')}
          className="p-1.5 hover:bg-slate-100 rounded text-slate-700 hover:text-black font-bold"
          title="Bold (Ctrl+B)"
        >
          <Bold className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => execFormat('italic')}
          className="p-1.5 hover:bg-slate-100 rounded text-slate-700 hover:text-black"
          title="Italic (Ctrl+I)"
        >
          <Italic className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => execFormat('underline')}
          className="p-1.5 hover:bg-slate-100 rounded text-slate-700 hover:text-black"
          title="Underline (Ctrl+U)"
        >
          <Underline className="w-4 h-4" />
        </button>

        <div className="h-4 w-px bg-slate-200 mx-1" />

        {/* Font Family selector */}
        <select
          value={fontFamily}
          onChange={(e) => handleFontChange(e.target.value)}
          className="h-8 px-2 text-xs border border-[#E5E7EB] rounded-md bg-white text-[#111111] focus:outline-none"
        >
          <option value="Verdana">Verdana</option>
          <option value="Inter">Inter</option>
          <option value="Times New Roman">Times New Roman</option>
          <option value="Georgia">Georgia</option>
          <option value="Courier New">Courier New (Mono)</option>
        </select>

        {/* Font Size selector */}
        <select
          value={fontSize}
          onChange={(e) => handleSizeChange(e.target.value)}
          className="h-8 px-2 text-xs border border-[#E5E7EB] rounded-md bg-white text-[#111111] focus:outline-none w-14"
        >
          <option value="9">9</option>
          <option value="10">10</option>
          <option value="12">12</option>
          <option value="14">14</option>
          <option value="18">18</option>
          <option value="24">24</option>
        </select>

        <div className="h-4 w-px bg-slate-200 mx-1" />

        {/* Color pickers */}
        <div className="flex items-center gap-1">
          <label className="flex items-center gap-0.5 p-1 hover:bg-slate-100 rounded cursor-pointer" title="Text Color">
            <span className="font-bold text-xs underline decoration-2 decoration-black">A</span>
            <input
              type="color"
              value={textColor}
              onChange={(e) => {
                setTextColor(e.target.value);
                execFormat('foreColor', e.target.value);
              }}
              className="w-3.5 h-3.5 p-0 border-0 cursor-pointer opacity-0 absolute pointer-events-none"
            />
          </label>

          <label className="flex items-center gap-0.5 p-1 hover:bg-slate-100 rounded cursor-pointer" title="Highlight Color">
            <span className="font-bold text-xs bg-amber-200 px-0.5 rounded">A</span>
            <input
              type="color"
              value={highlightColor}
              onChange={(e) => {
                setHighlightColor(e.target.value);
                execFormat('hiliteColor', e.target.value);
              }}
              className="w-3.5 h-3.5 p-0 border-0 cursor-pointer opacity-0 absolute pointer-events-none"
            />
          </label>
        </div>

        <div className="h-4 w-px bg-slate-200 mx-1" />

        {/* Alignment */}
        <button
          type="button"
          onClick={() => execFormat('justifyLeft')}
          className="p-1.5 hover:bg-slate-100 rounded text-slate-700"
          title="Align Left"
        >
          <AlignLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => execFormat('justifyCenter')}
          className="p-1.5 hover:bg-slate-100 rounded text-slate-700"
          title="Align Center"
        >
          <AlignCenter className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => execFormat('justifyRight')}
          className="p-1.5 hover:bg-slate-100 rounded text-slate-700"
          title="Align Right"
        >
          <AlignRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => execFormat('justifyFull')}
          className="p-1.5 hover:bg-slate-100 rounded text-slate-700"
          title="Justify"
        >
          <AlignJustify className="w-4 h-4" />
        </button>

        <div className="h-4 w-px bg-slate-200 mx-1" />

        {/* Lists & Indents */}
        <button
          type="button"
          onClick={() => execFormat('insertUnorderedList')}
          className="p-1.5 hover:bg-slate-100 rounded text-slate-700"
          title="Bullet List"
        >
          <List className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => execFormat('insertOrderedList')}
          className="p-1.5 hover:bg-slate-100 rounded text-slate-700"
          title="Numbered List"
        >
          <ListOrdered className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => execFormat('outdent')}
          className="p-1.5 hover:bg-slate-100 rounded text-slate-700"
          title="Decrease Indent"
        >
          <Outdent className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => execFormat('indent')}
          className="p-1.5 hover:bg-slate-100 rounded text-slate-700"
          title="Increase Indent"
        >
          <Indent className="w-4 h-4" />
        </button>

        <div className="h-4 w-px bg-slate-200 mx-1" />

        {/* Media / Extra inserts */}
        <button
          type="button"
          onClick={handleInsertImage}
          className="p-1.5 hover:bg-slate-100 rounded text-slate-700"
          title="Insert Image"
        >
          <ImageIcon className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleInsertLink}
          className="p-1.5 hover:bg-slate-100 rounded text-slate-700"
          title="Insert Link"
        >
          <LinkIcon className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => execFormat('formatBlock', 'pre')}
          className="p-1.5 hover:bg-slate-100 rounded text-slate-700"
          title="Code Block"
        >
          <Code className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => execFormat('formatBlock', 'blockquote')}
          className="p-1.5 hover:bg-slate-100 rounded text-slate-700"
          title="Quote"
        >
          <Quote className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleInsertTable}
          className="p-1.5 hover:bg-slate-100 rounded text-slate-700"
          title="Insert Table"
        >
          <TableIcon className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => execFormat('insertHorizontalRule')}
          className="p-1.5 hover:bg-slate-100 rounded text-slate-700"
          title="Horizontal Rule"
        >
          <Minus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => execFormat('removeFormat')}
          className="p-1.5 hover:bg-slate-100 rounded text-slate-700"
          title="Clear Formatting"
        >
          <Eraser className="w-4 h-4" />
        </button>

        <div className="h-4 w-px bg-slate-200 mx-1" />

        {/* Toolbar Page Break */}
        <button
          type="button"
          onClick={() => handleAddPage(activePageIndex)}
          className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold flex items-center gap-1 cursor-pointer"
          title="Insert New Legal Page Below Current"
        >
          <Plus className="w-3.5 h-3.5 text-slate-600" />
          <span>Insert Page</span>
        </button>
      </div>

      {/* Floating Notification Toast */}
      {toastMessage && (
        <div className="fixed bottom-20 right-8 z-50 bg-black text-white text-xs px-4 py-2.5 rounded-xl shadow-xl border border-slate-700 flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2">
          <Sparkles className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 4. Multi-Page Legal Document Canvas Stack */}
      <div className="flex-1 p-6 sm:p-10 overflow-y-auto flex flex-col items-center bg-slate-100 space-y-8">
        
        {/* Info Banner on Copy-Paste feature */}
        <div className="w-full max-w-[816px] bg-slate-200/60 rounded-xl p-3 text-slate-600 text-[11px] flex items-center justify-between border border-slate-300/50">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-slate-500" />
            <span>
              <strong>Legal Multi-Page Mode:</strong> Copying long contracts from other sources will automatically distribute paragraphs into separate legal pages.
            </span>
          </div>
          <span className="font-mono text-[10px] text-slate-500">
            Standard 1-in Margins (48px)
          </span>
        </div>

        {pages.map((pageContent, idx) => {
          const isFocused = activePageIndex === idx;

          return (
            <div 
              key={idx}
              className={`w-full max-w-[816px] transition-all duration-200 ${
                isFocused ? 'ring-2 ring-neutral-900 shadow-xl' : 'shadow-md'
              }`}
            >
              {/* Per-Page Header Controls Bar */}
              <div className="flex items-center justify-between px-4 py-2 bg-slate-800 text-white rounded-t-xl text-xs font-mono">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-emerald-400">PAGE {idx + 1} OF {pages.length}</span>
                  <span className="text-slate-400 text-[10px] hidden sm:inline">• Legal Sheet (8.5 × 11 in)</span>
                </div>

                <div className="flex items-center gap-1.5">
                  {idx > 0 && (
                    <button
                      type="button"
                      onClick={() => handleMovePage(idx, 'up')}
                      className="p-1 hover:bg-slate-700 rounded text-slate-300 hover:text-white"
                      title="Move Page Up"
                    >
                      <ChevronUp className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {idx < pages.length - 1 && (
                    <button
                      type="button"
                      onClick={() => handleMovePage(idx, 'down')}
                      className="p-1 hover:bg-slate-700 rounded text-slate-300 hover:text-white"
                      title="Move Page Down"
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleAddPage(idx)}
                    className="px-2 py-0.5 rounded bg-slate-700 hover:bg-slate-600 text-white text-[11px] flex items-center gap-1 cursor-pointer"
                    title="Add new page below this one"
                  >
                    <Plus className="w-3 h-3 text-emerald-400" />
                    <span>Add Page Below</span>
                  </button>
                  {pages.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemovePage(idx)}
                      className="p-1 hover:bg-red-900/60 rounded text-slate-400 hover:text-red-300 transition"
                      title="Delete this page"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Legal Document Sheet: Fixed 1-inch margins (p-12 / 48px on top, bottom, left, right) */}
              <div className="w-full bg-white rounded-b-xl border-x border-b border-[#E5E7EB] min-h-[1056px] p-12 relative flex flex-col justify-between">
                
                {/* Legal Header Margin / Folio Stamp */}
                <div className="text-[10px] uppercase font-mono tracking-wider text-slate-400 border-b border-slate-100 pb-2 mb-6 flex justify-between select-none">
                  <span className="truncate max-w-sm">{fileName || 'Confidential Legal Agreement'}</span>
                  <span className="text-slate-500 font-semibold">CONFIDENTIAL &amp; PROPRIETARY</span>
                </div>

                {/* Editable Legal Body Container */}
                <div
                  ref={(el) => {
                    pageRefs.current[idx] = el;
                  }}
                  contentEditable
                  suppressContentEditableWarning
                  onInput={() => handlePageInput(idx)}
                  onFocus={() => setActivePageIndex(idx)}
                  onPaste={(e) => handlePaste(e, idx)}
                  className="w-full flex-1 min-h-[880px] focus:outline-none text-[#111111] leading-relaxed text-sm"
                  style={{ fontFamily }}
                  dangerouslySetInnerHTML={{ __html: pageContent }}
                />

                {/* Legal Footer Margin / Folio Stamp */}
                <div className="text-[10px] font-mono text-slate-400 border-t border-slate-100 pt-3 mt-6 flex justify-between select-none">
                  <span>StealthRelay Enclave • eIDAS &amp; US ESIGN Act Compliant</span>
                  <span className="font-bold text-slate-700">Page {idx + 1} of {pages.length}</span>
                </div>

              </div>
            </div>
          );
        })}

        {/* Bottom Quick Add Page Button */}
        <div className="w-full max-w-[816px] flex justify-center py-4">
          <button
            type="button"
            onClick={() => handleAddPage()}
            className="px-6 py-2.5 rounded-xl border-2 border-dashed border-slate-300 hover:border-slate-800 text-slate-600 hover:text-black text-xs font-bold transition flex items-center gap-2 cursor-pointer bg-white shadow-xs"
          >
            <Plus className="w-4 h-4 text-emerald-600" />
            <span>+ Add Another Legal Page</span>
          </button>
        </div>

      </div>

      {/* 5. Bottom Action Bar - BRAND BLACK SAVE & CREATE BUTTON (Never Green) */}
      <div className="flex items-center justify-between px-6 py-4 bg-white border-t border-[#E5E7EB]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleSave}
            className="px-6 py-2.5 rounded-lg bg-[#111111] hover:bg-black text-white font-bold text-xs uppercase tracking-wider transition shadow-sm flex items-center gap-2 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>Save &amp; Create</span>
          </button>
          <button
            type="button"
            onClick={() => setIsPreviewOpen(true)}
            className="px-5 py-2.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs border border-[#E5E7EB] transition flex items-center gap-2 cursor-pointer"
          >
            <Eye className="w-4 h-4 text-slate-500" />
            <span>Preview Document ({pages.length} {pages.length === 1 ? 'Page' : 'Pages'})</span>
          </button>
        </div>

        <div className="text-[11px] font-mono text-slate-500 hidden sm:block">
          Client-side encrypted • Zero server logs • eIDAS &amp; ESIGN Verified
        </div>
      </div>

      {/* PDF Multi-Page Preview Modal */}
      {isPreviewOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-[#E5E7EB] overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-[#E5E7EB]">
              <div>
                <h3 className="font-bold text-sm text-[#111111]">
                  Document Preview: {fileName}
                </h3>
                <p className="text-[11px] text-slate-500 font-mono">
                  {pages.length} Pages • Standard 1-inch legal margins
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsPreviewOpen(false)}
                className="p-1 hover:bg-slate-100 rounded-lg text-slate-500 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 p-8 overflow-y-auto bg-slate-100 space-y-6">
              {pages.map((pContent, pIdx) => (
                <div 
                  key={pIdx}
                  className="bg-white p-12 rounded-xl border border-[#E5E7EB] shadow-xs text-sm text-[#111111] space-y-4"
                >
                  <div className="flex justify-between items-center text-[10px] font-mono text-slate-400 border-b pb-2">
                    <span>{fileName}</span>
                    <span>Page {pIdx + 1} of {pages.length}</span>
                  </div>
                  <div 
                    dangerouslySetInnerHTML={{ 
                      __html: pageRefs.current[pIdx]?.innerHTML || pContent 
                    }} 
                  />
                </div>
              ))}
            </div>

            <div className="p-4 border-t border-[#E5E7EB] flex justify-end gap-2 bg-white">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Print / Save PDF
              </button>
              <button
                type="button"
                onClick={() => setIsPreviewOpen(false)}
                className="px-4 py-2 rounded-lg bg-[#111111] text-white text-xs font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

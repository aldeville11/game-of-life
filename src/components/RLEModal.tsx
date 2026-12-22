import { Check, Copy, Download, FileUp, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ImportRLEResult } from '../hooks/useGameOfLife.ts';

interface RLEModalProps {
  isOpen: boolean;
  onClose: () => void;
  onExport: () => string;
  onImport: (rawText: string) => ImportRLEResult;
}

const SAMPLE_GLIDER_RLE = `#N Glider
#C Classic diagonal spaceship
x = 3, y = 3, rule = B3/S23
bo$2bo$3o!`;

export function RLEModal({ isOpen, onClose, onExport, onImport }: RLEModalProps) {
  const [tab, setTab] = useState<'export' | 'import'>('export');
  const [exportText, setExportText] = useState(() => (isOpen ? onExport() : ''));
  const [importText, setImportText] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(exportText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('Clipboard access denied. Select the text and copy manually.');
    }
  };

  const handleDownload = () => {
    const blob = new Blob([exportText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'game-of-life.rle';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportSubmit = () => {
    setError(null);
    setStatus(null);
    try {
      const result = onImport(importText);
      setStatus(
        `Loaded ${result.cellCount} live cells (${result.width}×${result.height})${
          result.resized ? ' · grid expanded to fit' : ''
        }.`,
      );
      window.setTimeout(() => onClose(), 550);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse RLE pattern.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setImportText(content);
      setError(null);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      id="rle-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rle-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-xl border border-slate-700/80 bg-[#0d1218] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <div>
            <h2
              id="rle-modal-title"
              className="text-sm font-semibold tracking-wide text-slate-100"
            >
              RLE Pattern Transfer
            </h2>
            <p className="font-mono text-[10px] text-slate-400">
              Standard Run-Length Encoded format (B3/S23)
            </p>
          </div>
          <button
            id="rle-modal-close"
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="flex gap-1 border-b border-slate-800 bg-[#0a0e13] px-4 py-2">
          <button
            id="rle-tab-export"
            type="button"
            onClick={() => {
              setTab('export');
              setExportText(onExport());
              setError(null);
            }}
            className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
              tab === 'export'
                ? 'bg-slate-800 text-slate-100'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Export Grid
          </button>
          <button
            id="rle-tab-import"
            type="button"
            onClick={() => {
              setTab('import');
              setError(null);
              setStatus(null);
            }}
            className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
              tab === 'import'
                ? 'bg-slate-800 text-slate-100'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Import RLE
          </button>
        </div>

        {/* Body */}
        <div className="space-y-3 p-4">
          {tab === 'export' ? (
            <>
              <textarea
                id="rle-export-textarea"
                readOnly
                value={exportText}
                rows={8}
                className="w-full resize-none rounded-lg border border-slate-800 bg-[#070a0e] p-3 font-mono text-xs text-slate-200 focus:border-[var(--accent)] focus:outline-none"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  id="rle-download-btn"
                  type="button"
                  onClick={handleDownload}
                  className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#121922] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download .rle</span>
                </button>
                <button
                  id="rle-copy-btn"
                  type="button"
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 rounded-lg border border-[var(--accent)]/50 bg-[var(--accent)]/15 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:bg-[var(--accent)]/25"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy RLE</span>
                    </>
                  )}
                </button>
              </div>
            </>
          ) : (
            <>
              <textarea
                id="rle-import-textarea"
                value={importText}
                onChange={(e) => {
                  setImportText(e.target.value);
                  setError(null);
                }}
                rows={8}
                placeholder={SAMPLE_GLIDER_RLE}
                className="w-full resize-none rounded-lg border border-slate-800 bg-[#070a0e] p-3 font-mono text-xs text-slate-200 placeholder:text-slate-600 focus:border-[var(--accent)] focus:outline-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".rle,.txt"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    id="rle-upload-btn"
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#121922] px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:border-slate-500"
                  >
                    <FileUp className="h-3.5 w-3.5" />
                    <span>Load File</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setImportText(SAMPLE_GLIDER_RLE);
                      setError(null);
                    }}
                    className="text-[11px] text-slate-400 underline-offset-2 hover:text-slate-200 hover:underline"
                  >
                    Use Glider sample
                  </button>
                </div>

                <button
                  id="rle-load-btn"
                  type="button"
                  onClick={handleImportSubmit}
                  className="rounded-lg border border-[var(--accent)]/50 bg-[var(--accent)]/18 px-3.5 py-1.5 text-xs font-semibold text-slate-100 hover:bg-[var(--accent)]/28"
                >
                  Load Pattern
                </button>
              </div>
            </>
          )}

          {error && (
            <p
              id="rle-error-msg"
              className="rounded-md border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 font-mono text-[11px] text-rose-200"
            >
              {error}
            </p>
          )}
          {status && (
            <p
              id="rle-status-msg"
              className="rounded-md border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 font-mono text-[11px] text-emerald-200"
            >
              {status}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

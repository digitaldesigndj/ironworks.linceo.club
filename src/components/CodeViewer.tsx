import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, FileCode, FileJson, FileText, Search, ShieldCheck, AlertTriangle } from 'lucide-react';
import { GeneratedFile } from '../types/datapack';
import { validateDatapackFiles } from '../lib/packValidator';
import { SyntaxHighlighter } from './SyntaxHighlighter';

interface CodeViewerProps {
  files: GeneratedFile[];
}

export function CodeViewer({ files }: CodeViewerProps) {
  const [selectedPath, setSelectedPath] = useState<string>(files[0]?.path ?? 'pack.mcmeta');
  const [query, setQuery] = useState('');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const issues = useMemo(() => validateDatapackFiles(files), [files]);

  useEffect(() => {
    if (!files.some((f) => f.path === selectedPath)) {
      setSelectedPath(files[0]?.path ?? '');
    }
  }, [files, selectedPath]);

  const filteredFiles = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return files;
    return files.filter(
      (f) =>
        f.path.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q),
    );
  }, [files, query]);

  const activeFile = useMemo(
    () => files.find((f) => f.path === selectedPath) ?? filteredFiles[0] ?? files[0],
    [files, filteredFiles, selectedPath],
  );

  const handleCopy = async (file: GeneratedFile) => {
    try {
      await navigator.clipboard.writeText(file.content);
      setCopiedPath(file.path);
      setTimeout(() => setCopiedPath(null), 1800);
    } catch {
      // Silent fallback if clipboard API is unavailable
    }
  };

  const renderIcon = (lang: GeneratedFile['language']) => {
    if (lang === 'mcfunction') return <FileCode className="w-3.5 h-3.5 text-blue-700 shrink-0" />;
    if (lang === 'json') return <FileJson className="w-3.5 h-3.5 text-amber-700 shrink-0" />;
    return <FileText className="w-3.5 h-3.5 text-slate-500 shrink-0" />;
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-[290px_1fr] min-h-[520px]">
      {/* File Tree Sidebar */}
      <div className="border-b lg:border-b-0 lg:border-r border-slate-200 bg-slate-50/70 flex flex-col">
        <div className="p-3 border-b border-slate-200">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter pack files..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700 text-slate-900 placeholder:text-slate-400"
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
            <span className="tabular-nums">{filteredFiles.length} of {files.length} files</span>
            <span>+ pack.png (64×64)</span>
          </div>
          <div
            className={`mt-2 flex items-center gap-1.5 text-[11px] font-medium ${
              issues.length === 0 ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {issues.length === 0 ? (
              <>
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>Syntax check passed ({files.length} files)</span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>{issues.length} syntax issue{issues.length === 1 ? '' : 's'} detected</span>
              </>
            )}
          </div>
        </div>

        <div className="overflow-y-auto flex-1 max-h-[320px] lg:max-h-[470px] divide-y divide-slate-100">
          {filteredFiles.length === 0 ? (
            <div className="p-4 text-xs text-slate-500">
              No files match &ldquo;{query}&rdquo;. Clear the search box to view all datapack files.
            </div>
          ) : (
            filteredFiles.map((file) => {
              const isSelected = activeFile?.path === file.path;
              const shortName = file.path.split('/').pop() ?? file.path;
              const folder = file.path.includes('/')
                ? file.path.slice(0, file.path.lastIndexOf('/'))
                : 'root';
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedPath(file.path)}
                  className={`w-full text-left px-3 py-2.5 transition-colors flex items-start gap-2.5 cursor-pointer ${
                    isSelected
                      ? 'bg-blue-50/90 text-slate-900'
                      : 'text-slate-700 hover:bg-slate-100/80'
                  }`}
                >
                  <span className="mt-0.5">{renderIcon(file.language)}</span>
                  <div className="min-w-0 flex-1">
                    <div
                      className={`text-xs font-mono truncate ${
                        isSelected ? 'font-semibold text-blue-800' : 'font-medium text-slate-800'
                      }`}
                    >
                      {shortName}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate mt-0.5">
                      {folder}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Code Pane */}
      {activeFile ? (
        <div className="flex flex-col min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 bg-white">
            <div className="min-w-0">
              <div className="text-xs font-mono font-semibold text-slate-900 truncate">
                {activeFile.path}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                {activeFile.description}
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                {activeFile.content.split('\n').length} lines · {(activeFile.content.length / 1024).toFixed(1)} KB
              </span>
              <button
                type="button"
                onClick={() => handleCopy(activeFile)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedPath === activeFile.path ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy File
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-auto py-3 bg-white max-h-[460px]">
            <SyntaxHighlighter code={activeFile.content} language={activeFile.language} />
          </div>
        </div>
      ) : (
        <div className="p-8 text-sm text-slate-500">Select a file from the pack tree to inspect its contents.</div>
      )}
    </div>
  );
}

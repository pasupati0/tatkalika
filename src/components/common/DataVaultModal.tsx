import React, { useState, useRef } from 'react';
import {
  exportAllGanakaData,
  importAllGanakaData,
  clearAllGanakaData,
} from '@/hooks/useLocalStore';
import { formatDateIN } from '@/utils/formatters';

export const DataVaultControls: React.FC = () => {
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleExport = () => {
    const json = exportAllGanakaData();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ganaka-backup-${formatDateIN(new Date().toISOString().slice(0, 10), '-')}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setStatusMsg('Backup JSON downloaded locally.');
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = importAllGanakaData(String(reader.result ?? ''));
      if (result.ok) {
        setStatusMsg(`Restored ${result.count} saved calculator profiles. Reloading...`);
        setTimeout(() => window.location.reload(), 700);
      } else {
        setStatusMsg(`Import failed: ${result.error}`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleClear = () => {
    if (window.confirm('Clear all saved Ganaka calculator inputs, scenarios, and NRI travel logs from this browser?')) {
      const removed = clearAllGanakaData();
      setStatusMsg(`Cleared ${removed} local storage entries.`);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleExport}
          className="px-3.5 py-2 rounded-lg text-sm font-semibold bg-orange-100 text-brand-800 hover:bg-orange-200 dark:bg-slate-800 dark:text-orange-300 dark:hover:bg-slate-700 transition-colors"
        >
          Export JSON
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="px-3.5 py-2 rounded-lg text-sm font-semibold bg-slate-100 text-slate-800 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors"
        >
          Import JSON
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json"
          onChange={handleImportFile}
          className="hidden"
          aria-label="Import Ganaka Backup JSON"
        />

        <button
          type="button"
          onClick={handleClear}
          className="px-3.5 py-2 rounded-lg text-sm font-semibold bg-red-50 text-red-700 hover:bg-red-100 dark:bg-red-950/50 dark:text-red-300 dark:hover:bg-red-900/50 transition-colors"
        >
          Clear All Local Data
        </button>
      </div>

      {statusMsg && (
        <p className="text-sm font-medium text-brand-700 dark:text-orange-300" role="status">
          {statusMsg}
        </p>
      )}
    </div>
  );
};

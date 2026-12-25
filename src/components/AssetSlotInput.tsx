import React, { useRef, useState } from 'react';
import { Link2, RotateCcw, Upload } from 'lucide-react';
import {
  ASSET_PRESETS,
  AssetSlotKey,
  compressAssetFile,
  validateAssetUrl,
} from '../lib/branding';

interface AssetSlotInputProps {
  slotKey: AssetSlotKey;
  value: string;
  onChange: (nextVal: string) => void;
  description: string;
  fallbackSrc?: string;
}

export const AssetSlotInput: React.FC<AssetSlotInputProps> = ({
  slotKey,
  value,
  onChange,
  description,
  fallbackSrc = '',
}) => {
  const preset = ASSET_PRESETS[slotKey];
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [mode, setMode] = useState<'upload' | 'url'>(
    value && /^https:\/\//i.test(value) ? 'url' : 'upload'
  );
  const [urlDraft, setUrlDraft] = useState(
    value && /^https:\/\//i.test(value) ? value : ''
  );
  const [localError, setLocalError] = useState<string | null>(null);
  const [resWarning, setResWarning] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const previewSrc = (!imgFailed && value) || fallbackSrc;

  const checkDimensions = (w: number, h: number) => {
    const minW = preset.minPrintWidth || 0;
    const minH = preset.minPrintHeight || 0;
    if ((minW > 0 && w < minW) || (minH > 0 && h < minH)) {
      const req = minH > 0 ? `${minW}×${minH} px` : `lebar ${minW} px`;
      setResWarning(
        `Resolusi gambar (${w}×${h} px) cukup kecil untuk cetak A4/F4. Disarankan minimal ${req} agar tetap tajam.`
      );
    } else {
      setResWarning(null);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setLocalError(null);
    setResWarning(null);
    setImgFailed(false);
    try {
      const compressed = await compressAssetFile(file, preset);
      onChange(compressed);
      setUrlDraft('');
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : `Gagal memproses ${preset.label}.`
      );
    }
  };

  const handleApplyUrl = () => {
    setLocalError(null);
    setImgFailed(false);
    const clean = urlDraft.trim();
    if (!clean) {
      onChange('');
      return;
    }
    const validated = validateAssetUrl(clean, preset.maxLength);
    if (validated === null || !/^https:\/\//i.test(validated)) {
      setLocalError('Masukkan tautan gambar valid yang diawali https://');
      return;
    }
    onChange(validated);
  };

  const handleReset = () => {
    setLocalError(null);
    setResWarning(null);
    setImgFailed(false);
    setUrlDraft('');
    onChange('');
  };

  const sizeInfo = value
    ? value.startsWith('data:')
      ? `File tersimpan (~${Math.round(value.length / 1024)} KB)`
      : 'Tautan HTTPS aktif'
    : 'Default / kosong';

  return (
    <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/50 space-y-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-900">{preset.label}</p>
          <p className="text-[11px] text-slate-500 leading-snug">{description}</p>
        </div>
        <span className="text-[10px] font-medium text-slate-500 whitespace-nowrap shrink-0">
          {sizeInfo}
        </span>
      </div>

      <div className="flex items-center gap-3">
        <div className="w-16 h-12 rounded-md border border-slate-200 bg-white flex items-center justify-center p-1 shrink-0 overflow-hidden">
          {previewSrc ? (
            <img
              src={previewSrc}
              alt={preset.label}
              referrerPolicy="no-referrer"
              onLoad={(e) => {
                if (value && (preset.minPrintWidth || preset.minPrintHeight)) {
                  checkDimensions(e.currentTarget.naturalWidth, e.currentTarget.naturalHeight);
                } else {
                  setResWarning(null);
                }
              }}
              onError={() => setImgFailed(true)}
              className="w-full h-full object-contain"
            />
          ) : (
            <span className="text-[10px] text-slate-400">Kosong</span>
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMode('upload')}
              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border ${
                mode === 'upload'
                  ? 'bg-white text-teal-800 border-teal-300'
                  : 'bg-transparent text-slate-600 border-transparent hover:text-slate-900'
              }`}
            >
              <Upload className="w-3 h-3" />
              Upload
            </button>
            <button
              type="button"
              onClick={() => setMode('url')}
              className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border ${
                mode === 'url'
                  ? 'bg-white text-teal-800 border-teal-300'
                  : 'bg-transparent text-slate-600 border-transparent hover:text-slate-900'
              }`}
            >
              <Link2 className="w-3 h-3" />
              URL HTTPS
            </button>
            {value && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-red-700 ml-auto"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            )}
          </div>

          {mode === 'upload' ? (
            <div>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-md"
              >
                <Upload className="w-3.5 h-3.5" />
                Pilih Gambar (PNG/JPG/WEBP/SVG)
              </button>
            </div>
          ) : (
            <div className="flex gap-1.5">
              <input
                type="url"
                value={urlDraft}
                onChange={(e) => setUrlDraft(e.target.value)}
                placeholder="https://contoh.id/aset.png"
                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
              <button
                type="button"
                onClick={handleApplyUrl}
                className="px-2.5 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md shrink-0"
              >
                Pasang
              </button>
            </div>
          )}
        </div>
      </div>

      {imgFailed && (
        <p className="text-[11px] text-amber-800">
          Gambar gagal dimuat — tampilan raport akan memakai fallback default.
        </p>
      )}
      {!imgFailed && resWarning && (
        <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-1">
          {resWarning}
        </p>
      )}
      {localError && <p className="text-[11px] text-red-700">{localError}</p>}
    </div>
  );
};

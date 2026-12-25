import React, { useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import {
  buildPresetTemplate,
  RAPORT_ACCENTS,
  RAPORT_BLOCK_LABELS,
  RAPORT_PRESETS,
} from '../lib/raportTemplates';
import {
  DEFAULT_RAPORT_LABELS,
  RaportAccentColor,
  RaportBlockId,
  RaportPresetId,
  RaportSignatureCount,
  RaportTemplateConfig,
  RaportTemplateLabels,
} from '../types/pesantren';
import { AssetSlotInput } from './AssetSlotInput';

interface RaportTemplateEditorProps {
  value: RaportTemplateConfig;
  onChange: (next: RaportTemplateConfig) => void;
  bgHalaman1Url: string;
  bgHalaman2Url: string;
  onChangeBg1: (next: string) => void;
  onChangeBg2: (next: string) => void;
}

export const RaportTemplateEditor: React.FC<RaportTemplateEditorProps> = ({
  value,
  onChange,
  bgHalaman1Url,
  bgHalaman2Url,
  onChangeBg1,
  onChangeBg2,
}) => {
  const [showAdvancedBlocks, setShowAdvancedBlocks] = useState(false);

  const patch = (partial: Partial<RaportTemplateConfig>) => {
    onChange({ ...value, ...partial });
  };

  const patchMargin = (key: keyof RaportTemplateConfig['marginMm'], raw: string) => {
    const num = Number(raw);
    const min = key === 'topMm' || key === 'bottomMm' ? 6 : 6;
    const max = key === 'topMm' || key === 'bottomMm' ? 45 : 35;
    const safe = Number.isFinite(num) ? Math.min(max, Math.max(min, Math.round(num))) : value.marginMm[key];
    onChange({
      ...value,
      marginMm: { ...value.marginMm, [key]: safe },
    });
  };

  const patchLabel = (key: keyof RaportTemplateLabels, raw: string) => {
    const clean = raw.replace(/[<>]/g, '');
    onChange({
      ...value,
      labels: { ...value.labels, [key]: clean },
    });
  };

  const moveBlock = (index: number, dir: -1 | 1) => {
    const nextOrder: RaportBlockId[] = [...value.blockOrder];
    const target = index + dir;
    if (target < 0 || target >= nextOrder.length) return;
    const temp = nextOrder[index];
    nextOrder[index] = nextOrder[target];
    nextOrder[target] = temp;
    patch({ blockOrder: nextOrder });
  };

  const handleSelectPreset = (presetId: RaportPresetId) => {
    const base = buildPresetTemplate(presetId);
    // Keep client's custom labels/kop/bg toggle while applying preset aesthetic defaults
    onChange({
      ...value,
      preset: presetId,
      accentColor: base.accentColor,
      showBasmalah: base.showBasmalah,
      showWatermark: base.showWatermark,
      signatureCount: base.signatureCount,
      marginMm: { ...base.marginMm },
    });
  };

  const handleResetToPreset = () => {
    onChange(buildPresetTemplate(value.preset));
  };

  const labelFields: Array<{ key: keyof RaportTemplateLabels; label: string; max: number }> = [
    { key: 'judulRaport', label: 'Judul Raport', max: 100 },
    { key: 'judulNilai', label: 'Judul Bagian Nilai', max: 80 },
    { key: 'kolomKitab', label: 'Kolom Kitab / Mapel', max: 50 },
    { key: 'kolomSyafaat', label: 'Kolom Syafaat', max: 30 },
    { key: 'kolomAkhir', label: 'Kolom Nilai Akhir', max: 30 },
    { key: 'kolomPredikat', label: 'Kolom Predikat', max: 30 },
    { key: 'judulCatatan', label: 'Judul Catatan Wali Kelas', max: 80 },
    { key: 'labelPredikatMumtaz', label: 'Predikat Mumtaz', max: 36 },
    { key: 'labelPredikatJayyidJiddan', label: 'Predikat Jayyid Jiddan', max: 36 },
    { key: 'labelPredikatJayyid', label: 'Predikat Jayyid', max: 36 },
    { key: 'labelPredikatMaqbul', label: 'Predikat Maqbul', max: 36 },
    { key: 'labelPredikatPerluBimbingan', label: 'Predikat Perlu Bimbingan', max: 36 },
  ];

  return (
    <div className="border-t border-slate-200 pt-5 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Template &amp; Tata Letak Buku Raport
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Pilih preset bawaan, atur warna aksen, gambar latar halaman, urutan blok, dan label tanpa mengedit kode.
          </p>
        </div>
        <button
          type="button"
          onClick={handleResetToPreset}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg self-start sm:self-auto shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset ke Preset
        </button>
      </div>

      {/* 3 Preset Layout Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {RAPORT_PRESETS.map((p) => {
          const active = value.preset === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => handleSelectPreset(p.id)}
              className={`text-left p-3.5 rounded-xl border transition-colors space-y-1 ${
                active
                  ? 'border-teal-600 bg-teal-50/60 ring-1 ring-teal-600/20'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900">{p.label}</span>
                {active && (
                  <span className="text-[10px] font-semibold text-teal-800">Aktif</span>
                )}
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed">{p.description}</p>
            </button>
          );
        })}
      </div>

      {/* Accent, Kop Mode & Signature Count */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-slate-700">Warna Aksen Utama</p>
          <div className="flex flex-wrap items-center gap-2">
            {(Object.keys(RAPORT_ACCENTS) as RaportAccentColor[]).map((colorKey) => {
              const pal = RAPORT_ACCENTS[colorKey];
              const active = value.accentColor === colorKey;
              return (
                <button
                  key={colorKey}
                  type="button"
                  onClick={() => patch({ accentColor: colorKey })}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                    active
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-full shrink-0 border border-white/60"
                    style={{ backgroundColor: pal.swatchHex }}
                  />
                  {pal.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-medium text-slate-700">Mode Kop Raport</p>
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'logo-teks', label: 'Logo + Teks' },
                { id: 'banner', label: 'Banner Penuh' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => patch({ kopMode: opt.id })}
                className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${
                  value.kopMode === opt.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-medium text-slate-700">Kolom Tanda Tangan</p>
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
            {([1, 2, 3] as RaportSignatureCount[]).map((count) => (
              <button
                key={count}
                type="button"
                onClick={() => patch({ signatureCount: count })}
                className={`py-1.5 text-xs font-semibold rounded-md transition-colors tabular-nums ${
                  value.signatureCount === count
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {count} Kolom
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Visibility Toggles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        {(
          [
            { key: 'showBasmalah', label: 'Tampilkan Basmalah' },
            { key: 'showSyafaat', label: 'Kolom Syafaat' },
            { key: 'showAsrama', label: 'Info Asrama / Kamar' },
            { key: 'showWatermark', label: 'Watermark Logo' },
          ] as const
        ).map((item) => (
          <label
            key={item.key}
            className="flex items-center gap-2.5 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50/70 cursor-pointer hover:bg-slate-100/70 text-xs font-medium text-slate-800"
          >
            <input
              type="checkbox"
              checked={value[item.key]}
              onChange={(e) => patch({ [item.key]: e.target.checked })}
              className="rounded border-slate-300 text-teal-700 focus:ring-teal-700"
            />
            <span>{item.label}</span>
          </label>
        ))}
      </div>

      {/* Custom Page Background / Frame Mode */}
      <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/40 space-y-4">
        <label className="flex items-start justify-between gap-3 cursor-pointer">
          <div>
            <p className="text-xs font-semibold text-slate-900">
              Mode Gambar Latar / Bingkai Kustom Klien
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Unggah gambar bingkai halaman 1 &amp; halaman 2 (PNG/JPG/WEBP terkompresi atau URL HTTPS) lengkap dengan margin aman agar isi tidak menabrak desain.
            </p>
          </div>
          <input
            type="checkbox"
            checked={value.customBgEnabled}
            onChange={(e) => patch({ customBgEnabled: e.target.checked })}
            className="mt-0.5 rounded border-slate-300 text-teal-700 focus:ring-teal-700 shrink-0"
          />
        </label>

        {value.customBgEnabled && (
          <div className="space-y-4 pt-1">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <AssetSlotInput
                slotKey="bgHalaman1Url"
                value={bgHalaman1Url}
                onChange={onChangeBg1}
                description="Bingkai / latar halaman utama raport (rasio portrait A4/F4)."
              />
              <AssetSlotInput
                slotKey="bgHalaman2Url"
                value={bgHalaman2Url}
                onChange={onChangeBg2}
                description="Opsional: bingkai halaman 2 saat memakai mode Pisah 2 Halaman."
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Margin Atas (mm)
                </label>
                <input
                  type="number"
                  min={6}
                  max={45}
                  value={value.marginMm.topMm}
                  onChange={(e) => patchMargin('topMm', e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs tabular-nums bg-white border border-slate-200 rounded-md"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Margin Kanan (mm)
                </label>
                <input
                  type="number"
                  min={6}
                  max={35}
                  value={value.marginMm.rightMm}
                  onChange={(e) => patchMargin('rightMm', e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs tabular-nums bg-white border border-slate-200 rounded-md"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Margin Bawah (mm)
                </label>
                <input
                  type="number"
                  min={6}
                  max={45}
                  value={value.marginMm.bottomMm}
                  onChange={(e) => patchMargin('bottomMm', e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs tabular-nums bg-white border border-slate-200 rounded-md"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Margin Kiri (mm)
                </label>
                <input
                  type="number"
                  min={6}
                  max={35}
                  value={value.marginMm.leftMm}
                  onChange={(e) => patchMargin('leftMm', e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs tabular-nums bg-white border border-slate-200 rounded-md"
                />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Opasitas Latar ({value.bgOpacity ?? 100}%)
                </label>
                <input
                  type="range"
                  min={10}
                  max={100}
                  step={5}
                  value={value.bgOpacity ?? 100}
                  onChange={(e) => patch({ bgOpacity: Number(e.target.value) })}
                  className="w-full accent-teal-700 mt-1.5"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Expandable Block Order & Custom Labels */}
      <div className="border border-slate-200 rounded-xl overflow-hidden">
        <button
          type="button"
          onClick={() => setShowAdvancedBlocks((v) => !v)}
          aria-expanded={showAdvancedBlocks}
          className="w-full px-4 py-3 bg-slate-50/70 hover:bg-slate-100/70 flex items-center justify-between gap-3 text-left transition-colors"
        >
          <div>
            <p className="text-xs font-semibold text-slate-900">
              Susunan Blok Raport &amp; Label Kolom / Predikat
            </p>
            <p className="text-[11px] text-slate-500">
              Ubah urutan bagian raport dan sesuaikan istilah teks tanpa HTML/CSS mentah.
            </p>
          </div>
          {showAdvancedBlocks ? (
            <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
          )}
        </button>

        {showAdvancedBlocks && (
          <div className="p-4 space-y-5 bg-white border-t border-slate-200">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-800">Urutan Blok Halaman</p>
              <div className="space-y-1.5">
                {value.blockOrder.map((blockId, idx) => (
                  <div
                    key={blockId}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50/60"
                  >
                    <span className="text-xs font-medium text-slate-800">
                      <span className="text-slate-400 tabular-nums mr-2">{idx + 1}.</span>
                      {RAPORT_BLOCK_LABELS[blockId]}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveBlock(idx, -1)}
                        aria-label={`Naikkan ${RAPORT_BLOCK_LABELS[blockId]}`}
                        className="p-1 text-slate-600 hover:text-slate-900 hover:bg-white border border-slate-200 rounded disabled:opacity-35"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === value.blockOrder.length - 1}
                        onClick={() => moveBlock(idx, 1)}
                        aria-label={`Turunkan ${RAPORT_BLOCK_LABELS[blockId]}`}
                        className="p-1 text-slate-600 hover:text-slate-900 hover:bg-white border border-slate-200 rounded disabled:opacity-35"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-800">
                Label Kolom &amp; Predikat (Teks Biasa)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {labelFields.map((field) => (
                  <div key={field.key}>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      {field.label}
                    </label>
                    <input
                      type="text"
                      maxLength={field.max}
                      value={value.labels[field.key] ?? DEFAULT_RAPORT_LABELS[field.key]}
                      onChange={(e) => patchLabel(field.key, e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

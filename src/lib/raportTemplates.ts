import {
  DEFAULT_RAPORT_BLOCK_ORDER,
  DEFAULT_RAPORT_LABELS,
  DEFAULT_RAPORT_TEMPLATE,
  PredikatAkademik,
  RaportAccentColor,
  RaportBlockId,
  RaportCustomMargin,
  RaportPresetId,
  RaportSignatureCount,
  RaportTemplateConfig,
  RaportTemplateLabels,
} from '../types/pesantren';

export interface RaportPresetMeta {
  id: RaportPresetId;
  label: string;
  description: string;
  defaults: Partial<RaportTemplateConfig>;
}

export const RAPORT_PRESETS: RaportPresetMeta[] = [
  {
    id: 'klasik',
    label: 'Klasik Pesantren',
    description: 'Bingkai ganda formal, kop terbingkai, dan blok pengesahan bergaya kitab klasik.',
    defaults: {
      preset: 'klasik',
      accentColor: 'emerald',
      showBasmalah: true,
      showWatermark: true,
      signatureCount: 3,
      marginMm: { topMm: 16, rightMm: 14, bottomMm: 16, leftMm: 14 },
    },
  },
  {
    id: 'minimalis',
    label: 'Bersih Minimalis',
    description: 'Tata letak modern yang lapang, fokus pada keterbacaan nilai dan catatan.',
    defaults: {
      preset: 'minimalis',
      accentColor: 'teal',
      showBasmalah: true,
      showWatermark: true,
      signatureCount: 3,
      marginMm: { topMm: 14, rightMm: 12, bottomMm: 14, leftMm: 12 },
    },
  },
  {
    id: 'ringkas',
    label: 'Ringkas Tabel',
    description: 'Header kompak dan baris tabel rapat agar banyak mata pelajaran muat dalam satu lembar.',
    defaults: {
      preset: 'ringkas',
      accentColor: 'navy',
      showBasmalah: false,
      showWatermark: false,
      signatureCount: 2,
      marginMm: { topMm: 10, rightMm: 10, bottomMm: 10, leftMm: 10 },
    },
  },
];

export interface AccentPalette {
  id: RaportAccentColor;
  label: string;
  swatchHex: string;
  textPrimary: string;
  textMuted: string;
  borderStrong: string;
  borderSoft: string;
  bgSoft: string;
  tableHeaderBg: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  btnBg: string;
  btnHover: string;
}

export const RAPORT_ACCENTS: Record<RaportAccentColor, AccentPalette> = {
  teal: {
    id: 'teal',
    label: 'Teal',
    swatchHex: '#0f766e',
    textPrimary: 'text-teal-800',
    textMuted: 'text-teal-700',
    borderStrong: 'border-teal-800',
    borderSoft: 'border-teal-200',
    bgSoft: 'bg-teal-50/70',
    tableHeaderBg: 'bg-teal-50/90',
    badgeBg: 'bg-teal-50',
    badgeText: 'text-teal-800',
    badgeBorder: 'border-teal-200',
    btnBg: 'bg-teal-700',
    btnHover: 'hover:bg-teal-800',
  },
  emerald: {
    id: 'emerald',
    label: 'Emerald',
    swatchHex: '#065f46',
    textPrimary: 'text-emerald-900',
    textMuted: 'text-emerald-800',
    borderStrong: 'border-emerald-900',
    borderSoft: 'border-emerald-200',
    bgSoft: 'bg-emerald-50/70',
    tableHeaderBg: 'bg-emerald-50/90',
    badgeBg: 'bg-emerald-50',
    badgeText: 'text-emerald-900',
    badgeBorder: 'border-emerald-200',
    btnBg: 'bg-emerald-800',
    btnHover: 'hover:bg-emerald-900',
  },
  navy: {
    id: 'navy',
    label: 'Navy',
    swatchHex: '#1e3a8a',
    textPrimary: 'text-blue-950',
    textMuted: 'text-blue-900',
    borderStrong: 'border-blue-950',
    borderSoft: 'border-blue-200',
    bgSoft: 'bg-blue-50/70',
    tableHeaderBg: 'bg-blue-50/90',
    badgeBg: 'bg-blue-50',
    badgeText: 'text-blue-950',
    badgeBorder: 'border-blue-200',
    btnBg: 'bg-blue-900',
    btnHover: 'hover:bg-blue-950',
  },
  slate: {
    id: 'slate',
    label: 'Slate',
    swatchHex: '#334155',
    textPrimary: 'text-slate-900',
    textMuted: 'text-slate-700',
    borderStrong: 'border-slate-900',
    borderSoft: 'border-slate-300',
    bgSoft: 'bg-slate-100/80',
    tableHeaderBg: 'bg-slate-100',
    badgeBg: 'bg-slate-100',
    badgeText: 'text-slate-800',
    badgeBorder: 'border-slate-300',
    btnBg: 'bg-slate-800',
    btnHover: 'hover:bg-slate-900',
  },
};

export const RAPORT_BLOCK_LABELS: Record<RaportBlockId, string> = {
  identitas: 'Identitas Santri',
  nilai: 'Tabel Nilai & Dirosah',
  ringkasan: 'Ringkasan Nilai & Absensi',
  catatan: 'Catatan Wali Kelas',
  tandaTangan: 'Area Tanda Tangan & Stempel',
};

function clampNumber(val: unknown, min: number, max: number, fallback: number): number {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

function cleanLabel(val: unknown, fallback: string, maxLen = 80): string {
  if (typeof val !== 'string') return fallback;
  const cleaned = val.replace(/[<>]/g, '').trim().slice(0, maxLen);
  return cleaned || fallback;
}

export function normalizeBlockOrder(order?: unknown): RaportBlockId[] {
  if (!Array.isArray(order)) return [...DEFAULT_RAPORT_BLOCK_ORDER];
  const validSet = new Set<RaportBlockId>(DEFAULT_RAPORT_BLOCK_ORDER);
  const seen = new Set<RaportBlockId>();
  const result: RaportBlockId[] = [];
  for (const item of order) {
    if (typeof item === 'string' && validSet.has(item as RaportBlockId)) {
      const id = item as RaportBlockId;
      if (!seen.has(id)) {
        seen.add(id);
        result.push(id);
      }
    }
  }
  for (const id of DEFAULT_RAPORT_BLOCK_ORDER) {
    if (!seen.has(id)) result.push(id);
  }
  return result;
}

export function normalizeRaportTemplate(raw?: Partial<RaportTemplateConfig> | null): RaportTemplateConfig {
  const preset: RaportPresetId =
    raw?.preset === 'klasik' || raw?.preset === 'minimalis' || raw?.preset === 'ringkas'
      ? raw.preset
      : DEFAULT_RAPORT_TEMPLATE.preset;

  const accentColor: RaportAccentColor =
    raw?.accentColor === 'teal' ||
    raw?.accentColor === 'emerald' ||
    raw?.accentColor === 'navy' ||
    raw?.accentColor === 'slate'
      ? raw.accentColor
      : DEFAULT_RAPORT_TEMPLATE.accentColor;

  const kopMode = raw?.kopMode === 'banner' ? 'banner' : 'logo-teks';

  const sigRaw = Number(raw?.signatureCount);
  const signatureCount: RaportSignatureCount =
    sigRaw === 1 || sigRaw === 2 || sigRaw === 3 ? sigRaw : 3;

  const m = raw?.marginMm;
  const marginMm: RaportCustomMargin = {
    topMm: clampNumber(m?.topMm, 6, 45, DEFAULT_RAPORT_TEMPLATE.marginMm.topMm),
    rightMm: clampNumber(m?.rightMm, 6, 35, DEFAULT_RAPORT_TEMPLATE.marginMm.rightMm),
    bottomMm: clampNumber(m?.bottomMm, 6, 45, DEFAULT_RAPORT_TEMPLATE.marginMm.bottomMm),
    leftMm: clampNumber(m?.leftMm, 6, 35, DEFAULT_RAPORT_TEMPLATE.marginMm.leftMm),
  };

  const l = raw?.labels;
  const labels: Required<RaportTemplateLabels> = {
    judulRaport: cleanLabel(l?.judulRaport, DEFAULT_RAPORT_LABELS.judulRaport, 100),
    judulNilai: cleanLabel(l?.judulNilai, DEFAULT_RAPORT_LABELS.judulNilai, 80),
    kolomKitab: cleanLabel(l?.kolomKitab, DEFAULT_RAPORT_LABELS.kolomKitab, 50),
    kolomSyafaat: cleanLabel(l?.kolomSyafaat, DEFAULT_RAPORT_LABELS.kolomSyafaat, 30),
    kolomAkhir: cleanLabel(l?.kolomAkhir, DEFAULT_RAPORT_LABELS.kolomAkhir, 30),
    kolomPredikat: cleanLabel(l?.kolomPredikat, DEFAULT_RAPORT_LABELS.kolomPredikat, 30),
    judulCatatan: cleanLabel(l?.judulCatatan, DEFAULT_RAPORT_LABELS.judulCatatan, 80),
    labelPredikatMumtaz: cleanLabel(l?.labelPredikatMumtaz, DEFAULT_RAPORT_LABELS.labelPredikatMumtaz, 36),
    labelPredikatJayyidJiddan: cleanLabel(l?.labelPredikatJayyidJiddan, DEFAULT_RAPORT_LABELS.labelPredikatJayyidJiddan, 36),
    labelPredikatJayyid: cleanLabel(l?.labelPredikatJayyid, DEFAULT_RAPORT_LABELS.labelPredikatJayyid, 36),
    labelPredikatMaqbul: cleanLabel(l?.labelPredikatMaqbul, DEFAULT_RAPORT_LABELS.labelPredikatMaqbul, 36),
    labelPredikatPerluBimbingan: cleanLabel(
      l?.labelPredikatPerluBimbingan,
      DEFAULT_RAPORT_LABELS.labelPredikatPerluBimbingan,
      36
    ),
  };

  return {
    preset,
    accentColor,
    kopMode,
    showBasmalah: typeof raw?.showBasmalah === 'boolean' ? raw.showBasmalah : true,
    showSyafaat: typeof raw?.showSyafaat === 'boolean' ? raw.showSyafaat : true,
    showAsrama: typeof raw?.showAsrama === 'boolean' ? raw.showAsrama : true,
    showWatermark: typeof raw?.showWatermark === 'boolean' ? raw.showWatermark : true,
    customBgEnabled: typeof raw?.customBgEnabled === 'boolean' ? raw.customBgEnabled : false,
    bgOpacity: clampNumber(raw?.bgOpacity, 10, 100, 100),
    marginMm,
    blockOrder: normalizeBlockOrder(raw?.blockOrder),
    signatureCount,
    labels,
  };
}

export function buildPresetTemplate(presetId: RaportPresetId): RaportTemplateConfig {
  const meta = RAPORT_PRESETS.find((p) => p.id === presetId) || RAPORT_PRESETS[1];
  return normalizeRaportTemplate({
    ...DEFAULT_RAPORT_TEMPLATE,
    ...meta.defaults,
    blockOrder: [...DEFAULT_RAPORT_BLOCK_ORDER],
    labels: { ...DEFAULT_RAPORT_LABELS },
  });
}

export function resolvePredikatDisplay(
  predikat: PredikatAkademik,
  labels?: RaportTemplateLabels
): string {
  switch (predikat) {
    case 'Mumtaz':
      return labels?.labelPredikatMumtaz || DEFAULT_RAPORT_LABELS.labelPredikatMumtaz;
    case 'Jayyid Jiddan':
      return labels?.labelPredikatJayyidJiddan || DEFAULT_RAPORT_LABELS.labelPredikatJayyidJiddan;
    case 'Jayyid':
      return labels?.labelPredikatJayyid || DEFAULT_RAPORT_LABELS.labelPredikatJayyid;
    case 'Maqbul':
      return labels?.labelPredikatMaqbul || DEFAULT_RAPORT_LABELS.labelPredikatMaqbul;
    case 'Perlu Bimbingan':
      return labels?.labelPredikatPerluBimbingan || DEFAULT_RAPORT_LABELS.labelPredikatPerluBimbingan;
    default:
      return predikat;
  }
}

export function sanitizeTemplateForFirestore(cfg: RaportTemplateConfig): RaportTemplateConfig {
  const n = normalizeRaportTemplate(cfg);
  return {
    preset: n.preset,
    accentColor: n.accentColor,
    kopMode: n.kopMode,
    showBasmalah: n.showBasmalah,
    showSyafaat: n.showSyafaat,
    showAsrama: n.showAsrama,
    showWatermark: n.showWatermark,
    customBgEnabled: n.customBgEnabled,
    bgOpacity: n.bgOpacity ?? 100,
    marginMm: { ...n.marginMm },
    blockOrder: [...n.blockOrder],
    signatureCount: n.signatureCount,
    labels: { ...n.labels },
  };
}

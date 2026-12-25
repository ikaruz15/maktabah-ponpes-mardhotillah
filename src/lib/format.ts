import {
  BobotKategori,
  DEFAULT_BOBOT_KATEGORI,
  NilaiKategori,
  PredikatAkademik,
} from '../types/pesantren';

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export function formatTanggalIndonesia(dateStr: string): string {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatBulanIndonesia(monthStr: string): string {
  if (!monthStr || !/^\d{4}-\d{2}$/.test(monthStr)) return monthStr;
  const [y, m] = monthStr.split('-').map(Number);
  const date = new Date(y, m - 1, 1);
  return new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function sanitizeIdSegment(val: string): string {
  return val
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'item';
}

export function hitungRataDasarLaporan(
  nilai1: number,
  nilai2: number,
  nilai3: number,
  aspekTambahan: { nama: string; nilai: number }[] = []
): number {
  const scores = [nilai1, nilai2, nilai3, ...aspekTambahan.map((a) => a.nilai)];
  if (scores.length === 0) return 0;
  const total = scores.reduce((sum, val) => sum + (Number(val) || 0), 0);
  return Math.round(total / scores.length);
}

export function hitungRataLaporan(
  nilai1: number,
  nilai2: number,
  nilai3: number,
  aspekTambahan: { nama: string; nilai: number }[] = [],
  nilaiSyafaat = 0
): number {
  const dasar = hitungRataDasarLaporan(nilai1, nilai2, nilai3, aspekTambahan);
  const syafaat = Math.max(0, Number(nilaiSyafaat) || 0);
  return Math.min(100, dasar + syafaat);
}

export function hitungPredikat(
  nilaiTahfidz: number,
  nilaiDiniyah: number,
  nilaiAkhlak: number,
  aspekTambahan: { nama: string; nilai: number }[] = [],
  nilaiSyafaat = 0
): PredikatAkademik {
  const rata = hitungRataLaporan(
    nilaiTahfidz,
    nilaiDiniyah,
    nilaiAkhlak,
    aspekTambahan,
    nilaiSyafaat
  );
  if (rata >= 90) return 'Mumtaz';
  if (rata >= 80) return 'Jayyid Jiddan';
  if (rata >= 70) return 'Jayyid';
  if (rata >= 60) return 'Maqbul';
  return 'Perlu Bimbingan';
}

export function downloadCSV(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escapeCell = (cell: string | number) => {
    const str = String(cell ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function formatDateInputToDDMMYYYY(isoDate: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
    const [y, m, d] = isoDate.split('-');
    return `${d}${m}${y}`;
  }
  const now = new Date();
  const d = String(now.getDate()).padStart(2, '0');
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const y = String(now.getFullYear());
  return `${d}${m}${y}`;
}

export function generateNextNisnPPMT(
  existingNisList: string[],
  pondokCode = 'PPMT',
  isoDateOrDDMMYYYY?: string
): string {
  const datePart =
    isoDateOrDDMMYYYY && /^\d{8}$/.test(isoDateOrDDMMYYYY)
      ? isoDateOrDDMMYYYY
      : formatDateInputToDDMMYYYY(isoDateOrDDMMYYYY || getTodayISO());

  const prefix = `${pondokCode}${datePart}`;
  const usedNumbers = new Set<number>();

  existingNisList.forEach((raw) => {
    const val = (raw || '').trim().toUpperCase();
    if (val.startsWith(prefix)) {
      const suffix = val.slice(prefix.length);
      if (/^\d{4}$/.test(suffix)) {
        usedNumbers.add(Number(suffix));
      }
    } else if (val.startsWith(pondokCode) && /^\d{4}$/.test(val.slice(-4)) && val.length === pondokCode.length + 12) {
      usedNumbers.add(Number(val.slice(-4)));
    }
  });

  let nextNum = 1;
  while (
    usedNumbers.has(nextNum) ||
    existingNisList.some(
      (n) =>
        (n || '').trim().toUpperCase() ===
        `${prefix}${String(nextNum).padStart(4, '0')}`
    )
  ) {
    nextNum += 1;
  }

  return `${prefix}${String(nextNum).padStart(4, '0')}`;
}

export function generateDocId(prefix: string, slug?: string): string {
  const cleanPrefix = sanitizeIdSegment(prefix).slice(0, 16);
  const cleanSlug = slug ? sanitizeIdSegment(slug).slice(0, 40) : '';
  let uniquePart = '';
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    uniquePart = crypto.randomUUID().replace(/-/g, '').slice(0, 8);
  } else {
    uniquePart = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  }
  return cleanSlug
    ? `${cleanPrefix}-${cleanSlug}-${uniquePart}`
    : `${cleanPrefix}-${uniquePart}`;
}

export function hitungNilaiBerbobot(
  nilaiKategori?: NilaiKategori,
  bobotKategori: BobotKategori = DEFAULT_BOBOT_KATEGORI
): number | null {
  if (!nilaiKategori) return null;
  const parts: Array<{ score: number; weight: number }> = [];
  if (typeof nilaiKategori.harian === 'number' && !Number.isNaN(nilaiKategori.harian)) {
    parts.push({ score: Math.min(100, Math.max(0, nilaiKategori.harian)), weight: Math.max(0, bobotKategori.harian || 0) });
  }
  if (typeof nilaiKategori.pts === 'number' && !Number.isNaN(nilaiKategori.pts)) {
    parts.push({ score: Math.min(100, Math.max(0, nilaiKategori.pts)), weight: Math.max(0, bobotKategori.pts || 0) });
  }
  if (typeof nilaiKategori.pas === 'number' && !Number.isNaN(nilaiKategori.pas)) {
    parts.push({ score: Math.min(100, Math.max(0, nilaiKategori.pas)), weight: Math.max(0, bobotKategori.pas || 0) });
  }
  if (typeof nilaiKategori.praktikHafalan === 'number' && !Number.isNaN(nilaiKategori.praktikHafalan)) {
    parts.push({ score: Math.min(100, Math.max(0, nilaiKategori.praktikHafalan)), weight: Math.max(0, bobotKategori.praktikHafalan || 0) });
  }
  const totalWeight = parts.reduce((sum, p) => sum + p.weight, 0);
  if (parts.length === 0 || totalWeight <= 0) return null;
  const weightedSum = parts.reduce((sum, p) => sum + p.score * p.weight, 0);
  return Math.round(weightedSum / totalWeight);
}

export function containsArabicText(text: string): boolean {
  if (!text) return false;
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text);
}

export function getPredikatArab(predikat: PredikatAkademik): string {
  switch (predikat) {
    case 'Mumtaz':
      return 'مُمْتَازٌ';
    case 'Jayyid Jiddan':
      return 'جَيِّدٌ جِدًّا';
    case 'Jayyid':
      return 'جَيِّدٌ';
    case 'Maqbul':
      return 'مَقْبُوْلٌ';
    default:
      return 'يَحْتَاجُ إِلَى إِرْشَادٍ';
  }
}

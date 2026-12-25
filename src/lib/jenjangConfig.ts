import { JenjangAkses, JenjangPendidikan, StaffAdmin, SUPER_ADMIN_EMAIL } from '../types/pesantren';

export interface JenjangRubricConfig {
  id: JenjangPendidikan;
  label: string;
  shortLabel: string;
  defaultKelas: string;
  defaultAsrama: string;
  capaianLabel: string;
  capaianPlaceholder: string;
  materiLabel: string;
  materiPlaceholder: string;
  nilai1Label: string;
  nilai2Label: string;
  nilai3Label: string;
  suggestedAspek: string[];
}

export const JENJANG_LIST: JenjangPendidikan[] = ['TPQ', 'Madin', 'Sekolah'];

export const JENJANG_RUBRICS: Record<JenjangPendidikan, JenjangRubricConfig> = {
  TPQ: {
    id: 'TPQ',
    label: 'TPQ (Taman Pendidikan Al-Qur’an)',
    shortLabel: 'TPQ',
    defaultKelas: 'Jilid 3',
    defaultAsrama: 'Non-Asrama / Sore',
    capaianLabel: 'Capaian Jilid / Surat Pendek',
    capaianPlaceholder: "Contoh: Yanbu'a Jilid 3 hal. 20 / Al-Balad",
    materiLabel: 'Buku Pegangan / Materi Pokok',
    materiPlaceholder: 'Contoh: Iqro Jilid 4, Doa Harian & Wudhu',
    nilai1Label: 'Bacaan & Tajwid',
    nilai2Label: 'Hafalan Doa & Surat',
    nilai3Label: 'Adab & Kedisiplinan',
    suggestedAspek: ['Kelancaran Makhraj', 'Menulis Huruf Hijaiyah', 'Praktik Shalat'],
  },
  Madin: {
    id: 'Madin',
    label: 'Madin (Madrasah Diniyah)',
    shortLabel: 'Madin',
    defaultKelas: 'Wustha 1',
    defaultAsrama: 'Asrama Al-Farabi',
    capaianLabel: 'Setoran Hafalan / Nadhom',
    capaianPlaceholder: 'Contoh: Nadhom Imrithi Bait 1-30 / Al-Mulk',
    materiLabel: 'Kitab / Dirosah Utama',
    materiPlaceholder: 'Contoh: Safinatun Najah, Jurumiyah',
    nilai1Label: 'Hafalan & Setoran',
    nilai2Label: 'Pemahaman Kitab',
    nilai3Label: 'Akhlak & Ibadah',
    suggestedAspek: ["Qira'atul Kutub", 'Nahwu Shorof', 'Fiqih Ibadah', 'Tauhid'],
  },
  Sekolah: {
    id: 'Sekolah',
    label: 'Sekolah Formal (SD / SMP / SMA)',
    shortLabel: 'Sekolah',
    defaultKelas: 'Kelas 7A',
    defaultAsrama: 'Asrama Pelajar',
    capaianLabel: 'Capaian Kompetensi / Proyek',
    capaianPlaceholder: 'Contoh: Bab 3 Aljabar & Praktik Sains',
    materiLabel: 'Mata Pelajaran / Tema',
    materiPlaceholder: 'Contoh: Matematika, IPA, Bahasa Arab',
    nilai1Label: 'Pengetahuan (Kognitif)',
    nilai2Label: 'Keterampilan (Praktik)',
    nilai3Label: 'Sikap & Kedisiplinan',
    suggestedAspek: ['Matematika', 'Bahasa Indonesia', 'Bahasa Inggris', 'IPA / IPS', 'PAI'],
  },
};

export function getJenjangLabel(jenjang: JenjangAkses): string {
  if (jenjang === 'Semua') return 'Semua Jenjang';
  return JENJANG_RUBRICS[jenjang]?.shortLabel || jenjang;
}

// =============================================================================
// PENGATURAN DAFTAR DIROSAH / PELAJARAN PER JENJANG (Edit Developer)
// Tambahkan atau ubah pelajaran/kitab default di bawah ini untuk tiap jenjang.
// Selain di file ini, Admin/Asatidz juga bisa menambah via menu Kelola Dirosah.
// =============================================================================
export const DEFAULT_DIROSAH_BY_JENJANG: Record<
  JenjangPendidikan,
  Array<{ nama: string; keterangan: string }>
> = {
  TPQ: [
    { nama: "Yanbu'a / Iqro Dasar", keterangan: 'Bacaan huruf hijaiyah & tajwid dasar' },
    { nama: 'Tajwid & Makharijul Huruf', keterangan: 'Kelancaran membaca Al-Qur’an' },
    { nama: 'Doa Harian & Surat Pendek', keterangan: 'Hafalan Juz Amma & doa sehari-hari' },
    { nama: 'Praktik Wudhu & Shalat', keterangan: 'Pembiasaan ibadah harian santri TPQ' },
    { nama: "Menulis Arab / Imla'", keterangan: 'Keterampilan menulis huruf hijaiyah' },
  ],
  Madin: [
    { nama: 'Safinatun Najah (Fiqih)', keterangan: 'Fiqih ibadah dasar' },
    { nama: 'Fathul Qarib (Fiqih Lanjutan)', keterangan: 'Kajian fiqih kitab kuning' },
    { nama: 'Jurumiyah (Nahwu)', keterangan: 'Kaidah dasar bahasa Arab' },
    { nama: 'Imrithi (Nahwu Lanjutan)', keterangan: 'Nadhom kaidah nahwu' },
    { nama: 'Shorof / Amtsilah Tashrifiyah', keterangan: 'Perubahan bentuk kata bahasa Arab' },
    { nama: 'Aqidatul Awam (Tauhid)', keterangan: 'Dasar akidah Ahlussunnah' },
    { nama: "Ta'lim Muta'allim (Akhlak)", keterangan: 'Adab menuntut ilmu' },
  ],
  Sekolah: [
    { nama: 'Matematika', keterangan: 'Mata pelajaran wajib sekolah' },
    { nama: 'Bahasa Indonesia', keterangan: 'Literasi & tata bahasa' },
    { nama: 'Bahasa Inggris', keterangan: 'Komunikasi & pemahaman teks' },
    { nama: 'Bahasa Arab', keterangan: 'Bahasa Arab formal sekolah' },
    { nama: 'IPA (Ilmu Pengetahuan Alam)', keterangan: 'Sains & praktikum' },
    { nama: 'IPS (Ilmu Pengetahuan Sosial)', keterangan: 'Sejarah, geografi & ekonomi' },
    { nama: 'PAI & Budi Pekerti', keterangan: 'Pendidikan agama Islam formal' },
    { nama: 'PKn (Pendidikan Kewarganegaraan)', keterangan: 'Wawasan kebangsaan' },
  ],
};

// =============================================================================
// PENGATURAN JENIS KELAS / MARHALAH / JILID PER JENJANG (Edit Developer)
// Tambahkan atau ubah daftar kelas default di bawah ini untuk setiap jenjang.
// Selain di file ini, Admin juga dapat menambah kelas langsung melalui aplikasi.
// =============================================================================
export const DEFAULT_KELAS_BY_JENJANG: Record<JenjangPendidikan, string[]> = {
  TPQ: [
    'Jilid 1',
    'Jilid 2',
    'Jilid 3',
    'Jilid 4',
    'Jilid 5',
    'Jilid 6',
    'Al-Qur’an & Tajwid',
    'Tahfidz Anak',
  ],
  Madin: [
    "I'dad (Persiapan)",
    'Ula 1',
    'Ula 2',
    'Ula 3',
    'Wustha 1',
    'Wustha 2',
    'Wustha 3',
    'Ulya 1',
    'Ulya 2',
  ],
  Sekolah: [
    'Kelas 1 (SD/MI)',
    'Kelas 2 (SD/MI)',
    'Kelas 3 (SD/MI)',
    'Kelas 4 (SD/MI)',
    'Kelas 5 (SD/MI)',
    'Kelas 6 (SD/MI)',
    'Kelas 7A (SMP)',
    'Kelas 7B (SMP)',
    'Kelas 8A (SMP)',
    'Kelas 8B (SMP)',
    'Kelas 9A (SMP)',
    'Kelas 9B (SMP)',
    'Kelas 10 (MA/SMA)',
    'Kelas 11 (MA/SMA)',
    'Kelas 12 (MA/SMA)',
  ],
};

export function getKelasOptionsForJenjang(
  jenjang: JenjangPendidikan,
  customKelasMap?: Partial<Record<JenjangPendidikan, string[]>>
): string[] {
  const custom = customKelasMap?.[jenjang];
  const base = custom && custom.length > 0 ? custom : DEFAULT_KELAS_BY_JENJANG[jenjang] || [];
  const seen = new Set<string>();
  const result: string[] = [];
  base.forEach((k) => {
    const clean = k.trim();
    if (clean && !seen.has(clean.toLowerCase())) {
      seen.add(clean.toLowerCase());
      result.push(clean);
    }
  });
  return result;
}

export function computeSharedEmailsForJenjang(
  targetJenjang: JenjangAkses,
  staffList: StaffAdmin[],
  currentUserEmail?: string | null
): string[] {
  const allowedStaffEmails = staffList
    .filter(
      (s) =>
        targetJenjang === 'Semua' ||
        s.jenjangAkses === 'Semua' ||
        s.jenjangAkses === targetJenjang ||
        s.role === 'muassis' ||
        s.role === 'admin' ||
        s.role === 'bendahara'
    )
    .map((s) => s.email);

  return Array.from(
    new Set([SUPER_ADMIN_EMAIL, currentUserEmail || '', ...allowedStaffEmails].filter(Boolean))
  ).slice(0, 25);
}

export function computePayrollSharedEmails(
  staffList: StaffAdmin[],
  currentUserEmail?: string | null
): string[] {
  const payrollStaffEmails = staffList
    .filter((s) => s.role === 'muassis' || s.role === 'bendahara')
    .map((s) => s.email);

  const validCurrent =
    currentUserEmail === SUPER_ADMIN_EMAIL ||
    payrollStaffEmails.includes(currentUserEmail || '')
      ? currentUserEmail || ''
      : '';

  return Array.from(
    new Set([SUPER_ADMIN_EMAIL, validCurrent, ...payrollStaffEmails].filter(Boolean))
  ).slice(0, 25);
}

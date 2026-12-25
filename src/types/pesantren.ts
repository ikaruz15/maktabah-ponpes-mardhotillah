import { Timestamp } from 'firebase/firestore';

export type StaffRole = 'muassis' | 'admin' | 'akademik' | 'bendahara';
export type JenjangPendidikan = 'TPQ' | 'Madin' | 'Sekolah';
export type JenjangAkses = 'Semua' | JenjangPendidikan;
export type JenisKelamin = 'Putra' | 'Putri';
export type StatusSantri =
  | 'Menetap'
  | 'Kalong'
  | 'Alumni'
  | 'Dikeluarkan'
  | 'Aktif'
  | 'Izin Pulang';
export type StatusPengajar = 'Aktif' | 'Cuti';
export type StatusAbsensi = 'Hadir' | 'Sakit' | 'Izin' | 'Alfa';
export type SesiAbsensi = 'Harian' | 'Subuh' | 'Diniyah' | 'Tahfidz';
export type JenisPeriode = 'Pekanan' | 'Bulanan' | 'Semester';
export type SemesterAktif = 'Ganjil' | 'Genap';
export type StatusVerifikasi = 'Draf' | 'Diajukan' | 'Dikunci';
export type PredikatAkademik = 'Mumtaz' | 'Jayyid Jiddan' | 'Jayyid' | 'Maqbul' | 'Perlu Bimbingan';
export type StatusPembayaran = 'Draf' | 'Disetujui' | 'Dibayar';

export const SUPER_ADMIN_EMAIL = 'muhamadaliidris97@gmail.com';
export const STAFF_EMAIL_DOMAIN = 'maktab.staff';
export const PONDOK_CODE = 'PPMT';
export const DEFAULT_KKM = 60;
export const DEFAULT_NAMA_PONDOK = 'Maktab';
export const DEFAULT_FAVICON_URL = '/logo-madrasah.svg';
export const DEFAULT_TAHUN_AJARAN = '2026/2027';
export const DEFAULT_SEMESTER: SemesterAktif = 'Ganjil';

export interface BobotKategori {
  harian: number;
  pts: number;
  pas: number;
  praktikHafalan?: number;
}

export const DEFAULT_BOBOT_KATEGORI: BobotKategori = {
  harian: 30,
  pts: 25,
  pas: 35,
  praktikHafalan: 10,
};

export interface NilaiKategori {
  harian?: number;
  pts?: number;
  pas?: number;
  praktikHafalan?: number;
}

export type RaportPresetId = 'klasik' | 'minimalis' | 'ringkas';
export type RaportAccentColor = 'teal' | 'emerald' | 'navy' | 'slate';
export type RaportKopMode = 'logo-teks' | 'banner';
export type RaportBlockId = 'identitas' | 'nilai' | 'ringkasan' | 'catatan' | 'tandaTangan';
export type RaportSignatureCount = 1 | 2 | 3;

export interface RaportTemplateLabels {
  judulRaport?: string;
  judulNilai?: string;
  kolomKitab?: string;
  kolomSyafaat?: string;
  kolomAkhir?: string;
  kolomPredikat?: string;
  judulCatatan?: string;
  labelPredikatMumtaz?: string;
  labelPredikatJayyidJiddan?: string;
  labelPredikatJayyid?: string;
  labelPredikatMaqbul?: string;
  labelPredikatPerluBimbingan?: string;
}

export interface RaportCustomMargin {
  topMm: number;
  rightMm: number;
  bottomMm: number;
  leftMm: number;
}

export interface RaportTemplateConfig {
  preset: RaportPresetId;
  accentColor: RaportAccentColor;
  kopMode: RaportKopMode;
  showBasmalah: boolean;
  showSyafaat: boolean;
  showAsrama: boolean;
  showWatermark: boolean;
  customBgEnabled: boolean;
  bgOpacity?: number;
  marginMm: RaportCustomMargin;
  blockOrder: RaportBlockId[];
  signatureCount: RaportSignatureCount;
  labels: RaportTemplateLabels;
}

export const DEFAULT_RAPORT_BLOCK_ORDER: RaportBlockId[] = [
  'identitas',
  'nilai',
  'ringkasan',
  'catatan',
  'tandaTangan',
];

export const DEFAULT_RAPORT_LABELS: Required<RaportTemplateLabels> = {
  judulRaport: 'Laporan Hasil Belajar & Perkembangan Santri (Raport)',
  judulNilai: 'Capaian Hasil Belajar & Dirosah',
  kolomKitab: 'Kitab / Dirosah & Capaian',
  kolomSyafaat: 'Syafaat',
  kolomAkhir: 'Akhir',
  kolomPredikat: 'Predikat',
  judulCatatan: 'Catatan Wali Kelas & Perkembangan Adab',
  labelPredikatMumtaz: 'Mumtaz',
  labelPredikatJayyidJiddan: 'Jayyid Jiddan',
  labelPredikatJayyid: 'Jayyid',
  labelPredikatMaqbul: 'Maqbul',
  labelPredikatPerluBimbingan: 'Perlu Bimbingan',
};

export const DEFAULT_RAPORT_TEMPLATE: RaportTemplateConfig = {
  preset: 'minimalis',
  accentColor: 'teal',
  kopMode: 'logo-teks',
  showBasmalah: true,
  showSyafaat: true,
  showAsrama: true,
  showWatermark: true,
  customBgEnabled: false,
  bgOpacity: 100,
  marginMm: { topMm: 14, rightMm: 12, bottomMm: 14, leftMm: 12 },
  blockOrder: [...DEFAULT_RAPORT_BLOCK_ORDER],
  signatureCount: 3,
  labels: { ...DEFAULT_RAPORT_LABELS },
};

export interface IdentitasPondok {
  namaPondok: string;
  logoDataUrl: string;
  alamatPondok?: string;
  namaPengasuh?: string;
  logoPondokUrl?: string;
  bannerKopUrl?: string;
  ttdPengasuhUrl?: string;
  stempelPondokUrl?: string;
  previewCoverUrl?: string;
  watermarkUrl?: string;
  bgHalaman1Url?: string;
  bgHalaman2Url?: string;
  raportTemplate?: RaportTemplateConfig;
}

export interface PengaturanAkademikConfig {
  kkmNilai: number;
  kelasPerJenjang?: KelasPerJenjangMap;
  tahunAjaranAktif?: string;
  semesterAktif?: SemesterAktif;
  tanggalRaport?: string;
  bobotKategori?: BobotKategori;
}

export const ASSET_MAX_LENGTH = {
  logoDataUrl: 150000,
  logoPondokUrl: 120000,
  bannerKopUrl: 150000,
  ttdPengasuhUrl: 80000,
  stempelPondokUrl: 80000,
  previewCoverUrl: 120000,
  watermarkUrl: 80000,
  bgHalaman1Url: 140000,
  bgHalaman2Url: 140000,
  totalBudgetBytes: 820000,
} as const;

export type KelasPerJenjangMap = Partial<Record<JenjangPendidikan, string[]>>;

export const FIELD_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  USERNAME_PATTERN: /^[a-z0-9._-]+$/,
  NIS_MAX: 32,
  NAMA_MAX: 120,
  KELAS_MAX: 60,
  ASRAMA_MAX: 60,
  KONTAK_MAX: 30,
  JABATAN_MAX: 80,
  BIDANG_MAX: 80,
  PERIODE_MAX: 40,
  SURAT_MAX: 100,
  KITAB_MAX: 120,
  ASPEK_NAMA_MAX: 80,
  ASPEK_ITEMS_MAX: 8,
  CATATAN_ABSENSI_MAX: 200,
  CATATAN_AKADEMIK_MAX: 600,
  CATATAN_WALI_MAX: 500,
  CATATAN_GAJI_MAX: 250,
  DIROSAH_NAMA_MAX: 120,
  DIROSAH_KETERANGAN_MAX: 150,
  ALASAN_KELUAR_MAX: 300,
  ALAMAT_PONDOK_MAX: 240,
  TAHUN_AJARAN_MAX: 20,
  KELAS_WALI_MAX: 10,
  SHARED_EMAILS_MAX: 25,
} as const;

export interface AspekNilai {
  nama: string;
  nilai: number;
}

export interface StaffAdmin {
  id: string;
  uid: string;
  username: string;
  email: string;
  displayName: string;
  role: StaffRole;
  jenjangAkses: JenjangAkses;
  dirosahAkses?: string[];
  pengajarId?: string;
  kelasWali?: string[];
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Santri {
  id: string;
  nis: string;
  namaLengkap: string;
  jenisKelamin: JenisKelamin;
  jenjang: JenjangPendidikan;
  kelasMarhalah: string;
  asrama: string;
  namaWali: string;
  kontakWali: string;
  status: StatusSantri;
  daftarMerah?: boolean;
  alasanDikeluarkan?: string;
  tanggalDikeluarkan?: string;
  targetHafalanJuz: number;
  capaianHafalanJuz: number;
  sharedWithEmails: string[];
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DirektoriPengajar {
  id: string;
  nip: string;
  nama: string;
  jenjang: JenjangAkses;
  jabatan: string;
  bidangAjar: string;
  status: StatusPengajar;
  sharedWithEmails: string[];
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Pengajar extends DirektoriPengajar {
  gajiPokok: number;
  tunjanganTetap: number;
  honorPerSesi: number;
}

export interface AbsensiSantri {
  id: string;
  santriId: string;
  santriNama: string;
  jenjang: JenjangPendidikan;
  kelasMarhalah: string;
  tanggal: string; // YYYY-MM-DD
  sesi: SesiAbsensi;
  status: StatusAbsensi;
  catatan: string;
  sharedWithEmails: string[];
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface LaporanAkademik {
  id: string;
  santriId: string;
  santriNama: string;
  jenjang: JenjangPendidikan;
  kelasMarhalah: string;
  pengajarId: string;
  pengajarNama: string;
  periode: string;
  jenisPeriode: JenisPeriode;
  tanggalInput: string; // YYYY-MM-DD
  hafalanSuratTerakhir: string;
  capaianJuz: number;
  nilaiTahfidz: number;
  kitabMateri: string;
  nilaiDiniyah: number;
  nilaiAkhlak: number;
  aspekTambahan: AspekNilai[];
  nilaiSyafaat?: number;
  predikat: PredikatAkademik;
  catatanPerkembangan: string;
  isLocked?: boolean;
  statusVerifikasi?: StatusVerifikasi;
  lockedBy?: string;
  lockedAt?: Timestamp;
  tahunAjaran?: string;
  semester?: SemesterAktif;
  nilaiKategori?: NilaiKategori;
  catatanWaliKelas?: string;
  sharedWithEmails: string[];
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PenggajianPengajar {
  id: string;
  pengajarId: string;
  pengajarNama: string;
  jabatan: string;
  bulanTahun: string; // YYYY-MM
  jumlahSesiHadir: number;
  gajiPokok: number;
  tunjanganTetap: number;
  honorPerSesi: number;
  totalHonorMengajar: number;
  potongan: number;
  totalGaji: number;
  statusPembayaran: StatusPembayaran;
  catatan: string;
  sharedWithEmails: string[];
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DirosahItem {
  id: string;
  nama: string;
  jenjang: JenjangAkses;
  keterangan: string;
  sharedWithEmails: string[];
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type ActiveModule =
  | 'dashboard'
  | 'santri'
  | 'absensi'
  | 'absensiGuru'
  | 'akademik'
  | 'raport'
  | 'waliPortal'
  | 'penggajian'
  | 'staf';

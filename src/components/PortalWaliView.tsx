import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Construction,
  GraduationCap,
  Lock,
  Search,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { formatTanggalIndonesia, hitungRataLaporan } from '../lib/format';
import {
  DEFAULT_DIROSAH_BY_JENJANG,
  JENJANG_LIST,
  JENJANG_RUBRICS,
} from '../lib/jenjangConfig';
import {
  DEFAULT_KKM,
  DirosahItem,
  JenjangPendidikan,
  LaporanAkademik,
  Santri,
} from '../types/pesantren';

interface PortalWaliViewProps {
  mode: 'live' | 'preview';
  santriList?: Santri[];
  laporanList?: LaporanAkademik[];
  dirosahList?: DirosahItem[];
  kkmNilai?: number;
  initialUnlocked?: boolean;
  onBackToLogin?: () => void;
}

type RentangWaktu = '1_bulan' | '1_semester' | 'semua';
type ModeTampilanDirosah = 'rangkuman' | 'semua_dirosah' | 'dirosah_tertentu';

function getDaysAgoISO(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function isValidBismillahPhrase(raw: string): boolean {
  const normalized = raw.trim().toLowerCase().replace(/[^a-z]/g, '');
  return normalized === 'bismillahirrahmanirrahim';
}

interface PreviewDataSet {
  santri: Santri[];
  laporan: LaporanAkademik[];
}

function buildPreviewData(): PreviewDataSet {
  const d3 = getDaysAgoISO(3);
  const d14 = getDaysAgoISO(14);
  const d42 = getDaysAgoISO(42);
  const d95 = getDaysAgoISO(95);

  const santri: Santri[] = [
    {
      id: 'preview-1',
      nis: 'PPMT010120190001',
      namaLengkap: 'Ahmad Fauzan Al-Hafidz',
      jenisKelamin: 'Putra',
      jenjang: 'Madin',
      kelasMarhalah: 'Wustha 2',
      asrama: 'Asrama Al-Farabi',
      namaWali: 'Bpk. H. Sulaiman',
      kontakWali: '—',
      status: 'Menetap',
      targetHafalanJuz: 10,
      capaianHafalanJuz: 7,
      sharedWithEmails: [],
      createdBy: 'preview',
    },
    {
      id: 'preview-2',
      nis: 'PPMT100720220002',
      namaLengkap: 'Muhammad Zidni Ilman',
      jenisKelamin: 'Putra',
      jenjang: 'TPQ',
      kelasMarhalah: 'Jilid 4',
      asrama: 'Non-Asrama / Sore',
      namaWali: 'Bpk. Rahmat Hidayat',
      kontakWali: '—',
      status: 'Kalong',
      targetHafalanJuz: 2,
      capaianHafalanJuz: 1,
      sharedWithEmails: [],
      createdBy: 'preview',
    },
    {
      id: 'preview-3',
      nis: 'PPMT120720230004',
      namaLengkap: 'Nadia Safira Kamilah',
      jenisKelamin: 'Putri',
      jenjang: 'Sekolah',
      kelasMarhalah: 'Kelas 8A (SMP)',
      asrama: 'Asrama Aisyah',
      namaWali: 'Bpk. Hendra Kusuma',
      kontakWali: '—',
      status: 'Menetap',
      targetHafalanJuz: 5,
      capaianHafalanJuz: 4,
      sharedWithEmails: [],
      createdBy: 'preview',
    },
  ];

  const laporan: LaporanAkademik[] = [
    {
      id: 'prev-lap-1',
      santriId: 'preview-1',
      santriNama: 'Ahmad Fauzan Al-Hafidz',
      jenjang: 'Madin',
      kelasMarhalah: 'Wustha 2',
      pengajarId: 'u1',
      pengajarNama: 'Ustadz H. Abdullah Mansyur, Lc.',
      periode: 'Bulan Berjalan',
      jenisPeriode: 'Bulanan',
      tanggalInput: d3,
      hafalanSuratTerakhir: 'Nadhom Imrithi Bait 1-45',
      capaianJuz: 7,
      nilaiTahfidz: 90,
      kitabMateri: 'Fathul Qarib (Fiqih Lanjutan)',
      nilaiDiniyah: 88,
      nilaiAkhlak: 92,
      aspekTambahan: [{ nama: "Qira'atul Kutub", nilai: 89 }],
      nilaiSyafaat: 0,
      predikat: 'Mumtaz',
      catatanPerkembangan:
        'Pemahaman bab shalat dan thaharah sangat baik, aktif berdiskusi saat musyawarah malam.',
      sharedWithEmails: [],
      createdBy: 'preview',
    },
    {
      id: 'prev-lap-2',
      santriId: 'preview-1',
      santriNama: 'Ahmad Fauzan Al-Hafidz',
      jenjang: 'Madin',
      kelasMarhalah: 'Wustha 2',
      pengajarId: 'u1',
      pengajarNama: 'Ustadz Ahmad Baihaqi',
      periode: 'Bulan Berjalan',
      jenisPeriode: 'Pekanan',
      tanggalInput: d14,
      hafalanSuratTerakhir: 'Bab I’rab & Tanda Rafa’',
      capaianJuz: 7,
      nilaiTahfidz: 84,
      kitabMateri: 'Imrithi (Nahwu Lanjutan)',
      nilaiDiniyah: 82,
      nilaiAkhlak: 90,
      aspekTambahan: [],
      nilaiSyafaat: 3,
      predikat: 'Jayyid Jiddan',
      catatanPerkembangan:
        'Perlu memperbanyak latihan tarkib kalimat bahasa Arab, akhlak selama halaqah terjaga baik.',
      sharedWithEmails: [],
      createdBy: 'preview',
    },
    {
      id: 'prev-lap-3',
      santriId: 'preview-1',
      santriNama: 'Ahmad Fauzan Al-Hafidz',
      jenjang: 'Madin',
      kelasMarhalah: 'Wustha 2',
      pengajarId: 'u1',
      pengajarNama: 'Ustadz H. Abdullah Mansyur, Lc.',
      periode: 'Evaluasi Tengah Semester',
      jenisPeriode: 'Semester',
      tanggalInput: d95,
      hafalanSuratTerakhir: 'Kitab Taharah & Shalat Lengkap',
      capaianJuz: 6.5,
      nilaiTahfidz: 85,
      kitabMateri: 'Safinatun Najah (Fiqih)',
      nilaiDiniyah: 86,
      nilaiAkhlak: 91,
      aspekTambahan: [],
      nilaiSyafaat: 0,
      predikat: 'Jayyid Jiddan',
      catatanPerkembangan:
        'Lulus ujian lisan tengah semester dan siap melanjutkan ke Fathul Qarib.',
      sharedWithEmails: [],
      createdBy: 'preview',
    },
    {
      id: 'prev-lap-4',
      santriId: 'preview-2',
      santriNama: 'Muhammad Zidni Ilman',
      jenjang: 'TPQ',
      kelasMarhalah: 'Jilid 4',
      pengajarId: 'u3',
      pengajarNama: 'Ustadzah Siti Maryam, Al-Hafidzah',
      periode: 'Pekan Ini',
      jenisPeriode: 'Bulanan',
      tanggalInput: d3,
      hafalanSuratTerakhir: "Yanbu'a Jilid 4 hal. 26 / Al-Ghasyiyah",
      capaianJuz: 1,
      nilaiTahfidz: 86,
      kitabMateri: "Yanbu'a / Iqro Dasar",
      nilaiDiniyah: 84,
      nilaiAkhlak: 90,
      aspekTambahan: [],
      nilaiSyafaat: 0,
      predikat: 'Jayyid Jiddan',
      catatanPerkembangan:
        'Makhraj huruf qalqalah sudah tepat; konsisten mengikuti setoran sore.',
      sharedWithEmails: [],
      createdBy: 'preview',
    },
    {
      id: 'prev-lap-5',
      santriId: 'preview-2',
      santriNama: 'Muhammad Zidni Ilman',
      jenjang: 'TPQ',
      kelasMarhalah: 'Jilid 4',
      pengajarId: 'u3',
      pengajarNama: 'Ustadzah Siti Maryam, Al-Hafidzah',
      periode: 'Semester Ganjil',
      jenisPeriode: 'Semester',
      tanggalInput: d42,
      hafalanSuratTerakhir: 'Doa Sebelum & Sesudah Wudhu, An-Naba 1-20',
      capaianJuz: 0.5,
      nilaiTahfidz: 78,
      kitabMateri: 'Doa Harian & Surat Pendek',
      nilaiDiniyah: 80,
      nilaiAkhlak: 88,
      aspekTambahan: [],
      nilaiSyafaat: 0,
      predikat: 'Jayyid',
      catatanPerkembangan:
        'Hafalan doa harian lancar, mohon pendampingan murajaah di rumah.',
      sharedWithEmails: [],
      createdBy: 'preview',
    },
    {
      id: 'prev-lap-6',
      santriId: 'preview-3',
      santriNama: 'Nadia Safira Kamilah',
      jenjang: 'Sekolah',
      kelasMarhalah: 'Kelas 8A (SMP)',
      pengajarId: 'u2',
      pengajarNama: 'Ustadz Muhammad Yusuf, S.Pd.I',
      periode: 'Bulan Berjalan',
      jenisPeriode: 'Bulanan',
      tanggalInput: d14,
      hafalanSuratTerakhir: 'Aljabar & Sistem Persamaan Linear',
      capaianJuz: 4,
      nilaiTahfidz: 91,
      kitabMateri: 'Matematika',
      nilaiDiniyah: 89,
      nilaiAkhlak: 93,
      aspekTambahan: [],
      nilaiSyafaat: 0,
      predikat: 'Mumtaz',
      catatanPerkembangan:
        'Aktif menjawab soal di kelas dan menyelesaikan tugas proyek tepat waktu.',
      sharedWithEmails: [],
      createdBy: 'preview',
    },
    {
      id: 'prev-lap-7',
      santriId: 'preview-3',
      santriNama: 'Nadia Safira Kamilah',
      jenjang: 'Sekolah',
      kelasMarhalah: 'Kelas 8A (SMP)',
      pengajarId: 'u2',
      pengajarNama: 'Ustadz Muhammad Yusuf, S.Pd.I',
      periode: 'Semester Ganjil',
      jenisPeriode: 'Semester',
      tanggalInput: d95,
      hafalanSuratTerakhir: 'Teks Eksposisi & Kaidah Kebahasaan',
      capaianJuz: 3.5,
      nilaiTahfidz: 86,
      kitabMateri: 'Bahasa Indonesia',
      nilaiDiniyah: 88,
      nilaiAkhlak: 92,
      aspekTambahan: [],
      nilaiSyafaat: 0,
      predikat: 'Jayyid Jiddan',
      catatanPerkembangan:
        'Tulisan esai rapi dan runtut, siap mengikuti lomba literasi tingkat SMP.',
      sharedWithEmails: [],
      createdBy: 'preview',
    },
  ];

  return { santri, laporan };
}

export const PortalWaliView: React.FC<PortalWaliViewProps> = ({
  mode,
  santriList = [],
  laporanList = [],
  dirosahList = [],
  kkmNilai = DEFAULT_KKM,
  initialUnlocked = false,
  onBackToLogin,
}) => {
  const previewData = useMemo(() => buildPreviewData(), []);
  const activeSantriSource = mode === 'live' ? santriList : previewData.santri;
  const activeLaporanSource = mode === 'live' ? laporanList : previewData.laporan;

  const [unlocked, setUnlocked] = useState(initialUnlocked);
  const [phraseInput, setPhraseInput] = useState('');
  const [phraseError, setPhraseError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSantriId, setSelectedSantriId] = useState<string | null>(null);
  const [rentangWaktu, setRentangWaktu] = useState<RentangWaktu>('1_bulan');
  const [jenjangFilter, setJenjangFilter] = useState<'Semua' | JenjangPendidikan>('Semua');
  const [tampilanMode, setTampilanMode] = useState<ModeTampilanDirosah>('rangkuman');
  const [selectedDirosah, setSelectedDirosah] = useState<string>('');

  const handleUnlockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPhraseError(null);
    if (!isValidBismillahPhrase(phraseInput)) {
      setPhraseError(
        'Kalimat konfirmasi belum sesuai. Silakan ketik: bismillahirrahmanirrahim'
      );
      return;
    }
    setUnlocked(true);
  };

  const searchableSantri = useMemo(() => {
    return activeSantriSource.filter(
      (s) => s.status !== 'Dikeluarkan' && !s.daftarMerah
    );
  }, [activeSantriSource]);

  const matchingSantri = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return searchableSantri
      .filter(
        (s) =>
          s.namaLengkap.toLowerCase().includes(q) ||
          s.nis.toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [searchableSantri, searchQuery]);

  const selectedSantri = useMemo(
    () => searchableSantri.find((s) => s.id === selectedSantriId) || null,
    [searchableSantri, selectedSantriId]
  );

  const handleSelectSantri = (santri: Santri) => {
    setSelectedSantriId(santri.id);
    setSearchQuery(santri.namaLengkap);
    setJenjangFilter('Semua');
    setTampilanMode('rangkuman');
    setSelectedDirosah('');
  };

  // Reports filtered by selected santri, time window (1 Bulan / 1 Semester / Semua), and jenjang (TPQ/Madin/Sekolah)
  const filteredLaporan = useMemo(() => {
    if (!selectedSantri) return [];
    const cutoff1Bulan = getDaysAgoISO(31);
    const cutoff1Semester = getDaysAgoISO(186);

    return activeLaporanSource
      .filter((lap) => {
        if (lap.santriId !== selectedSantri.id) return false;
        const lapJenjang = lap.jenjang || 'Madin';
        if (jenjangFilter !== 'Semua' && lapJenjang !== jenjangFilter) {
          return false;
        }
        if (rentangWaktu === '1_bulan') {
          return lap.tanggalInput >= cutoff1Bulan;
        }
        if (rentangWaktu === '1_semester') {
          return lap.tanggalInput >= cutoff1Semester;
        }
        return true;
      })
      .sort((a, b) => b.tanggalInput.localeCompare(a.tanggalInput));
  }, [selectedSantri, activeLaporanSource, jenjangFilter, rentangWaktu]);

  // Available dirosah options for the dropdown ("Dirosah Tertentu")
  const availableDirosahOptions = useMemo(() => {
    const fromReports = filteredLaporan.map((l) => l.kitabMateri).filter(Boolean);
    const targetJenjangs: JenjangPendidikan[] =
      jenjangFilter === 'Semua'
        ? selectedSantri
          ? [selectedSantri.jenjang || 'Madin']
          : JENJANG_LIST
        : [jenjangFilter];

    const fromCatalog = dirosahList
      .filter((d) => d.jenjang === 'Semua' || targetJenjangs.includes(d.jenjang))
      .map((d) => d.nama);

    const fromDefaults = targetJenjangs.flatMap((j) =>
      (DEFAULT_DIROSAH_BY_JENJANG[j] || []).map((item) => item.nama)
    );

    const seen = new Set<string>();
    const combined: string[] = [];
    [...fromReports, ...fromCatalog, ...fromDefaults].forEach((nama) => {
      const clean = nama.trim();
      const key = clean.toLowerCase();
      if (clean && !seen.has(key)) {
        seen.add(key);
        combined.push(clean);
      }
    });
    return combined;
  }, [filteredLaporan, dirosahList, jenjangFilter, selectedSantri]);

  const activeSpecificDirosah = useMemo(() => {
    if (
      selectedDirosah &&
      availableDirosahOptions.some(
        (d) => d.toLowerCase() === selectedDirosah.toLowerCase()
      )
    ) {
      return selectedDirosah;
    }
    return availableDirosahOptions[0] || '';
  }, [selectedDirosah, availableDirosahOptions]);

  const specificDirosahLaporan = useMemo(() => {
    if (!activeSpecificDirosah) return [];
    const target = activeSpecificDirosah.toLowerCase();
    return filteredLaporan.filter(
      (l) => l.kitabMateri.trim().toLowerCase() === target
    );
  }, [filteredLaporan, activeSpecificDirosah]);

  const rangkumanStats = useMemo(() => {
    if (filteredLaporan.length === 0) {
      return {
        avgFinal: 0,
        latestPredikat: '—',
        perDirosah: [] as Array<{
          dirosah: string;
          jenjang: JenjangPendidikan;
          count: number;
          avgFinal: number;
          latestCapaian: string;
          latestTanggal: string;
        }>,
      };
    }

    let sumFinal = 0;
    const map = new Map<
      string,
      {
        dirosah: string;
        jenjang: JenjangPendidikan;
        count: number;
        sum: number;
        latestCapaian: string;
        latestTanggal: string;
      }
    >();

    filteredLaporan.forEach((lap) => {
      const avg = hitungRataLaporan(
        lap.nilaiTahfidz,
        lap.nilaiDiniyah,
        lap.nilaiAkhlak,
        lap.aspekTambahan || [],
        lap.nilaiSyafaat || 0
      );
      sumFinal += avg;

      const j: JenjangPendidikan = lap.jenjang || 'Madin';
      const key = `${j}__${lap.kitabMateri}`;
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          dirosah: lap.kitabMateri,
          jenjang: j,
          count: 1,
          sum: avg,
          latestCapaian: lap.hafalanSuratTerakhir,
          latestTanggal: lap.tanggalInput,
        });
      } else {
        existing.count += 1;
        existing.sum += avg;
        if (lap.tanggalInput > existing.latestTanggal) {
          existing.latestTanggal = lap.tanggalInput;
          existing.latestCapaian = lap.hafalanSuratTerakhir;
        }
      }
    });

    const perDirosah = Array.from(map.values())
      .map((item) => ({
        dirosah: item.dirosah,
        jenjang: item.jenjang,
        count: item.count,
        avgFinal: Math.round(item.sum / item.count),
        latestCapaian: item.latestCapaian,
        latestTanggal: item.latestTanggal,
      }))
      .sort((a, b) => a.dirosah.localeCompare(b.dirosah));

    return {
      avgFinal: Math.round(sumFinal / filteredLaporan.length),
      latestPredikat: filteredLaporan[0]?.predikat || '—',
      perDirosah,
    };
  }, [filteredLaporan]);

  const rentangLabel =
    rentangWaktu === '1_bulan'
      ? '1 Bulan Terakhir'
      : rentangWaktu === '1_semester'
        ? '1 Semester (6 Bulan)'
        : 'Semua Periode';

  if (!unlocked) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                Cek Hasil Belajar Santri (Wali Santri)
              </h1>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-md">
                <Construction className="w-3.5 h-3.5" />
                Masih Tahap Pengembangan
              </span>
            </div>
            <p className="text-sm text-slate-500 mt-1">
              Layanan bagi wali santri untuk memantau laporan perkembangan belajar bulanan maupun semesteran
            </p>
          </div>
          {onBackToLogin && (
            <button
              type="button"
              onClick={onBackToLogin}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg self-start"
            >
              <ArrowLeft className="w-4 h-4" />
              Kembali ke Login Staf
            </button>
          )}
        </div>

        <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
          <Construction className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm text-amber-950 space-y-1">
            <p className="font-semibold">Modul Portal Wali Santri Masih Tahap Pengembangan</p>
            <p className="text-amber-900/90 leading-relaxed">
              {mode === 'preview'
                ? 'Halaman ini merupakan pratinjau langsung Portal Wali Santri menggunakan data contoh untuk menguji alur pencarian santri, rentang 1 bulan / 1 semester, serta filter TPQ, Madin, dan Sekolah.'
                : 'Anda sedang membuka pratinjau Portal Wali Santri dari ruang kerja internal dengan data pondok aktif. Akses publik langsung oleh wali tanpa akun masih disiapkan keamanannya pada tahap berikutnya.'}
            </p>
          </div>
        </div>

        <div className="max-w-lg mx-auto bg-white border border-slate-200 rounded-xl p-5 sm:p-7 space-y-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Masuk ke Cek Perkembangan Belajar Santri
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                Agar wali santri bisa masuk langsung tanpa akun, cukup ketik kalimat di bawah ini pada kolom konfirmasi:
              </p>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg px-4 py-3 text-center">
            <span className="text-xs text-slate-500 block mb-0.5">
              Ketik kalimat berikut:
            </span>
            <code className="text-sm sm:text-base font-mono font-bold text-teal-800 tracking-tight select-all">
              bismillahirrahmanirrahim
            </code>
          </div>

          {phraseError && (
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5">
              {phraseError}
            </p>
          )}

          <form onSubmit={handleUnlockSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="bismillah-gate-input"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Tulis Kalimat Konfirmasi
              </label>
              <input
                id="bismillah-gate-input"
                type="text"
                required
                value={phraseInput}
                onChange={(e) => setPhraseInput(e.target.value)}
                placeholder="bismillahirrahmanirrahim"
                className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
            >
              Masuk & Cek Hasil Belajar Santri
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              Cek Hasil Belajar Santri
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-md">
              <Construction className="w-3.5 h-3.5" />
              Masih Tahap Pengembangan
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Cari nama santri lalu lihat laporan 1 bulan atau 1 semester untuk jenjang TPQ, Madin, maupun Sekolah
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onBackToLogin && (
            <button
              type="button"
              onClick={onBackToLogin}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Halaman Login
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setUnlocked(false);
              setPhraseInput('');
              setSelectedSantriId(null);
              setSearchQuery('');
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
          >
            <Lock className="w-3.5 h-3.5" />
            Kunci Ulang
          </button>
        </div>
      </div>

      {/* Development Status Notice */}
      <div className="bg-amber-50/70 border border-amber-200 rounded-xl px-4 py-3 flex items-start gap-2.5 text-xs text-amber-950">
        <Construction className="w-4 h-4 text-amber-800 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>Info Tahap Pengembangan:</strong>{' '}
          {mode === 'preview'
            ? 'Portal Wali Santri sedang dalam tahap pengembangan (menampilkan data pratinjau/simulasi untuk pengujian fitur pencarian, rentang 1 bulan / 1 semester, dan pilihan dirosah).'
            : 'Portal Wali Santri masih dalam tahap pengembangan. Tampilan ini memakai data pondok aktif untuk peninjauan sebelum dibuka penuh kepada wali santri.'}
        </p>
      </div>

      {/* Step 1: Search Santri Name */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3">
        <label
          htmlFor="wali-search-santri"
          className="block text-sm font-semibold text-slate-900"
        >
          1. Cari Nama Santri / Siswa
        </label>
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            id="wali-search-santri"
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (
                selectedSantri &&
                e.target.value.trim().toLowerCase() !==
                  selectedSantri.namaLengkap.toLowerCase()
              ) {
                setSelectedSantriId(null);
              }
            }}
            placeholder="Ketik nama lengkap santri atau NISN (misal: Ahmad Fauzan)..."
            className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
          />
        </div>

        {mode === 'preview' && !selectedSantri && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-xs text-slate-500 flex items-center gap-1 mr-1">
              <Sparkles className="w-3.5 h-3.5 text-teal-700" />
              Contoh data pratinjau:
            </span>
            {previewData.santri.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => handleSelectSantri(s)}
                className="px-2.5 py-1 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-md"
              >
                {s.namaLengkap} ({s.jenjang})
              </button>
            ))}
          </div>
        )}

        {/* Matching Search Results */}
        {searchQuery.trim().length > 0 && !selectedSantri && (
          <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 overflow-hidden">
            {matchingSantri.length === 0 ? (
              <p className="p-4 text-sm text-slate-500">
                Tidak ditemukan santri dengan nama atau NISN “{searchQuery}”.
              </p>
            ) : (
              matchingSantri.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleSelectSantri(s)}
                  className="w-full px-4 py-3 text-left hover:bg-slate-50 flex items-center justify-between gap-3 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {s.namaLengkap}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {s.jenjang || 'Madin'} · {s.kelasMarhalah} · {s.nis}
                    </p>
                  </div>
                  <span className="text-xs font-medium text-teal-700 shrink-0">
                    Lihat Nilai →
                  </span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Step 2: Student Report Workspace */}
      {selectedSantri ? (
        <div className="space-y-6">
          {/* Selected Santri Summary Banner */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                  {selectedSantri.namaLengkap}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500">
                  NISN <span className="font-mono">{selectedSantri.nis}</span> ·{' '}
                  <strong className="text-slate-700">
                    {selectedSantri.jenjang || 'Madin'}
                  </strong>{' '}
                  · {selectedSantri.kelasMarhalah} · Status: {selectedSantri.status}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <div className="text-left sm:text-right">
                <span className="text-[11px] text-slate-500 block">
                  Capaian Hafalan
                </span>
                <span className="text-sm font-bold font-mono tabular-nums text-teal-700">
                  {selectedSantri.capaianHafalanJuz} / {selectedSantri.targetHafalanJuz} Juz
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedSantriId(null);
                  setSearchQuery('');
                }}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
              >
                Cari Santri Lain
              </button>
            </div>
          </div>

          {/* Filter Bar: 1 Bulan / 1 Semester + TPQ / Madin / Sekolah + Rangkuman / Semua Dirosah / Dirosah Tertentu */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Periode */}
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 block">
                  Rentang Laporan
                </span>
                <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                  {[
                    { id: '1_bulan', label: '1 Bulan' },
                    { id: '1_semester', label: '1 Semester' },
                    { id: 'semua', label: 'Semua' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setRentangWaktu(opt.id as RentangWaktu)}
                      className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        rentangWaktu === opt.id
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Jenjang: TPQ, Madin, Sekolah */}
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 block">
                  Kategori Pendidikan
                </span>
                <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg">
                  {(['Semua', ...JENJANG_LIST] as const).map((j) => (
                    <button
                      key={j}
                      type="button"
                      onClick={() => {
                        setJenjangFilter(j);
                        setSelectedDirosah('');
                      }}
                      className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        jenjangFilter === j
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {j}
                    </button>
                  ))}
                </div>
              </div>

              {/* Mode Tampilan: Rangkuman / Semua Dirosah / Dirosah Tertentu */}
              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 block">
                  Tampilan Pelajaran / Dirosah
                </span>
                <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                  {[
                    { id: 'rangkuman', label: 'Rangkuman' },
                    { id: 'semua_dirosah', label: 'Semua Dirosah' },
                    { id: 'dirosah_tertentu', label: 'Dirosah Tertentu' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        setTampilanMode(m.id as ModeTampilanDirosah)
                      }
                      className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap truncate ${
                        tampilanMode === m.id
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {tampilanMode === 'dirosah_tertentu' && (
              <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                <label
                  htmlFor="wali-select-dirosah"
                  className="text-xs font-semibold text-slate-700 shrink-0"
                >
                  Pilih Pelajaran / Dirosah:
                </label>
                <select
                  id="wali-select-dirosah"
                  value={activeSpecificDirosah}
                  onChange={(e) => setSelectedDirosah(e.target.value)}
                  className="w-full sm:max-w-md px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                >
                  {availableDirosahOptions.length === 0 ? (
                    <option value="">Belum ada dirosah tersedia</option>
                  ) : (
                    availableDirosahOptions.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))
                  )}
                </select>
              </div>
            )}
          </div>

          {/* Content Based on Selected Mode */}
          {tampilanMode === 'rangkuman' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
                  <span className="text-xs text-slate-500 block">Periode Pantauan</span>
                  <span className="text-sm sm:text-base font-bold text-slate-900 block">
                    {rentangLabel}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {jenjangFilter === 'Semua' ? 'Semua Jenjang' : jenjangFilter}
                  </span>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
                  <span className="text-xs text-slate-500 block">Rata-rata Nilai</span>
                  <span
                    className={`text-xl font-bold font-mono tabular-nums block ${
                      filteredLaporan.length > 0 && rangkumanStats.avgFinal < kkmNilai
                        ? 'text-red-700'
                        : 'text-slate-900'
                    }`}
                  >
                    {filteredLaporan.length > 0 ? rangkumanStats.avgFinal : '—'}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Standar KKM: {kkmNilai}
                  </span>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
                  <span className="text-xs text-slate-500 block">Predikat Terkini</span>
                  <span className="text-sm sm:text-base font-bold text-teal-700 block">
                    {rangkumanStats.latestPredikat}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {filteredLaporan.length} penilaian tercatat
                  </span>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
                  <span className="text-xs text-slate-500 block">Dirosah Dipelajari</span>
                  <span className="text-xl font-bold font-mono tabular-nums text-slate-900 block">
                    {rangkumanStats.perDirosah.length}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Mata pelajaran / kitab
                  </span>
                </div>
              </div>

              {/* Per-Dirosah Ringkasan */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      Rangkuman Nilai per Dirosah ({rentangLabel})
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Ringkasan rata-rata dan capaian terakhir setiap pelajaran
                    </p>
                  </div>
                </div>

                {rangkumanStats.perDirosah.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500">
                    Belum ada laporan belajar pada rentang {rentangLabel.toLowerCase()} untuk kategori {jenjangFilter}.
                  </div>
                ) : (
                  <>
                    <div className="md:hidden divide-y divide-slate-100">
                      {rangkumanStats.perDirosah.map((item) => (
                        <div
                          key={`${item.jenjang}-${item.dirosah}`}
                          className="p-4 space-y-1.5"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="font-semibold text-sm text-slate-900 truncate">
                                {item.dirosah}
                              </p>
                              <p className="text-xs text-slate-500">
                                {item.jenjang} · {item.count} penilaian
                              </p>
                            </div>
                            <span
                              className={`text-base font-bold font-mono tabular-nums px-2 py-0.5 rounded shrink-0 ${
                                item.avgFinal < kkmNilai
                                  ? 'text-red-700 bg-red-50'
                                  : 'text-slate-900 bg-slate-100'
                              }`}
                            >
                              {item.avgFinal}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600">
                            Capaian terakhir: {item.latestCapaian}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                            <th className="py-3 px-5">Dirosah / Pelajaran</th>
                            <th className="py-3 px-4">Jenjang</th>
                            <th className="py-3 px-4">Capaian Terakhir</th>
                            <th className="py-3 px-4 text-right">Penilaian</th>
                            <th className="py-3 px-5 text-right">Rata-rata</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 text-sm">
                          {rangkumanStats.perDirosah.map((item) => (
                            <tr
                              key={`${item.jenjang}-${item.dirosah}`}
                              className="hover:bg-slate-50/60"
                            >
                              <td className="py-3 px-5 font-medium text-slate-900">
                                {item.dirosah}
                              </td>
                              <td className="py-3 px-4 text-slate-700">{item.jenjang}</td>
                              <td className="py-3 px-4 text-slate-700 max-w-xs truncate">
                                {item.latestCapaian}
                              </td>
                              <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                                {item.count}x
                              </td>
                              <td
                                className={`py-3 px-5 text-right font-mono tabular-nums font-bold ${
                                  item.avgFinal < kkmNilai ? 'text-red-700' : 'text-slate-900'
                                }`}
                              >
                                {item.avgFinal}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>

              {/* Latest Teacher Notes */}
              {filteredLaporan.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-4 sm:px-5 py-4 border-b border-slate-200">
                    <h3 className="text-base font-semibold text-slate-900">
                      Catatan Perkembangan dari Asatidz
                    </h3>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {filteredLaporan.slice(0, 4).map((lap) => (
                      <div key={lap.id} className="p-4 sm:px-5 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-slate-900">
                            {lap.kitabMateri} · {lap.jenjang || 'Madin'}
                          </span>
                          <span className="text-slate-500 tabular-nums">
                            {formatTanggalIndonesia(lap.tanggalInput)} · {lap.pengajarNama}
                          </span>
                        </div>
                        <p className="text-sm text-slate-700 leading-relaxed">
                          {lap.catatanPerkembangan || 'Tidak ada catatan khusus.'}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tampilanMode === 'semua_dirosah' && (
            <LaporanListCard
              title={`Laporan Semua Dirosah (${rentangLabel})`}
              items={filteredLaporan}
              kkmNilai={kkmNilai}
              emptyText={`Belum ada penilaian tercatat pada rentang ${rentangLabel.toLowerCase()} untuk kategori ${jenjangFilter}.`}
            />
          )}

          {tampilanMode === 'dirosah_tertentu' && (
            <LaporanListCard
              title={`Laporan Khusus: ${activeSpecificDirosah || 'Pilih Dirosah'} (${rentangLabel})`}
              items={specificDirosahLaporan}
              kkmNilai={kkmNilai}
              emptyText={`Belum ada laporan untuk pelajaran "${activeSpecificDirosah || '-'}" pada rentang ${rentangLabel.toLowerCase()}.`}
            />
          )}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2">
          <UserCheck className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm font-medium text-slate-900">
            Silakan cari dan pilih nama santri terlebih dahulu
          </p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Setelah santri dipilih, wali santri dapat memilih rentang laporan 1 bulan atau 1 semester, kategori TPQ / Madin / Sekolah, serta melihat rangkuman atau pelajaran tertentu.
          </p>
        </div>
      )}
    </div>
  );
};

interface LaporanListCardProps {
  title: string;
  items: LaporanAkademik[];
  kkmNilai: number;
  emptyText: string;
}

const LaporanListCard: React.FC<LaporanListCardProps> = ({
  title,
  items,
  kkmNilai,
  emptyText,
}) => {
  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <BookOpen className="w-4 h-4 text-teal-700 shrink-0" />
          <h3 className="text-base font-semibold text-slate-900 truncate">{title}</h3>
        </div>
        <span className="text-xs text-slate-500 tabular-nums shrink-0">
          {items.length} laporan
        </span>
      </div>

      {items.length === 0 ? (
        <div className="p-8 text-center text-sm text-slate-500">{emptyText}</div>
      ) : (
        <div className="divide-y divide-slate-100">
          {items.map((lap) => {
            const j: JenjangPendidikan = lap.jenjang || 'Madin';
            const rubric = JENJANG_RUBRICS[j];
            const syafaat = lap.nilaiSyafaat || 0;
            const avg = hitungRataLaporan(
              lap.nilaiTahfidz,
              lap.nilaiDiniyah,
              lap.nilaiAkhlak,
              lap.aspekTambahan || [],
              syafaat
            );

            return (
              <div key={lap.id} className="p-4 sm:px-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900">
                      {lap.kitabMateri}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {j} · {lap.periode} ({lap.jenisPeriode}) ·{' '}
                      {formatTanggalIndonesia(lap.tanggalInput)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`text-base font-bold font-mono tabular-nums block ${
                        avg < kkmNilai ? 'text-red-700' : 'text-slate-900'
                      }`}
                    >
                      {avg}
                    </span>
                    <span className="text-[11px] font-semibold text-teal-700">
                      {lap.predikat}
                    </span>
                  </div>
                </div>

                <p className="text-xs text-slate-700">
                  <strong>{rubric.capaianLabel}:</strong> {lap.hafalanSuratTerakhir}
                  {lap.capaianJuz > 0 ? ` (Juz ${lap.capaianJuz})` : ''}
                </p>

                <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums bg-slate-50 border border-slate-100 rounded-lg p-2.5">
                  <div className={lap.nilaiTahfidz < kkmNilai ? 'text-red-700 font-semibold' : 'text-slate-700'}>
                    <span className="font-sans text-[10px] text-slate-500 block truncate">
                      {rubric.nilai1Label}
                    </span>
                    {lap.nilaiTahfidz}
                  </div>
                  <div className={lap.nilaiDiniyah < kkmNilai ? 'text-red-700 font-semibold' : 'text-slate-700'}>
                    <span className="font-sans text-[10px] text-slate-500 block truncate">
                      {rubric.nilai2Label}
                    </span>
                    {lap.nilaiDiniyah}
                  </div>
                  <div className={lap.nilaiAkhlak < kkmNilai ? 'text-red-700 font-semibold' : 'text-slate-700'}>
                    <span className="font-sans text-[10px] text-slate-500 block truncate">
                      {rubric.nilai3Label}
                    </span>
                    {lap.nilaiAkhlak}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs text-slate-600">
                  <span>Penilai: {lap.pengajarNama}</span>
                  {syafaat > 0 && (
                    <span className="font-medium text-teal-700">
                      Termasuk nilai syafaat +{syafaat}
                    </span>
                  )}
                </div>

                {lap.catatanPerkembangan && (
                  <p className="text-xs text-slate-700 bg-slate-50 rounded-lg px-3 py-2">
                    “{lap.catatanPerkembangan}”
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

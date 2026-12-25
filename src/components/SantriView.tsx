import React, { useMemo, useState } from 'react';
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  AlertTriangle,
  Download,
  Edit3,
  Layers,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  downloadCSV,
  formatTanggalIndonesia,
  generateNextNisnPPMT,
  getTodayISO,
  sanitizeIdSegment,
} from '../lib/format';
import {
  computeSharedEmailsForJenjang,
  DEFAULT_KELAS_BY_JENJANG,
  getKelasOptionsForJenjang,
  JENJANG_LIST,
  JENJANG_RUBRICS,
} from '../lib/jenjangConfig';
import {
  AbsensiSantri,
  DEFAULT_KKM,
  FIELD_LIMITS,
  JenisKelamin,
  JenjangAkses,
  JenjangPendidikan,
  KelasPerJenjangMap,
  LaporanAkademik,
  PONDOK_CODE,
  Santri,
  StaffAdmin,
  StatusSantri,
} from '../types/pesantren';

interface SantriViewProps {
  santriList: Santri[];
  absensiList: AbsensiSantri[];
  laporanList: LaporanAkademik[];
  staffList: StaffAdmin[];
  kkmNilai?: number;
  kelasPerJenjang?: KelasPerJenjangMap;
  currentUserUid: string;
  currentUserEmail: string;
  isAdmin: boolean;
  userJenjangAkses: JenjangAkses;
  onAddLaporanForSantri: (santriId: string) => void;
}

interface SantriFormState {
  nis: string;
  namaLengkap: string;
  jenisKelamin: JenisKelamin;
  jenjang: JenjangPendidikan;
  kelasMarhalah: string;
  asrama: string;
  namaWali: string;
  kontakWali: string;
  status: StatusSantri;
  alasanDikeluarkan: string;
  tanggalDikeluarkan: string;
  targetHafalanJuz: number;
  capaianHafalanJuz: number;
}

export const SantriView: React.FC<SantriViewProps> = ({
  santriList,
  absensiList,
  laporanList,
  staffList,
  kkmNilai = DEFAULT_KKM,
  kelasPerJenjang,
  currentUserUid,
  currentUserEmail,
  isAdmin,
  userJenjangAkses,
  onAddLaporanForSantri,
}) => {
  const defaultJenjang: JenjangPendidikan =
    userJenjangAkses === 'Semua' ? 'Madin' : userJenjangAkses;

  const buildDefaultForm = (): SantriFormState => {
    const firstKelas =
      getKelasOptionsForJenjang(defaultJenjang, kelasPerJenjang)[0] ||
      JENJANG_RUBRICS[defaultJenjang].defaultKelas;
    return {
      nis: '',
      namaLengkap: '',
      jenisKelamin: 'Putra',
      jenjang: defaultJenjang,
      kelasMarhalah: firstKelas,
      asrama: JENJANG_RUBRICS[defaultJenjang].defaultAsrama,
      namaWali: '',
      kontakWali: '',
      status: 'Menetap',
      alasanDikeluarkan: '',
      tanggalDikeluarkan: getTodayISO(),
      targetHafalanJuz: defaultJenjang === 'TPQ' ? 2 : 5,
      capaianHafalanJuz: 0,
    };
  };

  const [searchQuery, setSearchQuery] = useState('');
  const [jenjangFilter, setJenjangFilter] = useState<string>(
    userJenjangAkses === 'Semua' ? 'Semua' : userJenjangAkses
  );
  const [kelasFilter, setKelasFilter] = useState('Semua');
  const [statusFilter, setStatusFilter] = useState<string>('Semua');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSantri, setEditingSantri] = useState<Santri | null>(null);
  const [form, setForm] = useState<SantriFormState>(buildDefaultForm);
  const [nisnDate, setNisnDate] = useState<string>(getTodayISO());
  const [manualNisnMode, setManualNisnMode] = useState(false);
  const [manualKelasMode, setManualKelasMode] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Class catalog management modal per jenjang (Admin)
  const [isKelasModalOpen, setIsKelasModalOpen] = useState(false);
  const [kelasModalJenjang, setKelasModalJenjang] = useState<JenjangPendidikan>(defaultJenjang);
  const [newKelasNama, setNewKelasNama] = useState('');
  const [savingKelas, setSavingKelas] = useState(false);

  const [selectedSantri, setSelectedSantri] = useState<Santri | null>(null);

  const scopedSantri = useMemo(() => {
    if (userJenjangAkses === 'Semua') return santriList;
    return santriList.filter((s) => (s.jenjang || 'Madin') === userJenjangAkses);
  }, [santriList, userJenjangAkses]);

  const daftarMerahCount = useMemo(
    () =>
      scopedSantri.filter(
        (s) => s.status === 'Dikeluarkan' || Boolean(s.daftarMerah)
      ).length,
    [scopedSantri]
  );

  const kelasOptions = useMemo(() => {
    const fromSantri = scopedSantri.map((s) => s.kelasMarhalah);
    const fromConfig = JENJANG_LIST.flatMap((j) =>
      userJenjangAkses === 'Semua' || userJenjangAkses === j
        ? getKelasOptionsForJenjang(j, kelasPerJenjang)
        : []
    );
    const unique = Array.from(new Set([...fromSantri, ...fromConfig])).sort();
    return ['Semua', ...unique];
  }, [scopedSantri, kelasPerJenjang, userJenjangAkses]);

  const filteredSantri = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedSantri.filter((s) => {
      const sJenjang = s.jenjang || 'Madin';
      const isBlacklisted = s.status === 'Dikeluarkan' || Boolean(s.daftarMerah);
      const matchQuery =
        !q ||
        s.namaLengkap.toLowerCase().includes(q) ||
        s.nis.toLowerCase().includes(q) ||
        s.namaWali.toLowerCase().includes(q) ||
        s.asrama.toLowerCase().includes(q);
      const matchJenjang = jenjangFilter === 'Semua' || sJenjang === jenjangFilter;
      const matchKelas = kelasFilter === 'Semua' || s.kelasMarhalah === kelasFilter;
      const matchStatus =
        statusFilter === 'Semua' ||
        (statusFilter === 'Dikeluarkan'
          ? isBlacklisted
          : statusFilter === 'Menetap'
            ? s.status === 'Menetap' || s.status === 'Aktif'
            : statusFilter === 'Kalong'
              ? s.status === 'Kalong' || s.status === 'Izin Pulang'
              : s.status === statusFilter);
      return matchQuery && matchJenjang && matchKelas && matchStatus;
    });
  }, [scopedSantri, searchQuery, jenjangFilter, kelasFilter, statusFilter]);

  // Detect potential re-admission of blacklisted (Daftar Merah) santri when adding new record
  const daftarMerahMatch = useMemo(() => {
    if (editingSantri) return null;
    const cleanName = form.namaLengkap.trim().toLowerCase().replace(/\s+/g, ' ');
    const cleanPhone = form.kontakWali.replace(/\D/g, '');
    const cleanNis = form.nis.trim().toUpperCase();

    return (
      santriList.find((s) => {
        const isBlacklisted = s.status === 'Dikeluarkan' || Boolean(s.daftarMerah);
        if (!isBlacklisted) return false;
        const sName = s.namaLengkap.trim().toLowerCase().replace(/\s+/g, ' ');
        const sPhone = s.kontakWali.replace(/\D/g, '');
        const sNis = s.nis.trim().toUpperCase();

        const nameMatch = cleanName.length >= 3 && sName === cleanName;
        const phoneMatch = cleanPhone.length >= 8 && sPhone === cleanPhone;
        const nisMatch = cleanNis.length >= 4 && sNis === cleanNis;
        return nameMatch || phoneMatch || nisMatch;
      }) || null
    );
  }, [editingSantri, form.namaLengkap, form.kontakWali, form.nis, santriList]);

  const formKelasOptions = useMemo(() => {
    const list = getKelasOptionsForJenjang(form.jenjang, kelasPerJenjang);
    if (
      form.kelasMarhalah &&
      !list.some((k) => k.toLowerCase() === form.kelasMarhalah.trim().toLowerCase())
    ) {
      return [form.kelasMarhalah, ...list];
    }
    return list;
  }, [form.jenjang, form.kelasMarhalah, kelasPerJenjang]);

  const openCreateModal = () => {
    const todayIso = getTodayISO();
    const autoNisn = generateNextNisnPPMT(
      santriList.map((s) => s.nis),
      PONDOK_CODE,
      todayIso
    );
    setEditingSantri(null);
    setNisnDate(todayIso);
    setManualNisnMode(false);
    setManualKelasMode(false);
    setForm({
      ...buildDefaultForm(),
      nis: autoNisn,
    });
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (santri: Santri) => {
    setEditingSantri(santri);
    setManualNisnMode(false);
    setManualKelasMode(false);
    setForm({
      nis: santri.nis,
      namaLengkap: santri.namaLengkap,
      jenisKelamin: santri.jenisKelamin,
      jenjang: santri.jenjang || 'Madin',
      kelasMarhalah: santri.kelasMarhalah,
      asrama: santri.asrama,
      namaWali: santri.namaWali,
      kontakWali: santri.kontakWali,
      status: santri.status,
      alasanDikeluarkan: santri.alasanDikeluarkan || '',
      tanggalDikeluarkan: santri.tanggalDikeluarkan || getTodayISO(),
      targetHafalanJuz: santri.targetHafalanJuz,
      capaianHafalanJuz: santri.capaianHafalanJuz,
    });
    setFormError(null);
    setIsModalOpen(true);
  };

  const persistKelasPerJenjang = async (nextMap: KelasPerJenjangMap) => {
    if (!isAdmin) return;
    setSavingKelas(true);
    try {
      await setDoc(doc(db, 'pengaturan', 'akademik'), {
        kkmNilai,
        kelasPerJenjang: nextMap,
        updatedBy: currentUserUid,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'pengaturan/akademik');
    } finally {
      setSavingKelas(false);
    }
  };

  const handleAddKelasToJenjang = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newKelasNama.trim().slice(0, FIELD_LIMITS.KELAS_MAX);
    if (!clean) return;
    const currentList = getKelasOptionsForJenjang(kelasModalJenjang, kelasPerJenjang);
    if (currentList.some((k) => k.toLowerCase() === clean.toLowerCase()) || currentList.length >= 30) {
      setNewKelasNama('');
      return;
    }
    const nextMap: KelasPerJenjangMap = {
      ...(kelasPerJenjang || {}),
      [kelasModalJenjang]: [...currentList, clean],
    };
    await persistKelasPerJenjang(nextMap);
    setNewKelasNama('');
  };

  const handleRemoveKelasFromJenjang = async (kelasName: string) => {
    const currentList = getKelasOptionsForJenjang(kelasModalJenjang, kelasPerJenjang);
    const filtered = currentList.filter((k) => k !== kelasName);
    if (filtered.length === 0) return;
    const nextMap: KelasPerJenjangMap = {
      ...(kelasPerJenjang || {}),
      [kelasModalJenjang]: filtered,
    };
    await persistKelasPerJenjang(nextMap);
  };

  const handleResetKelasJenjang = async () => {
    const nextMap: KelasPerJenjangMap = {
      ...(kelasPerJenjang || {}),
      [kelasModalJenjang]: [...DEFAULT_KELAS_BY_JENJANG[kelasModalJenjang]],
    };
    await persistKelasPerJenjang(nextMap);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!editingSantri && daftarMerahMatch) {
      setFormError(
        `Santri "${daftarMerahMatch.namaLengkap}" (${daftarMerahMatch.nis}) tercatat di Daftar Merah (Dikeluarkan) dan tidak dapat diterima kembali masuk pondok.`
      );
      return;
    }

    const nis = form.nis.trim();
    const namaLengkap = form.namaLengkap.trim();
    const kelasMarhalah = form.kelasMarhalah.trim();
    const asrama = form.asrama.trim();
    const namaWali = form.namaWali.trim();
    const kontakWali = form.kontakWali.trim();

    if (!nis || !FIELD_LIMITS.ID_PATTERN.test(nis) || nis.length < 2) {
      setFormError('NISN wajib diisi (minimal 2 karakter, hanya huruf, angka, - atau _).');
      return;
    }
    if (namaLengkap.length < 2 || namaWali.length < 2 || kontakWali.length < 6) {
      setFormError('Lengkapi nama santri, nama wali, dan kontak wali (minimal 6 digit).');
      return;
    }
    if (!kelasMarhalah) {
      setFormError('Pilih atau tulis nama kelas / marhalah.');
      return;
    }

    const effectiveJenjang: JenjangPendidikan =
      userJenjangAkses === 'Semua' ? form.jenjang : userJenjangAkses;
    const targetEmails = computeSharedEmailsForJenjang(
      effectiveJenjang,
      staffList,
      currentUserEmail
    );

    const targetJuz = Math.min(30, Math.max(0, Number(form.targetHafalanJuz) || 0));
    const capaianJuz = Math.min(30, Math.max(0, Number(form.capaianHafalanJuz) || 0));
    const isDikeluarkan = form.status === 'Dikeluarkan';
    const alasanDikeluarkan = isDikeluarkan
      ? form.alasanDikeluarkan.trim().slice(0, FIELD_LIMITS.ALASAN_KELUAR_MAX)
      : '';
    const tanggalDikeluarkan = isDikeluarkan
      ? form.tanggalDikeluarkan || getTodayISO()
      : '';

    setSaving(true);
    try {
      if (editingSantri) {
        const path = `santri/${editingSantri.id}`;
        try {
          await updateDoc(doc(db, 'santri', editingSantri.id), {
            namaLengkap: namaLengkap.slice(0, FIELD_LIMITS.NAMA_MAX),
            jenisKelamin: form.jenisKelamin,
            jenjang: effectiveJenjang,
            kelasMarhalah: kelasMarhalah.slice(0, FIELD_LIMITS.KELAS_MAX),
            asrama: asrama.slice(0, FIELD_LIMITS.ASRAMA_MAX),
            namaWali: namaWali.slice(0, FIELD_LIMITS.NAMA_MAX),
            kontakWali: kontakWali.slice(0, FIELD_LIMITS.KONTAK_MAX),
            status: form.status,
            daftarMerah: isDikeluarkan,
            alasanDikeluarkan,
            tanggalDikeluarkan,
            targetHafalanJuz: targetJuz,
            capaianHafalanJuz: capaianJuz,
            sharedWithEmails: targetEmails,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, path);
        }
      } else {
        const docId = `santri-${sanitizeIdSegment(nis)}-${Date.now().toString().slice(-4)}`;
        const path = `santri/${docId}`;
        try {
          await setDoc(doc(db, 'santri', docId), {
            nis: nis.slice(0, FIELD_LIMITS.NIS_MAX),
            namaLengkap: namaLengkap.slice(0, FIELD_LIMITS.NAMA_MAX),
            jenisKelamin: form.jenisKelamin,
            jenjang: effectiveJenjang,
            kelasMarhalah: kelasMarhalah.slice(0, FIELD_LIMITS.KELAS_MAX),
            asrama: asrama.slice(0, FIELD_LIMITS.ASRAMA_MAX),
            namaWali: namaWali.slice(0, FIELD_LIMITS.NAMA_MAX),
            kontakWali: kontakWali.slice(0, FIELD_LIMITS.KONTAK_MAX),
            status: form.status,
            daftarMerah: isDikeluarkan,
            alasanDikeluarkan,
            tanggalDikeluarkan,
            targetHafalanJuz: targetJuz,
            capaianHafalanJuz: capaianJuz,
            sharedWithEmails: targetEmails,
            createdBy: currentUserUid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, path);
        }
      }
      setIsModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan data santri.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (santri: Santri) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'santri', santri.id));
      if (selectedSantri?.id === santri.id) {
        setSelectedSantri(null);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `santri/${santri.id}`);
    }
  };

  const handleExportCSV = () => {
    downloadCSV(
      'database-santri-maktab.csv',
      [
        'NISN',
        'Nama Lengkap',
        'Putra/Putri',
        'Jenjang',
        'Kelas / Marhalah',
        'Asrama',
        'Nama Wali',
        'Kontak Wali',
        'Status',
        'Capaian Hafalan (Juz)',
        'Target Hafalan (Juz)',
      ],
      filteredSantri.map((s) => [
        s.nis,
        s.namaLengkap,
        s.jenisKelamin,
        s.jenjang || 'Madin',
        s.kelasMarhalah,
        s.asrama,
        s.namaWali,
        s.kontakWali,
        s.status,
        s.capaianHafalanJuz,
        s.targetHafalanJuz,
      ])
    );
  };

  const detailLaporan = useMemo(() => {
    if (!selectedSantri) return [];
    return laporanList.filter((l) => l.santriId === selectedSantri.id);
  }, [selectedSantri, laporanList]);

  const detailAbsensi = useMemo(() => {
    if (!selectedSantri) return [];
    return absensiList.filter((a) => a.santriId === selectedSantri.id).slice(0, 5);
  }, [selectedSantri, absensiList]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            {isAdmin ? 'Database Santri' : 'Daftar Santri'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {isAdmin ? 'Data induk santri' : 'Daftar santri aktif untuk pencatatan nilai dan absensi'}{' '}
            {userJenjangAkses === 'Semua'
              ? 'lintas jenjang TPQ, Madin, dan Sekolah'
              : `khusus jenjang ${userJenjangAkses}`}
          </p>
        </div>
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 sm:gap-3 shrink-0">
          {isAdmin && (
            <button
              type="button"
              onClick={() => setIsKelasModalOpen(true)}
              className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 sm:py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <Layers className="w-4 h-4" />
              Kelola Kelas
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={filteredSantri.length === 0}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Unduh CSV
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Tambah Santri
            </button>
          )}
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 sm:p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3 sm:gap-4">
        <div className="relative flex-1 w-full xl:max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari nama santri, NISN, asrama, atau wali..."
            className="w-full pl-9 pr-4 py-2.5 sm:py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          {userJenjangAkses === 'Semua' && (
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
              {['Semua', ...JENJANG_LIST].map((j) => (
                <button
                  key={j}
                  type="button"
                  onClick={() => setJenjangFilter(j)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    jenjangFilter === j
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {j}
                </button>
              ))}
            </div>
          )}

          <select
            value={kelasFilter}
            onChange={(e) => setKelasFilter(e.target.value)}
            aria-label="Filter Kelas"
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
          >
            {kelasOptions.map((k) => (
              <option key={k} value={k}>
                {k === 'Semua' ? 'Semua Kelas' : k}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
            {['Semua', 'Menetap', 'Kalong', 'Alumni', 'Dikeluarkan'].map((st) => {
              const isBlacklistTab = st === 'Dikeluarkan';
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    statusFilter === st
                      ? isBlacklistTab
                        ? 'bg-red-700 text-white shadow-sm'
                        : 'bg-white text-slate-900 shadow-sm'
                      : isBlacklistTab && daftarMerahCount > 0
                        ? 'text-red-700 hover:bg-red-50'
                        : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {isBlacklistTab
                    ? `Daftar Merah${daftarMerahCount > 0 ? ` (${daftarMerahCount})` : ''}`
                    : st}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {statusFilter === 'Dikeluarkan' && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm text-red-950 space-y-0.5">
            <p className="font-semibold text-red-800">
              Daftar Merah — Santri Dikeluarkan dari Pondok
            </p>
            <p className="text-red-800/90">
              Santri dengan status Dikeluarkan otomatis masuk Daftar Merah, dikeluarkan dari daftar presensi & penilaian aktif, dan diblokir bila didaftarkan ulang.
            </p>
          </div>
        </div>
      )}

      {/* Main Data Table (Desktop) & Card List (Mobile) */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredSantri.length === 0 ? (
          <div className="p-8 sm:p-10 text-center space-y-3">
            <p className="text-sm font-medium text-slate-900">
              {scopedSantri.length === 0
                ? 'Belum ada data santri terdaftar'
                : 'Tidak ada santri yang sesuai filter pencarian'}
            </p>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              {isAdmin
                ? 'Tambahkan data santri untuk mulai mencatat absensi harian dan laporan perkembangan belajar.'
                : 'Belum ada data santri yang diinput oleh Tata Usaha / Admin Pondok pada jenjang ini.'}
            </p>
            {isAdmin && scopedSantri.length === 0 && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
              >
                <Plus className="w-4 h-4" />
                Input Santri Pertama
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-slate-100">
              {filteredSantri.map((s) => {
                const sJenjang = s.jenjang || 'Madin';
                const isBlacklisted =
                  s.status === 'Dikeluarkan' || Boolean(s.daftarMerah);
                const pct =
                  s.targetHafalanJuz > 0
                    ? Math.min(
                        100,
                        Math.round((s.capaianHafalanJuz / s.targetHafalanJuz) * 100)
                      )
                    : 0;
                const statusColor = isBlacklisted
                  ? 'text-red-700'
                  : s.status === 'Menetap' || s.status === 'Aktif'
                    ? 'text-emerald-700'
                    : s.status === 'Kalong' || s.status === 'Izin Pulang'
                      ? 'text-sky-700'
                      : 'text-slate-500';

                return (
                  <div
                    key={s.id}
                    onClick={() => setSelectedSantri(s)}
                    className={`p-4 space-y-2.5 cursor-pointer ${
                      isBlacklisted ? 'bg-red-50/40 active:bg-red-50/70' : 'active:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 text-sm truncate">
                          {s.namaLengkap}
                        </p>
                        <p className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                          {s.nis}
                        </p>
                      </div>
                      <span className={`text-xs font-semibold shrink-0 text-right ${statusColor}`}>
                        {isBlacklisted ? 'Daftar Merah · Dikeluarkan' : s.status}
                      </span>
                    </div>

                    <div className="text-xs text-slate-600 flex flex-wrap gap-x-3 gap-y-1">
                      <span>
                        <strong className="text-slate-800">{sJenjang}</strong> · {s.kelasMarhalah}
                      </span>
                      <span>{s.jenisKelamin} · {s.asrama}</span>
                    </div>

                    {isBlacklisted && (
                      <p className="text-[11px] font-medium text-red-700">
                        Tidak diterima kembali{s.alasanDikeluarkan ? ` · ${s.alasanDikeluarkan}` : ''}
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-3 pt-1">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden shrink-0">
                          <div
                            className="h-full bg-teal-700 rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-xs font-mono tabular-nums text-slate-600 truncate">
                          {s.capaianHafalanJuz}/{s.targetHafalanJuz} Juz · {s.namaWali}
                        </span>
                      </div>

                      {isAdmin && (
                        <div
                          className="inline-flex items-center gap-1 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => openEditModal(s)}
                            aria-label={`Ubah ${s.namaLengkap}`}
                            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(s)}
                            aria-label={`Hapus ${s.namaLengkap}`}
                            className="p-2 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 px-5">NISN</th>
                    <th className="py-3 px-4">Nama Santri</th>
                    <th className="py-3 px-4">Jenjang & Kelas</th>
                    <th className="py-3 px-4">Wali Santri</th>
                    <th className="py-3 px-4">Hafalan</th>
                    <th className="py-3 px-4">Status</th>
                    {isAdmin && <th className="py-3 px-5 text-right">Tindakan</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredSantri.map((s) => {
                    const sJenjang = s.jenjang || 'Madin';
                    const isBlacklisted =
                      s.status === 'Dikeluarkan' || Boolean(s.daftarMerah);
                    const pct =
                      s.targetHafalanJuz > 0
                        ? Math.min(
                            100,
                            Math.round((s.capaianHafalanJuz / s.targetHafalanJuz) * 100)
                          )
                        : 0;
                    const statusColor = isBlacklisted
                      ? 'text-red-700'
                      : s.status === 'Menetap' || s.status === 'Aktif'
                        ? 'text-emerald-700'
                        : s.status === 'Kalong' || s.status === 'Izin Pulang'
                          ? 'text-sky-700'
                          : 'text-slate-500';

                    return (
                      <tr
                        key={s.id}
                        onClick={() => setSelectedSantri(s)}
                        className={`transition-colors cursor-pointer ${
                          isBlacklisted ? 'bg-red-50/40 hover:bg-red-50/70' : 'hover:bg-slate-50/80'
                        }`}
                      >
                        <td className="py-3 px-5 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                          {s.nis}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900">
                            {s.namaLengkap}
                          </div>
                          <div className="text-xs text-slate-500">
                            {s.jenisKelamin} · {s.asrama}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-800">{sJenjang}</div>
                          <div className="text-xs text-slate-500">{s.kelasMarhalah}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-slate-800">{s.namaWali}</div>
                          <div className="text-xs font-mono tabular-nums text-slate-500">
                            {s.kontakWali}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <div className="w-20 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-teal-700 rounded-full"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="text-xs font-mono tabular-nums text-slate-700 whitespace-nowrap">
                              {s.capaianHafalanJuz}/{s.targetHafalanJuz} Juz
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className={`text-xs font-semibold ${statusColor}`}>
                            {isBlacklisted ? 'Daftar Merah · Dikeluarkan' : s.status}
                          </div>
                          {isBlacklisted && (
                            <div className="text-[11px] text-red-600">
                              Tidak diterima kembali
                            </div>
                          )}
                        </td>
                        {isAdmin && (
                          <td
                            className="py-3 px-5 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditModal(s)}
                                aria-label={`Ubah ${s.namaLengkap}`}
                                className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(s)}
                                aria-label={`Hapus ${s.namaLengkap}`}
                                className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Detail Drawer */}
      {selectedSantri && (
        <div className="fixed inset-0 z-40 bg-slate-950/30 flex justify-end">
          <div className="w-full max-w-lg bg-white h-full border-l border-slate-200 flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-mono tabular-nums text-slate-500">
                  NISN {selectedSantri.nis} · {selectedSantri.jenjang || 'Madin'} · {selectedSantri.jenisKelamin}
                </p>
                <h2 className="text-lg font-bold text-slate-900">
                  {selectedSantri.namaLengkap}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSantri(null)}
                aria-label="Tutup profil santri"
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {(selectedSantri.status === 'Dikeluarkan' || selectedSantri.daftarMerah) && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-red-800 uppercase tracking-wide">
                    <ShieldAlert className="w-4 h-4" />
                    Daftar Merah · Dikeluarkan (Tidak Diterima Kembali)
                  </div>
                  {selectedSantri.tanggalDikeluarkan && (
                    <p className="text-xs text-red-700">
                      Tanggal Dikeluarkan: {formatTanggalIndonesia(selectedSantri.tanggalDikeluarkan)}
                    </p>
                  )}
                  {selectedSantri.alasanDikeluarkan && (
                    <p className="text-xs text-red-900 pt-0.5">
                      Alasan: {selectedSantri.alasanDikeluarkan}
                    </p>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-4 pb-5 border-b border-slate-200 text-sm">
                <div>
                  <span className="text-xs text-slate-500 block">Jenjang & Kelas</span>
                  <span className="font-medium text-slate-900">
                    {selectedSantri.jenjang || 'Madin'} · {selectedSantri.kelasMarhalah}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Asrama / Kelompok</span>
                  <span className="font-medium text-slate-900">{selectedSantri.asrama}</span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Wali Santri</span>
                  <span className="font-medium text-slate-900">{selectedSantri.namaWali}</span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Kontak Wali</span>
                  <span className="font-mono tabular-nums text-slate-900">{selectedSantri.kontakWali}</span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Capaian Hafalan</span>
                  <span className="font-mono tabular-nums font-semibold text-teal-700">
                    {selectedSantri.capaianHafalanJuz} / {selectedSantri.targetHafalanJuz} Juz
                  </span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Status</span>
                  <span
                    className={`font-medium ${
                      selectedSantri.status === 'Dikeluarkan' || selectedSantri.daftarMerah
                        ? 'text-red-700 font-semibold'
                        : 'text-slate-900'
                    }`}
                  >
                    {selectedSantri.status === 'Dikeluarkan' || selectedSantri.daftarMerah
                      ? 'Daftar Merah · Dikeluarkan'
                      : selectedSantri.status}
                  </span>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Riwayat Laporan Pembelajaran ({detailLaporan.length})
                  </h3>
                  {selectedSantri.status !== 'Dikeluarkan' && !selectedSantri.daftarMerah && (
                    <button
                      type="button"
                      onClick={() => {
                        const id = selectedSantri.id;
                        setSelectedSantri(null);
                        onAddLaporanForSantri(id);
                      }}
                      className="text-xs font-medium text-teal-700 hover:text-teal-800"
                    >
                      + Catat Laporan Baru
                    </button>
                  )}
                </div>

                {detailLaporan.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    Belum ada laporan akademik tercatat untuk santri ini.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                    {detailLaporan.map((lap) => (
                      <div key={lap.id} className="p-3.5 space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-900">
                            {lap.periode} ({lap.jenisPeriode})
                          </span>
                          <span className="font-semibold text-teal-700">
                            {lap.predikat}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">
                          {lap.hafalanSuratTerakhir} · {lap.kitabMateri}
                        </p>
                        {lap.catatanPerkembangan && (
                          <p className="text-xs text-slate-700 pt-1">
                            “{lap.catatanPerkembangan}”
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-900">
                  Presensi Terkini
                </h3>
                {detailAbsensi.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    Belum ada catatan absensi.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                    {detailAbsensi.map((a) => (
                      <div
                        key={a.id}
                        className="px-3.5 py-2.5 flex items-center justify-between text-xs"
                      >
                        <span className="text-slate-600 tabular-nums">
                          {formatTanggalIndonesia(a.tanggal)} · {a.sesi}
                        </span>
                        <span className="font-semibold text-slate-900">
                          {a.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create/Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl overflow-hidden">
            <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                {editingSantri ? 'Ubah Data Santri' : 'Tambah Santri Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-4 sm:p-6 space-y-4 max-h-[84vh] overflow-y-auto">
              {formError && (
                <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5">
                  {formError}
                </div>
              )}

              {daftarMerahMatch && (
                <div className="bg-red-50 border border-red-300 rounded-lg p-3.5 flex items-start gap-2.5 text-xs text-red-900">
                  <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-bold text-red-800">
                      Peringatan Daftar Merah — Tidak Dapat Diterima Kembali
                    </p>
                    <p>
                      Data cocok dengan santri yang pernah dikeluarkan:{' '}
                      <strong>{daftarMerahMatch.namaLengkap}</strong> ({daftarMerahMatch.nis}).
                      {daftarMerahMatch.alasanDikeluarkan
                        ? ` Alasan: ${daftarMerahMatch.alasanDikeluarkan}.`
                        : ''}
                    </p>
                  </div>
                </div>
              )}

              {!editingSantri && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3">
                  <div>
                    <label
                      htmlFor="nisn-date-input"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Tanggal Masuk (Format NISN {PONDOK_CODE})
                    </label>
                    <input
                      id="nisn-date-input"
                      type="date"
                      value={nisnDate}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNisnDate(val);
                        if (!manualNisnMode && val) {
                          setForm({
                            ...form,
                            nis: generateNextNisnPPMT(
                              santriList.map((s) => s.nis),
                              PONDOK_CODE,
                              val
                            ),
                          });
                        }
                      }}
                      className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                    />
                  </div>
                  <div className="flex flex-col justify-end">
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      Format otomatis: <span className="font-mono text-slate-800">PPMT + TglBlnThn + Urut</span> (contoh: <span className="font-mono text-slate-800">PPMT010120190001</span>).
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block text-xs font-medium text-slate-700">
                      NISN ({PONDOK_CODE})
                    </label>
                    {!editingSantri && (
                      <button
                        type="button"
                        onClick={() => {
                          if (manualNisnMode) {
                            setForm({
                              ...form,
                              nis: generateNextNisnPPMT(
                                santriList.map((s) => s.nis),
                                PONDOK_CODE,
                                nisnDate
                              ),
                            });
                          }
                          setManualNisnMode((v) => !v);
                        }}
                        className="text-[11px] font-medium text-teal-700 hover:text-teal-800"
                      >
                        {manualNisnMode ? 'Otomatis' : 'Ubah Manual'}
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    required
                    readOnly={!!editingSantri || !manualNisnMode}
                    disabled={!!editingSantri}
                    value={form.nis}
                    onChange={(e) => setForm({ ...form, nis: e.target.value.toUpperCase() })}
                    placeholder="PPMT010120190001"
                    className={`w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 ${
                      !!editingSantri || !manualNisnMode
                        ? 'bg-slate-50 text-slate-700'
                        : 'bg-white'
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Sub Kategori / Jenjang
                  </label>
                  <select
                    disabled={userJenjangAkses !== 'Semua'}
                    value={form.jenjang}
                    onChange={(e) => {
                      const nextJ = e.target.value as JenjangPendidikan;
                      const nextKelas =
                        getKelasOptionsForJenjang(nextJ, kelasPerJenjang)[0] ||
                        JENJANG_RUBRICS[nextJ].defaultKelas;
                      setManualKelasMode(false);
                      setForm({
                        ...form,
                        jenjang: nextJ,
                        kelasMarhalah: nextKelas,
                        asrama: JENJANG_RUBRICS[nextJ].defaultAsrama,
                      });
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  >
                    {JENJANG_LIST.map((j) => (
                      <option key={j} value={j}>
                        {j}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Kategori
                  </label>
                  <select
                    value={form.jenisKelamin}
                    onChange={(e) =>
                      setForm({ ...form, jenisKelamin: e.target.value as JenisKelamin })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  >
                    <option value="Putra">Putra</option>
                    <option value="Putri">Putri</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Lengkap Santri
                </label>
                <input
                  type="text"
                  required
                  value={form.namaLengkap}
                  onChange={(e) => setForm({ ...form, namaLengkap: e.target.value })}
                  placeholder="Nama lengkap sesuai akta"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block text-xs font-medium text-slate-700">
                      Kelas / Marhalah / Jilid ({form.jenjang})
                    </label>
                    <button
                      type="button"
                      onClick={() => setManualKelasMode((v) => !v)}
                      className="text-[11px] font-medium text-teal-700 hover:text-teal-800"
                    >
                      {manualKelasMode ? 'Pilih dari Daftar' : 'Tulis Manual'}
                    </button>
                  </div>
                  {manualKelasMode ? (
                    <input
                      type="text"
                      required
                      value={form.kelasMarhalah}
                      onChange={(e) => setForm({ ...form, kelasMarhalah: e.target.value })}
                      placeholder={`Nama kelas / jilid ${form.jenjang}...`}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                    />
                  ) : (
                    <select
                      required
                      value={form.kelasMarhalah}
                      onChange={(e) => setForm({ ...form, kelasMarhalah: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                    >
                      {formKelasOptions.map((kelasOpt) => (
                        <option key={kelasOpt} value={kelasOpt}>
                          {kelasOpt}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Asrama / Kelompok
                  </label>
                  <input
                    type="text"
                    required
                    value={form.asrama}
                    onChange={(e) => setForm({ ...form, asrama: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nama Wali Santri
                  </label>
                  <input
                    type="text"
                    required
                    value={form.namaWali}
                    onChange={(e) => setForm({ ...form, namaWali: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Kontak Wali (WhatsApp / Telp)
                  </label>
                  <input
                    type="text"
                    required
                    value={form.kontakWali}
                    onChange={(e) => setForm({ ...form, kontakWali: e.target.value })}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Status Santri
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as StatusSantri })
                    }
                    className={`w-full px-3 py-2 text-sm border rounded-lg bg-white focus:outline-none focus:ring-2 ${
                      form.status === 'Dikeluarkan'
                        ? 'border-red-300 text-red-700 font-semibold focus:ring-red-600/20 focus:border-red-600'
                        : 'border-slate-200 focus:ring-teal-700/20 focus:border-teal-700'
                    }`}
                  >
                    <option value="Menetap">Menetap (Mukim)</option>
                    <option value="Kalong">Kalong (Pulang Pergi)</option>
                    <option value="Alumni">Alumni</option>
                    <option value="Dikeluarkan">Dikeluarkan (Daftar Merah)</option>
                    {(form.status === 'Aktif' || form.status === 'Izin Pulang') && (
                      <option value={form.status}>{form.status} (Data Lama)</option>
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Target Hafalan (Juz)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    step={0.5}
                    value={form.targetHafalanJuz}
                    onChange={(e) =>
                      setForm({ ...form, targetHafalanJuz: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Capaian Saat Ini (Juz)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    step={0.5}
                    value={form.capaianHafalanJuz}
                    onChange={(e) =>
                      setForm({ ...form, capaianHafalanJuz: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              {form.status === 'Dikeluarkan' && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-4 space-y-3">
                  <div className="flex items-start gap-2.5 text-xs text-red-900">
                    <ShieldAlert className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      <strong>Otomatis Masuk Daftar Merah:</strong> Santri dengan status Dikeluarkan akan ditandai sebagai daftar merah dan tidak dapat diterima kembali masuk ke pondok.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-red-900 mb-1">
                        Tanggal Dikeluarkan
                      </label>
                      <input
                        type="date"
                        value={form.tanggalDikeluarkan}
                        onChange={(e) =>
                          setForm({ ...form, tanggalDikeluarkan: e.target.value })
                        }
                        className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-red-200 rounded-lg"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-red-900 mb-1">
                        Alasan / Catatan Pelanggaran (Opsional)
                      </label>
                      <input
                        type="text"
                        maxLength={FIELD_LIMITS.ALASAN_KELUAR_MAX}
                        value={form.alasanDikeluarkan}
                        onChange={(e) =>
                          setForm({ ...form, alasanDikeluarkan: e.target.value })
                        }
                        placeholder="Catatan keputusan pengasuh / pelanggaran berat..."
                        className="w-full px-3 py-2 text-xs bg-white border border-red-200 rounded-lg"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving || Boolean(daftarMerahMatch)}
                  className={`px-4 py-2 text-sm font-medium text-white disabled:opacity-60 rounded-lg ${
                    form.status === 'Dikeluarkan'
                      ? 'bg-red-700 hover:bg-red-800'
                      : 'bg-teal-700 hover:bg-teal-800'
                  }`}
                >
                  {saving ? 'Menyimpan...' : 'Simpan Data'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Kelola Kelas per Jenjang Modal */}
      {isKelasModalOpen && isAdmin && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden">
            <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Kelola Jenis Kelas per Jenjang
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tambah atau sesuaikan pilihan kelas / marhalah / jilid untuk TPQ, Madin, dan Sekolah
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsKelasModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-6 space-y-4 max-h-[82vh] overflow-y-auto">
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                {JENJANG_LIST.map((j) => (
                  <button
                    key={j}
                    type="button"
                    onClick={() => setKelasModalJenjang(j)}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors ${
                      kelasModalJenjang === j
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {j}
                  </button>
                ))}
              </div>

              <form onSubmit={handleAddKelasToJenjang} className="flex items-center gap-2">
                <input
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.KELAS_MAX}
                  value={newKelasNama}
                  onChange={(e) => setNewKelasNama(e.target.value)}
                  placeholder={`Tambah kelas baru (${kelasModalJenjang})...`}
                  className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                />
                <button
                  type="submit"
                  disabled={savingKelas || !newKelasNama.trim()}
                  className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg whitespace-nowrap"
                >
                  {savingKelas ? '...' : 'Tambah'}
                </button>
              </form>

              <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-64 overflow-y-auto">
                {getKelasOptionsForJenjang(kelasModalJenjang, kelasPerJenjang).map(
                  (kelasName) => (
                    <div
                      key={kelasName}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-sm"
                    >
                      <span className="text-slate-800">{kelasName}</span>
                      <button
                        type="button"
                        disabled={savingKelas}
                        onClick={() => handleRemoveKelasFromJenjang(kelasName)}
                        aria-label={`Hapus kelas ${kelasName}`}
                        className="p-1 text-slate-400 hover:text-red-700 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )
                )}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-200">
                <button
                  type="button"
                  disabled={savingKelas}
                  onClick={handleResetKelasJenjang}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Default {kelasModalJenjang}
                </button>
                <button
                  type="button"
                  onClick={() => setIsKelasModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

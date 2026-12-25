import React, { useEffect, useMemo, useState } from 'react';
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  BookOpen,
  Download,
  Edit3,
  FileText,
  Lock,
  Plus,
  Printer,
  Search,
  Send,
  SlidersHorizontal,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  downloadCSV,
  formatTanggalIndonesia,
  generateDocId,
  getTodayISO,
  hitungPredikat,
  hitungRataDasarLaporan,
  hitungRataLaporan,
  sanitizeIdSegment,
} from '../lib/format';
import {
  computeSharedEmailsForJenjang,
  DEFAULT_DIROSAH_BY_JENJANG,
  getJenjangLabel,
  JENJANG_LIST,
  JENJANG_RUBRICS,
} from '../lib/jenjangConfig';
import {
  AspekNilai,
  DEFAULT_KKM,
  DEFAULT_SEMESTER,
  DEFAULT_TAHUN_AJARAN,
  DirektoriPengajar,
  DirosahItem,
  FIELD_LIMITS,
  JenisPeriode,
  JenjangAkses,
  JenjangPendidikan,
  KelasPerJenjangMap,
  LaporanAkademik,
  PengaturanAkademikConfig,
  PredikatAkademik,
  Santri,
  StaffAdmin,
  StatusVerifikasi,
} from '../types/pesantren';

interface AkademikViewProps {
  santriList: Santri[];
  pengajarList: DirektoriPengajar[];
  laporanList: LaporanAkademik[];
  dirosahList: DirosahItem[];
  staffList: StaffAdmin[];
  kkmNilai?: number;
  kelasPerJenjang?: KelasPerJenjangMap;
  akademikConfig?: PengaturanAkademikConfig;
  currentUserUid: string;
  currentUserEmail: string;
  currentUserDisplayName?: string;
  isAdmin: boolean;
  isAsatidz?: boolean;
  canAccessPayroll?: boolean;
  userJenjangAkses: JenjangAkses;
  userDirosahAkses?: string[];
  userKelasWali?: string[];
  preselectedSantriId?: string | null;
  openCreateSignal?: number;
  onClearPreselected?: () => void;
  onPrintRaport?: (santriId: string) => void;
}

interface LaporanFormState {
  santriId: string;
  pengajarId: string;
  jenisPeriode: JenisPeriode;
  periode: string;
  tanggalInput: string;
  hafalanSuratTerakhir: string;
  capaianJuz: number;
  nilaiTahfidz: number;
  kitabMateri: string;
  nilaiDiniyah: number;
  nilaiAkhlak: number;
  aspekTambahan: AspekNilai[];
  nilaiSyafaat: number;
  predikat: PredikatAkademik;
  catatanPerkembangan: string;
}

export const AkademikView: React.FC<AkademikViewProps> = ({
  santriList,
  pengajarList,
  laporanList,
  dirosahList,
  staffList,
  kkmNilai = DEFAULT_KKM,
  kelasPerJenjang,
  akademikConfig,
  currentUserUid,
  currentUserEmail,
  currentUserDisplayName = '',
  isAdmin,
  isAsatidz = false,
  canAccessPayroll = false,
  userJenjangAkses,
  userDirosahAkses = [],
  userKelasWali = [],
  preselectedSantriId,
  openCreateSignal,
  onClearPreselected,
  onPrintRaport,
}) => {
  const [activeTab, setActiveTab] = useState<'laporan' | 'rekap'>('laporan');
  const [searchQuery, setSearchQuery] = useState('');
  const [jenjangFilter, setJenjangFilter] = useState<string>(
    userJenjangAkses === 'Semua' ? 'Semua' : userJenjangAkses
  );
  const [periodeFilter, setPeriodeFilter] = useState<string>('Semua');
  const [predikatFilter, setPredikatFilter] = useState<string>('Semua');
  const [kelasFilter, setKelasFilter] = useState<string>('Semua');
  const [guruFilter, setGuruFilter] = useState<string>('Semua');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLaporan, setEditingLaporan] = useState<LaporanAkademik | null>(null);
  const [selectedLaporan, setSelectedLaporan] = useState<LaporanAkademik | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [newAspekName, setNewAspekName] = useState('');
  const [showExtraAspek, setShowExtraAspek] = useState(false);
  const [showSyafaatInput, setShowSyafaatInput] = useState(false);

  // Admin KKM settings
  const [isKkmOpen, setIsKkmOpen] = useState(false);
  const [kkmDraft, setKkmDraft] = useState<number>(kkmNilai);
  const [savingKkm, setSavingKkm] = useState(false);

  // Dirosah / Pelajaran catalog management
  const [isDirosahModalOpen, setIsDirosahModalOpen] = useState(false);
  const [newDirosahNama, setNewDirosahNama] = useState('');
  const [newDirosahJenjang, setNewDirosahJenjang] = useState<JenjangAkses>(
    userJenjangAkses === 'Semua' ? 'Madin' : userJenjangAkses
  );
  const [newDirosahKet, setNewDirosahKet] = useState('');
  const [savingDirosah, setSavingDirosah] = useState(false);
  const [dirosahError, setDirosahError] = useState<string | null>(null);
  const [showInlineAddDirosah, setShowInlineAddDirosah] = useState(false);
  const [inlineDirosahNama, setInlineDirosahNama] = useState('');
  const [savingInlineDirosah, setSavingInlineDirosah] = useState(false);

  // Quick add Asatidz (non-financial roster)
  const [showInlineAddAsatidz, setShowInlineAddAsatidz] = useState(false);
  const [inlineAsatidzNama, setInlineAsatidzNama] = useState('');
  const [savingInlineAsatidz, setSavingInlineAsatidz] = useState(false);

  const activeSantri = useMemo(
    () =>
      santriList.filter(
        (s) =>
          s.status !== 'Alumni' &&
          s.status !== 'Dikeluarkan' &&
          !s.daftarMerah &&
          (userJenjangAkses === 'Semua' || (s.jenjang || 'Madin') === userJenjangAkses)
      ),
    [santriList, userJenjangAkses]
  );

  const hasRestrictedDirosah = isAsatidz && userDirosahAkses.length > 0;

  const getDirosahOptionsForJenjang = (jenjang: JenjangPendidikan): string[] => {
    if (hasRestrictedDirosah) {
      return userDirosahAkses;
    }
    const customNames = dirosahList
      .filter((d) => d.jenjang === jenjang || d.jenjang === 'Semua')
      .map((d) => d.nama);
    const defaultNames = (DEFAULT_DIROSAH_BY_JENJANG[jenjang] || []).map((d) => d.nama);
    const seen = new Set<string>();
    const combined: string[] = [];

    [...customNames, ...defaultNames].forEach((name) => {
      const key = name.trim().toLowerCase();
      if (key && !seen.has(key)) {
        seen.add(key);
        combined.push(name.trim());
      }
    });
    return combined;
  };

  const buildInitialForm = (santriIdOverride?: string | null): LaporanFormState => {
    const targetSantri =
      activeSantri.find((s) => s.id === santriIdOverride) || activeSantri[0];
    const targetJenjang: JenjangPendidikan = targetSantri?.jenjang || 'Madin';
    const cleanUserDisplay = currentUserDisplayName.trim().toLowerCase();
    const matchingPengajar =
      (cleanUserDisplay
        ? pengajarList.find(
            (p) =>
              p.nama.trim().toLowerCase() === cleanUserDisplay ||
              p.nama.trim().toLowerCase().includes(cleanUserDisplay) ||
              cleanUserDisplay.includes(p.nama.trim().toLowerCase())
          )
        : undefined) ||
      pengajarList.find(
        (p) => p.jenjang === targetJenjang || p.jenjang === 'Semua'
      ) ||
      pengajarList[0];
    const defaultDirosah = getDirosahOptionsForJenjang(targetJenjang)[0] || '';

    return {
      santriId: targetSantri?.id || '',
      pengajarId: matchingPengajar?.id || '',
      jenisPeriode: 'Pekanan',
      periode: 'Pekan 1 · Des 2026',
      tanggalInput: getTodayISO(),
      hafalanSuratTerakhir: '',
      capaianJuz: targetSantri?.capaianHafalanJuz ?? 0,
      nilaiTahfidz: 85,
      kitabMateri: defaultDirosah,
      nilaiDiniyah: 85,
      nilaiAkhlak: 90,
      aspekTambahan: [],
      nilaiSyafaat: 0,
      predikat: 'Jayyid Jiddan',
      catatanPerkembangan: '',
    };
  };

  const [form, setForm] = useState<LaporanFormState>(() => buildInitialForm(null));

  useEffect(() => {
    setKkmDraft(kkmNilai);
  }, [kkmNilai]);

  useEffect(() => {
    if (openCreateSignal && openCreateSignal > 0) {
      setEditingLaporan(null);
      setForm(buildInitialForm(preselectedSantriId));
      setNewAspekName('');
      setShowExtraAspek(false);
      setShowSyafaatInput(false);
      setShowInlineAddDirosah(false);
      setInlineDirosahNama('');
      setFormError(null);
      setIsModalOpen(true);
      onClearPreselected?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openCreateSignal]);

  const selectedFormSantri = useMemo(
    () => santriList.find((s) => s.id === form.santriId),
    [santriList, form.santriId]
  );

  const activeJenjang: JenjangPendidikan =
    selectedFormSantri?.jenjang ||
    (userJenjangAkses !== 'Semua' ? userJenjangAkses : 'Madin');
  const activeRubric = JENJANG_RUBRICS[activeJenjang];

  const activeDirosahOptions = useMemo(() => {
    const base = getDirosahOptionsForJenjang(activeJenjang);
    if (
      form.kitabMateri &&
      !base.some((n) => n.toLowerCase() === form.kitabMateri.trim().toLowerCase())
    ) {
      return [form.kitabMateri, ...base];
    }
    return base;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dirosahList, activeJenjang, form.kitabMateri]);

  const suggestedAspekOptions = useMemo(() => {
    const customNames = dirosahList
      .filter((d) => d.jenjang === activeJenjang || d.jenjang === 'Semua')
      .map((d) => d.nama);
    const seen = new Set<string>();
    const combined: string[] = [];
    [...customNames, ...activeRubric.suggestedAspek].forEach((n) => {
      const k = n.trim().toLowerCase();
      if (k && !seen.has(k)) {
        seen.add(k);
        combined.push(n.trim());
      }
    });
    return combined.slice(0, 8);
  }, [dirosahList, activeJenjang, activeRubric.suggestedAspek]);

  const scopedLaporan = useMemo(() => {
    return laporanList.filter((l) => {
      const lapJenjang = l.jenjang || 'Madin';
      if (userJenjangAkses !== 'Semua' && lapJenjang !== userJenjangAkses) {
        return false;
      }
      if (isAsatidz && l.createdBy !== currentUserUid) {
        return false;
      }
      return true;
    });
  }, [laporanList, userJenjangAkses, isAsatidz, currentUserUid]);

  const kelasOptions = useMemo(() => {
    const unique = Array.from(new Set(scopedLaporan.map((l) => l.kelasMarhalah))).sort();
    return ['Semua', ...unique];
  }, [scopedLaporan]);

  const guruOptions = useMemo(() => {
    const unique = Array.from(
      new Set(scopedLaporan.map((l) => l.pengajarNama).filter(Boolean))
    ).sort();
    return ['Semua', ...unique];
  }, [scopedLaporan]);

  const filteredLaporan = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return scopedLaporan.filter((l) => {
      const lapJenjang = l.jenjang || 'Madin';
      const matchQuery =
        !q ||
        l.santriNama.toLowerCase().includes(q) ||
        l.hafalanSuratTerakhir.toLowerCase().includes(q) ||
        l.kitabMateri.toLowerCase().includes(q) ||
        l.periode.toLowerCase().includes(q) ||
        l.pengajarNama.toLowerCase().includes(q);
      const matchJenjang = jenjangFilter === 'Semua' || lapJenjang === jenjangFilter;
      const matchPeriode =
        periodeFilter === 'Semua' || l.jenisPeriode === periodeFilter;
      const matchPredikat =
        predikatFilter === 'Semua' || l.predikat === predikatFilter;
      const matchKelas =
        kelasFilter === 'Semua' || l.kelasMarhalah === kelasFilter;
      const matchGuru =
        guruFilter === 'Semua' || l.pengajarNama === guruFilter;
      return (
        matchQuery &&
        matchJenjang &&
        matchPeriode &&
        matchPredikat &&
        matchKelas &&
        matchGuru
      );
    });
  }, [
    scopedLaporan,
    searchQuery,
    jenjangFilter,
    periodeFilter,
    predikatFilter,
    kelasFilter,
    guruFilter,
  ]);

  const averages = useMemo(() => {
    if (filteredLaporan.length === 0) {
      return { n1: 0, n2: 0, n3: 0 };
    }
    const totals = filteredLaporan.reduce(
      (acc, l) => ({
        n1: acc.n1 + l.nilaiTahfidz,
        n2: acc.n2 + l.nilaiDiniyah,
        n3: acc.n3 + l.nilaiAkhlak,
      }),
      { n1: 0, n2: 0, n3: 0 }
    );
    const n = filteredLaporan.length;
    return {
      n1: Math.round(totals.n1 / n),
      n2: Math.round(totals.n2 / n),
      n3: Math.round(totals.n3 / n),
    };
  }, [filteredLaporan]);

  const rekapDirosah = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        jenjang: JenjangPendidikan;
        dirosah: string;
        count: number;
        sum1: number;
        sum2: number;
        sum3: number;
        sumFinal: number;
        belowKkmItems: Array<{ santriNama: string; kelasMarhalah: string; avg: number }>;
      }
    >();

    filteredLaporan.forEach((lap) => {
      const jenjang: JenjangPendidikan = lap.jenjang || 'Madin';
      const key = `${jenjang}__${lap.kitabMateri}`;
      const avg = hitungRataLaporan(
        lap.nilaiTahfidz,
        lap.nilaiDiniyah,
        lap.nilaiAkhlak,
        lap.aspekTambahan || [],
        lap.nilaiSyafaat || 0
      );
      const entry = map.get(key) || {
        key,
        jenjang,
        dirosah: lap.kitabMateri,
        count: 0,
        sum1: 0,
        sum2: 0,
        sum3: 0,
        sumFinal: 0,
        belowKkmItems: [],
      };
      entry.count += 1;
      entry.sum1 += lap.nilaiTahfidz;
      entry.sum2 += lap.nilaiDiniyah;
      entry.sum3 += lap.nilaiAkhlak;
      entry.sumFinal += avg;
      if (avg < kkmNilai) {
        entry.belowKkmItems.push({
          santriNama: lap.santriNama,
          kelasMarhalah: lap.kelasMarhalah,
          avg,
        });
      }
      map.set(key, entry);
    });

    return Array.from(map.values())
      .map((item) => ({
        ...item,
        avg1: Math.round(item.sum1 / item.count),
        avg2: Math.round(item.sum2 / item.count),
        avg3: Math.round(item.sum3 / item.count),
        avgFinal: Math.round(item.sumFinal / item.count),
      }))
      .sort((a, b) => a.dirosah.localeCompare(b.dirosah));
  }, [filteredLaporan, kkmNilai]);

  const rekapKelas = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        jenjang: JenjangPendidikan;
        kelasMarhalah: string;
        count: number;
        sum1: number;
        sum2: number;
        sum3: number;
        sumFinal: number;
        belowKkmItems: Array<{ santriNama: string; dirosah: string; avg: number }>;
      }
    >();

    filteredLaporan.forEach((lap) => {
      const jenjang: JenjangPendidikan = lap.jenjang || 'Madin';
      const key = `${jenjang}__${lap.kelasMarhalah}`;
      const avg = hitungRataLaporan(
        lap.nilaiTahfidz,
        lap.nilaiDiniyah,
        lap.nilaiAkhlak,
        lap.aspekTambahan || [],
        lap.nilaiSyafaat || 0
      );
      const entry = map.get(key) || {
        key,
        jenjang,
        kelasMarhalah: lap.kelasMarhalah,
        count: 0,
        sum1: 0,
        sum2: 0,
        sum3: 0,
        sumFinal: 0,
        belowKkmItems: [],
      };
      entry.count += 1;
      entry.sum1 += lap.nilaiTahfidz;
      entry.sum2 += lap.nilaiDiniyah;
      entry.sum3 += lap.nilaiAkhlak;
      entry.sumFinal += avg;
      if (avg < kkmNilai) {
        entry.belowKkmItems.push({
          santriNama: lap.santriNama,
          dirosah: lap.kitabMateri,
          avg,
        });
      }
      map.set(key, entry);
    });

    return Array.from(map.values())
      .map((item) => ({
        ...item,
        avg1: Math.round(item.sum1 / item.count),
        avg2: Math.round(item.sum2 / item.count),
        avg3: Math.round(item.sum3 / item.count),
        avgFinal: Math.round(item.sumFinal / item.count),
      }))
      .sort((a, b) => a.kelasMarhalah.localeCompare(b.kelasMarhalah));
  }, [filteredLaporan, kkmNilai]);

  const headerRubric =
    jenjangFilter !== 'Semua' && jenjangFilter in JENJANG_RUBRICS
      ? JENJANG_RUBRICS[jenjangFilter as JenjangPendidikan]
      : userJenjangAkses !== 'Semua'
        ? JENJANG_RUBRICS[userJenjangAkses]
        : null;

  const openCreateModal = () => {
    setEditingLaporan(null);
    setForm(buildInitialForm(null));
    setNewAspekName('');
    setShowExtraAspek(false);
    setShowSyafaatInput(false);
    setShowInlineAddDirosah(false);
    setInlineDirosahNama('');
    setFormError(null);
    setIsModalOpen(true);
  };

  const [catatanWaliDraft, setCatatanWaliDraft] = useState('');
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);

  useEffect(() => {
    setCatatanWaliDraft(selectedLaporan?.catatanWaliKelas || '');
  }, [selectedLaporan]);

  const isWaliOfReport = (lap: LaporanAkademik): boolean => {
    if (!userKelasWali || userKelasWali.length === 0) return false;
    const j = lap.jenjang || 'Madin';
    return (
      userKelasWali.includes(lap.kelasMarhalah) ||
      userKelasWali.includes(`${j} - ${lap.kelasMarhalah}`)
    );
  };

  const canVerifyReport = (lap: LaporanAkademik): boolean =>
    isAdmin || isWaliOfReport(lap);

  const canEditReport = (lap: LaporanAkademik): boolean => {
    if (isAdmin) return true;
    const locked = Boolean(lap.isLocked || lap.statusVerifikasi === 'Dikunci');
    if (locked) return false;
    return lap.createdBy === currentUserUid;
  };

  const handleUpdateVerification = async (
    lap: LaporanAkademik,
    nextStatus: StatusVerifikasi,
    withCatatanWali = false
  ) => {
    setUpdatingStatusId(lap.id);
    try {
      const nextLocked = nextStatus === 'Dikunci';
      const patch: Record<string, unknown> = {
        statusVerifikasi: nextStatus,
        isLocked: nextLocked,
        updatedAt: serverTimestamp(),
      };
      if (nextLocked) {
        patch.lockedBy = currentUserUid;
        patch.lockedAt = serverTimestamp();
      } else if (isAdmin) {
        patch.lockedBy = '';
      }
      if (withCatatanWali) {
        patch.catatanWaliKelas = catatanWaliDraft
          .trim()
          .slice(0, FIELD_LIMITS.CATATAN_WALI_MAX);
      }
      await updateDoc(doc(db, 'laporanAkademik', lap.id), patch);
      if (selectedLaporan?.id === lap.id) {
        setSelectedLaporan({
          ...lap,
          statusVerifikasi: nextStatus,
          isLocked: nextLocked,
          ...(withCatatanWali
            ? {
                catatanWaliKelas: catatanWaliDraft
                  .trim()
                  .slice(0, FIELD_LIMITS.CATATAN_WALI_MAX),
              }
            : {}),
        });
      }
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `laporanAkademik/${lap.id}`
      );
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleSaveKkm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const clamped = Math.min(100, Math.max(0, Math.round(Number(kkmDraft) || 0)));
    setSavingKkm(true);
    try {
      await setDoc(doc(db, 'pengaturan', 'akademik'), {
        kkmNilai: clamped,
        ...(kelasPerJenjang ? { kelasPerJenjang } : {}),
        ...(akademikConfig?.tahunAjaranAktif ? { tahunAjaranAktif: akademikConfig.tahunAjaranAktif } : {}),
        ...(akademikConfig?.semesterAktif ? { semesterAktif: akademikConfig.semesterAktif } : {}),
        ...(akademikConfig?.tanggalRaport ? { tanggalRaport: akademikConfig.tanggalRaport } : {}),
        ...(akademikConfig?.bobotKategori ? { bobotKategori: akademikConfig.bobotKategori } : {}),
        updatedBy: currentUserUid,
        updatedAt: serverTimestamp(),
      });
      setIsKkmOpen(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'pengaturan/akademik');
    } finally {
      setSavingKkm(false);
    }
  };

  const createDirosahEntry = async (
    namaRaw: string,
    jenjangVal: JenjangAkses,
    keteranganRaw: string
  ): Promise<string | null> => {
    const nama = namaRaw.trim().slice(0, FIELD_LIMITS.DIROSAH_NAMA_MAX);
    const keterangan = keteranganRaw
      .trim()
      .slice(0, FIELD_LIMITS.DIROSAH_KETERANGAN_MAX);
    if (nama.length < 2) {
      return null;
    }
    const effectiveJenjang: JenjangAkses =
      userJenjangAkses === 'Semua'
        ? isAdmin
          ? jenjangVal
          : jenjangVal === 'Semua'
            ? 'Madin'
            : jenjangVal
        : userJenjangAkses;

    const docId = `dir-${sanitizeIdSegment(nama)}-${Date.now().toString().slice(-4)}`;
    const targetEmails = computeSharedEmailsForJenjang(
      effectiveJenjang,
      staffList,
      currentUserEmail
    );

    await setDoc(doc(db, 'dirosah', docId), {
      nama,
      jenjang: effectiveJenjang,
      keterangan,
      sharedWithEmails: targetEmails,
      createdBy: currentUserUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return nama;
  };

  const handleSaveNewDirosah = async (e: React.FormEvent) => {
    e.preventDefault();
    setDirosahError(null);
    if (newDirosahNama.trim().length < 2) {
      setDirosahError('Nama pelajaran / dirosah minimal 2 karakter.');
      return;
    }
    setSavingDirosah(true);
    try {
      await createDirosahEntry(newDirosahNama, newDirosahJenjang, newDirosahKet);
      setNewDirosahNama('');
      setNewDirosahKet('');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'dirosah');
    } finally {
      setSavingDirosah(false);
    }
  };

  const handleInlineAddDirosah = async () => {
    if (inlineDirosahNama.trim().length < 2) return;
    setSavingInlineDirosah(true);
    try {
      const savedName = await createDirosahEntry(
        inlineDirosahNama,
        activeJenjang,
        ''
      );
      if (savedName) {
        setForm((prev) => ({ ...prev, kitabMateri: savedName }));
        setInlineDirosahNama('');
        setShowInlineAddDirosah(false);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'dirosah');
    } finally {
      setSavingInlineDirosah(false);
    }
  };

  const handleDeleteDirosah = async (item: DirosahItem) => {
    if (!isAdmin && item.createdBy !== currentUserUid) return;
    try {
      await deleteDoc(doc(db, 'dirosah', item.id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `dirosah/${item.id}`);
    }
  };

  const openEditModal = (lap: LaporanAkademik) => {
    const syafaat = lap.nilaiSyafaat || 0;
    const extra = lap.aspekTambahan || [];
    setEditingLaporan(lap);
    setForm({
      santriId: lap.santriId,
      pengajarId: lap.pengajarId,
      jenisPeriode: lap.jenisPeriode,
      periode: lap.periode,
      tanggalInput: lap.tanggalInput,
      hafalanSuratTerakhir: lap.hafalanSuratTerakhir,
      capaianJuz: lap.capaianJuz,
      nilaiTahfidz: lap.nilaiTahfidz,
      kitabMateri: lap.kitabMateri,
      nilaiDiniyah: lap.nilaiDiniyah,
      nilaiAkhlak: lap.nilaiAkhlak,
      aspekTambahan: extra,
      nilaiSyafaat: syafaat,
      predikat: lap.predikat,
      catatanPerkembangan: lap.catatanPerkembangan,
    });
    setNewAspekName('');
    setShowExtraAspek(extra.length > 0);
    setShowSyafaatInput(syafaat > 0);
    setShowInlineAddDirosah(false);
    setInlineDirosahNama('');
    setFormError(null);
    setIsModalOpen(true);
  };

  const updateScoresAndPredikat = (
    patch: Partial<
      Pick<
        LaporanFormState,
        | 'nilaiTahfidz'
        | 'nilaiDiniyah'
        | 'nilaiAkhlak'
        | 'aspekTambahan'
        | 'nilaiSyafaat'
      >
    >
  ) => {
    const nextT = Math.min(100, Math.max(0, Number(patch.nilaiTahfidz ?? form.nilaiTahfidz) || 0));
    const nextD = Math.min(100, Math.max(0, Number(patch.nilaiDiniyah ?? form.nilaiDiniyah) || 0));
    const nextA = Math.min(100, Math.max(0, Number(patch.nilaiAkhlak ?? form.nilaiAkhlak) || 0));
    const nextAspek = patch.aspekTambahan ?? form.aspekTambahan;
    const nextSyafaat = Math.min(
      100,
      Math.max(0, Number(patch.nilaiSyafaat ?? form.nilaiSyafaat) || 0)
    );
    setForm({
      ...form,
      nilaiTahfidz: nextT,
      nilaiDiniyah: nextD,
      nilaiAkhlak: nextA,
      aspekTambahan: nextAspek,
      nilaiSyafaat: nextSyafaat,
      predikat: hitungPredikat(nextT, nextD, nextA, nextAspek, nextSyafaat),
    });
  };

  const handleAddAspek = (namaArg?: string) => {
    const cleanName = (namaArg ?? newAspekName).trim();
    if (!cleanName || form.aspekTambahan.length >= FIELD_LIMITS.ASPEK_ITEMS_MAX) {
      return;
    }
    if (form.aspekTambahan.some((a) => a.nama.toLowerCase() === cleanName.toLowerCase())) {
      return;
    }
    const nextAspek = [
      ...form.aspekTambahan,
      { nama: cleanName.slice(0, FIELD_LIMITS.ASPEK_NAMA_MAX), nilai: 85 },
    ];
    updateScoresAndPredikat({ aspekTambahan: nextAspek });
    if (!namaArg) setNewAspekName('');
  };

  const handleRemoveAspek = (idx: number) => {
    const nextAspek = form.aspekTambahan.filter((_, i) => i !== idx);
    updateScoresAndPredikat({ aspekTambahan: nextAspek });
  };

  const handleUpdateAspekScore = (idx: number, val: number) => {
    const clamped = Math.min(100, Math.max(0, Number(val) || 0));
    const nextAspek = form.aspekTambahan.map((item, i) =>
      i === idx ? { ...item, nilai: clamped } : item
    );
    updateScoresAndPredikat({ aspekTambahan: nextAspek });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const santri = santriList.find((s) => s.id === form.santriId);
    const pengajar = pengajarList.find((p) => p.id === form.pengajarId);

    if (!santri) {
      setFormError('Pilih santri terlebih dahulu.');
      return;
    }
    if (!pengajar) {
      setFormError('Pilih pengajar / guru penilai.');
      return;
    }
    if (
      form.periode.trim().length < 3 ||
      form.hafalanSuratTerakhir.trim().length < 1 ||
      form.kitabMateri.trim().length < 1
    ) {
      setFormError('Lengkapi periode laporan, capaian utama, dan materi/dirosah.');
      return;
    }

    const santriJenjang: JenjangPendidikan = santri.jenjang || 'Madin';
    const targetEmails = computeSharedEmailsForJenjang(
      santriJenjang,
      staffList,
      currentUserEmail
    );

    const capaianJuz = Math.min(30, Math.max(0, Number(form.capaianJuz) || 0));
    const nilaiTahfidz = Math.min(100, Math.max(0, Number(form.nilaiTahfidz) || 0));
    const nilaiDiniyah = Math.min(100, Math.max(0, Number(form.nilaiDiniyah) || 0));
    const nilaiAkhlak = Math.min(100, Math.max(0, Number(form.nilaiAkhlak) || 0));
    const nilaiSyafaat = Math.min(100, Math.max(0, Number(form.nilaiSyafaat) || 0));
    const aspekTambahan = form.aspekTambahan
      .filter((a) => a.nama.trim().length > 0)
      .slice(0, FIELD_LIMITS.ASPEK_ITEMS_MAX)
      .map((a) => ({
        nama: a.nama.trim().slice(0, FIELD_LIMITS.ASPEK_NAMA_MAX),
        nilai: Math.min(100, Math.max(0, Number(a.nilai) || 0)),
      }));

    setSaving(true);
    try {
      if (editingLaporan) {
        await updateDoc(doc(db, 'laporanAkademik', editingLaporan.id), {
          jenjang: santriJenjang,
          pengajarId: pengajar.id,
          pengajarNama: pengajar.nama.slice(0, FIELD_LIMITS.NAMA_MAX),
          periode: form.periode.trim().slice(0, FIELD_LIMITS.PERIODE_MAX),
          jenisPeriode: form.jenisPeriode,
          tanggalInput: form.tanggalInput,
          hafalanSuratTerakhir: form.hafalanSuratTerakhir.trim().slice(0, FIELD_LIMITS.SURAT_MAX),
          capaianJuz,
          nilaiTahfidz,
          kitabMateri: form.kitabMateri.trim().slice(0, FIELD_LIMITS.KITAB_MAX),
          nilaiDiniyah,
          nilaiAkhlak,
          aspekTambahan,
          nilaiSyafaat,
          predikat: form.predikat,
          catatanPerkembangan: form.catatanPerkembangan
            .trim()
            .slice(0, FIELD_LIMITS.CATATAN_AKADEMIK_MAX),
          sharedWithEmails: targetEmails,
          updatedAt: serverTimestamp(),
        });
      } else {
        const docId = generateDocId('lap');
        await setDoc(doc(db, 'laporanAkademik', docId), {
          santriId: santri.id,
          santriNama: santri.namaLengkap.slice(0, FIELD_LIMITS.NAMA_MAX),
          jenjang: santriJenjang,
          kelasMarhalah: santri.kelasMarhalah.slice(0, FIELD_LIMITS.KELAS_MAX),
          pengajarId: pengajar.id,
          pengajarNama: pengajar.nama.slice(0, FIELD_LIMITS.NAMA_MAX),
          periode: form.periode.trim().slice(0, FIELD_LIMITS.PERIODE_MAX),
          jenisPeriode: form.jenisPeriode,
          tanggalInput: form.tanggalInput,
          hafalanSuratTerakhir: form.hafalanSuratTerakhir.trim().slice(0, FIELD_LIMITS.SURAT_MAX),
          capaianJuz,
          nilaiTahfidz,
          kitabMateri: form.kitabMateri.trim().slice(0, FIELD_LIMITS.KITAB_MAX),
          nilaiDiniyah,
          nilaiAkhlak,
          aspekTambahan,
          nilaiSyafaat,
          predikat: form.predikat,
          catatanPerkembangan: form.catatanPerkembangan
            .trim()
            .slice(0, FIELD_LIMITS.CATATAN_AKADEMIK_MAX),
          isLocked: false,
          statusVerifikasi: 'Draf',
          tahunAjaran: akademikConfig?.tahunAjaranAktif || DEFAULT_TAHUN_AJARAN,
          semester: akademikConfig?.semesterAktif || DEFAULT_SEMESTER,
          sharedWithEmails: targetEmails,
          createdBy: currentUserUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      if (capaianJuz > (santri.capaianHafalanJuz || 0)) {
        const santriPatch: Record<string, unknown> = {
          jenjang: santriJenjang,
          capaianHafalanJuz: capaianJuz,
          updatedAt: serverTimestamp(),
        };
        if (isAdmin) {
          santriPatch.sharedWithEmails = targetEmails;
        }
        await updateDoc(doc(db, 'santri', santri.id), santriPatch);
      }

      setIsModalOpen(false);
    } catch (error) {
      handleFirestoreError(
        error,
        editingLaporan ? OperationType.UPDATE : OperationType.CREATE,
        'laporanAkademik'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (lap: LaporanAkademik) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'laporanAkademik', lap.id));
      if (selectedLaporan?.id === lap.id) {
        setSelectedLaporan(null);
      }
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.DELETE,
        `laporanAkademik/${lap.id}`
      );
    }
  };

  const handleExportCSV = () => {
    downloadCSV(
      'laporan-pembelajaran-santri.csv',
      [
        'Tanggal',
        'Jenjang',
        'Periode',
        'Jenis Periode',
        'Santri',
        'Kelas/Marhalah',
        'Guru/Pengajar',
        'Capaian Utama',
        'Capaian Juz',
        'Nilai Aspek 1',
        'Materi / Mapel',
        'Nilai Aspek 2',
        'Nilai Aspek 3',
        'Nilai Tambahan',
        'Nilai Syafaat',
        'Nilai Akhir',
        'Predikat',
        'Catatan Perkembangan',
      ],
      filteredLaporan.map((l) => [
        l.tanggalInput,
        l.jenjang || 'Madin',
        l.periode,
        l.jenisPeriode,
        l.santriNama,
        l.kelasMarhalah,
        l.pengajarNama,
        l.hafalanSuratTerakhir,
        l.capaianJuz,
        l.nilaiTahfidz,
        l.kitabMateri,
        l.nilaiDiniyah,
        l.nilaiAkhlak,
        (l.aspekTambahan || []).map((a) => `${a.nama}: ${a.nilai}`).join('; '),
        l.nilaiSyafaat || 0,
        hitungRataLaporan(
          l.nilaiTahfidz,
          l.nilaiDiniyah,
          l.nilaiAkhlak,
          l.aspekTambahan || [],
          l.nilaiSyafaat || 0
        ),
        l.predikat,
        l.catatanPerkembangan,
      ])
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            {isAsatidz
              ? 'Meja Kerja Input Nilai Dirosah'
              : 'Laporan Belajar & Rekap Nilai Santri'}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {isAsatidz
              ? hasRestrictedDirosah
                ? `Dirosah binaan Anda: ${userDirosahAkses.join(', ')}`
                : `Input dan kelola nilai dirosah binaan Anda (${
                    userJenjangAkses === 'Semua' ? 'Semua Jenjang' : userJenjangAkses
                  })`
              : `Rekap seluruh nilai yang diinput oleh Asatidz lintas jenjang ${
                  userJenjangAkses === 'Semua'
                    ? 'TPQ, Madin, dan Sekolah'
                    : userJenjangAkses
                }`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 shrink-0 w-full sm:w-auto">
          <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setActiveTab('laporan')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap text-center ${
                activeTab === 'laporan'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isAsatidz ? 'Daftar Nilai Saya' : 'Daftar Laporan'}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('rekap')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap text-center ${
                activeTab === 'rekap'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Rekap Dirosah & Kelas
            </button>
          </div>
          {isAdmin ? (
            <button
              type="button"
              onClick={() => {
                setKkmDraft(kkmNilai);
                setIsKkmOpen((v) => !v);
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap tabular-nums"
            >
              <SlidersHorizontal className="w-4 h-4" />
              KKM: {kkmNilai}
            </button>
          ) : (
            <span className="px-3 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 rounded-lg tabular-nums whitespace-nowrap">
              Standar KKM: {kkmNilai}
            </span>
          )}
          {!hasRestrictedDirosah && (
            <button
              type="button"
              onClick={() => {
                setDirosahError(null);
                setIsDirosahModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4" />
              Kelola Dirosah
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={filteredLaporan.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Unduh CSV
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap ml-auto sm:ml-0"
          >
            <Plus className="w-4 h-4" />
            Input Nilai
          </button>
        </div>
      </div>

      {/* Admin KKM Adjustment Panel */}
      {isAdmin && isKkmOpen && (
        <form
          onSubmit={handleSaveKkm}
          className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div>
            <p className="text-sm font-semibold text-slate-900">
              Pengaturan Standar Nilai KKM
            </p>
            <p className="text-xs text-slate-500">
              Nilai santri maupun rata-rata di bawah ambang batas KKM akan otomatis ditandai warna merah pada rekapan dirosah dan kelas.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {[60, 65, 70, 75].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setKkmDraft(preset)}
                className={`px-2.5 py-1.5 text-xs font-mono font-medium rounded-md border ${
                  kkmDraft === preset
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {preset}
              </button>
            ))}
            <input
              type="number"
              min={0}
              max={100}
              value={kkmDraft}
              onChange={(e) => setKkmDraft(Number(e.target.value))}
              aria-label="Nilai KKM"
              className="w-20 px-3 py-1.5 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
            <button
              type="submit"
              disabled={savingKkm}
              className="px-4 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg whitespace-nowrap"
            >
              {savingKkm ? 'Menyimpan...' : 'Simpan KKM'}
            </button>
          </div>
        </form>
      )}

      {/* Averages Summary Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 sm:p-4">
          <span className="text-xs text-slate-500 block truncate">Total Laporan</span>
          <span className="text-xl font-bold text-slate-900 tabular-nums mt-1 block">
            {filteredLaporan.length}
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 sm:p-4">
          <span className="text-xs text-slate-500 block truncate">
            {headerRubric ? headerRubric.nilai1Label : 'Tahfidz / Bacaan'}
          </span>
          <span
            className={`text-xl font-bold font-mono tabular-nums mt-1 block ${
              filteredLaporan.length > 0 && averages.n1 < kkmNilai
                ? 'text-red-700'
                : 'text-slate-900'
            }`}
          >
            {averages.n1}
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 sm:p-4">
          <span className="text-xs text-slate-500 block truncate">
            {headerRubric ? headerRubric.nilai2Label : 'Diniyah / Praktik'}
          </span>
          <span
            className={`text-xl font-bold font-mono tabular-nums mt-1 block ${
              filteredLaporan.length > 0 && averages.n2 < kkmNilai
                ? 'text-red-700'
                : 'text-slate-900'
            }`}
          >
            {averages.n2}
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 sm:p-4">
          <span className="text-xs text-slate-500 block truncate">
            {headerRubric ? headerRubric.nilai3Label : 'Adab & Disiplin'}
          </span>
          <span
            className={`text-xl font-bold font-mono tabular-nums mt-1 block ${
              filteredLaporan.length > 0 && averages.n3 < kkmNilai
                ? 'text-red-700'
                : 'text-slate-900'
            }`}
          >
            {averages.n3}
          </span>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 sm:gap-4">
          <div className="relative flex-1 w-full lg:max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari santri, materi, kitab, atau pengajar..."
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

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
              {['Semua', 'Pekanan', 'Bulanan', 'Semester'].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriodeFilter(p)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    periodeFilter === p
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>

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

            <select
              value={predikatFilter}
              onChange={(e) => setPredikatFilter(e.target.value)}
              aria-label="Filter Predikat"
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            >
              {[
                'Semua',
                'Mumtaz',
                'Jayyid Jiddan',
                'Jayyid',
                'Maqbul',
                'Perlu Bimbingan',
              ].map((pr) => (
                <option key={pr} value={pr}>
                  {pr === 'Semua' ? 'Semua Predikat' : pr}
                </option>
              ))}
            </select>

            {!isAsatidz && guruOptions.length > 1 && (
              <select
                value={guruFilter}
                onChange={(e) => setGuruFilter(e.target.value)}
                aria-label="Filter Asatidz Penilai"
                className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              >
                {guruOptions.map((g) => (
                  <option key={g} value={g}>
                    {g === 'Semua' ? 'Semua Asatidz' : g}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>

      {/* Reports List OR Dirosah & Class Recaps */}
      {activeTab === 'rekap' ? (
        <div className="space-y-6">
          {/* Rekap Nilai per Dirosah / Pelajaran */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Rekap Nilai per Dirosah / Pelajaran
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Nilai di bawah KKM (<span className="font-mono font-semibold text-red-700">&lt; {kkmNilai}</span>) ditandai warna merah
                </p>
              </div>
              <span className="text-xs text-slate-500 tabular-nums">
                {rekapDirosah.length} dirosah
              </span>
            </div>

            {rekapDirosah.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Belum ada data nilai untuk direkap.
              </div>
            ) : (
              <>
                <div className="md:hidden divide-y divide-slate-100">
                  {rekapDirosah.map((row) => (
                    <div key={row.key} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-slate-900 truncate">
                            {row.dirosah}
                          </p>
                          <p className="text-xs text-slate-500">
                            {row.jenjang} · {row.count} santri
                          </p>
                        </div>
                        <span
                          className={`text-base font-bold font-mono tabular-nums px-2 py-0.5 rounded shrink-0 ${
                            row.avgFinal < kkmNilai
                              ? 'text-red-700 bg-red-50'
                              : 'text-slate-900 bg-slate-100'
                          }`}
                        >
                          {row.avgFinal}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums text-center bg-slate-50 rounded-lg p-2">
                        <div className={row.avg1 < kkmNilai ? 'text-red-700 font-semibold' : 'text-slate-700'}>
                          <span className="text-[10px] text-slate-400 font-sans block">Aspek 1</span>
                          {row.avg1}
                        </div>
                        <div className={row.avg2 < kkmNilai ? 'text-red-700 font-semibold' : 'text-slate-700'}>
                          <span className="text-[10px] text-slate-400 font-sans block">Aspek 2</span>
                          {row.avg2}
                        </div>
                        <div className={row.avg3 < kkmNilai ? 'text-red-700 font-semibold' : 'text-slate-700'}>
                          <span className="text-[10px] text-slate-400 font-sans block">Aspek 3</span>
                          {row.avg3}
                        </div>
                      </div>
                      <div className="text-xs">
                        {row.belowKkmItems.length === 0 ? (
                          <span className="text-emerald-700 font-medium">Semua tuntas</span>
                        ) : (
                          <span className="text-red-700 font-medium">
                            {row.belowKkmItems.length} santri &lt; KKM:{' '}
                            <span className="font-normal text-red-600">
                              {row.belowKkmItems
                                .slice(0, 3)
                                .map((it) => `${it.santriNama} (${it.avg})`)
                                .join(', ')}
                            </span>
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                        <th className="py-3 px-5">Dirosah / Pelajaran</th>
                        <th className="py-3 px-4 text-right">Santri</th>
                        <th className="py-3 px-4 text-right">Aspek 1</th>
                        <th className="py-3 px-4 text-right">Aspek 2</th>
                        <th className="py-3 px-4 text-right">Aspek 3</th>
                        <th className="py-3 px-4 text-right">Rata-rata Akhir</th>
                        <th className="py-3 px-5">Catatan &lt; KKM ({kkmNilai})</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {rekapDirosah.map((row) => (
                        <tr key={row.key} className="hover:bg-slate-50/70">
                          <td className="py-3 px-5">
                            <div className="font-medium text-slate-900">{row.dirosah}</div>
                            <div className="text-xs text-slate-500">{row.jenjang}</div>
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                            {row.count}
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-mono tabular-nums ${
                              row.avg1 < kkmNilai
                                ? 'text-red-700 font-semibold'
                                : 'text-slate-700'
                            }`}
                          >
                            {row.avg1}
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-mono tabular-nums ${
                              row.avg2 < kkmNilai
                                ? 'text-red-700 font-semibold'
                                : 'text-slate-700'
                            }`}
                          >
                            {row.avg2}
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-mono tabular-nums ${
                              row.avg3 < kkmNilai
                                ? 'text-red-700 font-semibold'
                                : 'text-slate-700'
                            }`}
                          >
                            {row.avg3}
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${
                              row.avgFinal < kkmNilai
                                ? 'text-red-700 bg-red-50/60'
                                : 'text-slate-900'
                            }`}
                          >
                            {row.avgFinal}
                          </td>
                          <td className="py-3 px-5 text-xs">
                            {row.belowKkmItems.length === 0 ? (
                              <span className="text-emerald-700 font-medium">
                                Semua tuntas
                              </span>
                            ) : (
                              <div className="space-y-0.5 text-red-700 font-medium">
                                <div>{row.belowKkmItems.length} santri di bawah KKM:</div>
                                <div className="text-red-600 font-normal">
                                  {row.belowKkmItems
                                    .slice(0, 3)
                                    .map((it) => `${it.santriNama} (${it.avg})`)
                                    .join(', ')}
                                  {row.belowKkmItems.length > 3
                                    ? ` +${row.belowKkmItems.length - 3} lainnya`
                                    : ''}
                                </div>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          {/* Rekap Nilai per Kelas / Marhalah */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Rekap Nilai per Kelas / Marhalah
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Ringkasan performa kelas beserta daftar santri dengan nilai di bawah KKM {kkmNilai}
                </p>
              </div>
              <span className="text-xs text-slate-500 tabular-nums">
                {rekapKelas.length} kelas
              </span>
            </div>

            {rekapKelas.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Belum ada data kelas untuk direkap.
              </div>
            ) : (
              <>
                <div className="md:hidden divide-y divide-slate-100">
                  {rekapKelas.map((row) => (
                    <div key={row.key} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-slate-900 truncate">
                            {row.kelasMarhalah}
                          </p>
                          <p className="text-xs text-slate-500">
                            {row.jenjang} · {row.count} laporan
                          </p>
                        </div>
                        <span
                          className={`text-base font-bold font-mono tabular-nums px-2 py-0.5 rounded shrink-0 ${
                            row.avgFinal < kkmNilai
                              ? 'text-red-700 bg-red-50'
                              : 'text-slate-900 bg-slate-100'
                          }`}
                        >
                          {row.avgFinal}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-xs font-mono tabular-nums text-center bg-slate-50 rounded-lg p-2">
                        <div className={row.avg1 < kkmNilai ? 'text-red-700 font-semibold' : 'text-slate-700'}>
                          <span className="text-[10px] text-slate-400 font-sans block">Aspek 1</span>
                          {row.avg1}
                        </div>
                        <div className={row.avg2 < kkmNilai ? 'text-red-700 font-semibold' : 'text-slate-700'}>
                          <span className="text-[10px] text-slate-400 font-sans block">Aspek 2</span>
                          {row.avg2}
                        </div>
                        <div className={row.avg3 < kkmNilai ? 'text-red-700 font-semibold' : 'text-slate-700'}>
                          <span className="text-[10px] text-slate-400 font-sans block">Aspek 3</span>
                          {row.avg3}
                        </div>
                      </div>
                      <div className="text-xs">
                        {row.belowKkmItems.length === 0 ? (
                          <span className="text-emerald-700 font-medium">Semua tuntas</span>
                        ) : (
                          <span className="text-red-700 font-medium">
                            {row.belowKkmItems.length} nilai &lt; KKM:{' '}
                            <span className="font-normal text-red-600">
                              {row.belowKkmItems
                                .slice(0, 3)
                                .map((it) => `${it.santriNama} · ${it.dirosah} (${it.avg})`)
                                .join(', ')}
                            </span>
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                        <th className="py-3 px-5">Kelas / Marhalah</th>
                        <th className="py-3 px-4 text-right">Laporan</th>
                        <th className="py-3 px-4 text-right">Aspek 1</th>
                        <th className="py-3 px-4 text-right">Aspek 2</th>
                        <th className="py-3 px-4 text-right">Aspek 3</th>
                        <th className="py-3 px-4 text-right">Rata-rata Akhir</th>
                        <th className="py-3 px-5">Santri &lt; KKM ({kkmNilai})</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {rekapKelas.map((row) => (
                        <tr key={row.key} className="hover:bg-slate-50/70">
                          <td className="py-3 px-5">
                            <div className="font-medium text-slate-900">
                              {row.kelasMarhalah}
                            </div>
                            <div className="text-xs text-slate-500">{row.jenjang}</div>
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                            {row.count}
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-mono tabular-nums ${
                              row.avg1 < kkmNilai
                                ? 'text-red-700 font-semibold'
                                : 'text-slate-700'
                            }`}
                          >
                            {row.avg1}
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-mono tabular-nums ${
                              row.avg2 < kkmNilai
                                ? 'text-red-700 font-semibold'
                                : 'text-slate-700'
                            }`}
                          >
                            {row.avg2}
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-mono tabular-nums ${
                              row.avg3 < kkmNilai
                                ? 'text-red-700 font-semibold'
                                : 'text-slate-700'
                            }`}
                          >
                            {row.avg3}
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${
                              row.avgFinal < kkmNilai
                                ? 'text-red-700 bg-red-50/60'
                                : 'text-slate-900'
                            }`}
                          >
                            {row.avgFinal}
                          </td>
                          <td className="py-3 px-5 text-xs">
                            {row.belowKkmItems.length === 0 ? (
                              <span className="text-emerald-700 font-medium">
                                Semua tuntas
                              </span>
                            ) : (
                              <div className="space-y-0.5 text-red-700 font-medium">
                                <div>{row.belowKkmItems.length} nilai di bawah KKM:</div>
                                <div className="text-red-600 font-normal">
                                  {row.belowKkmItems
                                    .slice(0, 3)
                                    .map((it) => `${it.santriNama} · ${it.dirosah} (${it.avg})`)
                                    .join(', ')}
                                  {row.belowKkmItems.length > 3
                                    ? ` +${row.belowKkmItems.length - 3} lainnya`
                                    : ''}
                                </div>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      ) : (
        /* Reports Table (Desktop) & Cards (Mobile) */
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {filteredLaporan.length === 0 ? (
            <div className="p-8 sm:p-10 text-center space-y-3">
              <p className="text-sm font-medium text-slate-900">
                {laporanList.length === 0
                  ? 'Belum ada laporan pembelajaran tercatat'
                  : 'Tidak ada laporan yang cocok dengan filter'}
              </p>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                Catat evaluasi belajar sesuai jenjang pendidikan santri untuk memantau perkembangan secara berkala.
              </p>
              {activeSantri.length > 0 && (
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
                >
                  <BookOpen className="w-4 h-4" />
                  Input Nilai Baru
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Mobile Cards */}
              <div className="md:hidden divide-y divide-slate-100">
                {filteredLaporan.map((lap) => {
                  const lapJenjang: JenjangPendidikan = lap.jenjang || 'Madin';
                  const syafaat = lap.nilaiSyafaat || 0;
                  const avg = hitungRataLaporan(
                    lap.nilaiTahfidz,
                    lap.nilaiDiniyah,
                    lap.nilaiAkhlak,
                    lap.aspekTambahan || [],
                    syafaat
                  );
                  const predikatColor =
                    lap.predikat === 'Mumtaz' || lap.predikat === 'Jayyid Jiddan'
                      ? 'text-emerald-700'
                      : lap.predikat === 'Perlu Bimbingan'
                        ? 'text-red-700'
                        : 'text-amber-700';

                  return (
                    <div
                      key={lap.id}
                      onClick={() => setSelectedLaporan(lap)}
                      className="p-4 space-y-2.5 active:bg-slate-50 cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-slate-900 truncate">
                            {lap.santriNama}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {lapJenjang} · {lap.kelasMarhalah} · {lap.periode}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <span
                            className={`font-mono tabular-nums text-base font-bold block ${
                              avg < kkmNilai ? 'text-red-700' : 'text-slate-900'
                            }`}
                          >
                            {avg}
                          </span>
                          <span className={`text-[11px] font-semibold ${predikatColor}`}>
                            {lap.predikat}
                          </span>
                        </div>
                      </div>

                      <div className="text-xs text-slate-700 space-y-0.5">
                        <p className="truncate font-medium">{lap.kitabMateri}</p>
                        <p className="truncate text-slate-500">
                          {lap.hafalanSuratTerakhir}
                          {lap.capaianJuz > 0 ? ` · Juz ${lap.capaianJuz}` : ''}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <div className="text-xs font-mono tabular-nums flex items-center gap-1.5">
                          <span className={lap.nilaiTahfidz < kkmNilai ? 'text-red-700 font-semibold' : 'text-slate-600'}>
                            {lap.nilaiTahfidz}
                          </span>
                          <span className="text-slate-300">/</span>
                          <span className={lap.nilaiDiniyah < kkmNilai ? 'text-red-700 font-semibold' : 'text-slate-600'}>
                            {lap.nilaiDiniyah}
                          </span>
                          <span className="text-slate-300">/</span>
                          <span className={lap.nilaiAkhlak < kkmNilai ? 'text-red-700 font-semibold' : 'text-slate-600'}>
                            {lap.nilaiAkhlak}
                          </span>
                          {syafaat > 0 && (
                            <span className="text-teal-700 font-sans font-medium">
                              +{syafaat} syafaat
                            </span>
                          )}
                        </div>

                        <div
                          className="inline-flex items-center gap-1 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {(lap.isLocked || lap.statusVerifikasi === 'Dikunci') ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-teal-800 bg-teal-50 border border-teal-200 px-1.5 py-0.5 rounded">
                              <Lock className="w-2.5 h-2.5" />
                              Dikunci
                            </span>
                          ) : lap.statusVerifikasi === 'Diajukan' ? (
                            <span className="text-[10px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                              Diajukan
                            </span>
                          ) : null}
                          {canEditReport(lap) && (
                            <button
                              type="button"
                              onClick={() => openEditModal(lap)}
                              aria-label={`Ubah laporan ${lap.santriNama}`}
                              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                          )}
                          {isAdmin && !(lap.isLocked || lap.statusVerifikasi === 'Dikunci') && (
                            <button
                              type="button"
                              onClick={() => handleDelete(lap)}
                              aria-label={`Hapus laporan ${lap.santriNama}`}
                              className="p-2 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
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
                      <th className="py-3 px-5">Santri & Jenjang</th>
                      <th className="py-3 px-4">Capaian Utama</th>
                      <th className="py-3 px-4">Dirosah / Pelajaran</th>
                      <th className="py-3 px-4 text-right">Aspek Inti</th>
                      <th className="py-3 px-4 text-right">Nilai Akhir</th>
                      <th className="py-3 px-4">Predikat</th>
                      <th className="py-3 px-5 text-right">Tindakan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredLaporan.map((lap) => {
                      const lapJenjang: JenjangPendidikan = lap.jenjang || 'Madin';
                      const syafaat = lap.nilaiSyafaat || 0;
                      const avg = hitungRataLaporan(
                        lap.nilaiTahfidz,
                        lap.nilaiDiniyah,
                        lap.nilaiAkhlak,
                        lap.aspekTambahan || [],
                        syafaat
                      );
                      const predikatColor =
                        lap.predikat === 'Mumtaz' || lap.predikat === 'Jayyid Jiddan'
                          ? 'text-emerald-700'
                          : lap.predikat === 'Perlu Bimbingan'
                            ? 'text-red-700'
                            : 'text-amber-700';

                      return (
                        <tr
                          key={lap.id}
                          onClick={() => setSelectedLaporan(lap)}
                          className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                        >
                          <td className="py-3 px-5">
                            <div className="font-medium text-slate-900">
                              {lap.santriNama}
                            </div>
                            <div className="text-xs text-slate-500">
                              {lapJenjang} · {lap.kelasMarhalah} · {lap.periode}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="text-slate-800 max-w-[200px] truncate">
                              {lap.hafalanSuratTerakhir}
                            </div>
                            <div className="text-xs text-slate-500">
                              {lap.jenisPeriode}
                              {lap.capaianJuz > 0 ? ` · Juz ${lap.capaianJuz}` : ''}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="text-slate-800 max-w-[200px] truncate">
                              {lap.kitabMateri}
                            </div>
                            <div className="text-xs text-slate-500 truncate max-w-[200px]">
                              {lap.pengajarNama}
                              {syafaat > 0 ? ` · +${syafaat} syafaat` : ''}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-xs">
                            <span
                              className={
                                lap.nilaiTahfidz < kkmNilai
                                  ? 'text-red-700 font-semibold'
                                  : 'text-slate-600'
                              }
                            >
                              {lap.nilaiTahfidz}
                            </span>
                            <span className="text-slate-400"> / </span>
                            <span
                              className={
                                lap.nilaiDiniyah < kkmNilai
                                  ? 'text-red-700 font-semibold'
                                  : 'text-slate-600'
                              }
                            >
                              {lap.nilaiDiniyah}
                            </span>
                            <span className="text-slate-400"> / </span>
                            <span
                              className={
                                lap.nilaiAkhlak < kkmNilai
                                  ? 'text-red-700 font-semibold'
                                  : 'text-slate-600'
                              }
                            >
                              {lap.nilaiAkhlak}
                            </span>
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${
                              avg < kkmNilai ? 'text-red-700' : 'text-slate-900'
                            }`}
                          >
                            {avg}
                          </td>
                          <td className={`py-3 px-4 text-xs font-semibold whitespace-nowrap ${predikatColor}`}>
                            <div>{lap.predikat}</div>
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] font-medium mt-0.5 px-1.5 py-0.5 rounded border ${
                                lap.isLocked || lap.statusVerifikasi === 'Dikunci'
                                  ? 'bg-teal-50 text-teal-800 border-teal-200'
                                  : lap.statusVerifikasi === 'Diajukan'
                                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                                    : 'bg-slate-50 text-slate-600 border-slate-200'
                              }`}
                            >
                              {(lap.isLocked || lap.statusVerifikasi === 'Dikunci') && (
                                <Lock className="w-2.5 h-2.5" />
                              )}
                              {lap.isLocked || lap.statusVerifikasi === 'Dikunci'
                                ? 'Dikunci'
                                : lap.statusVerifikasi || 'Draf'}
                            </span>
                          </td>
                          <td
                            className="py-3 px-5 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="inline-flex items-center gap-1">
                              {onPrintRaport && (
                                <button
                                  type="button"
                                  onClick={() => onPrintRaport(lap.santriId)}
                                  aria-label={`Cetak raport ${lap.santriNama}`}
                                  title="Cetak Raport PDF"
                                  className="p-1.5 text-teal-700 hover:text-teal-900 hover:bg-teal-50 rounded-md transition-colors"
                                >
                                  <FileText className="w-4 h-4" />
                                </button>
                              )}
                              {canEditReport(lap) && (
                                <button
                                  type="button"
                                  onClick={() => openEditModal(lap)}
                                  aria-label={`Ubah laporan ${lap.santriNama}`}
                                  className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                              )}
                              {isAdmin && !(lap.isLocked || lap.statusVerifikasi === 'Dikunci') && (
                                <button
                                  type="button"
                                  onClick={() => handleDelete(lap)}
                                  aria-label={`Hapus laporan ${lap.santriNama}`}
                                  className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* Printable Rapor Drawer */}
      {selectedLaporan && (() => {
        const lapJenjang: JenjangPendidikan = selectedLaporan.jenjang || 'Madin';
        const rubric = JENJANG_RUBRICS[lapJenjang];
        const syafaat = selectedLaporan.nilaiSyafaat || 0;
        const baseAvg = hitungRataDasarLaporan(
          selectedLaporan.nilaiTahfidz,
          selectedLaporan.nilaiDiniyah,
          selectedLaporan.nilaiAkhlak,
          selectedLaporan.aspekTambahan || []
        );
        const avg = hitungRataLaporan(
          selectedLaporan.nilaiTahfidz,
          selectedLaporan.nilaiDiniyah,
          selectedLaporan.nilaiAkhlak,
          selectedLaporan.aspekTambahan || [],
          syafaat
        );

        return (
          <div className="fixed inset-0 z-40 bg-slate-950/30 flex justify-end">
            <div className="w-full max-w-lg bg-white h-full border-l border-slate-200 flex flex-col overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 print:hidden">
                <h2 className="text-base font-semibold text-slate-900">
                  Rapor Ringkas · {rubric.shortLabel}
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Cetak
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedLaporan(null)}
                    className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                <div className="pb-4 border-b border-slate-200 space-y-1">
                  <p className="text-xs font-medium text-teal-700">
                    {rubric.label} · Laporan {selectedLaporan.jenisPeriode}
                  </p>
                  <h3 className="text-xl font-bold text-slate-900">
                    {selectedLaporan.santriNama}
                  </h3>
                  <p className="text-sm text-slate-500">
                    {selectedLaporan.kelasMarhalah} · {selectedLaporan.periode} · Dicatat{' '}
                    {formatTanggalIndonesia(selectedLaporan.tanggalInput)}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="border border-slate-200 rounded-lg p-3">
                    <span className="text-xs text-slate-500 block">{rubric.nilai1Label}</span>
                    <span
                      className={`text-xl font-bold font-mono tabular-nums ${
                        selectedLaporan.nilaiTahfidz < kkmNilai
                          ? 'text-red-700'
                          : 'text-slate-900'
                      }`}
                    >
                      {selectedLaporan.nilaiTahfidz}
                    </span>
                  </div>
                  <div className="border border-slate-200 rounded-lg p-3">
                    <span className="text-xs text-slate-500 block">{rubric.nilai2Label}</span>
                    <span
                      className={`text-xl font-bold font-mono tabular-nums ${
                        selectedLaporan.nilaiDiniyah < kkmNilai
                          ? 'text-red-700'
                          : 'text-slate-900'
                      }`}
                    >
                      {selectedLaporan.nilaiDiniyah}
                    </span>
                  </div>
                  <div className="border border-slate-200 rounded-lg p-3">
                    <span className="text-xs text-slate-500 block">{rubric.nilai3Label}</span>
                    <span
                      className={`text-xl font-bold font-mono tabular-nums ${
                        selectedLaporan.nilaiAkhlak < kkmNilai
                          ? 'text-red-700'
                          : 'text-slate-900'
                      }`}
                    >
                      {selectedLaporan.nilaiAkhlak}
                    </span>
                  </div>
                </div>

                {(selectedLaporan.aspekTambahan?.length || 0) > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold text-slate-700">
                      Rincian Nilai Tambahan ({rubric.shortLabel})
                    </h4>
                    <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 text-sm">
                      {selectedLaporan.aspekTambahan.map((a, i) => (
                        <div key={i} className="px-4 py-2.5 flex justify-between">
                          <span className="text-slate-700">{a.nama}</span>
                          <span
                            className={`font-mono tabular-nums font-semibold ${
                              a.nilai < kkmNilai ? 'text-red-700' : 'text-slate-900'
                            }`}
                          >
                            {a.nilai}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-3 text-sm">
                  <div className="flex justify-between py-2 border-b border-slate-100 gap-4">
                    <span className="text-slate-500">{rubric.capaianLabel}</span>
                    <span className="font-medium text-slate-900 text-right">
                      {selectedLaporan.hafalanSuratTerakhir}
                      {selectedLaporan.capaianJuz > 0
                        ? ` (Juz ${selectedLaporan.capaianJuz})`
                        : ''}
                    </span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-slate-100 gap-4">
                    <span className="text-slate-500">{rubric.materiLabel}</span>
                    <span className="font-medium text-slate-900 text-right">
                      {selectedLaporan.kitabMateri}
                    </span>
                  </div>
                  {syafaat > 0 && (
                    <div className="flex justify-between py-2 border-b border-slate-100">
                      <span className="text-slate-500">Nilai Syafaat Asatidz</span>
                      <span className="font-mono tabular-nums font-medium text-teal-700">
                        Rata-rata {baseAvg} + {syafaat} syafaat
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between py-2 border-b border-slate-100">
                    <span className="text-slate-500">Nilai Akhir & Predikat (KKM {kkmNilai})</span>
                    <span
                      className={`font-semibold font-mono tabular-nums ${
                        avg < kkmNilai ? 'text-red-700' : 'text-teal-700'
                      }`}
                    >
                      {avg} · {selectedLaporan.predikat}
                    </span>
                  </div>
                  <div className="flex justify-between py-2 border-b border-slate-100 gap-4">
                    <span className="text-slate-500">Guru / Pengajar Penilai</span>
                    <span className="font-medium text-slate-900 text-right">
                      {selectedLaporan.pengajarNama}
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-slate-700">
                    Catatan Perkembangan Belajar
                  </h4>
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-700 leading-relaxed">
                    {selectedLaporan.catatanPerkembangan ||
                      'Tidak ada catatan tambahan pada periode ini.'}
                  </div>
                </div>

                {/* Verifikasi, Catatan Wali Kelas & Penguncian Nilai */}
                <div className="print:hidden border-t border-slate-200 pt-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-xs font-semibold text-slate-800">
                      Status Verifikasi & Penguncian Nilai
                    </h4>
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded border ${
                        selectedLaporan.isLocked || selectedLaporan.statusVerifikasi === 'Dikunci'
                          ? 'bg-teal-50 text-teal-800 border-teal-200'
                          : selectedLaporan.statusVerifikasi === 'Diajukan'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {(selectedLaporan.isLocked || selectedLaporan.statusVerifikasi === 'Dikunci') && (
                        <Lock className="w-3 h-3" />
                      )}
                      {selectedLaporan.isLocked || selectedLaporan.statusVerifikasi === 'Dikunci'
                        ? 'Dikunci'
                        : selectedLaporan.statusVerifikasi || 'Draf'}
                    </span>
                  </div>

                  {(canVerifyReport(selectedLaporan) || selectedLaporan.catatanWaliKelas) && (
                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-medium text-slate-600">
                        Catatan Wali Kelas (tampil di Raport PDF)
                      </label>
                      <textarea
                        rows={2}
                        disabled={
                          !isAdmin &&
                          Boolean(
                            selectedLaporan.isLocked ||
                              selectedLaporan.statusVerifikasi === 'Dikunci'
                          )
                        }
                        maxLength={FIELD_LIMITS.CATATAN_WALI_MAX}
                        value={catatanWaliDraft}
                        onChange={(e) => setCatatanWaliDraft(e.target.value)}
                        placeholder="Tulis catatan pembinaan wali kelas untuk raport..."
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                      />
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {onPrintRaport && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedLaporan(null);
                          onPrintRaport(selectedLaporan.santriId);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        Buka Raport PDF
                      </button>
                    )}

                    {!(selectedLaporan.isLocked || selectedLaporan.statusVerifikasi === 'Dikunci') &&
                      selectedLaporan.createdBy === currentUserUid &&
                      selectedLaporan.statusVerifikasi !== 'Diajukan' && (
                        <button
                          type="button"
                          disabled={updatingStatusId === selectedLaporan.id}
                          onClick={() => handleUpdateVerification(selectedLaporan, 'Diajukan')}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-amber-900 bg-amber-50 border border-amber-200 hover:bg-amber-100 disabled:opacity-60 rounded-lg"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Ajukan ke Wali Kelas
                        </button>
                      )}

                    {!(selectedLaporan.isLocked || selectedLaporan.statusVerifikasi === 'Dikunci') &&
                      canVerifyReport(selectedLaporan) && (
                        <button
                          type="button"
                          disabled={updatingStatusId === selectedLaporan.id}
                          onClick={() =>
                            handleUpdateVerification(selectedLaporan, 'Dikunci', true)
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          Kunci & Simpan Catatan
                        </button>
                      )}

                    {(selectedLaporan.isLocked || selectedLaporan.statusVerifikasi === 'Dikunci') &&
                      isAdmin && (
                        <button
                          type="button"
                          disabled={updatingStatusId === selectedLaporan.id}
                          onClick={() =>
                            handleUpdateVerification(selectedLaporan, 'Diajukan', true)
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-60 rounded-lg"
                        >
                          <Unlock className="w-3.5 h-3.5" />
                          Buka Kunci (Admin)
                        </button>
                      )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Simplified Create/Edit Score Modal */}
      {isModalOpen && (() => {
        const previewBase = hitungRataDasarLaporan(
          form.nilaiTahfidz,
          form.nilaiDiniyah,
          form.nilaiAkhlak,
          form.aspekTambahan
        );
        const previewFinal = hitungRataLaporan(
          form.nilaiTahfidz,
          form.nilaiDiniyah,
          form.nilaiAkhlak,
          form.aspekTambahan,
          form.nilaiSyafaat
        );

        return (
          <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-3 sm:p-4">
            <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl overflow-hidden">
              <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    {editingLaporan ? 'Perbarui Nilai Santri' : 'Input Nilai Santri'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {activeRubric.label} · KKM {kkmNilai}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSave} className="p-4 sm:p-6 space-y-4 max-h-[85vh] overflow-y-auto">
                {formError && (
                  <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5">
                    {formError}
                  </div>
                )}

                {/* Santri & Pengajar */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Santri
                    </label>
                    <select
                      required
                      disabled={!!editingLaporan}
                      value={form.santriId}
                      onChange={(e) => {
                        const s = santriList.find((item) => item.id === e.target.value);
                        const nextJenjang: JenjangPendidikan = s?.jenjang || 'Madin';
                        const nextDirosahList = getDirosahOptionsForJenjang(nextJenjang);
                        setForm({
                          ...form,
                          santriId: e.target.value,
                          capaianJuz: s?.capaianHafalanJuz ?? form.capaianJuz,
                          kitabMateri: editingLaporan
                            ? form.kitabMateri
                            : nextDirosahList[0] || '',
                        });
                      }}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                    >
                      {activeSantri.length === 0 ? (
                        <option value="">Belum ada santri</option>
                      ) : (
                        activeSantri.map((s) => (
                          <option key={s.id} value={s.id}>
                            [{s.jenjang || 'Madin'}] {s.namaLengkap} ({s.kelasMarhalah})
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="block text-xs font-medium text-slate-700">
                        Asatidz Penilai
                      </label>
                      {(isAdmin || canAccessPayroll) && (
                        <button
                          type="button"
                          onClick={() => setShowInlineAddAsatidz((v) => !v)}
                          className="text-xs font-medium text-teal-700 hover:text-teal-800"
                        >
                          {showInlineAddAsatidz ? 'Tutup' : '+ Tambah Asatidz'}
                        </button>
                      )}
                    </div>
                    <select
                      required
                      value={form.pengajarId}
                      onChange={(e) => setForm({ ...form, pengajarId: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                    >
                      {pengajarList.length === 0 ? (
                        <option value="">Belum ada pengajar</option>
                      ) : (
                        pengajarList.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nama}
                          </option>
                        ))
                      )}
                    </select>
                    {showInlineAddAsatidz && (isAdmin || canAccessPayroll) && (
                      <div className="mt-2 flex items-center gap-2">
                        <input
                          type="text"
                          value={inlineAsatidzNama}
                          onChange={(e) => setInlineAsatidzNama(e.target.value)}
                          placeholder="Nama ustadz/ustadzah penilai"
                          className="flex-1 px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                        />
                        <button
                          type="button"
                          disabled={savingInlineAsatidz || inlineAsatidzNama.trim().length < 2}
                          onClick={async () => {
                            const cleanNama = inlineAsatidzNama.trim().slice(0, FIELD_LIMITS.NAMA_MAX);
                            if (cleanNama.length < 2) return;
                            setSavingInlineAsatidz(true);
                            try {
                              const nip = `UST-${Date.now().toString().slice(-4)}`;
                              const newId = `ust-${sanitizeIdSegment(cleanNama)}-${Date.now().toString().slice(-4)}`;
                              await setDoc(doc(db, 'direktoriPengajar', newId), {
                                nip,
                                nama: cleanNama,
                                jenjang: activeJenjang,
                                jabatan: 'Asatidz / Pengampu',
                                bidangAjar: 'Dirosah & Pembinaan',
                                status: 'Aktif',
                                sharedWithEmails: computeSharedEmailsForJenjang(
                                  'Semua',
                                  staffList,
                                  currentUserEmail
                                ),
                                createdBy: currentUserUid,
                                createdAt: serverTimestamp(),
                                updatedAt: serverTimestamp(),
                              });
                              setForm((prev) => ({ ...prev, pengajarId: newId }));
                              setInlineAsatidzNama('');
                              setShowInlineAddAsatidz(false);
                            } catch (error) {
                              handleFirestoreError(error, OperationType.CREATE, 'direktoriPengajar');
                            } finally {
                              setSavingInlineAsatidz(false);
                            }
                          }}
                          className="px-2.5 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg whitespace-nowrap"
                        >
                          {savingInlineAsatidz ? '...' : 'Simpan'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Dropdown Dirosah & Capaian */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="dirosah-select"
                      className="block text-xs font-medium text-slate-700"
                    >
                      {activeRubric.materiLabel}
                    </label>
                    {!hasRestrictedDirosah && (
                      <button
                        type="button"
                        onClick={() => setShowInlineAddDirosah((v) => !v)}
                        className="text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap"
                      >
                        {showInlineAddDirosah ? 'Tutup' : '+ Tambah Dirosah Baru'}
                      </button>
                    )}
                  </div>

                  <select
                    id="dirosah-select"
                    required
                    value={form.kitabMateri}
                    onChange={(e) => setForm({ ...form, kitabMateri: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  >
                    {activeDirosahOptions.length === 0 ? (
                      <option value="">Belum ada pelajaran di jenjang ini</option>
                    ) : (
                      activeDirosahOptions.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))
                    )}
                  </select>

                  {showInlineAddDirosah && (
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="text"
                        maxLength={FIELD_LIMITS.DIROSAH_NAMA_MAX}
                        value={inlineDirosahNama}
                        onChange={(e) => setInlineDirosahNama(e.target.value)}
                        placeholder={`Nama dirosah baru (${activeRubric.shortLabel})...`}
                        className="flex-1 px-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                      />
                      <button
                        type="button"
                        disabled={savingInlineDirosah || inlineDirosahNama.trim().length < 2}
                        onClick={handleInlineAddDirosah}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg whitespace-nowrap"
                      >
                        {savingInlineDirosah ? 'Menyimpan...' : 'Simpan'}
                      </button>
                    </div>
                  )}
                </div>

                {/* Capaian & Periode (Compact) */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {activeRubric.capaianLabel}
                    </label>
                    <input
                      type="text"
                      required
                      value={form.hafalanSuratTerakhir}
                      onChange={(e) =>
                        setForm({ ...form, hafalanSuratTerakhir: e.target.value })
                      }
                      placeholder={activeRubric.capaianPlaceholder}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Periode
                    </label>
                    <input
                      type="text"
                      required
                      value={form.periode}
                      onChange={(e) => setForm({ ...form, periode: e.target.value })}
                      placeholder="Pekan 1 · Des 2026"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Siklus
                    </label>
                    <select
                      value={form.jenisPeriode}
                      onChange={(e) =>
                        setForm({ ...form, jenisPeriode: e.target.value as JenisPeriode })
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                    >
                      <option value="Pekanan">Pekanan</option>
                      <option value="Bulanan">Bulanan</option>
                      <option value="Semester">Semester</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Tanggal
                    </label>
                    <input
                      type="date"
                      required
                      value={form.tanggalInput}
                      onChange={(e) => setForm({ ...form, tanggalInput: e.target.value })}
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Capaian Juz
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={30}
                      step={0.5}
                      value={form.capaianJuz}
                      onChange={(e) =>
                        setForm({ ...form, capaianJuz: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                    />
                  </div>
                </div>

                {/* Simple Score Strip */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 sm:p-4 space-y-4">
                  <div className="grid grid-cols-3 gap-2 sm:gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1 truncate">
                        {activeRubric.nilai1Label}
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={form.nilaiTahfidz}
                        onChange={(e) =>
                          updateScoresAndPredikat({ nilaiTahfidz: Number(e.target.value) })
                        }
                        className={`w-full px-3 py-2 text-base font-bold font-mono tabular-nums border rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/20 ${
                          form.nilaiTahfidz < kkmNilai
                            ? 'border-red-300 text-red-700'
                            : 'border-slate-200 text-slate-900'
                        }`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1 truncate">
                        {activeRubric.nilai2Label}
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={form.nilaiDiniyah}
                        onChange={(e) =>
                          updateScoresAndPredikat({ nilaiDiniyah: Number(e.target.value) })
                        }
                        className={`w-full px-3 py-2 text-base font-bold font-mono tabular-nums border rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/20 ${
                          form.nilaiDiniyah < kkmNilai
                            ? 'border-red-300 text-red-700'
                            : 'border-slate-200 text-slate-900'
                        }`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1 truncate">
                        {activeRubric.nilai3Label}
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={form.nilaiAkhlak}
                        onChange={(e) =>
                          updateScoresAndPredikat({ nilaiAkhlak: Number(e.target.value) })
                        }
                        className={`w-full px-3 py-2 text-base font-bold font-mono tabular-nums border rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/20 ${
                          form.nilaiAkhlak < kkmNilai
                            ? 'border-red-300 text-red-700'
                            : 'border-slate-200 text-slate-900'
                        }`}
                      />
                    </div>
                  </div>

                  {/* Menu Nilai Syafaat (Tambahan Asatidz) */}
                  <div className="pt-3 border-t border-slate-200 space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={showSyafaatInput}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setShowSyafaatInput(checked);
                            if (!checked) {
                              updateScoresAndPredikat({ nilaiSyafaat: 0 });
                            } else if (form.nilaiSyafaat === 0) {
                              updateScoresAndPredikat({ nilaiSyafaat: 5 });
                            }
                          }}
                          className="rounded border-slate-300 text-teal-700 focus:ring-teal-700"
                        />
                        Menu Nilai Syafaat (Tambahan Asatidz)
                      </label>

                      <div className="text-xs font-mono tabular-nums">
                        <span className="text-slate-500">Akhir: </span>
                        <span
                          className={`font-bold text-sm ${
                            previewFinal < kkmNilai ? 'text-red-700' : 'text-teal-700'
                          }`}
                        >
                          {previewFinal}
                        </span>
                        {form.nilaiSyafaat > 0 && (
                          <span className="text-slate-500">
                            {' '}
                            ({previewBase} + {form.nilaiSyafaat})
                          </span>
                        )}
                      </div>
                    </div>

                    {showSyafaatInput && (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs text-slate-500">Tambahan:</span>
                        {[2, 5, 10, 15].map((pts) => (
                          <button
                            key={pts}
                            type="button"
                            onClick={() => updateScoresAndPredikat({ nilaiSyafaat: pts })}
                            className={`px-2.5 py-1 text-xs font-mono font-medium rounded-md border ${
                              form.nilaiSyafaat === pts
                                ? 'bg-teal-700 text-white border-teal-700'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                            }`}
                          >
                            +{pts}
                          </button>
                        ))}
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={form.nilaiSyafaat}
                          onChange={(e) =>
                            updateScoresAndPredikat({ nilaiSyafaat: Number(e.target.value) })
                          }
                          aria-label="Nilai Syafaat"
                          className="w-20 px-2.5 py-1 text-xs font-mono tabular-nums bg-white border border-slate-200 rounded-md"
                        />
                      </div>
                    )}
                  </div>

                  {/* Collapsible Extra Aspects */}
                  <div className="pt-2 border-t border-slate-200 space-y-2">
                    <button
                      type="button"
                      onClick={() => setShowExtraAspek((v) => !v)}
                      className="text-xs font-medium text-teal-700 hover:text-teal-800"
                    >
                      {showExtraAspek
                        ? 'Sembunyikan Komponen Nilai Tambahan'
                        : `+ Tambah Komponen Nilai Tambahan (${form.aspekTambahan.length})`}
                    </button>

                    {showExtraAspek && (
                      <div className="space-y-2.5 pt-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {suggestedAspekOptions.map((sug) => (
                            <button
                              key={sug}
                              type="button"
                              onClick={() => handleAddAspek(sug)}
                              className="px-2 py-1 text-xs font-medium text-teal-800 bg-white border border-teal-200 hover:bg-teal-50 rounded-md"
                            >
                              + {sug}
                            </button>
                          ))}
                        </div>

                        {form.aspekTambahan.map((aspek, idx) => (
                          <div key={idx} className="flex items-center gap-2">
                            <span className="flex-1 text-xs text-slate-800 px-3 py-1.5 bg-white border border-slate-200 rounded-lg">
                              {aspek.nama}
                            </span>
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={aspek.nilai}
                              onChange={(e) =>
                                handleUpdateAspekScore(idx, Number(e.target.value))
                              }
                              className={`w-20 px-2.5 py-1.5 text-xs font-mono tabular-nums bg-white border rounded-lg ${
                                aspek.nilai < kkmNilai
                                  ? 'border-red-300 text-red-700 font-semibold'
                                  : 'border-slate-200'
                              }`}
                            />
                            <button
                              type="button"
                              onClick={() => handleRemoveAspek(idx)}
                              aria-label={`Hapus ${aspek.nama}`}
                              className="p-1 text-slate-400 hover:text-red-700"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}

                        {form.aspekTambahan.length < FIELD_LIMITS.ASPEK_ITEMS_MAX && (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={newAspekName}
                              onChange={(e) => setNewAspekName(e.target.value)}
                              placeholder="Nama aspek / mapel lainnya..."
                              className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                            />
                            <button
                              type="button"
                              onClick={() => handleAddAspek()}
                              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg whitespace-nowrap"
                            >
                              Tambah
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Predikat & Catatan */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Predikat Akhir
                    </label>
                    <select
                      value={form.predikat}
                      onChange={(e) =>
                        setForm({ ...form, predikat: e.target.value as PredikatAkademik })
                      }
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                    >
                      <option value="Mumtaz">Mumtaz</option>
                      <option value="Jayyid Jiddan">Jayyid Jiddan</option>
                      <option value="Jayyid">Jayyid</option>
                      <option value="Maqbul">Maqbul</option>
                      <option value="Perlu Bimbingan">Perlu Bimbingan</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Catatan Singkat (Opsional)
                    </label>
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.CATATAN_AKADEMIK_MAX}
                      value={form.catatanPerkembangan}
                      onChange={(e) =>
                        setForm({ ...form, catatanPerkembangan: e.target.value })
                      }
                      placeholder="Ringkasan kemajuan atau catatan bimbingan..."
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors"
                  >
                    {saving ? 'Menyimpan...' : 'Simpan Nilai'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}

      {/* Manage Pelajaran / Dirosah Modal */}
      {isDirosahModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[88vh]">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Katalog Pelajaran / Dirosah
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Daftar mata pelajaran dan kitab yang muncul pada dropdown penilaian santri
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsDirosahModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <form
                onSubmit={handleSaveNewDirosah}
                className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3"
              >
                <h3 className="text-xs font-semibold text-slate-800">
                  Tambah Pelajaran / Dirosah Baru
                </h3>
                {dirosahError && (
                  <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {dirosahError}
                  </p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <input
                      type="text"
                      required
                      maxLength={FIELD_LIMITS.DIROSAH_NAMA_MAX}
                      value={newDirosahNama}
                      onChange={(e) => setNewDirosahNama(e.target.value)}
                      placeholder="Contoh: Tajwid Tuhfatul Athfal, Kitab Mabadi Fiqih, Fisika..."
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                    />
                  </div>
                  <div>
                    <select
                      disabled={userJenjangAkses !== 'Semua'}
                      value={
                        userJenjangAkses === 'Semua'
                          ? newDirosahJenjang
                          : userJenjangAkses
                      }
                      onChange={(e) =>
                        setNewDirosahJenjang(e.target.value as JenjangAkses)
                      }
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                    >
                      <option value="TPQ">Jenjang TPQ</option>
                      <option value="Madin">Jenjang Madin</option>
                      <option value="Sekolah">Jenjang Sekolah</option>
                      {isAdmin && <option value="Semua">Semua Jenjang</option>}
                    </select>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.DIROSAH_KETERANGAN_MAX}
                    value={newDirosahKet}
                    onChange={(e) => setNewDirosahKet(e.target.value)}
                    placeholder="Keterangan singkat (opsional, misal: Kitab rujukan kelas Wustha)"
                    className="flex-1 px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                  <button
                    type="submit"
                    disabled={savingDirosah}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    {savingDirosah ? 'Menambahkan...' : 'Tambah Dirosah'}
                  </button>
                </div>
              </form>

              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-slate-700">
                  Pelajaran / Dirosah Tambahan Pondok ({dirosahList.length})
                </h3>
                {dirosahList.length === 0 ? (
                  <p className="text-xs text-slate-500 py-3">
                    Belum ada pelajaran tambahan. Saat ini dropdown sudah menyediakan daftar bawaan untuk TPQ, Madin, dan Sekolah; tambahkan pelajaran khusus pondok melalui formulir di atas.
                  </p>
                ) : (
                  <div className="border border-slate-200 rounded-xl divide-y divide-slate-100">
                    {dirosahList.map((d) => (
                      <div
                        key={d.id}
                        className="px-4 py-3 flex items-center justify-between gap-4 text-sm"
                      >
                        <div>
                          <p className="font-medium text-slate-900">{d.nama}</p>
                          <p className="text-xs text-slate-500">
                            {getJenjangLabel(d.jenjang)}
                            {d.keterangan ? ` · ${d.keterangan}` : ''}
                          </p>
                        </div>
                        {(isAdmin || d.createdBy === currentUserUid) && (
                          <button
                            type="button"
                            onClick={() => handleDeleteDirosah(d)}
                            aria-label={`Hapus ${d.nama}`}
                            className="p-1.5 text-slate-400 hover:text-red-700 rounded-md"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-100">
                <h3 className="text-xs font-semibold text-slate-700">
                  Daftar Bawaan per Jenjang
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  {JENJANG_LIST.filter(
                    (j) => userJenjangAkses === 'Semua' || userJenjangAkses === j
                  ).map((j) => (
                    <div
                      key={j}
                      className="border border-slate-200 rounded-lg p-3 space-y-1.5"
                    >
                      <p className="font-semibold text-teal-800">{j}</p>
                      <ul className="space-y-1 text-slate-600">
                        {DEFAULT_DIROSAH_BY_JENJANG[j].map((item) => (
                          <li key={item.nama}>• {item.nama}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

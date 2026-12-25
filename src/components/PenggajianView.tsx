import React, { useMemo, useState } from 'react';
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  Calculator,
  Download,
  Edit3,
  Plus,
  Printer,
  Trash2,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  downloadCSV,
  formatBulanIndonesia,
  formatRupiah,
  getCurrentMonthISO,
  sanitizeIdSegment,
} from '../lib/format';
import {
  DirektoriPengajar,
  FIELD_LIMITS,
  JenjangAkses,
  LaporanAkademik,
  Pengajar,
  PenggajianPengajar,
  StaffAdmin,
  StatusPembayaran,
  StatusPengajar,
} from '../types/pesantren';
import {
  computePayrollSharedEmails,
  computeSharedEmailsForJenjang,
  getJenjangLabel,
} from '../lib/jenjangConfig';

interface PenggajianViewProps {
  pengajarList: Pengajar[];
  direktoriPengajarList: DirektoriPengajar[];
  penggajianList: PenggajianPengajar[];
  laporanList: LaporanAkademik[];
  staffList: StaffAdmin[];
  currentUserUid: string;
  currentUserEmail: string;
  isMuassis: boolean;
}

interface PengajarFormState {
  nip: string;
  nama: string;
  jenjang: JenjangAkses;
  jabatan: string;
  bidangAjar: string;
  gajiPokok: number;
  tunjanganTetap: number;
  honorPerSesi: number;
  status: StatusPengajar;
}

const DEFAULT_PENGAJAR_FORM: PengajarFormState = {
  nip: '',
  nama: '',
  jenjang: 'Madin',
  jabatan: 'Pengampu Kitab',
  bidangAjar: 'Tahfidz & Diniyah',
  gajiPokok: 2500000,
  tunjanganTetap: 500000,
  honorPerSesi: 50000,
  status: 'Aktif',
};

export const PenggajianView: React.FC<PenggajianViewProps> = ({
  pengajarList,
  direktoriPengajarList,
  penggajianList,
  laporanList,
  staffList,
  currentUserUid,
  currentUserEmail,
  isMuassis,
}) => {
  const sharedEmails = useMemo(
    () => computeSharedEmailsForJenjang('Semua', staffList, currentUserEmail),
    [staffList, currentUserEmail]
  );
  const payrollSharedEmails = useMemo(
    () => computePayrollSharedEmails(staffList, currentUserEmail),
    [staffList, currentUserEmail]
  );
  const [activeTab, setActiveTab] = useState<'payroll' | 'teachers'>('payroll');
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthISO());
  const [generating, setGenerating] = useState(false);

  // Teacher modal
  const [isTeacherModalOpen, setIsTeacherModalOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<Pengajar | null>(null);
  const [teacherForm, setTeacherForm] = useState<PengajarFormState>(DEFAULT_PENGAJAR_FORM);
  const [teacherError, setTeacherError] = useState<string | null>(null);
  const [savingTeacher, setSavingTeacher] = useState(false);

  // Slip edit & print drawer
  const [editingSlip, setEditingSlip] = useState<PenggajianPengajar | null>(null);
  const [slipSesi, setSlipSesi] = useState(0);
  const [slipPotongan, setSlipPotongan] = useState(0);
  const [slipStatus, setSlipStatus] = useState<StatusPembayaran>('Draf');
  const [slipCatatan, setSlipCatatan] = useState('');
  const [savingSlip, setSavingSlip] = useState(false);
  const [printSlip, setPrintSlip] = useState<PenggajianPengajar | null>(null);

  const monthlySlips = useMemo(() => {
    return penggajianList.filter((g) => g.bulanTahun === selectedMonth);
  }, [penggajianList, selectedMonth]);

  const monthTotals = useMemo(() => {
    return monthlySlips.reduce(
      (acc, s) => ({
        totalGaji: acc.totalGaji + s.totalGaji,
        totalHonor: acc.totalHonor + s.totalHonorMengajar,
        dibayar: acc.dibayar + (s.statusPembayaran === 'Dibayar' ? 1 : 0),
      }),
      { totalGaji: 0, totalHonor: 0, dibayar: 0 }
    );
  }, [monthlySlips]);

  // Count academic reports evaluated by each teacher in selectedMonth to assist integrated payroll
  const laporanCountByTeacher = useMemo(() => {
    const map = new Map<string, number>();
    laporanList
      .filter((l) => l.tanggalInput.startsWith(selectedMonth))
      .forEach((l) => {
        map.set(l.pengajarId, (map.get(l.pengajarId) || 0) + 1);
      });
    return map;
  }, [laporanList, selectedMonth]);

  const handleGenerateDrafts = async () => {
    const activeTeachers = pengajarList.filter((p) => p.status === 'Aktif');
    const existingIds = new Set(monthlySlips.map((s) => s.pengajarId));
    const missingTeachers = activeTeachers.filter((p) => !existingIds.has(p.id));
    if (missingTeachers.length === 0) return;

    setGenerating(true);
    try {
      const batch = writeBatch(db);
      for (const teacher of missingTeachers) {
        const evalCount = laporanCountByTeacher.get(teacher.id) || 0;
        const suggestedSessions = Math.max(20, evalCount * 4);
        const totalHonor = suggestedSessions * teacher.honorPerSesi;
        const totalGaji =
          teacher.gajiPokok + teacher.tunjanganTetap + totalHonor;
        const slipId = `${selectedMonth}_${teacher.id}`;
        batch.set(doc(db, 'penggajianPengajar', slipId), {
          pengajarId: teacher.id,
          pengajarNama: teacher.nama.slice(0, FIELD_LIMITS.NAMA_MAX),
          jabatan: teacher.jabatan.slice(0, FIELD_LIMITS.JABATAN_MAX),
          bulanTahun: selectedMonth,
          jumlahSesiHadir: suggestedSessions,
          gajiPokok: teacher.gajiPokok,
          tunjanganTetap: teacher.tunjanganTetap,
          honorPerSesi: teacher.honorPerSesi,
          totalHonorMengajar: totalHonor,
          potongan: 0,
          totalGaji,
          statusPembayaran: 'Draf',
          catatan:
            evalCount > 0
              ? `Tercatat ${evalCount} evaluasi akademik santri pada bulan ini`
              : 'Draf standar bulanan (sesuaikan jumlah sesi hadir jika perlu)',
          sharedWithEmails: payrollSharedEmails,
          createdBy: currentUserUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.WRITE,
        'penggajianPengajar (generate)'
      );
    } finally {
      setGenerating(false);
    }
  };

  const openEditSlip = (slip: PenggajianPengajar) => {
    setEditingSlip(slip);
    setSlipSesi(slip.jumlahSesiHadir);
    setSlipPotongan(slip.potongan);
    setSlipStatus(slip.statusPembayaran);
    setSlipCatatan(slip.catatan);
  };

  const handleSaveSlip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSlip) return;

    const sesi = Math.min(200, Math.max(0, Number(slipSesi) || 0));
    const potongan = Math.max(0, Number(slipPotongan) || 0);
    const totalHonorMengajar = sesi * editingSlip.honorPerSesi;
    const totalGaji = Math.max(
      0,
      editingSlip.gajiPokok + editingSlip.tunjanganTetap + totalHonorMengajar - potongan
    );

    setSavingSlip(true);
    try {
      await updateDoc(doc(db, 'penggajianPengajar', editingSlip.id), {
        jumlahSesiHadir: sesi,
        totalHonorMengajar,
        potongan,
        totalGaji,
        statusPembayaran: slipStatus,
        catatan: slipCatatan.trim().slice(0, FIELD_LIMITS.CATATAN_GAJI_MAX),
        sharedWithEmails: payrollSharedEmails,
        updatedAt: serverTimestamp(),
      });
      setEditingSlip(null);
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.UPDATE,
        `penggajianPengajar/${editingSlip.id}`
      );
    } finally {
      setSavingSlip(false);
    }
  };

  const openTeacherModal = (teacher?: Pengajar) => {
    if (teacher) {
      setEditingTeacher(teacher);
      setTeacherForm({
        nip: teacher.nip,
        nama: teacher.nama,
        jenjang: teacher.jenjang || 'Semua',
        jabatan: teacher.jabatan,
        bidangAjar: teacher.bidangAjar,
        gajiPokok: teacher.gajiPokok,
        tunjanganTetap: teacher.tunjanganTetap,
        honorPerSesi: teacher.honorPerSesi,
        status: teacher.status,
      });
    } else {
      setEditingTeacher(null);
      setTeacherForm(DEFAULT_PENGAJAR_FORM);
    }
    setTeacherError(null);
    setIsTeacherModalOpen(true);
  };

  const handleSaveTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    setTeacherError(null);

    const nip = teacherForm.nip.trim();
    const nama = teacherForm.nama.trim();
    const jabatan = teacherForm.jabatan.trim();
    const bidangAjar = teacherForm.bidangAjar.trim();

    if (!nip || !FIELD_LIMITS.ID_PATTERN.test(nip) || nip.length < 2) {
      setTeacherError('NIP wajib diisi (minimal 2 karakter, huruf/angka/-/_).');
      return;
    }
    if (nama.length < 2 || jabatan.length < 2 || bidangAjar.length < 2) {
      setTeacherError('Lengkapi nama pengajar, jabatan, dan bidang ajar.');
      return;
    }

    setSavingTeacher(true);
    try {
      const batch = writeBatch(db);
      const cleanNama = nama.slice(0, FIELD_LIMITS.NAMA_MAX);
      const cleanJabatan = jabatan.slice(0, FIELD_LIMITS.JABATAN_MAX);
      const cleanBidang = bidangAjar.slice(0, FIELD_LIMITS.BIDANG_MAX);
      const gajiPokokVal = Math.max(0, Number(teacherForm.gajiPokok) || 0);
      const tunjanganVal = Math.max(0, Number(teacherForm.tunjanganTetap) || 0);
      const honorVal = Math.max(0, Number(teacherForm.honorPerSesi) || 0);

      if (editingTeacher) {
        batch.update(doc(db, 'pengajar', editingTeacher.id), {
          nama: cleanNama,
          jenjang: teacherForm.jenjang,
          jabatan: cleanJabatan,
          bidangAjar: cleanBidang,
          gajiPokok: gajiPokokVal,
          tunjanganTetap: tunjanganVal,
          honorPerSesi: honorVal,
          status: teacherForm.status,
          sharedWithEmails: payrollSharedEmails,
          updatedAt: serverTimestamp(),
        });

        const hasDir = direktoriPengajarList.some((d) => d.id === editingTeacher.id);
        if (hasDir) {
          batch.update(doc(db, 'direktoriPengajar', editingTeacher.id), {
            nama: cleanNama,
            jenjang: teacherForm.jenjang,
            jabatan: cleanJabatan,
            bidangAjar: cleanBidang,
            status: teacherForm.status,
            sharedWithEmails: sharedEmails,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(doc(db, 'direktoriPengajar', editingTeacher.id), {
            nip: editingTeacher.nip,
            nama: cleanNama,
            jenjang: teacherForm.jenjang,
            jabatan: cleanJabatan,
            bidangAjar: cleanBidang,
            status: teacherForm.status,
            sharedWithEmails: sharedEmails,
            createdBy: currentUserUid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } else {
        const docId = `ust-${sanitizeIdSegment(nip)}-${Date.now().toString().slice(-4)}`;
        const cleanNip = nip.slice(0, FIELD_LIMITS.NIS_MAX);
        batch.set(doc(db, 'pengajar', docId), {
          nip: cleanNip,
          nama: cleanNama,
          jenjang: teacherForm.jenjang,
          jabatan: cleanJabatan,
          bidangAjar: cleanBidang,
          gajiPokok: gajiPokokVal,
          tunjanganTetap: tunjanganVal,
          honorPerSesi: honorVal,
          status: teacherForm.status,
          sharedWithEmails: payrollSharedEmails,
          createdBy: currentUserUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'direktoriPengajar', docId), {
          nip: cleanNip,
          nama: cleanNama,
          jenjang: teacherForm.jenjang,
          jabatan: cleanJabatan,
          bidangAjar: cleanBidang,
          status: teacherForm.status,
          sharedWithEmails: sharedEmails,
          createdBy: currentUserUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      setIsTeacherModalOpen(false);
    } catch (error) {
      handleFirestoreError(
        error,
        editingTeacher ? OperationType.UPDATE : OperationType.CREATE,
        'pengajar'
      );
    } finally {
      setSavingTeacher(false);
    }
  };

  const handleDeleteTeacher = async (teacher: Pengajar) => {
    if (!isMuassis) return;
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'pengajar', teacher.id));
      if (direktoriPengajarList.some((d) => d.id === teacher.id)) {
        batch.delete(doc(db, 'direktoriPengajar', teacher.id));
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `pengajar/${teacher.id}`);
    }
  };

  const handleExportPayrollCSV = () => {
    downloadCSV(
      `penggajian-pengajar-${selectedMonth}.csv`,
      [
        'Bulan',
        'Pengajar',
        'Jabatan',
        'Gaji Pokok',
        'Tunjangan Tetap',
        'Jumlah Sesi',
        'Honor per Sesi',
        'Total Honor Mengajar',
        'Potongan',
        'Total Diterima',
        'Status',
      ],
      monthlySlips.map((s) => [
        s.bulanTahun,
        s.pengajarNama,
        s.jabatan,
        s.gajiPokok,
        s.tunjanganTetap,
        s.jumlahSesiHadir,
        s.honorPerSesi,
        s.totalHonorMengajar,
        s.potongan,
        s.totalGaji,
        s.statusPembayaran,
      ])
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Pengajar & Penggajian Terintegrasi
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Kelola direktori asatidz, tarif honor per sesi mengajar, dan slip gaji bulanan
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0 w-full sm:w-auto">
          <div className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setActiveTab('payroll')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap text-center ${
                activeTab === 'payroll'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Slip Gaji Bulanan
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('teachers')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap text-center ${
                activeTab === 'teachers'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Data Pengajar ({pengajarList.length})
            </button>
          </div>
        </div>
      </div>

      {activeTab === 'payroll' ? (
        <div className="space-y-6">
          {/* Month & Action Toolbar */}
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 sm:gap-4">
              <div>
                <label className="sr-only" htmlFor="payroll-month">
                  Bulan Penggajian
                </label>
                <input
                  id="payroll-month"
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                />
              </div>
              <div className="text-xs sm:text-sm text-slate-600">
                Periode{' '}
                <span className="font-semibold text-slate-900">
                  {formatBulanIndonesia(selectedMonth)}
                </span>{' '}
                · Total{' '}
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {formatRupiah(monthTotals.totalGaji)}
                </span>{' '}
                · {monthTotals.dibayar}/{monthlySlips.length} dibayar
              </div>
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 sm:gap-3 shrink-0">
              <button
                type="button"
                onClick={handleExportPayrollCSV}
                disabled={monthlySlips.length === 0}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                Unduh Rekap
              </button>
              <button
                type="button"
                onClick={handleGenerateDrafts}
                disabled={generating || pengajarList.length === 0}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
              >
                <Calculator className="w-4 h-4" />
                {generating ? 'Menyusun...' : 'Buat Draf Gaji Bulan Ini'}
              </button>
            </div>
          </div>

          {/* Payroll Table (Desktop) & Cards (Mobile) */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {monthlySlips.length === 0 ? (
              <div className="p-8 sm:p-10 text-center space-y-3">
                <p className="text-sm font-medium text-slate-900">
                  Belum ada slip gaji untuk {formatBulanIndonesia(selectedMonth)}
                </p>
                <p className="text-sm text-slate-500 max-w-md mx-auto">
                  Klik “Buat Draf Gaji Bulan Ini” untuk menghitung gaji pokok, tunjangan, dan honor sesi mengajar secara otomatis dari direktori pengajar.
                </p>
              </div>
            ) : (
              <>
                <div className="md:hidden divide-y divide-slate-100">
                  {monthlySlips.map((slip) => {
                    const statusColor =
                      slip.statusPembayaran === 'Dibayar'
                        ? 'text-emerald-700'
                        : slip.statusPembayaran === 'Disetujui'
                          ? 'text-sky-700'
                          : 'text-amber-700';
                    const isLocked = slip.statusPembayaran === 'Dibayar' && !isMuassis;

                    return (
                      <div key={slip.id} className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-semibold text-sm text-slate-900 truncate">
                              {slip.pengajarNama}
                            </p>
                            <p className="text-xs text-slate-500 truncate">{slip.jabatan}</p>
                          </div>
                          <span className={`text-xs font-semibold shrink-0 ${statusColor}`}>
                            {slip.statusPembayaran}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 rounded-lg p-2.5">
                          <div>
                            <span className="text-slate-400 block">Pokok + Tunjangan</span>
                            <span className="font-mono tabular-nums text-slate-800 font-medium">
                              {formatRupiah(slip.gajiPokok + slip.tunjanganTetap)}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 block">Honor ({slip.jumlahSesiHadir} sesi)</span>
                            <span className="font-mono tabular-nums text-slate-800 font-medium">
                              {formatRupiah(slip.totalHonorMengajar)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-3 pt-1">
                          <div>
                            <span className="text-[11px] text-slate-500 block">Total Diterima</span>
                            <span className="font-mono tabular-nums font-bold text-sm text-slate-900">
                              {formatRupiah(slip.totalGaji)}
                            </span>
                          </div>
                          <div className="inline-flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => setPrintSlip(slip)}
                              aria-label={`Cetak slip ${slip.pengajarNama}`}
                              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                            >
                              <Printer className="w-4 h-4" />
                            </button>
                            {!isLocked && (
                              <button
                                type="button"
                                onClick={() => openEditSlip(slip)}
                                aria-label={`Ubah slip ${slip.pengajarNama}`}
                                className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                        <th className="py-3 px-5">Nama Pengajar</th>
                        <th className="py-3 px-4 text-right">Gaji Pokok + Tunjangan</th>
                        <th className="py-3 px-4 text-right">Sesi</th>
                        <th className="py-3 px-4 text-right">Honor Mengajar</th>
                        <th className="py-3 px-4 text-right">Total Gaji</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-5 text-right">Tindakan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {monthlySlips.map((slip) => {
                        const statusColor =
                          slip.statusPembayaran === 'Dibayar'
                            ? 'text-emerald-700'
                            : slip.statusPembayaran === 'Disetujui'
                              ? 'text-sky-700'
                              : 'text-amber-700';
                        const isLocked = slip.statusPembayaran === 'Dibayar' && !isMuassis;

                        return (
                          <tr key={slip.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-3 px-5">
                              <div className="font-medium text-slate-900">
                                {slip.pengajarNama}
                              </div>
                              <div className="text-xs text-slate-500">{slip.jabatan}</div>
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                              {formatRupiah(slip.gajiPokok + slip.tunjanganTetap)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                              {slip.jumlahSesiHadir}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                              {formatRupiah(slip.totalHonorMengajar)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                              {formatRupiah(slip.totalGaji)}
                            </td>
                            <td className={`py-3 px-4 text-xs font-semibold ${statusColor}`}>
                              {slip.statusPembayaran}
                            </td>
                            <td className="py-3 px-5 text-right">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setPrintSlip(slip)}
                                  aria-label={`Cetak slip ${slip.pengajarNama}`}
                                  className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                                >
                                  <Printer className="w-4 h-4" />
                                </button>
                                {!isLocked && (
                                  <button
                                    type="button"
                                    onClick={() => openEditSlip(slip)}
                                    aria-label={`Ubah slip ${slip.pengajarNama}`}
                                    className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                                  >
                                    <Edit3 className="w-4 h-4" />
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
        </div>
      ) : (
        /* Teachers Directory */
        <div className="space-y-6">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => openTeacherModal()}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Tambah Pengajar
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            {pengajarList.length === 0 ? (
              <div className="p-8 sm:p-10 text-center space-y-3">
                <p className="text-sm font-medium text-slate-900">
                  Belum ada data pengajar terdaftar
                </p>
                <p className="text-sm text-slate-500">
                  Tambahkan ustadz/ustadzah beserta komponen gaji pokok dan honor mengajarnya.
                </p>
              </div>
            ) : (
              <>
                <div className="md:hidden divide-y divide-slate-100">
                  {pengajarList.map((p) => (
                    <div key={p.id} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-slate-900 truncate">
                            {p.nama}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            <span className="font-mono">{p.nip}</span> · {getJenjangLabel(p.jenjang || 'Semua')}
                          </p>
                        </div>
                        <span
                          className={`text-xs font-semibold shrink-0 ${
                            p.status === 'Aktif' ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {p.status}
                        </span>
                      </div>

                      <p className="text-xs text-slate-600 truncate">
                        {p.jabatan} · {p.bidangAjar}
                      </p>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <div className="text-xs font-mono tabular-nums text-slate-700">
                          Pokok {formatRupiah(p.gajiPokok)} · {formatRupiah(p.honorPerSesi)}/sesi
                        </div>
                        <div className="inline-flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openTeacherModal(p)}
                            aria-label={`Ubah ${p.nama}`}
                            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          {isMuassis && (
                            <button
                              type="button"
                              onClick={() => handleDeleteTeacher(p)}
                              aria-label={`Hapus ${p.nama}`}
                              className="p-2 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                        <th className="py-3 px-5">NIP</th>
                        <th className="py-3 px-4">Nama Pengajar</th>
                        <th className="py-3 px-4">Jabatan & Bidang Ajar</th>
                        <th className="py-3 px-4 text-right">Gaji Pokok</th>
                        <th className="py-3 px-4 text-right">Tunjangan</th>
                        <th className="py-3 px-4 text-right">Honor / Sesi</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-5 text-right">Tindakan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {pengajarList.map((p) => (
                        <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-5 font-mono tabular-nums text-xs text-slate-600">
                            {p.nip}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-slate-900">{p.nama}</div>
                            <div className="text-xs text-teal-700">
                              {getJenjangLabel(p.jenjang || 'Semua')}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="text-slate-800">{p.jabatan}</div>
                            <div className="text-xs text-slate-500">{p.bidangAjar}</div>
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                            {formatRupiah(p.gajiPokok)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                            {formatRupiah(p.tunjanganTetap)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                            {formatRupiah(p.honorPerSesi)}
                          </td>
                          <td
                            className={`py-3 px-4 text-xs font-semibold ${
                              p.status === 'Aktif' ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {p.status}
                          </td>
                          <td className="py-3 px-5 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openTeacherModal(p)}
                                className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              {isMuassis && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteTeacher(p)}
                                  className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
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
      )}

      {/* Edit Slip Modal */}
      {editingSlip && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Sesuaikan Slip Gaji
                </h2>
                <p className="text-xs text-slate-500">
                  {editingSlip.pengajarNama} · {formatBulanIndonesia(editingSlip.bulanTahun)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingSlip(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSlip} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Jumlah Sesi Mengajar
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={200}
                    value={slipSesi}
                    onChange={(e) => setSlipSesi(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Potongan (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={10000}
                    value={slipPotongan}
                    onChange={(e) => setSlipPotongan(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Status Pembayaran
                </label>
                <select
                  value={slipStatus}
                  onChange={(e) => setSlipStatus(e.target.value as StatusPembayaran)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                >
                  <option value="Draf">Draf</option>
                  <option value="Disetujui">Disetujui</option>
                  <option value="Dibayar">Dibayar</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Catatan Slip
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.CATATAN_GAJI_MAX}
                  value={slipCatatan}
                  onChange={(e) => setSlipCatatan(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                />
              </div>

              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
                <span className="text-xs font-medium text-slate-600">
                  Estimasi Total Diterima
                </span>
                <span className="text-base font-bold font-mono tabular-nums text-slate-900">
                  {formatRupiah(
                    Math.max(
                      0,
                      editingSlip.gajiPokok +
                        editingSlip.tunjanganTetap +
                        slipSesi * editingSlip.honorPerSesi -
                        slipPotongan
                    )
                  )}
                </span>
              </div>

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingSlip(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingSlip}
                  className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                >
                  {savingSlip ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Slip Drawer */}
      {printSlip && (
        <div className="fixed inset-0 z-40 bg-slate-950/30 flex justify-end">
          <div className="w-full max-w-md bg-white h-full border-l border-slate-200 flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between print:hidden">
              <h2 className="text-base font-semibold text-slate-900">
                Slip Mukafaah / Gaji Pengajar
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Cetak
                </button>
                <button
                  type="button"
                  onClick={() => setPrintSlip(null)}
                  className="p-1.5 text-slate-500 rounded-lg hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-6 text-sm">
              <div className="border-b border-slate-200 pb-4">
                <p className="text-xs font-medium text-teal-700">
                  Maktab Pondok Pesantren · {formatBulanIndonesia(printSlip.bulanTahun)}
                </p>
                <h3 className="text-lg font-bold text-slate-900 mt-1">
                  {printSlip.pengajarNama}
                </h3>
                <p className="text-slate-500">{printSlip.jabatan}</p>
              </div>

              <div className="space-y-2.5">
                <div className="flex justify-between">
                  <span className="text-slate-600">Gaji Pokok</span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {formatRupiah(printSlip.gajiPokok)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Tunjangan Tetap / Khidmah</span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {formatRupiah(printSlip.tunjanganTetap)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">
                    Honor Mengajar ({printSlip.jumlahSesiHadir} sesi ×{' '}
                    {formatRupiah(printSlip.honorPerSesi)})
                  </span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {formatRupiah(printSlip.totalHonorMengajar)}
                  </span>
                </div>
                <div className="flex justify-between text-red-700">
                  <span>Potongan</span>
                  <span className="font-mono tabular-nums">
                    -{formatRupiah(printSlip.potongan)}
                  </span>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
                <span className="font-semibold text-slate-900">Total Diterima</span>
                <span className="text-xl font-bold font-mono tabular-nums text-teal-700">
                  {formatRupiah(printSlip.totalGaji)}
                </span>
              </div>

              <div className="text-xs text-slate-500 pt-2">
                Status: <strong className="text-slate-800">{printSlip.statusPembayaran}</strong>
                {printSlip.catatan ? ` · ${printSlip.catatan}` : ''}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Teacher Modal */}
      {isTeacherModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-lg overflow-hidden">
            <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                {editingTeacher ? 'Ubah Data Pengajar' : 'Tambah Pengajar Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setIsTeacherModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTeacher} className="p-4 sm:p-6 space-y-4 max-h-[85vh] overflow-y-auto">
              {teacherError && (
                <div className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2.5">
                  {teacherError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    NIP Pengajar
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!!editingTeacher}
                    value={teacherForm.nip}
                    onChange={(e) => setTeacherForm({ ...teacherForm, nip: e.target.value })}
                    placeholder="Contoh: UST-005"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Jenjang Mengajar
                  </label>
                  <select
                    value={teacherForm.jenjang}
                    onChange={(e) =>
                      setTeacherForm({
                        ...teacherForm,
                        jenjang: e.target.value as JenjangAkses,
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="TPQ">TPQ</option>
                    <option value="Madin">Madin</option>
                    <option value="Sekolah">Sekolah</option>
                    <option value="Semua">Semua Jenjang</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Status
                  </label>
                  <select
                    value={teacherForm.status}
                    onChange={(e) =>
                      setTeacherForm({
                        ...teacherForm,
                        status: e.target.value as StatusPengajar,
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Cuti">Cuti</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Lengkap & Gelar
                </label>
                <input
                  type="text"
                  required
                  value={teacherForm.nama}
                  onChange={(e) => setTeacherForm({ ...teacherForm, nama: e.target.value })}
                  placeholder="Contoh: Ustadz Ridwan Hakim, Lc."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Jabatan
                  </label>
                  <input
                    type="text"
                    required
                    value={teacherForm.jabatan}
                    onChange={(e) => setTeacherForm({ ...teacherForm, jabatan: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Bidang Ajar
                  </label>
                  <input
                    type="text"
                    required
                    value={teacherForm.bidangAjar}
                    onChange={(e) =>
                      setTeacherForm({ ...teacherForm, bidangAjar: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Gaji Pokok (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={50000}
                    value={teacherForm.gajiPokok}
                    onChange={(e) =>
                      setTeacherForm({ ...teacherForm, gajiPokok: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Tunjangan (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={50000}
                    value={teacherForm.tunjanganTetap}
                    onChange={(e) =>
                      setTeacherForm({
                        ...teacherForm,
                        tunjanganTetap: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Honor / Sesi (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={5000}
                    value={teacherForm.honorPerSesi}
                    onChange={(e) =>
                      setTeacherForm({ ...teacherForm, honorPerSesi: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsTeacherModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingTeacher}
                  className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
                >
                  {savingTeacher ? 'Menyimpan...' : 'Simpan Pengajar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

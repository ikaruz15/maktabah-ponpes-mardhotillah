import React, { useMemo, useState } from 'react';
import {
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { CheckCheck, Download } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { downloadCSV, formatTanggalIndonesia, getTodayISO } from '../lib/format';
import { computeSharedEmailsForJenjang, JENJANG_LIST } from '../lib/jenjangConfig';
import {
  AbsensiSantri,
  FIELD_LIMITS,
  JenjangAkses,
  JenjangPendidikan,
  Santri,
  SesiAbsensi,
  StaffAdmin,
  StatusAbsensi,
} from '../types/pesantren';

interface AbsensiViewProps {
  santriList: Santri[];
  absensiList: AbsensiSantri[];
  staffList: StaffAdmin[];
  currentUserUid: string;
  currentUserEmail: string;
  userJenjangAkses: JenjangAkses;
}

export const AbsensiView: React.FC<AbsensiViewProps> = ({
  santriList,
  absensiList,
  staffList,
  currentUserUid,
  currentUserEmail,
  userJenjangAkses,
}) => {
  const [selectedDate, setSelectedDate] = useState(getTodayISO());
  const [selectedSesi, setSelectedSesi] = useState<SesiAbsensi>('Harian');
  const [jenjangFilter, setJenjangFilter] = useState<string>(
    userJenjangAkses === 'Semua' ? 'Semua' : userJenjangAkses
  );
  const [kelasFilter, setKelasFilter] = useState('Semua');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [bulkSaving, setBulkSaving] = useState(false);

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

  const kelasOptions = useMemo(() => {
    const unique = Array.from(new Set(activeSantri.map((s) => s.kelasMarhalah))).sort();
    return ['Semua', ...unique];
  }, [activeSantri]);

  const displayedSantri = useMemo(() => {
    return activeSantri.filter((s) => {
      const sJenjang = s.jenjang || 'Madin';
      const matchJenjang = jenjangFilter === 'Semua' || sJenjang === jenjangFilter;
      const matchKelas = kelasFilter === 'Semua' || s.kelasMarhalah === kelasFilter;
      return matchJenjang && matchKelas;
    });
  }, [activeSantri, jenjangFilter, kelasFilter]);

  const absensiMap = useMemo(() => {
    const map = new Map<string, AbsensiSantri>();
    absensiList
      .filter((a) => a.tanggal === selectedDate)
      .forEach((a) => {
        map.set(a.santriId, a);
      });
    return map;
  }, [absensiList, selectedDate]);

  const summary = useMemo(() => {
    let hadir = 0;
    let sakit = 0;
    let izin = 0;
    let alfa = 0;
    let belum = 0;

    displayedSantri.forEach((s) => {
      const rec = absensiMap.get(s.id);
      if (!rec) {
        belum += 1;
      } else if (rec.status === 'Hadir') {
        hadir += 1;
      } else if (rec.status === 'Sakit') {
        sakit += 1;
      } else if (rec.status === 'Izin') {
        izin += 1;
      } else {
        alfa += 1;
      }
    });

    return { hadir, sakit, izin, alfa, belum };
  }, [displayedSantri, absensiMap]);

  const handleSetStatus = async (
    santri: Santri,
    status: StatusAbsensi,
    catatanOverride?: string
  ) => {
    const docId = `${selectedDate}_${santri.id}`;
    const existing = absensiMap.get(santri.id);
    const jenjang: JenjangPendidikan = santri.jenjang || 'Madin';
    const targetEmails = computeSharedEmailsForJenjang(
      jenjang,
      staffList,
      currentUserEmail
    );

    setSavingId(santri.id);

    try {
      if (existing) {
        await updateDoc(doc(db, 'absensiSantri', existing.id), {
          status,
          sesi: selectedSesi,
          santriNama: santri.namaLengkap.slice(0, FIELD_LIMITS.NAMA_MAX),
          jenjang,
          kelasMarhalah: santri.kelasMarhalah.slice(0, FIELD_LIMITS.KELAS_MAX),
          catatan: (catatanOverride ?? existing.catatan ?? '').slice(
            0,
            FIELD_LIMITS.CATATAN_ABSENSI_MAX
          ),
          sharedWithEmails: targetEmails,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'absensiSantri', docId), {
          santriId: santri.id,
          santriNama: santri.namaLengkap.slice(0, FIELD_LIMITS.NAMA_MAX),
          jenjang,
          kelasMarhalah: santri.kelasMarhalah.slice(0, FIELD_LIMITS.KELAS_MAX),
          tanggal: selectedDate,
          sesi: selectedSesi,
          status,
          catatan: (catatanOverride ?? '').slice(0, FIELD_LIMITS.CATATAN_ABSENSI_MAX),
          sharedWithEmails: targetEmails,
          createdBy: currentUserUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(
        error,
        existing ? OperationType.UPDATE : OperationType.CREATE,
        `absensiSantri/${docId}`
      );
    } finally {
      setSavingId(null);
    }
  };

  const handleBulkHadir = async () => {
    const unmarked = displayedSantri.filter((s) => !absensiMap.has(s.id));
    if (unmarked.length === 0) return;

    setBulkSaving(true);
    try {
      const batch = writeBatch(db);
      for (const santri of unmarked) {
        const docId = `${selectedDate}_${santri.id}`;
        const jenjang: JenjangPendidikan = santri.jenjang || 'Madin';
        const targetEmails = computeSharedEmailsForJenjang(
          jenjang,
          staffList,
          currentUserEmail
        );
        batch.set(doc(db, 'absensiSantri', docId), {
          santriId: santri.id,
          santriNama: santri.namaLengkap.slice(0, FIELD_LIMITS.NAMA_MAX),
          jenjang,
          kelasMarhalah: santri.kelasMarhalah.slice(0, FIELD_LIMITS.KELAS_MAX),
          tanggal: selectedDate,
          sesi: selectedSesi,
          status: santri.status === 'Izin Pulang' ? 'Izin' : 'Hadir',
          catatan:
            santri.status === 'Izin Pulang' ? 'Status santri sedang izin pulang' : '',
          sharedWithEmails: targetEmails,
          createdBy: currentUserUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'absensiSantri (bulk)');
    } finally {
      setBulkSaving(false);
    }
  };

  const handleExportCSV = () => {
    downloadCSV(
      `absensi-santri-${selectedDate}.csv`,
      ['Tanggal', 'Sesi', 'NIS', 'Nama Santri', 'Jenjang', 'Kelas', 'Status', 'Catatan'],
      displayedSantri.map((s) => {
        const rec = absensiMap.get(s.id);
        return [
          selectedDate,
          rec?.sesi || selectedSesi,
          s.nis,
          s.namaLengkap,
          s.jenjang || 'Madin',
          s.kelasMarhalah,
          rec?.status || 'Belum Diabsen',
          rec?.catatan || '',
        ];
      })
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Absensi Santri Harian
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Pencatatan kehadiran{' '}
            {userJenjangAkses === 'Semua' ? 'TPQ, Madin, dan Sekolah' : userJenjangAkses} ·{' '}
            {formatTanggalIndonesia(selectedDate)}
          </p>
        </div>
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={handleExportCSV}
            disabled={displayedSantri.length === 0}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Unduh Rekap
          </button>
          <button
            type="button"
            onClick={handleBulkHadir}
            disabled={bulkSaving || summary.belum === 0}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <CheckCheck className="w-4 h-4" />
            {bulkSaving
              ? 'Menyimpan...'
              : `Tandai Sisa Hadir (${summary.belum})`}
          </button>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 sm:p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3 sm:gap-4">
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <div>
            <label className="sr-only" htmlFor="absensi-date">
              Tanggal Absensi
            </label>
            <input
              id="absensi-date"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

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
            {(['Harian', 'Subuh', 'Diniyah', 'Tahfidz'] as SesiAbsensi[]).map(
              (sesi) => (
                <button
                  key={sesi}
                  type="button"
                  onClick={() => setSelectedSesi(sesi)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    selectedSesi === sesi
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {sesi}
                </button>
              )
            )}
          </div>
        </div>

        {/* Summary Counts */}
        <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs font-medium tabular-nums">
          <span className="text-emerald-700">Hadir: {summary.hadir}</span>
          <span className="text-sky-700">Sakit: {summary.sakit}</span>
          <span className="text-amber-700">Izin: {summary.izin}</span>
          <span className="text-red-700">Alfa: {summary.alfa}</span>
          <span className="text-slate-500">Belum: {summary.belum}</span>
        </div>
      </div>

      {/* Attendance Table (Desktop) & Cards (Mobile) */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {displayedSantri.length === 0 ? (
          <div className="p-8 sm:p-10 text-center text-sm text-slate-500">
            Belum ada santri aktif pada jenjang/kelas ini.
          </div>
        ) : (
          <>
            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-slate-100">
              {displayedSantri.map((santri) => {
                const record = absensiMap.get(santri.id);
                const currentStatus = record?.status;
                const isUpdating = savingId === santri.id;

                return (
                  <div key={santri.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-slate-900 truncate">
                          {santri.namaLengkap}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {santri.jenjang || 'Madin'} · {santri.kelasMarhalah} · {santri.asrama}
                        </p>
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                        {santri.nis}
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5 p-1 bg-slate-100 rounded-lg">
                      {(['Hadir', 'Sakit', 'Izin', 'Alfa'] as StatusAbsensi[]).map(
                        (st) => {
                          const active = currentStatus === st;
                          const activeStyle =
                            st === 'Hadir'
                              ? 'bg-emerald-700 text-white'
                              : st === 'Sakit'
                                ? 'bg-sky-700 text-white'
                                : st === 'Izin'
                                  ? 'bg-amber-600 text-white'
                                  : 'bg-red-700 text-white';
                          return (
                            <button
                              key={st}
                              type="button"
                              disabled={isUpdating}
                              onClick={() => handleSetStatus(santri, st)}
                              className={`py-2 text-xs font-medium rounded-md transition-colors ${
                                active
                                  ? activeStyle
                                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                              }`}
                            >
                              {st}
                            </button>
                          );
                        }
                      )}
                    </div>

                    <input
                      type="text"
                      defaultValue={record?.catatan || ''}
                      key={`mob-${selectedDate}-${santri.id}-${record?.catatan || ''}`}
                      placeholder="Catatan singkat (opsional)"
                      onBlur={(e) => {
                        const val = e.target.value.trim();
                        if (val !== (record?.catatan || '')) {
                          handleSetStatus(
                            santri,
                            currentStatus || 'Hadir',
                            val
                          );
                        }
                      }}
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                    />
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 px-5">Santri</th>
                    <th className="py-3 px-4">Jenjang & Kelas</th>
                    <th className="py-3 px-4">Status Kehadiran</th>
                    <th className="py-3 px-5">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {displayedSantri.map((santri) => {
                    const record = absensiMap.get(santri.id);
                    const currentStatus = record?.status;
                    const isUpdating = savingId === santri.id;

                    return (
                      <tr key={santri.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3 px-5">
                          <div className="font-medium text-slate-900">
                            {santri.namaLengkap}
                          </div>
                          <div className="text-xs font-mono tabular-nums text-slate-500">
                            {santri.nis}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-slate-800">
                            {santri.jenjang || 'Madin'} · {santri.kelasMarhalah}
                          </div>
                          <div className="text-xs text-slate-500">{santri.asrama}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                            {(
                              ['Hadir', 'Sakit', 'Izin', 'Alfa'] as StatusAbsensi[]
                            ).map((st) => {
                              const active = currentStatus === st;
                              const activeStyle =
                                st === 'Hadir'
                                  ? 'bg-emerald-700 text-white'
                                  : st === 'Sakit'
                                    ? 'bg-sky-700 text-white'
                                    : st === 'Izin'
                                      ? 'bg-amber-600 text-white'
                                      : 'bg-red-700 text-white';
                              return (
                                <button
                                  key={st}
                                  type="button"
                                  disabled={isUpdating}
                                  onClick={() => handleSetStatus(santri, st)}
                                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                                    active
                                      ? activeStyle
                                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                                  }`}
                                >
                                  {st}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                        <td className="py-3 px-5">
                          <input
                            type="text"
                            defaultValue={record?.catatan || ''}
                            key={`${selectedDate}-${santri.id}-${record?.catatan || ''}`}
                            placeholder="Catatan singkat (opsional)"
                            onBlur={(e) => {
                              const val = e.target.value.trim();
                              if (val !== (record?.catatan || '')) {
                                handleSetStatus(
                                  santri,
                                  currentStatus || 'Hadir',
                                  val
                                );
                              }
                            }}
                            className="w-full min-w-[180px] px-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                          />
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
  );
};

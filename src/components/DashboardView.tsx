import React from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarCheck,
  Database,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import {
  AbsensiSantri,
  ActiveModule,
  DEFAULT_KKM,
  JenjangAkses,
  LaporanAkademik,
  PenggajianPengajar,
  Santri,
} from '../types/pesantren';
import {
  formatBulanIndonesia,
  formatRupiah,
  formatTanggalIndonesia,
  getCurrentMonthISO,
  getTodayISO,
  hitungRataLaporan,
} from '../lib/format';
import { getJenjangLabel } from '../lib/jenjangConfig';

interface DashboardViewProps {
  santriList: Santri[];
  pengajarCount: number;
  absensiList: AbsensiSantri[];
  laporanList: LaporanAkademik[];
  penggajianList: PenggajianPengajar[];
  kkmNilai?: number;
  userJenjangAkses: JenjangAkses;
  userDirosahAkses?: string[];
  isAsatidz?: boolean;
  canAccessPayroll: boolean;
  isAdmin: boolean;
  onNavigate: (module: ActiveModule) => void;
  onQuickAddLaporan: () => void;
  onSeedSample: () => Promise<void>;
  seeding: boolean;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  santriList,
  pengajarCount,
  absensiList,
  laporanList,
  penggajianList,
  kkmNilai = DEFAULT_KKM,
  userJenjangAkses,
  userDirosahAkses = [],
  isAsatidz = false,
  canAccessPayroll,
  isAdmin,
  onNavigate,
  onQuickAddLaporan,
  onSeedSample,
  seeding,
}) => {
  const today = getTodayISO();
  const currentMonth = getCurrentMonthISO();

  const scopedSantri =
    userJenjangAkses === 'Semua'
      ? santriList
      : santriList.filter((s) => (s.jenjang || 'Madin') === userJenjangAkses);

  const scopedAbsensi =
    userJenjangAkses === 'Semua'
      ? absensiList
      : absensiList.filter((a) => (a.jenjang || 'Madin') === userJenjangAkses);

  const scopedLaporan =
    userJenjangAkses === 'Semua'
      ? laporanList
      : laporanList.filter((l) => (l.jenjang || 'Madin') === userJenjangAkses);

  const santriAktif = scopedSantri.filter(
    (s) => s.status !== 'Alumni' && s.status !== 'Dikeluarkan' && !s.daftarMerah
  );
  const daftarMerahCount = scopedSantri.filter(
    (s) => s.status === 'Dikeluarkan' || s.daftarMerah
  ).length;
  const menetapCount = santriAktif.filter(
    (s) => s.status === 'Menetap' || s.status === 'Aktif'
  ).length;
  const kalongCount = santriAktif.filter(
    (s) => s.status === 'Kalong' || s.status === 'Izin Pulang'
  ).length;
  const absensiHariIni = scopedAbsensi.filter((a) => a.tanggal === today);
  const hadirHariIni = absensiHariIni.filter((a) => a.status === 'Hadir').length;
  const persentaseHadir =
    absensiHariIni.length > 0
      ? Math.round((hadirHariIni / absensiHariIni.length) * 100)
      : 0;

  const laporanBulanIni = scopedLaporan.filter((l) =>
    l.tanggalInput.startsWith(currentMonth)
  );

  const gajiBulanIni = penggajianList.filter(
    (g) => g.bulanTahun === currentMonth
  );
  const totalNominalGaji = gajiBulanIni.reduce(
    (sum, item) => sum + (item.totalGaji || 0),
    0
  );
  const gajiDibayarCount = gajiBulanIni.filter(
    (g) => g.statusPembayaran === 'Dibayar'
  ).length;

  const kelasMap = new Map<
    string,
    { jenjang: string; total: number; avgJuz: number; hadirToday: number; recordedToday: number }
  >();

  santriAktif.forEach((s) => {
    const key = `${s.jenjang || 'Madin'} · ${s.kelasMarhalah}`;
    const entry = kelasMap.get(key) || {
      jenjang: s.jenjang || 'Madin',
      total: 0,
      avgJuz: 0,
      hadirToday: 0,
      recordedToday: 0,
    };
    entry.total += 1;
    entry.avgJuz += s.capaianHafalanJuz || 0;
    const absen = absensiHariIni.find((a) => a.santriId === s.id);
    if (absen) {
      entry.recordedToday += 1;
      if (absen.status === 'Hadir') entry.hadirToday += 1;
    }
    kelasMap.set(key, entry);
  });

  const kelasStats = Array.from(kelasMap.entries()).map(([kelas, data]) => ({
    kelas,
    total: data.total,
    avgJuz: data.total > 0 ? (data.avgJuz / data.total).toFixed(1) : '0.0',
    hadirToday: data.hadirToday,
    recordedToday: data.recordedToday,
  }));

  const santriPerhatian = scopedLaporan
    .filter((l) => l.predikat === 'Perlu Bimbingan')
    .slice(0, 4);

  const absensiTidakHadir = absensiHariIni.filter(
    (a) => a.status !== 'Hadir'
  );

  const isDatabaseEmpty =
    santriList.length === 0 && pengajarCount === 0 && isAdmin;

  const avgSkorBulanIni =
    laporanBulanIni.length > 0
      ? Math.round(
          laporanBulanIni.reduce(
            (sum, l) =>
              sum +
              hitungRataLaporan(
                l.nilaiTahfidz,
                l.nilaiDiniyah,
                l.nilaiAkhlak,
                l.aspekTambahan || [],
                l.nilaiSyafaat || 0
              ),
            0
          ) / laporanBulanIni.length
        )
      : 0;

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Page Title & Quick Primary CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            {isAsatidz
              ? `Meja Kerja Asatidz · ${getJenjangLabel(userJenjangAkses)}`
              : `Pantauan Operasional · ${getJenjangLabel(userJenjangAkses)}`}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Ringkasan hari ini, {formatTanggalIndonesia(today)} ·{' '}
            {isAsatidz && userDirosahAkses.length > 0
              ? `Dirosah diampu: ${userDirosahAkses.join(', ')}`
              : `Periode ${formatBulanIndonesia(currentMonth)}`}
          </p>
        </div>
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 sm:gap-3 shrink-0 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => onNavigate('absensi')}
            className="flex-1 sm:flex-initial text-center px-4 py-2.5 sm:py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
          >
            Input Absensi
          </button>
          <button
            type="button"
            onClick={onQuickAddLaporan}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 sm:py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap"
          >
            <BookOpen className="w-4 h-4" />
            {isAsatidz ? 'Input Nilai Dirosah' : 'Catat Laporan Belajar'}
          </button>
        </div>
      </div>

      {/* Empty Workspace Onboarding Banner */}
      {isDatabaseEmpty && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5 max-w-2xl">
            <h2 className="text-base font-semibold text-slate-900">
              Database Pondok Masih Kosong
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {canAccessPayroll
                ? 'Mulai dengan mengisi data induk santri TPQ, Madin, dan Sekolah secara manual, atau muat data contoh untuk langsung meninjau sistem penilaian per jenjang, absensi, dan penggajian.'
                : 'Mulai dengan mengisi data induk santri TPQ, Madin, dan Sekolah secara manual, atau muat data contoh untuk langsung meninjau sistem data santri, absensi, dan penilaian per jenjang.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('santri')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap"
            >
              <Database className="w-4 h-4" />
              Input Santri Manual
            </button>
            <button
              type="button"
              onClick={onSeedSample}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" />
              {seeding ? 'Memuat Data...' : 'Muat Data Contoh'}
            </button>
          </div>
        </div>
      )}

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-1.5 sm:space-y-2">
          <div className="flex items-center justify-between text-slate-500 gap-2">
            <span className="text-xs font-medium truncate">Santri Aktif</span>
            <Users className="w-4 h-4 text-slate-400 shrink-0" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums">
            {santriAktif.length}
          </div>
          <p className="text-[11px] sm:text-xs text-slate-500 tabular-nums truncate">
            {menetapCount} menetap · {kalongCount} kalong
            {daftarMerahCount > 0 ? ` · ${daftarMerahCount} daftar merah` : ''}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-1.5 sm:space-y-2">
          <div className="flex items-center justify-between text-slate-500 gap-2">
            <span className="text-xs font-medium truncate">Kehadiran Hari Ini</span>
            <CalendarCheck className="w-4 h-4 text-slate-400 shrink-0" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums">
            {absensiHariIni.length > 0 ? `${persentaseHadir}%` : '—'}
          </div>
          <p className="text-[11px] sm:text-xs text-slate-500 tabular-nums truncate">
            {hadirHariIni} hadir dari {absensiHariIni.length}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-1.5 sm:space-y-2">
          <div className="flex items-center justify-between text-slate-500 gap-2">
            <span className="text-xs font-medium truncate">Laporan (Bulan Ini)</span>
            <BookOpen className="w-4 h-4 text-slate-400 shrink-0" />
          </div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 tabular-nums">
            {laporanBulanIni.length}
          </div>
          <p className="text-[11px] sm:text-xs text-slate-500 tabular-nums truncate">
            Total {scopedLaporan.length} tersimpan
          </p>
        </div>

        {canAccessPayroll ? (
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-1.5 sm:space-y-2">
            <div className="flex items-center justify-between text-slate-500 gap-2">
              <span className="text-xs font-medium truncate">Penggajian Bulan Ini</span>
              <Wallet className="w-4 h-4 text-slate-400 shrink-0" />
            </div>
            <div className="text-lg sm:text-2xl font-bold text-slate-900 font-mono tabular-nums truncate">
              {formatRupiah(totalNominalGaji)}
            </div>
            <p className="text-[11px] sm:text-xs text-slate-500 tabular-nums truncate">
              {gajiDibayarCount}/{gajiBulanIni.length} slip · {pengajarCount} pengajar
            </p>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-1.5 sm:space-y-2">
            <div className="flex items-center justify-between text-slate-500 gap-2">
              <span className="text-xs font-medium truncate">Rata-rata Nilai</span>
              <BookOpen className="w-4 h-4 text-slate-400 shrink-0" />
            </div>
            <div className="text-xl sm:text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {avgSkorBulanIni > 0 ? avgSkorBulanIni : '—'}
            </div>
            <p className="text-[11px] sm:text-xs text-slate-500 truncate">
              Lingkup {getJenjangLabel(userJenjangAkses)}
            </p>
          </div>
        )}
      </div>

      {/* Main Monitoring Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {isAsatidz
                  ? 'Input Nilai Terbaru Saya'
                  : 'Laporan Pembelajaran Terbaru'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isAsatidz
                  ? 'Rekap nilai dirosah yang telah Anda inputkan'
                  : 'Seluruh input nilai asatidz sesuai sub kategori pendidikan'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('akademik')}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
            >
              {isAsatidz ? 'Buka Meja Nilai' : 'Semua Laporan'}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {scopedLaporan.length === 0 ? (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm text-slate-600">
                Belum ada laporan pembelajaran santri yang dicatat.
              </p>
              <button
                type="button"
                onClick={onQuickAddLaporan}
                className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
              >
                Catat Laporan Pertama
              </button>
            </div>
          ) : (
            <>
              {/* Mobile List */}
              <div className="sm:hidden divide-y divide-slate-100">
                {scopedLaporan.slice(0, 6).map((lap) => {
                  const avg = hitungRataLaporan(
                    lap.nilaiTahfidz,
                    lap.nilaiDiniyah,
                    lap.nilaiAkhlak,
                    lap.aspekTambahan || [],
                    lap.nilaiSyafaat || 0
                  );
                  const isBelowKkm = avg < kkmNilai;
                  const predikatClass =
                    lap.predikat === 'Mumtaz' || lap.predikat === 'Jayyid Jiddan'
                      ? 'text-emerald-700'
                      : lap.predikat === 'Perlu Bimbingan'
                        ? 'text-red-700'
                        : 'text-amber-700';

                  return (
                    <div key={lap.id} className="p-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-semibold text-sm text-slate-900 truncate">
                          {lap.santriNama}
                        </span>
                        <span
                          className={`font-mono tabular-nums text-sm font-bold shrink-0 ${
                            isBelowKkm ? 'text-red-700' : 'text-slate-900'
                          }`}
                        >
                          {avg}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span className="truncate">
                          {lap.jenjang || 'Madin'} · {lap.kitabMateri}
                        </span>
                        <span className={`font-semibold shrink-0 ${predikatClass}`}>
                          {lap.predikat}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 truncate">
                        {lap.hafalanSuratTerakhir} · {lap.periode}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                      <th className="py-2.5 px-5">Santri & Jenjang</th>
                      <th className="py-2.5 px-4">Capaian & Materi</th>
                      <th className="py-2.5 px-4 text-right">Rata-rata</th>
                      <th className="py-2.5 px-5 text-right">Predikat</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {scopedLaporan.slice(0, 6).map((lap) => {
                      const avg = hitungRataLaporan(
                        lap.nilaiTahfidz,
                        lap.nilaiDiniyah,
                        lap.nilaiAkhlak,
                        lap.aspekTambahan || [],
                        lap.nilaiSyafaat || 0
                      );
                      const isBelowKkm = avg < kkmNilai;
                      const predikatClass =
                        lap.predikat === 'Mumtaz' || lap.predikat === 'Jayyid Jiddan'
                          ? 'text-emerald-700'
                          : lap.predikat === 'Perlu Bimbingan'
                            ? 'text-red-700'
                            : 'text-amber-700';

                      return (
                        <tr
                          key={lap.id}
                          className="hover:bg-slate-50/80 transition-colors"
                        >
                          <td className="py-3 px-5">
                            <div className="font-medium text-slate-900">
                              {lap.santriNama}
                            </div>
                            <div className="text-xs text-slate-500">
                              {lap.jenjang || 'Madin'} · {lap.kelasMarhalah} · {lap.periode}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="text-slate-800 truncate max-w-[200px]">
                              {lap.hafalanSuratTerakhir}
                            </div>
                            <div className="text-xs text-slate-500 truncate max-w-[200px]">
                              {lap.kitabMateri}
                            </div>
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${
                              isBelowKkm ? 'text-red-700' : 'text-slate-900'
                            }`}
                          >
                            {avg}
                          </td>
                          <td className={`py-3 px-5 text-right text-xs font-semibold ${predikatClass}`}>
                            {lap.predikat}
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

        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Pemantauan per Kelas & Jenjang
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Presensi hari ini & rata-rata capaian hafalan
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('santri')}
                className="text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
              >
                Lihat Santri
              </button>
            </div>

            {kelasStats.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">
                Belum ada data kelas santri.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {kelasStats.map((k) => {
                  const pct =
                    k.recordedToday > 0
                      ? Math.round((k.hadirToday / k.recordedToday) * 100)
                      : 0;
                  return (
                    <div key={k.kelas} className="px-5 py-3.5 space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-slate-900">
                          {k.kelas}
                        </span>
                        <span className="text-xs text-slate-500 tabular-nums">
                          {k.total} santri · Rata-rata {k.avgJuz} Juz
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-teal-700 rounded-full transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-xs font-mono tabular-nums text-slate-600 w-20 text-right">
                          {k.recordedToday > 0
                            ? `${k.hadirToday}/${k.recordedToday} hadir`
                            : 'Belum absen'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Catatan Perhatian Staf
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Ketidakhadiran hari ini & santri perlu bimbingan akademik
              </p>
            </div>

            {absensiTidakHadir.length === 0 && santriPerhatian.length === 0 ? (
              <div className="p-6 text-sm text-slate-500">
                Tidak ada santri dengan status sakit/izin/alfa atau bimbingan khusus saat ini.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {absensiTidakHadir.map((a) => (
                  <div
                    key={a.id}
                    className="px-5 py-3 flex items-start justify-between gap-4"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900">
                        {a.santriNama}
                      </p>
                      <p className="text-xs text-slate-500">
                        {a.jenjang || 'Madin'} · {a.kelasMarhalah} · {a.catatan || 'Tanpa keterangan'}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                        a.status === 'Alfa'
                          ? 'text-red-700'
                          : a.status === 'Sakit'
                            ? 'text-sky-700'
                            : 'text-amber-700'
                      }`}
                    >
                      Absensi: {a.status}
                    </span>
                  </div>
                ))}

                {santriPerhatian.map((l) => (
                  <div
                    key={l.id}
                    className="px-5 py-3 flex items-start justify-between gap-4"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900">
                        {l.santriNama}
                      </p>
                      <p className="text-xs text-slate-500 line-clamp-1">
                        {l.jenjang || 'Madin'} · {l.kelasMarhalah} · {l.catatanPerkembangan}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-red-700 whitespace-nowrap shrink-0">
                      Perlu Bimbingan
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

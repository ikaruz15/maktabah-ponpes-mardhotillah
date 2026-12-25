import React, { useMemo } from 'react';
import { CalendarCheck, Clock, Construction, Users } from 'lucide-react';
import { getTodayISO, formatTanggalIndonesia } from '../lib/format';
import { getJenjangLabel } from '../lib/jenjangConfig';
import { DirektoriPengajar, JenjangAkses } from '../types/pesantren';

interface AbsensiGuruViewProps {
  direktoriPengajarList: DirektoriPengajar[];
  userJenjangAkses: JenjangAkses;
}

export const AbsensiGuruView: React.FC<AbsensiGuruViewProps> = ({
  direktoriPengajarList,
  userJenjangAkses,
}) => {
  const today = getTodayISO();

  const scopedPengajar = useMemo(() => {
    return direktoriPengajarList.filter((p) => {
      if (userJenjangAkses === 'Semua') return true;
      return p.jenjang === 'Semua' || p.jenjang === userJenjangAkses;
    });
  }, [direktoriPengajarList, userJenjangAkses]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              Absensi Guru & Asatidz
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-md">
              <Construction className="w-3.5 h-3.5" />
              Masih Tahap Pengembangan
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Modul presensi kehadiran pengajar lintas jenjang ({getJenjangLabel(userJenjangAkses)}) · {formatTanggalIndonesia(today)}
          </p>
        </div>
      </div>

      {/* Development Notice Banner */}
      <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start gap-3.5">
        <div className="w-9 h-9 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
          <Construction className="w-5 h-5" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-sm font-semibold text-amber-950">
            Fitur Absensi Guru Masih Dalam Tahap Pengembangan
          </h2>
          <p className="text-xs sm:text-sm text-amber-900/90 leading-relaxed">
            Menu dan kerangka modul Absensi Guru sudah disiapkan untuk tahap pengembangan berikutnya. Pencatatan check-in sesi mengajar, izin atau pengajar pengganti (badal), serta rekap kehadiran bulanan belum diaktifkan untuk penyimpanan data.
          </p>
        </div>
      </div>

      {/* Planned Scope Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Pengajar Terdaftar</span>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-xl font-bold text-slate-900 tabular-nums">
            {scopedPengajar.length}
          </div>
          <p className="text-xs text-slate-500">
            Data direktori aktif siap dihubungkan
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Presensi Sesi Mengajar</span>
            <CalendarCheck className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-sm font-semibold text-amber-800">
            Tahap Pengembangan
          </div>
          <p className="text-xs text-slate-500">
            Pencatatan hadir, izin, sakit, dan badal per jadwal TPQ/Madin/Sekolah
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium">Rekap Bulanan</span>
            <Clock className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-sm font-semibold text-amber-800">
            Tahap Pengembangan
          </div>
          <p className="text-xs text-slate-500">
            Ringkasan jumlah sesi hadir pengajar tiap bulan
          </p>
        </div>
      </div>

      {/* Preview Roster */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 sm:px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Pratinjau Daftar Guru & Asatidz
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Daftar pengajar yang akan tercakup saat modul Absensi Guru diaktifkan
            </p>
          </div>
          <span className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-md shrink-0">
            Tahap Pengembangan
          </span>
        </div>

        {scopedPengajar.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Belum ada data pengajar terdaftar di direktori.
          </div>
        ) : (
          <>
            <div className="md:hidden divide-y divide-slate-100">
              {scopedPengajar.map((p) => (
                <div key={p.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-slate-900 truncate">
                      {p.nama}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {p.jenjang} · {p.jabatan} · {p.bidangAjar}
                    </p>
                  </div>
                  <span className="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2 py-1 rounded shrink-0">
                    Segera
                  </span>
                </div>
              ))}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 px-5">NIP</th>
                    <th className="py-3 px-4">Nama Guru / Asatidz</th>
                    <th className="py-3 px-4">Jenjang</th>
                    <th className="py-3 px-4">Jabatan & Bidang</th>
                    <th className="py-3 px-5 text-right">Status Modul</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {scopedPengajar.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-5 font-mono tabular-nums text-xs text-slate-500">
                        {p.nip}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900">
                        {p.nama}
                      </td>
                      <td className="py-3 px-4 text-slate-700">{p.jenjang}</td>
                      <td className="py-3 px-4">
                        <div className="text-slate-800">{p.jabatan}</div>
                        <div className="text-xs text-slate-500">{p.bidangAjar}</div>
                      </td>
                      <td className="py-3 px-5 text-right">
                        <span className="inline-block text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-md">
                          Masih Tahap Pengembangan
                        </span>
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
  );
};

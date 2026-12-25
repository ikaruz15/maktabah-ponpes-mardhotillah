import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CalendarCheck,
  Construction,
  FileText,
  Users,
} from 'lucide-react';
import { buildPreviewBundle } from '../lib/previewData';
import { formatTanggalIndonesia, hitungRataLaporan } from '../lib/format';
import { RaportPrintView } from './RaportPrintView';

interface PreviewDemoViewProps {
  onBackToLogin: () => void;
}

type DemoTab = 'raport' | 'santri' | 'nilai' | 'absensi';

export const PreviewDemoView: React.FC<PreviewDemoViewProps> = ({ onBackToLogin }) => {
  const bundle = useMemo(() => buildPreviewBundle(), []);
  const [activeTab, setActiveTab] = useState<DemoTab>('raport');

  return (
    <div className="space-y-5">
      {/* Persistent clear simulation banner */}
      <div className="print:hidden bg-amber-50 border border-amber-300 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <Construction className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="text-sm font-bold text-amber-950">
              MODE PREVIEW / DATA SIMULASI
            </p>
            <p className="text-xs text-amber-900 leading-relaxed">
              Seluruh data santri, nilai, absensi, dan contoh Raport PDF di halaman ini bersifat lokal/read-only (tidak terhubung ke database live pondok dan tidak membuka akses PII asli).
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onBackToLogin}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-amber-950 bg-white border border-amber-300 hover:bg-amber-100/60 rounded-lg shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Kembali ke Login
        </button>
      </div>

      {/* Tab Switcher */}
      <div className="print:hidden flex flex-wrap items-center gap-1.5 p-1 bg-slate-200/70 rounded-xl w-fit">
        {(
          [
            { id: 'raport', label: 'Contoh Raport PDF (A4/F4)', icon: FileText },
            { id: 'santri', label: `Santri (${bundle.santri.length})`, icon: Users },
            { id: 'nilai', label: `Nilai (${bundle.laporan.length})`, icon: BookOpen },
            { id: 'absensi', label: `Absensi (${bundle.absensi.length})`, icon: CalendarCheck },
          ] as Array<{ id: DemoTab; label: string; icon: React.ComponentType<{ className?: string }> }>
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors ${
                active
                  ? 'bg-white text-teal-800 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'raport' && (
        <RaportPrintView
          santriList={bundle.santri}
          laporanList={bundle.laporan}
          absensiList={bundle.absensi}
          identitas={bundle.identitas}
          akademikConfig={bundle.akademikConfig}
          isPreview={true}
          previewBannerText="Ini adalah contoh Raport PDF A4/F4 dengan teks Arab/Pegon (RTL), highlight KKM, dan rekap absensi simulasi."
        />
      )}

      {activeTab === 'santri' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">
              Data Santri Simulasi
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-600 text-xs">
                <tr>
                  <th className="px-4 py-3 text-left">NISN</th>
                  <th className="px-4 py-3 text-left">Nama Santri</th>
                  <th className="px-4 py-3 text-left">Jenjang / Kelas</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-right">Capaian Juz</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bundle.santri.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700">{s.nis}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{s.namaLengkap}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {s.jenjang} · {s.kelasMarhalah}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span className="px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200 font-medium">
                        {s.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                      {s.capaianHafalanJuz} / {s.targetHafalanJuz}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'nilai' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">
              Contoh Rekap Nilai & Status Penguncian (KKM {bundle.akademikConfig.kkmNilai})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-600 text-xs">
                <tr>
                  <th className="px-4 py-3 text-left">Santri</th>
                  <th className="px-4 py-3 text-left">Kitab / Dirosah</th>
                  <th className="px-4 py-3 text-center">Akhir</th>
                  <th className="px-4 py-3 text-center">Predikat</th>
                  <th className="px-4 py-3 text-center">Status Verifikasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bundle.laporan.map((lap) => {
                  const score = hitungRataLaporan(
                    lap.nilaiTahfidz,
                    lap.nilaiDiniyah,
                    lap.nilaiAkhlak,
                    lap.aspekTambahan,
                    lap.nilaiSyafaat || 0
                  );
                  const below = score < bundle.akademikConfig.kkmNilai;
                  return (
                    <tr key={lap.id}>
                      <td className="px-4 py-3 font-medium text-slate-900">{lap.santriNama}</td>
                      <td className="px-4 py-3 text-slate-700">{lap.kitabMateri}</td>
                      <td
                        className={`px-4 py-3 text-center tabular-nums font-bold ${
                          below ? 'text-red-700' : 'text-slate-900'
                        }`}
                      >
                        {score}
                      </td>
                      <td className="px-4 py-3 text-center text-xs text-slate-700">{lap.predikat}</td>
                      <td className="px-4 py-3 text-center text-xs">
                        <span
                          className={`px-2 py-0.5 rounded border font-medium ${
                            lap.statusVerifikasi === 'Dikunci'
                              ? 'bg-teal-50 text-teal-800 border-teal-200'
                              : lap.statusVerifikasi === 'Diajukan'
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-slate-100 text-slate-700 border-slate-200'
                          }`}
                        >
                          {lap.statusVerifikasi || 'Draf'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'absensi' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">
              Data Absensi Simulasi
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-600 text-xs">
                <tr>
                  <th className="px-4 py-3 text-left">Tanggal</th>
                  <th className="px-4 py-3 text-left">Santri</th>
                  <th className="px-4 py-3 text-left">Sesi</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-left">Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bundle.absensi.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-3 text-xs text-slate-600">{formatTanggalIndonesia(a.tanggal)}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{a.santriNama}</td>
                    <td className="px-4 py-3 text-slate-600">{a.sesi}</td>
                    <td className="px-4 py-3 text-center text-xs font-semibold text-slate-800">
                      {a.status}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{a.catatan || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

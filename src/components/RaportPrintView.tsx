import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Construction,
  FileText,
  Image as ImageIcon,
  Layers,
  Lock,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import { resolveLogoUrl } from '../lib/branding';
import {
  containsArabicText,
  formatTanggalIndonesia,
  getPredikatArab,
  getTodayISO,
  hitungPredikat,
  hitungRataLaporan,
} from '../lib/format';
import { JENJANG_RUBRICS } from '../lib/jenjangConfig';
import {
  normalizeRaportTemplate,
  RAPORT_ACCENTS,
  RAPORT_PRESETS,
  resolvePredikatDisplay,
} from '../lib/raportTemplates';
import {
  AbsensiSantri,
  DEFAULT_FAVICON_URL,
  DEFAULT_KKM,
  DEFAULT_NAMA_PONDOK,
  DEFAULT_SEMESTER,
  DEFAULT_TAHUN_AJARAN,
  IdentitasPondok,
  JenjangPendidikan,
  LaporanAkademik,
  PengaturanAkademikConfig,
  RaportAccentColor,
  RaportBlockId,
  RaportPresetId,
  Santri,
} from '../types/pesantren';

type PaperSize = 'A4' | 'F4';

interface RaportPrintViewProps {
  santriList: Santri[];
  laporanList: LaporanAkademik[];
  absensiList: AbsensiSantri[];
  identitas: IdentitasPondok;
  akademikConfig?: PengaturanAkademikConfig;
  initialSantriId?: string | null;
  isPreview?: boolean;
  previewBannerText?: string;
  waliKelasName?: string;
  onClose?: () => void;
}

const SafeImg: React.FC<{
  src?: string;
  alt: string;
  className?: string;
  style?: React.CSSProperties;
  fallback?: React.ReactNode;
}> = ({ src, alt, className, style, fallback = null }) => {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const cleanSrc = (src || '').trim();
  if (!cleanSrc || failedSrc === cleanSrc) return <>{fallback}</>;
  return (
    <img
      src={cleanSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(cleanSrc)}
      className={className}
      style={style}
    />
  );
};

export const RaportPrintView: React.FC<RaportPrintViewProps> = ({
  santriList,
  laporanList,
  absensiList,
  identitas,
  akademikConfig,
  initialSantriId = null,
  isPreview = false,
  previewBannerText,
  waliKelasName = '',
  onClose,
}) => {
  const kkmNilai = akademikConfig?.kkmNilai ?? DEFAULT_KKM;
  const tahunAjaran = akademikConfig?.tahunAjaranAktif || DEFAULT_TAHUN_AJARAN;
  const semester = akademikConfig?.semesterAktif || DEFAULT_SEMESTER;
  const tanggalRaport = akademikConfig?.tanggalRaport || getTodayISO();

  const savedTemplate = useMemo(
    () => normalizeRaportTemplate(identitas.raportTemplate),
    [identitas.raportTemplate]
  );

  // Quick local preview overrides (never mutate Firestore)
  const [presetOverride, setPresetOverride] = useState<RaportPresetId | null>(null);
  const [accentOverride, setAccentOverride] = useState<RaportAccentColor | null>(null);
  const [splitTwoPages, setSplitTwoPages] = useState<boolean>(false);

  const template = useMemo(
    () => ({
      ...savedTemplate,
      preset: presetOverride || savedTemplate.preset,
      accentColor: accentOverride || savedTemplate.accentColor,
    }),
    [savedTemplate, presetOverride, accentOverride]
  );

  const accent = RAPORT_ACCENTS[template.accentColor];
  const isKlasik = template.preset === 'klasik';
  const isRingkas = template.preset === 'ringkas';
  const labels = template.labels;

  const selectableSantri = useMemo(
    () => santriList.filter((s) => s.status !== 'Dikeluarkan' && !s.daftarMerah),
    [santriList]
  );

  const [selectedSantriId, setSelectedSantriId] = useState<string>(
    initialSantriId || selectableSantri[0]?.id || ''
  );
  const [paperSize, setPaperSize] = useState<PaperSize>('A4');
  const [showCoverPage, setShowCoverPage] = useState<boolean>(false);
  const [jenjangFilter, setJenjangFilter] = useState<'Semua' | JenjangPendidikan>('Semua');

  const activeSantri = useMemo(() => {
    return (
      selectableSantri.find((s) => s.id === selectedSantriId) ||
      selectableSantri[0] ||
      null
    );
  }, [selectableSantri, selectedSantriId]);

  const santriReports = useMemo(() => {
    if (!activeSantri) return [];
    return laporanList
      .filter((lap) => {
        if (lap.santriId !== activeSantri.id) return false;
        if (jenjangFilter !== 'Semua' && (lap.jenjang || 'Madin') !== jenjangFilter) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.tanggalInput.localeCompare(a.tanggalInput));
  }, [activeSantri, laporanList, jenjangFilter]);

  const groupedByJenjang = useMemo(() => {
    const groups = new Map<JenjangPendidikan, LaporanAkademik[]>();
    santriReports.forEach((lap) => {
      const j = (lap.jenjang || 'Madin') as JenjangPendidikan;
      const list = groups.get(j) || [];
      list.push(lap);
      groups.set(j, list);
    });
    return Array.from(groups.entries());
  }, [santriReports]);

  const absensiSummary = useMemo(() => {
    const counts = { Hadir: 0, Sakit: 0, Izin: 0, Alfa: 0, total: 0 };
    if (!activeSantri) return counts;
    absensiList
      .filter((a) => a.santriId === activeSantri.id)
      .forEach((a) => {
        counts.total += 1;
        if (a.status in counts) {
          counts[a.status] += 1;
        }
      });
    return counts;
  }, [activeSantri, absensiList]);

  const overallAverage = useMemo(() => {
    if (santriReports.length === 0) return 0;
    const sum = santriReports.reduce(
      (acc, lap) =>
        acc +
        hitungRataLaporan(
          lap.nilaiTahfidz,
          lap.nilaiDiniyah,
          lap.nilaiAkhlak,
          lap.aspekTambahan,
          template.showSyafaat ? lap.nilaiSyafaat || 0 : 0
        ),
      0
    );
    return Math.round(sum / santriReports.length);
  }, [santriReports, template.showSyafaat]);

  const overallPredikat = useMemo(
    () => hitungPredikat(overallAverage, overallAverage, overallAverage, [], 0),
    [overallAverage]
  );

  const catatanWaliList = useMemo(() => {
    const notes = santriReports
      .map((l) => (l.catatanWaliKelas || '').trim())
      .filter(Boolean);
    if (notes.length > 0) return notes;
    return santriReports
      .map((l) => (l.catatanPerkembangan || '').trim())
      .filter(Boolean)
      .slice(0, 2);
  }, [santriReports]);

  const logoSrc = resolveLogoUrl(identitas);
  const lockedCount = santriReports.filter(
    (r) => r.isLocked || r.statusVerifikasi === 'Dikunci'
  ).length;

  const hasBg1 = template.customBgEnabled && Boolean((identitas.bgHalaman1Url || '').trim());
  const hasBg2 = template.customBgEnabled && Boolean((identitas.bgHalaman2Url || '').trim());
  const bgOpacityFactor = (template.bgOpacity ?? 100) / 100;
  const pageSizeCss = paperSize === 'F4' ? '215mm 330mm' : 'A4 portrait';
  const printMarginCss = template.customBgEnabled ? '0mm' : '10mm';

  const pageCss = `@media print {
    @page { size: ${pageSizeCss}; margin: ${printMarginCss}; }
    .raport-page-break { break-before: page; page-break-before: always; }
  }`;

  const sheetPaddingStyle: React.CSSProperties = {
    paddingTop: `${template.marginMm.topMm}mm`,
    paddingRight: `${template.marginMm.rightMm}mm`,
    paddingBottom: `${template.marginMm.bottomMm}mm`,
    paddingLeft: `${template.marginMm.leftMm}mm`,
  };

  const renderKop = () => {
    const useBanner =
      template.kopMode === 'banner' && Boolean((identitas.bannerKopUrl || '').trim());

    const logoTextKop = (
      <div
        className={`flex items-center ${isRingkas ? 'gap-3' : 'gap-4'} ${
          isKlasik ? `border ${accent.borderSoft} ${accent.bgSoft} p-3 rounded` : ''
        }`}
      >
        <SafeImg
          src={logoSrc || DEFAULT_FAVICON_URL}
          alt={identitas.namaPondok}
          className={`${isRingkas ? 'w-12 h-12' : 'w-16 h-16'} object-contain shrink-0`}
        />
        <div className="flex-1 text-center pr-0 sm:pr-10">
          {template.showBasmalah && (
            <p className={`font-arabic ${isRingkas ? 'text-base' : 'text-lg'} text-slate-800 leading-relaxed`}>
              بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ
            </p>
          )}
          <h1
            className={`${
              isRingkas ? 'text-base sm:text-lg' : 'text-lg sm:text-xl'
            } font-bold uppercase tracking-wide text-slate-900`}
          >
            {identitas.namaPondok || DEFAULT_NAMA_PONDOK}
          </h1>
          <p className={`${isRingkas ? 'text-[11px]' : 'text-xs'} font-medium ${accent.textPrimary} mt-0.5`}>
            {labels.judulRaport}
          </p>
          {identitas.alamatPondok && (
            <p className={`${isRingkas ? 'text-[10px]' : 'text-[11px]'} text-slate-600 mt-0.5`}>
              {identitas.alamatPondok}
            </p>
          )}
        </div>
      </div>
    );

    return (
      <header
        className={`relative z-10 raport-avoid-break ${
          isKlasik
            ? `border-b-4 border-double ${accent.borderStrong} pb-3`
            : isRingkas
              ? `border-b ${accent.borderStrong} pb-2`
              : `border-b-2 ${accent.borderStrong} pb-4`
        }`}
      >
        {useBanner ? (
          <SafeImg
            src={identitas.bannerKopUrl}
            alt={`Kop ${identitas.namaPondok}`}
            className={`w-full ${isRingkas ? 'max-h-24' : 'max-h-36'} object-contain mx-auto`}
            fallback={logoTextKop}
          />
        ) : (
          logoTextKop
        )}
      </header>
    );
  };

  const renderBlock = (blockId: RaportBlockId) => {
    if (!activeSantri) return null;

    if (blockId === 'identitas') {
      return (
        <section
          key="identitas"
          className={`relative z-10 raport-avoid-break grid grid-cols-1 sm:grid-cols-2 ${
            isRingkas ? 'gap-x-6 gap-y-1 text-[11px] p-2.5' : 'gap-x-8 gap-y-1.5 text-xs sm:text-sm p-3.5'
          } ${isKlasik ? `border ${accent.borderSoft} bg-white/85 rounded` : 'bg-slate-50/80 border border-slate-200 rounded-lg'}`}
        >
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Nama Santri</span>
            <span className="font-semibold text-slate-900 text-right">{activeSantri.namaLengkap}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Tahun Ajaran / Semester</span>
            <span className="font-semibold text-slate-900 text-right">
              {tahunAjaran} · {semester}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">NISN Pondok</span>
            <span className="font-mono font-semibold text-slate-900 text-right">{activeSantri.nis}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Jenjang / Kelas</span>
            <span className="font-semibold text-slate-900 text-right">
              {activeSantri.jenjang} · {activeSantri.kelasMarhalah}
            </span>
          </div>
          {template.showAsrama && (
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Asrama / Status</span>
              <span className="font-medium text-slate-800 text-right">
                {activeSantri.asrama} ({activeSantri.status})
              </span>
            </div>
          )}
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Capaian Hafalan / KKM</span>
            <span className="font-medium text-slate-800 text-right tabular-nums">
              {activeSantri.capaianHafalanJuz} / {activeSantri.targetHafalanJuz} Juz · KKM {kkmNilai}
            </span>
          </div>
        </section>
      );
    }

    if (blockId === 'nilai') {
      return (
        <section key="nilai" className={`relative z-10 ${isRingkas ? 'space-y-3' : 'space-y-4'}`}>
          <div className="flex items-center justify-between gap-2">
            <h2
              className={`${
                isRingkas ? 'text-xs' : 'text-sm'
              } font-bold uppercase tracking-wider text-slate-800 inline-flex items-center gap-1.5`}
            >
              <FileText className={`w-4 h-4 ${accent.textMuted}`} />
              {labels.judulNilai}
            </h2>
            {lockedCount > 0 && (
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-medium ${accent.badgeText} ${accent.badgeBg} border ${accent.badgeBorder} px-2 py-0.5 rounded`}
              >
                <Lock className="w-3 h-3" />
                {lockedCount}/{santriReports.length} Terverifikasi
              </span>
            )}
          </div>

          {groupedByJenjang.length === 0 ? (
            <div className="border border-dashed border-slate-300 rounded-lg p-6 text-center text-xs text-slate-500 bg-white/80">
              Belum ada catatan penilaian untuk santri pada filter jenjang ini.
            </div>
          ) : (
            groupedByJenjang.map(([jenjangKey, reports]) => {
              const rubric = JENJANG_RUBRICS[jenjangKey];
              const cellPad = isRingkas ? 'px-1.5 py-1' : 'px-2.5 py-2';
              const numPad = isRingkas ? 'px-1.5 py-1' : 'px-2 py-2';
              return (
                <div key={jenjangKey} className="raport-avoid-break space-y-1.5">
                  <h3 className={`text-xs font-bold ${accent.textPrimary} uppercase tracking-wide`}>
                    Kelompok {rubric?.label || jenjangKey}
                  </h3>
                  <div
                    className={`overflow-x-auto border ${
                      isKlasik ? accent.borderStrong : 'border-slate-300'
                    } ${isKlasik ? 'rounded' : 'rounded-lg'} bg-white/90`}
                  >
                    <table className={`w-full ${isRingkas ? 'text-[11px]' : 'text-xs'} border-collapse`}>
                      <thead className={`${accent.tableHeaderBg} text-slate-900`}>
                        <tr>
                          <th className={`border-b border-r border-slate-300 ${cellPad} text-center w-8`}>
                            No
                          </th>
                          <th className={`border-b border-r border-slate-300 ${cellPad} text-left`}>
                            {labels.kolomKitab}
                          </th>
                          <th className={`border-b border-r border-slate-300 ${numPad} text-center`}>
                            {rubric?.nilai1Label || 'Tahfidz'}
                          </th>
                          <th className={`border-b border-r border-slate-300 ${numPad} text-center`}>
                            {rubric?.nilai2Label || 'Diniyah'}
                          </th>
                          <th className={`border-b border-r border-slate-300 ${numPad} text-center`}>
                            {rubric?.nilai3Label || 'Akhlak'}
                          </th>
                          {template.showSyafaat && (
                            <th className={`border-b border-r border-slate-300 ${numPad} text-center`}>
                              {labels.kolomSyafaat}
                            </th>
                          )}
                          <th className={`border-b border-r border-slate-300 ${numPad} text-center`}>
                            {labels.kolomAkhir}
                          </th>
                          <th className={`border-b border-slate-300 ${cellPad} text-center`}>
                            {labels.kolomPredikat}
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {reports.map((lap, idx) => {
                          const finalScore = hitungRataLaporan(
                            lap.nilaiTahfidz,
                            lap.nilaiDiniyah,
                            lap.nilaiAkhlak,
                            lap.aspekTambahan,
                            template.showSyafaat ? lap.nilaiSyafaat || 0 : 0
                          );
                          const isBelow = (n: number) => n < kkmNilai;
                          return (
                            <tr key={lap.id} className="align-top">
                              <td className={`border-r border-slate-200 ${cellPad} text-center tabular-nums text-slate-600`}>
                                {idx + 1}
                              </td>
                              <td className={`border-r border-slate-200 ${cellPad} space-y-0.5`}>
                                <p
                                  className={`font-semibold text-slate-900 ${
                                    containsArabicText(lap.kitabMateri)
                                      ? `font-arabic text-right ${isRingkas ? 'text-xs' : 'text-sm'}`
                                      : ''
                                  }`}
                                >
                                  {lap.kitabMateri}
                                </p>
                                {!isRingkas && (
                                  <p
                                    className={`text-[11px] text-slate-600 ${
                                      containsArabicText(lap.hafalanSuratTerakhir)
                                        ? 'font-arabic text-right text-xs'
                                        : ''
                                    }`}
                                  >
                                    {lap.hafalanSuratTerakhir}
                                  </p>
                                )}
                                {lap.aspekTambahan && lap.aspekTambahan.length > 0 && (
                                  <div className="pt-0.5 flex flex-wrap gap-1">
                                    {lap.aspekTambahan.map((asp, i) => (
                                      <span
                                        key={`${asp.nama}-${i}`}
                                        className={`text-[10px] px-1.5 py-0.5 rounded border ${
                                          isBelow(asp.nilai)
                                            ? 'border-red-200 bg-red-50 text-red-700 font-semibold'
                                            : 'border-slate-200 bg-slate-50 text-slate-700'
                                        }`}
                                      >
                                        <span className={containsArabicText(asp.nama) ? 'font-arabic' : ''}>
                                          {asp.nama}
                                        </span>
                                        : {asp.nilai}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </td>
                              <td
                                className={`border-r border-slate-200 ${numPad} text-center tabular-nums font-medium ${
                                  isBelow(lap.nilaiTahfidz)
                                    ? 'text-red-700 font-bold bg-red-50/60'
                                    : 'text-slate-900'
                                }`}
                              >
                                {lap.nilaiTahfidz}
                              </td>
                              <td
                                className={`border-r border-slate-200 ${numPad} text-center tabular-nums font-medium ${
                                  isBelow(lap.nilaiDiniyah)
                                    ? 'text-red-700 font-bold bg-red-50/60'
                                    : 'text-slate-900'
                                }`}
                              >
                                {lap.nilaiDiniyah}
                              </td>
                              <td
                                className={`border-r border-slate-200 ${numPad} text-center tabular-nums font-medium ${
                                  isBelow(lap.nilaiAkhlak)
                                    ? 'text-red-700 font-bold bg-red-50/60'
                                    : 'text-slate-900'
                                }`}
                              >
                                {lap.nilaiAkhlak}
                              </td>
                              {template.showSyafaat && (
                                <td className={`border-r border-slate-200 ${numPad} text-center tabular-nums ${accent.textPrimary}`}>
                                  {lap.nilaiSyafaat && lap.nilaiSyafaat > 0 ? `+${lap.nilaiSyafaat}` : '—'}
                                </td>
                              )}
                              <td
                                className={`border-r border-slate-200 ${numPad} text-center tabular-nums font-bold ${
                                  isBelow(finalScore) ? 'text-red-700 bg-red-50/60' : 'text-slate-900'
                                }`}
                              >
                                {finalScore}
                              </td>
                              <td className={`${cellPad} text-center`}>
                                <p className="font-semibold text-slate-900 leading-tight">
                                  {resolvePredikatDisplay(lap.predikat, labels)}
                                </p>
                                <p className={`font-arabic ${isRingkas ? 'text-[11px]' : 'text-xs'} text-slate-700`}>
                                  {getPredikatArab(lap.predikat)}
                                </p>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })
          )}
        </section>
      );
    }

    if (blockId === 'ringkasan') {
      return (
        <section
          key="ringkasan"
          className={`relative z-10 raport-avoid-break grid grid-cols-1 sm:grid-cols-2 ${
            isRingkas ? 'gap-2.5' : 'gap-4'
          }`}
        >
          <div
            className={`border ${isKlasik ? accent.borderSoft : 'border-slate-300'} ${
              isKlasik ? 'rounded' : 'rounded-lg'
            } ${isRingkas ? 'p-2.5 space-y-1.5' : 'p-3.5 space-y-2'} bg-white/90`}
          >
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-800">
              Ringkasan Nilai Akhir
            </h3>
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600 text-xs">Rata-rata Keseluruhan</span>
              <span
                className={`${isRingkas ? 'text-base' : 'text-lg'} font-bold tabular-nums ${
                  overallAverage < kkmNilai ? 'text-red-700' : accent.textPrimary
                }`}
              >
                {overallAverage}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs border-t border-slate-200 pt-1.5">
              <span className="text-slate-600">Predikat Umum</span>
              <span className="text-right">
                <strong className="text-slate-900">
                  {resolvePredikatDisplay(overallPredikat, labels)}
                </strong>{' '}
                <span className={`font-arabic text-sm ${accent.textPrimary} ml-1`}>
                  {getPredikatArab(overallPredikat)}
                </span>
              </span>
            </div>
            <p className="text-[10px] text-slate-500">
              Nilai di bawah KKM ({kkmNilai}) ditandai warna merah sebagai catatan pembinaan.
            </p>
          </div>

          <div
            className={`border ${isKlasik ? accent.borderSoft : 'border-slate-300'} ${
              isKlasik ? 'rounded' : 'rounded-lg'
            } ${isRingkas ? 'p-2.5 space-y-1.5' : 'p-3.5 space-y-2'} bg-white/90`}
          >
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-800">
              Rekapitulasi Kehadiran (Absensi)
            </h3>
            <div className="grid grid-cols-4 gap-1.5 text-center">
              <div className="bg-emerald-50 border border-emerald-200 rounded py-1">
                <p className="text-[10px] text-emerald-800 font-medium">Hadir</p>
                <p className="text-sm font-bold text-emerald-900 tabular-nums">{absensiSummary.Hadir}</p>
              </div>
              <div className="bg-sky-50 border border-sky-200 rounded py-1">
                <p className="text-[10px] text-sky-800 font-medium">Sakit</p>
                <p className="text-sm font-bold text-sky-900 tabular-nums">{absensiSummary.Sakit}</p>
              </div>
              <div className="bg-amber-50 border border-amber-200 rounded py-1">
                <p className="text-[10px] text-amber-800 font-medium">Izin</p>
                <p className="text-sm font-bold text-amber-900 tabular-nums">{absensiSummary.Izin}</p>
              </div>
              <div className="bg-red-50 border border-red-200 rounded py-1">
                <p className="text-[10px] text-red-800 font-medium">Alfa</p>
                <p className="text-sm font-bold text-red-900 tabular-nums">{absensiSummary.Alfa}</p>
              </div>
            </div>
            <p className="text-[10px] text-slate-500">
              Total tercatat: {absensiSummary.total} sesi kehadiran.
            </p>
          </div>
        </section>
      );
    }

    if (blockId === 'catatan') {
      return (
        <section
          key="catatan"
          className={`relative z-10 raport-avoid-break border ${
            isKlasik ? accent.borderSoft : 'border-slate-300'
          } ${isKlasik ? 'rounded' : 'rounded-lg'} ${isRingkas ? 'p-2.5' : 'p-3.5'} space-y-1.5 bg-white/90`}
        >
          <h3 className="text-xs font-bold uppercase tracking-wide text-slate-800">
            {labels.judulCatatan}
          </h3>
          {catatanWaliList.length > 0 ? (
            <div className="space-y-1">
              {catatanWaliList.map((note, idx) => (
                <p
                  key={idx}
                  className={`text-xs text-slate-700 leading-relaxed ${
                    containsArabicText(note) ? 'font-arabic text-right text-sm' : ''
                  }`}
                >
                  {note}
                </p>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500 italic">
              Belum ada catatan wali kelas untuk periode ini.
            </p>
          )}
        </section>
      );
    }

    // tandaTangan
    const sigCount = template.signatureCount;
    const gridColsClass =
      sigCount === 1
        ? 'grid-cols-1 max-w-xs ml-auto'
        : sigCount === 2
          ? 'grid-cols-2'
          : 'grid-cols-3';

    return (
      <footer
        key="tandaTangan"
        className={`relative z-10 raport-avoid-break ${
          isKlasik ? `border ${accent.borderSoft} bg-white/85 rounded p-4` : 'pt-2'
        } space-y-3`}
      >
        <p className="text-xs text-slate-700 text-right">
          Ditetapkan pada: <strong>{formatTanggalIndonesia(tanggalRaport)}</strong>
        </p>
        <div className={`grid ${gridColsClass} gap-4 text-center text-xs`}>
          {sigCount === 3 && (
            <div className="space-y-12">
              <p className="text-slate-600">
                Mengetahui,
                <br />
                Orang Tua / Wali Santri
              </p>
              <div className="pt-2 border-t border-slate-400 inline-block min-w-[120px]">
                <p className="font-semibold text-slate-900">{activeSantri.namaWali}</p>
              </div>
            </div>
          )}

          {sigCount >= 2 && (
            <div className="space-y-12">
              <p className="text-slate-600">
                Pembimbing,
                <br />
                Wali Kelas
              </p>
              <div className="pt-2 border-t border-slate-400 inline-block min-w-[120px]">
                <p className="font-semibold text-slate-900">
                  {waliKelasName || santriReports[0]?.pengajarNama || 'Wali Kelas'}
                </p>
              </div>
            </div>
          )}

          <div className="relative flex flex-col items-center">
            <p className="text-slate-600">
              Mengesahkan,
              <br />
              Pengasuh Pondok
            </p>
            <div className="relative h-16 w-full flex items-center justify-center my-1">
              {identitas.stempelPondokUrl && (
                <SafeImg
                  src={identitas.stempelPondokUrl}
                  alt="Stempel Pondok"
                  className="h-16 w-16 object-contain opacity-80 absolute left-1/2 -translate-x-[75%]"
                />
              )}
              {identitas.ttdPengasuhUrl && (
                <SafeImg
                  src={identitas.ttdPengasuhUrl}
                  alt="Tanda Tangan Pengasuh"
                  className="h-14 max-w-[150px] object-contain relative z-10"
                />
              )}
            </div>
            <div className="pt-1 border-t border-slate-400 inline-block min-w-[130px]">
              <p className="font-semibold text-slate-900">
                {identitas.namaPengasuh || 'Pengasuh Pondok Pesantren'}
              </p>
            </div>
          </div>
        </div>

        {!isPreview && (
          <p className="text-[10px] text-slate-400 flex items-center justify-center gap-1 pt-2 border-t border-slate-100">
            <ShieldCheck className="w-3 h-3" />
            Dokumen dicetak melalui sistem {identitas.namaPondok || DEFAULT_NAMA_PONDOK}
          </p>
        )}
      </footer>
    );
  };

  const renderPageShell = (
    content: React.ReactNode,
    bgUrl?: string,
    extraClass = ''
  ) => (
    <div
      style={sheetPaddingStyle}
      className={`raport-sheet relative bg-white shadow-sm rounded-xl mx-auto overflow-hidden ${
        paperSize === 'F4' ? 'max-w-[215mm]' : 'max-w-[210mm]'
      } ${
        isKlasik
          ? `border-2 ${accent.borderStrong} ring-4 ring-inset ring-slate-100/80`
          : 'border border-slate-200'
      } ${extraClass}`}
    >
      {/* Optional custom full-page background / frame */}
      {bgUrl && (
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 overflow-hidden"
        >
          <SafeImg
            src={bgUrl}
            alt="Latar Raport"
            style={{ opacity: bgOpacityFactor }}
            className="w-full h-full object-fill"
          />
        </div>
      )}

      {/* Optional inner classic double-frame border */}
      {isKlasik && !bgUrl && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-2.5 border ${accent.borderSoft} rounded-sm`}
        />
      )}

      {/* Optional watermark logo */}
      {template.showWatermark && (identitas.watermarkUrl || logoSrc) && (
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-0 flex items-center justify-center opacity-[0.055] overflow-hidden"
        >
          <SafeImg
            src={identitas.watermarkUrl || logoSrc}
            alt="Watermark"
            className="w-72 h-72 object-contain"
          />
        </div>
      )}

      <div className={`relative z-10 ${isRingkas ? 'space-y-3.5' : 'space-y-5'}`}>
        {content}
      </div>
    </div>
  );

  // Split blocks when user opts for 2-page custom background layout
  const page1Blocks =
    splitTwoPages && hasBg2 ? template.blockOrder.slice(0, 2) : template.blockOrder;
  const page2Blocks =
    splitTwoPages && hasBg2 ? template.blockOrder.slice(2) : [];

  return (
    <div className="space-y-4">
      <style>{pageCss}</style>

      {/* Preview banner (hidden when printing) */}
      {isPreview && (
        <div className="print:hidden bg-amber-50 border border-amber-300 rounded-xl px-4 py-3 flex items-start gap-2.5 text-amber-950">
          <Construction className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm leading-relaxed">
            <span className="font-bold">MODE PREVIEW / DATA SIMULASI:</span>{' '}
            {previewBannerText ||
              'Raport ini menampilkan data contoh lokal untuk meninjau kop, template, font Arab/Pegon, dan tata letak cetak tanpa menyentuh database live.'}
          </div>
        </div>
      )}

      {/* Print & Quick Template Controls Toolbar */}
      <div className="print:hidden bg-white border border-slate-200 rounded-xl p-4 space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Pilih Santri
              </label>
              <select
                value={activeSantri?.id || ''}
                onChange={(e) => setSelectedSantriId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              >
                {selectableSantri.length === 0 ? (
                  <option value="">Belum ada santri</option>
                ) : (
                  selectableSantri.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.namaLengkap} ({s.jenjang} · {s.kelasMarhalah})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Kelompok Jenjang
              </label>
              <select
                value={jenjangFilter}
                onChange={(e) =>
                  setJenjangFilter(e.target.value as 'Semua' | JenjangPendidikan)
                }
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              >
                <option value="Semua">Semua Jenjang</option>
                <option value="TPQ">TPQ</option>
                <option value="Madin">Madin</option>
                <option value="Sekolah">Sekolah Formal</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Ukuran Kertas PDF
              </label>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                {(['A4', 'F4'] as PaperSize[]).map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setPaperSize(size)}
                    className={`py-1.5 text-xs font-semibold rounded-md transition-colors ${
                      paperSize === size
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {size === 'A4' ? 'A4 (Default)' : 'F4 / Folio'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {identitas.previewCoverUrl && (
              <button
                type="button"
                onClick={() => setShowCoverPage((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors ${
                  showCoverPage
                    ? `${accent.badgeBg} ${accent.badgeText} ${accent.badgeBorder}`
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                {showCoverPage ? 'Tutup Sampul' : 'Sampul'}
              </button>
            )}
            {hasBg2 && (
              <button
                type="button"
                onClick={() => setSplitTwoPages((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors ${
                  splitTwoPages
                    ? `${accent.badgeBg} ${accent.badgeText} ${accent.badgeBorder}`
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                {splitTwoPages ? 'Mode 2 Halaman' : 'Pisah 2 Halaman'}
              </button>
            )}
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Kembali
              </button>
            )}
            <button
              type="button"
              disabled={!activeSantri}
              onClick={() => window.print()}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white ${accent.btnBg} ${accent.btnHover} disabled:opacity-50 rounded-lg transition-colors`}
            >
              <Printer className="w-4 h-4" />
              Cetak / PDF ({paperSize})
            </button>
          </div>
        </div>

        {/* Quick Preset & Accent Switcher (local preview only) */}
        <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium text-slate-500">Preview Preset:</span>
            <div className="inline-flex flex-wrap gap-1 p-1 bg-slate-100 rounded-lg">
              {RAPORT_PRESETS.map((p) => {
                const active = template.preset === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPresetOverride(p.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium text-slate-500">Aksen:</span>
            <div className="inline-flex items-center gap-1.5">
              {(Object.keys(RAPORT_ACCENTS) as RaportAccentColor[]).map((colorKey) => {
                const pal = RAPORT_ACCENTS[colorKey];
                const active = template.accentColor === colorKey;
                return (
                  <button
                    key={colorKey}
                    type="button"
                    onClick={() => setAccentOverride(colorKey)}
                    aria-label={`Warna aksen ${pal.label}`}
                    title={pal.label}
                    className={`w-6 h-6 rounded-full border-2 transition-transform ${
                      active ? 'border-slate-900 scale-110' : 'border-white shadow-sm hover:scale-105'
                    }`}
                    style={{ backgroundColor: pal.swatchHex }}
                  />
                );
              })}
            </div>
            {(presetOverride !== null || accentOverride !== null) && (
              <button
                type="button"
                onClick={() => {
                  setPresetOverride(null);
                  setAccentOverride(null);
                }}
                className="text-[11px] font-medium text-slate-500 hover:text-slate-900 underline underline-offset-2 ml-1"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Printable Report Sheet(s) */}
      {!activeSantri ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
          Belum ada data santri yang dapat dicetak. Tambahkan santri dan laporan nilai terlebih dahulu.
        </div>
      ) : (
        <div className="space-y-6">
          {/* Optional Cover Preview Sheet */}
          {showCoverPage && identitas.previewCoverUrl && (
            renderPageShell(
              <div className="raport-avoid-break border border-slate-300 rounded-lg p-6 text-center space-y-4 break-after-page bg-white/85">
                {template.showBasmalah && (
                  <p className="font-arabic text-2xl text-slate-800">
                    بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ
                  </p>
                )}
                <SafeImg
                  src={identitas.previewCoverUrl}
                  alt="Sampul Raport"
                  className="max-h-56 mx-auto object-contain rounded-md"
                />
                <div className="space-y-1">
                  <h2 className="text-xl font-bold uppercase tracking-wide text-slate-900">
                    {labels.judulRaport}
                  </h2>
                  <p className={`font-arabic text-lg ${accent.textPrimary}`}>
                    كِتَابُ تَقْرِيْرِ التَّعَلُّمِ لِلطَّالِبِ
                  </p>
                  <p className="text-base font-semibold text-slate-800 pt-2">
                    {identitas.namaPondok || DEFAULT_NAMA_PONDOK}
                  </p>
                  <p className="text-xs text-slate-600">
                    Tahun Ajaran {tahunAjaran} · Semester {semester}
                  </p>
                </div>
                <div className="inline-block border border-slate-300 rounded-md px-6 py-3 text-left text-sm mt-2 bg-white">
                  <p className="font-semibold text-slate-900">{activeSantri.namaLengkap}</p>
                  <p className="text-xs font-mono text-slate-600">NISN: {activeSantri.nis}</p>
                  <p className="text-xs text-slate-600">
                    {activeSantri.jenjang} · {activeSantri.kelasMarhalah}
                  </p>
                </div>
              </div>,
              hasBg1 ? identitas.bgHalaman1Url : undefined,
              'break-after-page'
            )
          )}

          {/* Page 1 */}
          {renderPageShell(
            <>
              {renderKop()}
              {page1Blocks.map((blockId) => renderBlock(blockId))}
            </>,
            hasBg1 ? identitas.bgHalaman1Url : undefined
          )}

          {/* Optional Page 2 with second custom background */}
          {page2Blocks.length > 0 &&
            renderPageShell(
              <>
                <div className={`border-b ${accent.borderSoft} pb-2 flex items-center justify-between text-[11px] text-slate-600`}>
                  <span className="font-semibold text-slate-800">{activeSantri.namaLengkap}</span>
                  <span>
                    {identitas.namaPondok || DEFAULT_NAMA_PONDOK} · {tahunAjaran} ({semester})
                  </span>
                </div>
                {page2Blocks.map((blockId) => renderBlock(blockId))}
              </>,
              hasBg2 ? identitas.bgHalaman2Url : undefined,
              'raport-page-break'
            )}
        </div>
      )}
    </div>
  );
};

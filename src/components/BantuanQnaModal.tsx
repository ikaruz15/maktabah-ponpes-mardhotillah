import React, { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, HelpCircle, MessageCircle, X } from 'lucide-react';
import { buildWaDevHref } from '../lib/waDev';

interface BantuanQnaModalProps {
  open: boolean;
  onClose: () => void;
  reason?: 'wa-belum-diset' | 'manual';
  pondok?: string;
  role?: string;
  modul?: string;
}

const QNA_ITEMS = [
  {
    q: 'Bagaimana cara mendapatkan atau mengatur ulang akun Username / NIP / NISY?',
    a: 'Akun dan kata sandi civitas (Asatidz, Wali Kelas, Staff TU, Bendahara) dikelola oleh Admin atau Tata Usaha pondok. Silakan hubungi kantor TU apabila belum memiliki akun atau lupa kata sandi.',
  },
  {
    q: 'Apa fungsi tombol Preview Awal?',
    a: 'Preview Awal menampilkan simulasi aplikasi dan contoh Raport PDF (A4/F4) menggunakan data dummy lokal yang bersifat hanya-baca tanpa menyentuh database asli maupun data pribadi santri.',
  },
  {
    q: 'Bagaimana cara Wali Santri melihat hasil belajar?',
    a: 'Pilih tab Wali Santri di halaman masuk, ketik kalimat pembuka bismillahirrahmanirrahim, lalu cari nama santri untuk melihat laporan 1 bulan atau 1 semester. Fitur ini masih bertahap dalam pengembangan.',
  },
  {
    q: 'Mengapa nilai yang sudah berstatus Dikunci tidak bisa diubah?',
    a: 'Nilai yang sudah diverifikasi dan dikunci oleh Wali Kelas atau Admin dilindungi agar tetap valid untuk pencetakan raport. Apabila perlu revisi, hubungi Admin/TU pondok untuk membuka kunci.',
  },
  {
    q: 'Bagaimana cara mengganti logo, kop raport, dan stempel pondok?',
    a: 'Admin/Muassis dapat membuka menu Akses Staf & Pengaturan → Identitas, Kop Raport & Aset Visual untuk mengunggah gambar terkompresi atau menempel tautan HTTPS, lalu meninjaunya lewat tombol Preview Raport.',
  },
  {
    q: 'Bagaimana jika tombol WA Dev mengarah kembali ke halaman Bantuan ini?',
    a: 'Artinya layanan tautan WhatsApp Developer belum diaktifkan pada server hosting. Anda tetap dapat mencatat kendala melalui Admin/TU pondok atau mencoba lagi setelah pengelola server menyelesaikan pengaturan.',
  },
];

export const BantuanQnaModal: React.FC<BantuanQnaModalProps> = ({
  open,
  onClose,
  reason = 'manual',
  pondok,
  role,
  modul,
}) => {
  const [openIndex, setOpenIndex] = useState<number>(0);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const waHref = buildWaDevHref({ pondok, role, modul });

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="bantuan-qna-title"
    >
      <div
        className="w-full max-w-lg bg-white text-slate-900 rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <HelpCircle className="w-5 h-5 text-emerald-800 shrink-0" />
            <h2
              id="bantuan-qna-title"
              className="text-base font-bold text-slate-900 truncate"
            >
              Bantuan &amp; QnA
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela bantuan"
            className="p-2 -mr-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {reason === 'wa-belum-diset' && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs sm:text-sm text-amber-950 leading-relaxed">
              <p className="font-semibold">Layanan WA Dev belum diaktifkan</p>
              <p className="mt-1 text-amber-900/90">
                Nomor kontak bantuan developer belum dikonfigurasi pada server hosting. Silakan gunakan panduan tanya jawab di bawah ini atau hubungi bagian Tata Usaha pondok.
              </p>
            </div>
          )}

          <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
            {QNA_ITEMS.map((item, idx) => {
              const expanded = openIndex === idx;
              return (
                <div key={item.q} className="bg-white">
                  <button
                    type="button"
                    onClick={() => setOpenIndex(expanded ? -1 : idx)}
                    aria-expanded={expanded}
                    className="w-full px-4 py-3 text-left flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                  >
                    <span className="text-xs sm:text-sm font-semibold text-slate-900">
                      {item.q}
                    </span>
                    {expanded ? (
                      <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                  </button>
                  {expanded && (
                    <p className="px-4 pb-3.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {item.a}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2.5">
          <a
            href={waHref}
            aria-label="Hubungi bantuan developer"
            title="Bantuan Developer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-emerald-900 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg transition-colors whitespace-nowrap"
          >
            <MessageCircle className="w-3.5 h-3.5 shrink-0" />
            WA Dev
          </a>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-white bg-emerald-900 hover:bg-emerald-950 rounded-lg transition-colors whitespace-nowrap"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};

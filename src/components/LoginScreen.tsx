import React, { useEffect, useState } from 'react';
import { signInWithEmailAndPassword, signInWithPopup } from 'firebase/auth';
import {
  ChevronDown,
  ChevronUp,
  Construction,
  Eye,
  EyeOff,
  FileText,
  GraduationCap,
  HelpCircle,
  Lock,
  MessageCircle,
  User,
} from 'lucide-react';
import { applyWindowBranding, getCachedIdentitas, resolveLogoUrl } from '../lib/branding';
import { auth, googleProvider, usernameToStaffEmail } from '../lib/firebase';
import { buildWaDevHref } from '../lib/waDev';
import { DEFAULT_FAVICON_URL, DEFAULT_NAMA_PONDOK, FIELD_LIMITS } from '../types/pesantren';
import { BantuanQnaModal } from './BantuanQnaModal';
import { isValidBismillahPhrase, PortalWaliView } from './PortalWaliView';
import { PreviewDemoView } from './PreviewDemoView';

export const LoginScreen: React.FC = () => {
  const [identitas] = useState(() => getCachedIdentitas());
  const customLogo = resolveLogoUrl(identitas);
  const [logoSrc, setLogoSrc] = useState<string>(customLogo || '/logo-madrasah.png');
  const [logoFallbackUsed, setLogoFallbackUsed] = useState(false);

  const [loginMode, setLoginMode] = useState<'username' | 'wali' | 'google'>('username');
  const [showWaliPortal, setShowWaliPortal] = useState(false);
  const [showDemoPreview, setShowDemoPreview] = useState(false);
  const [showPanduan, setShowPanduan] = useState(false);
  const [bantuanModal, setBantuanModal] = useState<{
    open: boolean;
    reason: 'wa-belum-diset' | 'manual';
  }>({ open: false, reason: 'manual' });
  const [waliPhrase, setWaliPhrase] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const hasCustomPondokName =
    identitas.namaPondok.trim().length >= 2 &&
    identitas.namaPondok.trim().toLowerCase() !== DEFAULT_NAMA_PONDOK.toLowerCase();

  const waDevHref = buildWaDevHref({
    pondok: hasCustomPondokName ? identitas.namaPondok : 'SIAKAD Pesantren',
    role: loginMode === 'wali' ? 'Wali Santri' : loginMode === 'google' ? 'Developer' : 'Civitas',
    modul: 'Login',
  });

  useEffect(() => {
    applyWindowBranding(identitas);
  }, [identitas]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    if (sp.get('bantuan') === 'wa-belum-diset') {
      setBantuanModal({ open: true, reason: 'wa-belum-diset' });
      sp.delete('bantuan');
      const nextQs = sp.toString();
      const nextUrl = `${window.location.pathname}${nextQs ? `?${nextQs}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, []);

  const handleLogoError = () => {
    if (!logoFallbackUsed) {
      setLogoFallbackUsed(true);
      setLogoSrc(DEFAULT_FAVICON_URL);
    }
  };

  const handleUsernameSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanUsername = username.trim().toLowerCase();
    if (!cleanUsername || !FIELD_LIMITS.USERNAME_PATTERN.test(cleanUsername)) {
      setErrorMsg(
        'Username / NIP / NISY hanya boleh berisi huruf kecil, angka, titik (.), garis bawah (_), atau tanda hubung (-).'
      );
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Kata sandi minimal 6 karakter.');
      return;
    }

    setLoading(true);
    try {
      const internalEmail = usernameToStaffEmail(cleanUsername);
      await signInWithEmailAndPassword(auth, internalEmail, password);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setErrorMsg(
          'Login Username/Kata Sandi belum diaktifkan di Firebase Console proyek ini. Masuk sebagai Admin via Google terlebih dahulu untuk melihat panduan pengaktifan.'
        );
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/user-not-found' ||
        code === 'auth/wrong-password'
      ) {
        setErrorMsg('Username atau kata sandi tidak sesuai. Periksa kembali dari bagian TU pondok.');
      } else {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Gagal masuk. Silakan coba beberapa saat lagi.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal masuk dengan Google. Silakan coba lagi.';
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleWaliEnter = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!isValidBismillahPhrase(waliPhrase)) {
      setErrorMsg(
        'Kalimat pembuka belum sesuai. Silakan ketik: bismillahirrahmanirrahim'
      );
      return;
    }
    setShowWaliPortal(true);
  };

  if (showDemoPreview) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col overflow-x-hidden">
        <header className="print:hidden w-full border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-10 h-14 sm:h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={logoSrc}
              alt={identitas.namaPondok}
              onError={handleLogoError}
              className="w-7 h-7 rounded-md object-contain shrink-0"
            />
            <span className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap truncate">
              {hasCustomPondokName ? identitas.namaPondok : 'SIAKAD Pesantren'}
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold text-amber-900 bg-amber-50 border border-amber-300 rounded-md whitespace-nowrap shrink-0">
            <Construction className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">MODE PREVIEW / SIMULASI</span>
            <span className="sm:hidden">PREVIEW</span>
          </span>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
          <PreviewDemoView onBackToLogin={() => setShowDemoPreview(false)} />
        </main>
      </div>
    );
  }

  if (showWaliPortal) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col overflow-x-hidden">
        <header className="w-full border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-10 h-14 sm:h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={logoSrc}
              alt={identitas.namaPondok}
              onError={handleLogoError}
              className="w-7 h-7 rounded-md object-contain shrink-0"
            />
            <span className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap truncate">
              {hasCustomPondokName ? identitas.namaPondok : 'SIAKAD Pesantren'}
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-md whitespace-nowrap shrink-0">
            <Construction className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Masih Tahap Pengembangan</span>
            <span className="sm:hidden">Tahap Dev</span>
          </span>
        </header>

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
          <PortalWaliView
            mode="preview"
            initialUnlocked={true}
            onBackToLogin={() => {
              setShowWaliPortal(false);
              setWaliPhrase('');
              setErrorMsg(null);
            }}
          />
        </main>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-emerald-krawang text-white flex flex-col">
      {/* Subtle Islamic geometric / krawang lattice overlay */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none fixed inset-0 bg-krawang-lattice opacity-25"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none select-none fixed inset-0 bg-gradient-to-b from-black/15 via-transparent to-black/35"
      />

      {/* Minimal top bar */}
      <header className="relative z-10 w-full px-4 sm:px-6 lg:px-10 h-14 sm:h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={logoSrc}
            alt="Logo lembaga"
            onError={handleLogoError}
            className="w-7 h-7 rounded-md object-contain shrink-0 ring-1 ring-[#E6C980]/30"
          />
          <span className="text-sm font-semibold tracking-tight text-emerald-50/95 truncate whitespace-nowrap">
            {hasCustomPondokName ? identitas.namaPondok : 'Kantor Digital Madrasah'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href={waDevHref}
            aria-label="Hubungi bantuan developer"
            title="Bantuan Developer"
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 min-h-[36px] text-xs font-medium text-emerald-50/95 bg-white/10 hover:bg-white/15 border border-emerald-100/25 rounded-lg transition-colors whitespace-nowrap shrink-0 backdrop-blur-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6C980]/60"
          >
            <MessageCircle className="w-3.5 h-3.5 shrink-0 text-[#E6C980]" />
            <span>WA Dev</span>
          </a>
          <button
            type="button"
            onClick={() => setShowDemoPreview(true)}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 min-h-[36px] text-xs font-medium text-[#F5E7C1] bg-white/10 hover:bg-white/15 border border-[#E6C980]/30 rounded-lg transition-colors whitespace-nowrap shrink-0 backdrop-blur-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6C980]/60"
          >
            <FileText className="w-3.5 h-3.5 shrink-0" />
            <span>Preview Awal</span>
          </button>
        </div>
      </header>

      {/* Main centered frosted-glass login */}
      <main className="relative z-10 flex-1 w-full flex flex-col items-center justify-center px-4 py-6 sm:py-10">
        {/* Institutional Logo & Heading above card */}
        <div className="text-center max-w-md w-full mx-auto mb-6 sm:mb-7 flex flex-col items-center">
          <div className="mb-4 p-1.5 rounded-2xl bg-white/10 border border-[#E6C980]/35 shadow-xl backdrop-blur-sm">
            <img
              src={logoSrc}
              alt="Logo SIAKAD Pesantren"
              onError={handleLogoError}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-contain block"
            />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white text-balance">
            SIAKAD Pesantren
          </h1>
          <p className="mt-1.5 text-sm sm:text-[15px] text-emerald-100/85 leading-snug max-w-sm">
            Kantor Digital Madrasah &amp; Administrasi Civitas
          </p>
          {hasCustomPondokName && (
            <p className="mt-1 text-xs text-[#E6C980]/90 font-medium tracking-wide">
              {identitas.namaPondok}
            </p>
          )}
        </div>

        {/* Frosted Glass Login Card with inner Logo Watermark */}
        <section
          aria-label="Formulir masuk SIAKAD Pesantren"
          className="relative overflow-hidden backdrop-blur-md bg-white/10 border border-emerald-100/20 rounded-2xl shadow-2xl p-6 md:p-8 max-w-md w-full mx-auto"
        >
          {/* Semi-transparent logo watermark inside card */}
          <div
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden"
          >
            <img
              src={logoSrc}
              alt=""
              className="w-60 h-60 sm:w-64 sm:h-64 object-contain opacity-[0.07] -rotate-6 scale-110"
            />
          </div>

          <div className="relative z-10 space-y-5">
            {/* Mode Selector Tabs */}
            <div
              role="tablist"
              aria-label="Pilih mode masuk"
              className="grid grid-cols-3 gap-1 p-1 bg-[#022C22]/55 border border-emerald-100/15 rounded-xl"
            >
              <button
                type="button"
                role="tab"
                aria-selected={loginMode === 'username'}
                onClick={() => {
                  setLoginMode('username');
                  setErrorMsg(null);
                }}
                className={`px-2 py-2 min-h-[38px] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6C980]/60 ${
                  loginMode === 'username'
                    ? 'bg-[#F5E7C1] text-[#022C22] shadow-sm'
                    : 'text-emerald-100/80 hover:text-white'
                }`}
              >
                Civitas
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={loginMode === 'wali'}
                onClick={() => {
                  setLoginMode('wali');
                  setErrorMsg(null);
                }}
                className={`px-2 py-2 min-h-[38px] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap inline-flex items-center justify-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6C980]/60 ${
                  loginMode === 'wali'
                    ? 'bg-[#F5E7C1] text-[#022C22] shadow-sm'
                    : 'text-emerald-100/80 hover:text-white'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5 shrink-0 hidden sm:inline" />
                Wali Santri
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={loginMode === 'google'}
                onClick={() => {
                  setLoginMode('google');
                  setErrorMsg(null);
                }}
                className={`px-2 py-2 min-h-[38px] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6C980]/60 ${
                  loginMode === 'google'
                    ? 'bg-[#F5E7C1] text-[#022C22] shadow-sm'
                    : 'text-emerald-100/80 hover:text-white'
                }`}
              >
                Developer
              </button>
            </div>

            {errorMsg && (
              <p
                role="alert"
                className="text-xs sm:text-sm leading-relaxed text-red-50 bg-red-950/65 border border-red-300/35 rounded-xl px-4 py-3"
              >
                {errorMsg}
              </p>
            )}

            {loginMode === 'username' ? (
              <form onSubmit={handleUsernameSignIn} className="space-y-4">
                <div>
                  <label
                    htmlFor="login-username"
                    className="block text-xs font-medium text-emerald-50/90 mb-1.5"
                  >
                    Username / NIP / NISY
                  </label>
                  <div className="relative">
                    <User
                      aria-hidden="true"
                      className="w-4 h-4 text-emerald-200/70 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    />
                    <input
                      id="login-username"
                      type="text"
                      required
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Contoh: ustadz_yusuf"
                      className="w-full min-h-[46px] pl-10 pr-3.5 py-2.5 text-sm font-mono bg-[#022C22]/55 border border-emerald-100/25 text-white placeholder:text-emerald-200/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#E6C980]/30 focus:border-[#E6C980]/75 transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-medium text-emerald-50/90 mb-1.5"
                  >
                    Kata Sandi
                  </label>
                  <div className="relative">
                    <Lock
                      aria-hidden="true"
                      className="w-4 h-4 text-emerald-200/70 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan kata sandi"
                      className="w-full min-h-[46px] pl-10 pr-12 py-2.5 text-sm bg-[#022C22]/55 border border-emerald-100/25 text-white placeholder:text-emerald-200/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#E6C980]/30 focus:border-[#E6C980]/75 transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-emerald-100/70 hover:text-white rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6C980]/60"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[46px] py-2.5 px-4 text-sm font-semibold text-[#022C22] bg-gradient-to-r from-[#F0D998] via-[#DFBC68] to-[#D4AC54] hover:from-[#F6E4AC] hover:to-[#DCBA66] disabled:opacity-60 rounded-xl shadow-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5E7C1]/80"
                >
                  {loading ? 'Memeriksa Akun...' : 'Masuk ke Meja Kerja'}
                </button>
              </form>
            ) : loginMode === 'wali' ? (
              <form onSubmit={handleWaliEnter} className="space-y-4">
                <div className="bg-amber-950/50 border border-[#E6C980]/35 rounded-xl px-3.5 py-2.5 flex items-start gap-2.5">
                  <Construction className="w-4 h-4 text-[#F0D998] shrink-0 mt-0.5" />
                  <p className="text-xs text-amber-50/90 leading-relaxed">
                    <span className="font-semibold text-[#F5E7C1]">Masih Tahap Pengembangan:</span>{' '}
                    Menu cek hasil belajar wali santri ini saat ini menampilkan data simulasi.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="login-wali-phrase"
                    className="block text-xs font-medium text-emerald-50/90 mb-1.5"
                  >
                    Tulis{' '}
                    <span className="font-semibold text-[#F5E7C1]">
                      bismillahirrahmanirrahim
                    </span>{' '}
                    untuk masuk
                  </label>
                  <input
                    id="login-wali-phrase"
                    type="text"
                    required
                    autoComplete="off"
                    value={waliPhrase}
                    onChange={(e) => setWaliPhrase(e.target.value)}
                    placeholder="bismillahirrahmanirrahim"
                    className="w-full min-h-[46px] px-3.5 py-2.5 text-sm bg-[#022C22]/55 border border-emerald-100/25 text-white placeholder:text-emerald-200/50 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#E6C980]/30 focus:border-[#E6C980]/75 transition-colors"
                  />
                  <p className="mt-1.5 text-[11px] text-emerald-100/70 leading-relaxed">
                    Cari nama santri untuk melihat laporan 1 bulan atau 1 semester (TPQ, Madin, Sekolah).
                  </p>
                </div>

                <button
                  type="submit"
                  className="w-full min-h-[46px] py-2.5 px-4 text-sm font-semibold text-[#022C22] bg-gradient-to-r from-[#F0D998] via-[#DFBC68] to-[#D4AC54] hover:from-[#F6E4AC] hover:to-[#DCBA66] rounded-xl shadow-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5E7C1]/80"
                >
                  Masuk Cek Hasil Belajar
                </button>
              </form>
            ) : (
              <div className="space-y-4">
                <p className="text-xs sm:text-sm text-emerald-50/85 leading-relaxed">
                  Khusus pengelola teknis untuk setup awal sistem, pembuatan akun Muassis (Kyai Pondok), dan pengaturan staf.
                </p>
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={loading}
                  className="w-full min-h-[46px] py-2.5 px-4 text-sm font-semibold text-[#022C22] bg-gradient-to-r from-[#F0D998] via-[#DFBC68] to-[#D4AC54] hover:from-[#F6E4AC] hover:to-[#DCBA66] disabled:opacity-60 rounded-xl shadow-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5E7C1]/80"
                >
                  {loading ? 'Menghubungkan Akun...' : 'Masuk dengan Google Developer'}
                </button>
              </div>
            )}

            {/* Panduan / TU expandable helper */}
            <div className="pt-3 border-t border-emerald-100/15 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setShowPanduan((prev) => !prev)}
                  aria-expanded={showPanduan}
                  className="inline-flex items-center gap-1.5 text-emerald-100/85 hover:text-[#F5E7C1] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6C980]/60 rounded"
                >
                  <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>Panduan &amp; Layanan TU</span>
                  {showPanduan ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowDemoPreview(true)}
                  className="text-[#F0D998]/90 hover:text-[#F6E4AC] underline underline-offset-4 transition-colors whitespace-nowrap"
                >
                  Lihat Demo
                </button>
              </div>

              {showPanduan && (
                <div className="bg-[#022C22]/55 border border-emerald-100/15 rounded-xl p-3.5 text-xs text-emerald-100/85 space-y-1.5 leading-relaxed">
                  <p className="font-semibold text-[#F5E7C1]">
                    Bantuan Akun &amp; Tata Usaha
                  </p>
                  <p>
                    Akun Username/NIP/NISY dan kata sandi dikelola oleh Admin atau Tata Usaha pondok. Silakan hubungi kantor TU apabila Anda lupa sandi atau belum memiliki akses.
                  </p>
                  <p className="text-emerald-200/70">
                    Akses civitas: Muassis (Kyai) · Bendahara · Staff TU &amp; Admin · Asatidz / Wali Kelas.
                  </p>
                  <button
                    type="button"
                    onClick={() => setBantuanModal({ open: true, reason: 'manual' })}
                    className="inline-flex items-center gap-1 pt-1 text-[#F0D998] hover:text-[#F6E4AC] underline underline-offset-4 transition-colors"
                  >
                    Buka Bantuan &amp; QnA lengkap
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Institutional Footer */}
      <footer className="relative z-10 w-full px-4 sm:px-6 py-5 text-center text-xs text-emerald-100/65 space-y-1">
        <p className="font-medium text-emerald-50/80">
          {hasCustomPondokName ? identitas.namaPondok : 'SIAKAD Pesantren'}
          <span aria-hidden="true" className="mx-2 text-emerald-200/35">
            ·
          </span>
          Kantor Digital Madrasah
        </p>
        {identitas.alamatPondok && (
          <p className="text-[11px] text-emerald-100/55 max-w-md mx-auto">
            {identitas.alamatPondok}
          </p>
        )}
        <p className="text-[11px] text-emerald-200/45 tabular-nums">
          &copy; {new Date().getFullYear()} Hak cipta lembaga dilindungi.
        </p>
      </footer>

      <BantuanQnaModal
        open={bantuanModal.open}
        reason={bantuanModal.reason}
        onClose={() => setBantuanModal({ open: false, reason: 'manual' })}
        pondok={hasCustomPondokName ? identitas.namaPondok : 'SIAKAD Pesantren'}
        role={loginMode === 'wali' ? 'Wali Santri' : loginMode === 'google' ? 'Developer' : 'Civitas'}
        modul="Login"
      />
    </div>
  );
};

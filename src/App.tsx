import React, { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BookOpen,
  CalendarCheck,
  Database,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  Shield,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import { AbsensiGuruView } from './components/AbsensiGuruView';
import { AbsensiView } from './components/AbsensiView';
import { AkademikView } from './components/AkademikView';
import { BantuanQnaModal } from './components/BantuanQnaModal';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginScreen } from './components/LoginScreen';
import { PengaturanStafView } from './components/PengaturanStafView';
import { PenggajianView } from './components/PenggajianView';
import { PortalWaliView } from './components/PortalWaliView';
import { RaportPrintView } from './components/RaportPrintView';
import { SantriView } from './components/SantriView';
import { applyWindowBranding, getCachedIdentitas, resolveLogoUrl } from './lib/branding';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import { seedSamplePesantrenData } from './lib/seedData';
import { computeSharedEmailsForJenjang, getJenjangLabel } from './lib/jenjangConfig';
import { buildWaDevHref } from './lib/waDev';
import {
  AbsensiSantri,
  ActiveModule,
  DEFAULT_BOBOT_KATEGORI,
  DEFAULT_FAVICON_URL,
  DEFAULT_KKM,
  DEFAULT_NAMA_PONDOK,
  DEFAULT_SEMESTER,
  DEFAULT_TAHUN_AJARAN,
  DirektoriPengajar,
  DirosahItem,
  IdentitasPondok,
  JenjangAkses,
  KelasPerJenjangMap,
  LaporanAkademik,
  Pengajar,
  PengaturanAkademikConfig,
  PenggajianPengajar,
  Santri,
  StaffAdmin,
  SUPER_ADMIN_EMAIL,
} from './types/pesantren';

const MODULE_TITLES: Record<ActiveModule, string> = {
  dashboard: 'Pantauan Cepat',
  akademik: 'Laporan Belajar Santri',
  raport: 'Raport PDF',
  absensi: 'Absensi Santri',
  absensiGuru: 'Absensi Guru',
  waliPortal: 'Hasil Belajar (Wali)',
  santri: 'Database Santri',
  penggajian: 'Pengajar & Penggajian',
  staf: 'Otorisasi Staf',
};

function MainWorkspace() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [staffDoc, setStaffDoc] = useState<StaffAdmin | null>(null);
  const [authCheckingRole, setAuthCheckingRole] = useState(false);

  const [activeModule, setActiveModule] = useState<ActiveModule>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Domain collections state
  const [santriList, setSantriList] = useState<Santri[]>([]);
  const [direktoriPengajarList, setDirektoriPengajarList] = useState<DirektoriPengajar[]>([]);
  const [pengajarList, setPengajarList] = useState<Pengajar[]>([]);
  const [absensiList, setAbsensiList] = useState<AbsensiSantri[]>([]);
  const [laporanList, setLaporanList] = useState<LaporanAkademik[]>([]);
  const [penggajianList, setPenggajianList] = useState<PenggajianPengajar[]>([]);
  const [dirosahList, setDirosahList] = useState<DirosahItem[]>([]);
  const [staffList, setStaffList] = useState<StaffAdmin[]>([]);
  const [kkmNilai, setKkmNilai] = useState<number>(DEFAULT_KKM);
  const [kelasPerJenjang, setKelasPerJenjang] = useState<KelasPerJenjangMap>({});
  const [akademikConfig, setAkademikConfig] = useState<PengaturanAkademikConfig>({
    kkmNilai: DEFAULT_KKM,
    kelasPerJenjang: {},
    tahunAjaranAktif: DEFAULT_TAHUN_AJARAN,
    semesterAktif: DEFAULT_SEMESTER,
    tanggalRaport: '',
    bobotKategori: { ...DEFAULT_BOBOT_KATEGORI },
  });
  const [identitas, setIdentitas] = useState<IdentitasPondok>(() => getCachedIdentitas());
  const [bantuanModal, setBantuanModal] = useState<{
    open: boolean;
    reason: 'wa-belum-diset' | 'manual';
  }>({ open: false, reason: 'manual' });
  const [dataLoading, setDataLoading] = useState(true);
  const [asyncError, setAsyncError] = useState<Error | null>(null);
  const [seeding, setSeeding] = useState(false);
  const syncedRosterIdsRef = useRef<Set<string>>(new Set());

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

  // Deep-link state to open "Catat Laporan" or "Raport PDF" prefilled for a santri
  const [preselectedSantriId, setPreselectedSantriId] = useState<string | null>(null);
  const [raportSantriId, setRaportSantriId] = useState<string | null>(null);
  const [openLaporanSignal, setOpenLaporanSignal] = useState(0);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (!currentUser) {
        setStaffDoc(null);
        setAuthReady(true);
        setDataLoading(false);
        return;
      }

      setAuthCheckingRole(true);
      try {
        const snap = await getDoc(doc(db, 'admins', currentUser.uid));
        if (snap.exists()) {
          setStaffDoc({ id: snap.id, ...(snap.data() as Omit<StaffAdmin, 'id'>) });
        } else {
          setStaffDoc(null);
        }
      } catch {
        setStaffDoc(null);
      } finally {
        setAuthCheckingRole(false);
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, []);

  const isSuperAdmin = Boolean(
    user?.emailVerified && user?.email === SUPER_ADMIN_EMAIL
  );
  const isAuthorized = Boolean(isSuperAdmin || staffDoc !== null);
  const isMuassis = Boolean(isSuperAdmin || staffDoc?.role === 'muassis');
  const isAdmin = Boolean(isMuassis || staffDoc?.role === 'admin');
  const canAccessPayroll = Boolean(
    isMuassis || staffDoc?.role === 'bendahara'
  );
  const isAsatidz = Boolean(
    !isAdmin && !canAccessPayroll && staffDoc?.role === 'akademik'
  );
  const userJenjangAkses: JenjangAkses = isAdmin
    ? 'Semua'
    : staffDoc?.jenjangAkses || 'Semua';
  const userDirosahAkses: string[] = isAsatidz
    ? staffDoc?.dirosahAkses || []
    : [];
  const userKelasWali: string[] = isAsatidz
    ? staffDoc?.kelasWali || []
    : [];
  const kelasWaliKey = userKelasWali.join('|');

  const autoLandedUidRef = useRef<string | null>(null);
  useEffect(() => {
    if (!authReady || !user || !isAuthorized) {
      if (!user) {
        autoLandedUidRef.current = null;
      }
      return;
    }
    if (autoLandedUidRef.current !== user.uid) {
      autoLandedUidRef.current = user.uid;
      if (isAsatidz) {
        setActiveModule('akademik');
      }
    }
  }, [authReady, user, isAuthorized, isAsatidz]);

  useEffect(() => {
    if (!authReady || !user || !isAuthorized) {
      return;
    }

    setDataLoading(true);
    setAsyncError(null);
    const email = user.email || '';

    const buildQuery = (colName: string) => {
      if (colName === 'pengajar' || colName === 'penggajianPengajar') {
        return isMuassis
          ? collection(db, colName)
          : query(
              collection(db, colName),
              where('sharedWithEmails', 'array-contains', email)
            );
      }
      if (isAdmin || canAccessPayroll) {
        return collection(db, colName);
      }
      if (colName === 'laporanAkademik') {
        return query(
          collection(db, 'laporanAkademik'),
          where('createdBy', '==', user.uid)
        );
      }
      return query(
        collection(db, colName),
        where('sharedWithEmails', 'array-contains', email)
      );
    };

    const loadedSet = new Set<string>();
    const markLoaded = (key: string) => {
      loadedSet.add(key);
      if (loadedSet.size >= 6) {
        setDataLoading(false);
      }
    };

    const handleSnapError = (err: unknown, path: string) => {
      setDataLoading(false);
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        setAsyncError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    };

    // Safety guard: never leave user stranded on skeleton if network stalls
    const safetyTimer = window.setTimeout(() => {
      setDataLoading(false);
    }, 6000);

    const unsubSantri = onSnapshot(
      buildQuery('santri'),
      (snap) => {
        const rows = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Santri, 'id'>) }))
          .sort((a, b) => a.namaLengkap.localeCompare(b.namaLengkap));
        setSantriList(rows);
        markLoaded('santri');
      },
      (err) => handleSnapError(err, 'santri')
    );

    const unsubDirektoriPengajar = onSnapshot(
      buildQuery('direktoriPengajar'),
      (snap) => {
        const rows = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<DirektoriPengajar, 'id'>),
          }))
          .sort((a, b) => a.nama.localeCompare(b.nama));
        setDirektoriPengajarList(rows);
        markLoaded('direktoriPengajar');
      },
      (err) => handleSnapError(err, 'direktoriPengajar')
    );

    let unsubPengajar = () => {};
    if (canAccessPayroll) {
      unsubPengajar = onSnapshot(
        buildQuery('pengajar'),
        (snap) => {
          const rows = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Pengajar, 'id'>) }))
            .sort((a, b) => a.nama.localeCompare(b.nama));
          setPengajarList(rows);
          markLoaded('pengajar');
        },
        (err) => handleSnapError(err, 'pengajar')
      );
    } else {
      setPengajarList([]);
      markLoaded('pengajar');
    }

    const unsubAbsensi = onSnapshot(
      buildQuery('absensiSantri'),
      (snap) => {
        const rows = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<AbsensiSantri, 'id'>) }))
          .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
        setAbsensiList(rows);
        markLoaded('absensiSantri');
      },
      (err) => handleSnapError(err, 'absensiSantri')
    );

    const baseLaporanMap = new Map<string, LaporanAkademik>();
    const waliLaporanMaps = new Map<string, LaporanAkademik[]>();
    const flushLaporan = () => {
      const merged = new Map<string, LaporanAkademik>();
      baseLaporanMap.forEach((v, k) => merged.set(k, v));
      waliLaporanMaps.forEach((rows) => {
        rows.forEach((r) => merged.set(r.id, r));
      });
      setLaporanList(
        Array.from(merged.values()).sort((a, b) =>
          b.tanggalInput.localeCompare(a.tanggalInput)
        )
      );
    };

    const unsubLaporan = onSnapshot(
      buildQuery('laporanAkademik'),
      (snap) => {
        baseLaporanMap.clear();
        snap.docs.forEach((d) => {
          baseLaporanMap.set(d.id, {
            id: d.id,
            ...(d.data() as Omit<LaporanAkademik, 'id'>),
          });
        });
        flushLaporan();
        markLoaded('laporanAkademik');
      },
      (err) => handleSnapError(err, 'laporanAkademik')
    );

    const extraUnsubs: Array<() => void> = [];
    if (isAsatidz && userKelasWali.length > 0) {
      userKelasWali.forEach((entry) => {
        const hasJenjang = entry.includes(' - ');
        if (!hasJenjang) return;
        const [jenjangPart, ...rest] = entry.split(' - ');
        const kelasPart = rest.join(' - ').trim();
        if (!jenjangPart || !kelasPart) return;

        const qLapWali = query(
          collection(db, 'laporanAkademik'),
          where('jenjang', '==', jenjangPart.trim()),
          where('kelasMarhalah', '==', kelasPart)
        );
        extraUnsubs.push(
          onSnapshot(
            qLapWali,
            (snap) => {
              waliLaporanMaps.set(
                entry,
                snap.docs.map((d) => ({
                  id: d.id,
                  ...(d.data() as Omit<LaporanAkademik, 'id'>),
                }))
              );
              flushLaporan();
            },
            () => {
              // Ignore if kelasWali revoked mid-session
            }
          )
        );

        const qSantriWali = query(
          collection(db, 'santri'),
          where('jenjang', '==', jenjangPart.trim()),
          where('kelasMarhalah', '==', kelasPart)
        );
        extraUnsubs.push(
          onSnapshot(
            qSantriWali,
            (snap) => {
              const waliRows = snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<Santri, 'id'>),
              }));
              setSantriList((prev) => {
                const map = new Map(prev.map((s) => [s.id, s]));
                waliRows.forEach((r) => map.set(r.id, r));
                return Array.from(map.values()).sort((a, b) =>
                  a.namaLengkap.localeCompare(b.namaLengkap)
                );
              });
            },
            () => {}
          )
        );

        const qAbsWali = query(
          collection(db, 'absensiSantri'),
          where('jenjang', '==', jenjangPart.trim()),
          where('kelasMarhalah', '==', kelasPart)
        );
        extraUnsubs.push(
          onSnapshot(
            qAbsWali,
            (snap) => {
              const waliRows = snap.docs.map((d) => ({
                id: d.id,
                ...(d.data() as Omit<AbsensiSantri, 'id'>),
              }));
              setAbsensiList((prev) => {
                const map = new Map(prev.map((a) => [a.id, a]));
                waliRows.forEach((r) => map.set(r.id, r));
                return Array.from(map.values()).sort((a, b) =>
                  b.tanggal.localeCompare(a.tanggal)
                );
              });
            },
            () => {}
          )
        );
      });
    }

    let unsubPenggajian = () => {};
    if (canAccessPayroll) {
      unsubPenggajian = onSnapshot(
        buildQuery('penggajianPengajar'),
        (snap) => {
          const rows = snap.docs
            .map((d) => ({
              id: d.id,
              ...(d.data() as Omit<PenggajianPengajar, 'id'>),
            }))
            .sort((a, b) => a.pengajarNama.localeCompare(b.pengajarNama));
          setPenggajianList(rows);
          markLoaded('penggajianPengajar');
        },
        (err) => handleSnapError(err, 'penggajianPengajar')
      );
    } else {
      setPenggajianList([]);
      markLoaded('penggajianPengajar');
    }

    const unsubDirosah = onSnapshot(
      buildQuery('dirosah'),
      (snap) => {
        const rows = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<DirosahItem, 'id'>),
          }))
          .sort((a, b) => a.nama.localeCompare(b.nama));
        setDirosahList(rows);
        markLoaded('dirosah');
      },
      (err) => handleSnapError(err, 'dirosah')
    );

    const unsubPengaturan = onSnapshot(
      doc(db, 'pengaturan', 'akademik'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<PengaturanAkademikConfig>;
          const val = Number(data.kkmNilai);
          const safeKkm =
            !Number.isNaN(val) && val >= 0 && val <= 100 ? val : DEFAULT_KKM;
          setKkmNilai(safeKkm);
          setKelasPerJenjang(data.kelasPerJenjang || {});
          setAkademikConfig({
            kkmNilai: safeKkm,
            kelasPerJenjang: data.kelasPerJenjang || {},
            tahunAjaranAktif: data.tahunAjaranAktif || DEFAULT_TAHUN_AJARAN,
            semesterAktif: data.semesterAktif || DEFAULT_SEMESTER,
            tanggalRaport: data.tanggalRaport || '',
            bobotKategori: data.bobotKategori || { ...DEFAULT_BOBOT_KATEGORI },
          });
        } else {
          setKkmNilai(DEFAULT_KKM);
          setKelasPerJenjang({});
          setAkademikConfig({
            kkmNilai: DEFAULT_KKM,
            kelasPerJenjang: {},
            tahunAjaranAktif: DEFAULT_TAHUN_AJARAN,
            semesterAktif: DEFAULT_SEMESTER,
            tanggalRaport: '',
            bobotKategori: { ...DEFAULT_BOBOT_KATEGORI },
          });
        }
      },
      () => {
        setKkmNilai(DEFAULT_KKM);
        setKelasPerJenjang({});
      }
    );

    const unsubIdentitas = onSnapshot(
      doc(db, 'pengaturan', 'identitas'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<IdentitasPondok>;
          setIdentitas({
            namaPondok: data.namaPondok?.trim() || DEFAULT_NAMA_PONDOK,
            logoDataUrl: data.logoDataUrl || '',
            logoPondokUrl: data.logoPondokUrl || '',
            alamatPondok: data.alamatPondok || '',
            namaPengasuh: data.namaPengasuh || '',
            bannerKopUrl: data.bannerKopUrl || '',
            ttdPengasuhUrl: data.ttdPengasuhUrl || '',
            stempelPondokUrl: data.stempelPondokUrl || '',
            previewCoverUrl: data.previewCoverUrl || '',
            watermarkUrl: data.watermarkUrl || '',
            bgHalaman1Url: data.bgHalaman1Url || '',
            bgHalaman2Url: data.bgHalaman2Url || '',
            raportTemplate: data.raportTemplate,
          });
        }
      },
      () => {
        // Ignore if not configured yet
      }
    );

    let unsubAdmins = () => {};
    if (isAdmin) {
      unsubAdmins = onSnapshot(
        collection(db, 'admins'),
        (snap) => {
          const rows = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<StaffAdmin, 'id'>),
          }));
          setStaffList(rows);
        },
        (err) => handleSnapError(err, 'admins')
      );
    }

    return () => {
      window.clearTimeout(safetyTimer);
      unsubSantri();
      unsubDirektoriPengajar();
      unsubPengajar();
      unsubAbsensi();
      unsubLaporan();
      extraUnsubs.forEach((fn) => fn());
      unsubPenggajian();
      unsubDirosah();
      unsubPengaturan();
      unsubIdentitas();
      unsubAdmins();
    };
  }, [authReady, user, isAuthorized, isSuperAdmin, isMuassis, isAdmin, isAsatidz, canAccessPayroll, kelasWaliKey]);

  // Backfill non-financial teacher roster from existing payroll records (runs once per missing teacher for Muassis/Bendahara)
  useEffect(() => {
    if (!canAccessPayroll || dataLoading || !user || pengajarList.length === 0) return;
    const existingIds = new Set(direktoriPengajarList.map((d) => d.id));
    const missing = pengajarList.filter(
      (p) => !existingIds.has(p.id) && !syncedRosterIdsRef.current.has(p.id)
    );
    if (missing.length === 0) return;

    missing.forEach((p) => syncedRosterIdsRef.current.add(p.id));
    const sharedEmails = computeSharedEmailsForJenjang('Semua', staffList, user.email || '');
    const batch = writeBatch(db);
    missing.forEach((p) => {
      batch.set(doc(db, 'direktoriPengajar', p.id), {
        nip: p.nip,
        nama: p.nama,
        jenjang: p.jenjang || 'Semua',
        jabatan: p.jabatan,
        bidangAjar: p.bidangAjar,
        status: p.status,
        sharedWithEmails: sharedEmails,
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    batch.commit().catch(() => {
      // Non-blocking sync; will retry next session if offline
    });
  }, [canAccessPayroll, dataLoading, user, pengajarList, direktoriPengajarList, staffList]);

  if (asyncError) {
    throw asyncError;
  }

  const handleSeedSample = async () => {
    if (!user || !user.email) return;
    setSeeding(true);
    try {
      await seedSamplePesantrenData(user.uid, user.email, staffList, canAccessPayroll);
    } finally {
      setSeeding(false);
    }
  };

  const handleQuickAddLaporan = (santriId?: string) => {
    setPreselectedSantriId(santriId || null);
    setActiveModule('akademik');
    setOpenLaporanSignal((c) => c + 1);
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  if (!authReady || authCheckingRole) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-sm text-slate-500">Memeriksa sesi staf...</div>
      </div>
    );
  }

  if (!user) {
    return <LoginScreen />;
  }

  if (!isAuthorized) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h1 className="text-lg font-bold text-slate-900">
            Akun Belum Terotorisasi
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Akun Google Anda ({user.email}) belum terdaftar sebagai staf Maktab. Berikan informasi di bawah ini kepada Administrator Pondok untuk mendapatkan akses:
          </p>
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1 text-xs">
            <div>
              <span className="text-slate-500">Email:</span>{' '}
              <span className="font-mono text-slate-900">{user.email}</span>
            </div>
            <div>
              <span className="text-slate-500">UID Staf:</span>{' '}
              <span className="font-mono text-slate-900 break-all">{user.uid}</span>
            </div>
          </div>
          <div className="pt-2 flex justify-end">
            <button
              type="button"
              onClick={handleSignOut}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg"
            >
              Keluar & Ganti Akun
            </button>
          </div>
        </div>
      </div>
    );
  }

  const navItems: Array<{
    id: ActiveModule;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    adminOnly?: boolean;
    payrollOnly?: boolean;
    inDev?: boolean;
  }> = isAsatidz
    ? [
        { id: 'akademik', label: 'Input Nilai Dirosah', icon: BookOpen },
        { id: 'raport', label: 'Raport PDF', icon: FileText },
        { id: 'absensi', label: 'Absensi Santri', icon: CalendarCheck },
        { id: 'absensiGuru', label: 'Absensi Guru', icon: UserCheck, inDev: true },
        { id: 'waliPortal', label: 'Hasil Belajar (Wali)', icon: GraduationCap, inDev: true },
        { id: 'santri', label: 'Daftar Santri', icon: Database },
        { id: 'dashboard', label: 'Ringkasan Saya', icon: LayoutDashboard },
      ]
    : [
        { id: 'dashboard', label: 'Pantauan Cepat', icon: LayoutDashboard },
        { id: 'akademik', label: 'Laporan Belajar', icon: BookOpen },
        { id: 'raport', label: 'Raport PDF', icon: FileText },
        { id: 'absensi', label: 'Absensi Santri', icon: CalendarCheck },
        { id: 'absensiGuru', label: 'Absensi Guru', icon: UserCheck, inDev: true },
        { id: 'waliPortal', label: 'Hasil Belajar (Wali)', icon: GraduationCap, inDev: true },
        { id: 'santri', label: 'Database Santri', icon: Database },
        { id: 'penggajian', label: 'Penggajian Pengajar', icon: Wallet, payrollOnly: true },
        { id: 'staf', label: 'Akses Staf', icon: Shield, adminOnly: true },
      ];

  const visibleNavItems = navItems.filter(
    (item) =>
      (!item.adminOnly || isAdmin) &&
      (!item.payrollOnly || canAccessPayroll)
  );

  const activeNavTitle =
    visibleNavItems.find((item) => item.id === activeModule)?.label ||
    MODULE_TITLES[activeModule];
  const resolvedLogoSrc = resolveLogoUrl(identitas) || DEFAULT_FAVICON_URL;

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 print:hidden">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-slate-200">
          <img
            src={resolvedLogoSrc}
            alt={identitas.namaPondok}
            className="w-7 h-7 rounded-md object-contain shrink-0"
          />
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap truncate">
            {identitas.namaPondok}
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeModule === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveModule(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-teal-700' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.inDev && (
                  <span className="text-[10px] font-medium text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded shrink-0">
                    Dev
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="text-xs space-y-0.5">
            <p className="font-semibold text-slate-900 truncate">
              {staffDoc?.displayName || (isSuperAdmin ? 'Developer Sistem' : user.displayName || 'Staf Pondok')}
            </p>
            <p className="text-slate-500 truncate">
              {isSuperAdmin
                ? 'Setup & Teknis'
                : `${staffDoc?.username ? `@${staffDoc.username}` : user.email} · ${
                    staffDoc?.role === 'muassis'
                      ? 'Muassis / Kyai'
                      : staffDoc?.role === 'admin'
                        ? 'Staff TU & Admin'
                        : staffDoc?.role === 'bendahara'
                          ? 'Bendahara'
                          : getJenjangLabel(userJenjangAkses)
                  }`}
            </p>
            {isAsatidz && userDirosahAkses.length > 0 && (
              <p className="text-[11px] text-teal-700 truncate">
                Dirosah: {userDirosahAkses.join(', ')}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Keluar
          </button>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-slate-950/40 flex"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="w-72 max-w-[85vw] bg-white h-full border-r border-slate-200 flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-14 sm:h-16 px-4 sm:px-5 flex items-center justify-between border-b border-slate-200">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={resolvedLogoSrc}
                  alt={identitas.namaPondok}
                  className="w-6 h-6 rounded-md object-contain shrink-0"
                />
                <span className="text-base font-bold text-slate-900 truncate">
                  {identitas.namaPondok}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup menu navigasi"
                className="p-2 text-slate-500 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                const active = activeModule === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveModule(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-3 text-sm font-medium rounded-lg ${
                      active
                        ? 'bg-teal-50 text-teal-800'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.inDev && (
                      <span className="text-[10px] font-medium text-amber-800 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded shrink-0">
                        Dev
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200 space-y-3">
              <div className="text-xs space-y-0.5">
                <p className="font-semibold text-slate-900 truncate">
                  {staffDoc?.displayName || (isSuperAdmin ? 'Developer Sistem' : user.displayName || 'Staf Pondok')}
                </p>
                <p className="text-slate-500 truncate">
                  {isSuperAdmin
                    ? 'Setup & Teknis'
                    : `${staffDoc?.username ? `@${staffDoc.username}` : user.email} · ${
                        staffDoc?.role === 'muassis'
                          ? 'Muassis / Kyai'
                          : staffDoc?.role === 'admin'
                            ? 'Staff TU & Admin'
                            : staffDoc?.role === 'bendahara'
                              ? 'Bendahara'
                              : getJenjangLabel(userJenjangAkses)
                      }`}
                </p>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" />
                Keluar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 print:pl-0 flex flex-col min-w-0">
        <header className="h-14 sm:h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3 sm:gap-8 sticky top-0 z-30 print:hidden">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 -ml-1.5 text-slate-600 hover:text-slate-900 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-xs sm:text-sm text-slate-500 truncate flex items-center gap-2 min-w-0">
              <img
                src={resolvedLogoSrc}
                alt={identitas.namaPondok}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  if (!e.currentTarget.src.endsWith(DEFAULT_FAVICON_URL)) {
                    e.currentTarget.src = DEFAULT_FAVICON_URL;
                  }
                }}
                className="w-6 h-6 sm:w-7 sm:h-7 rounded-md object-contain shrink-0"
              />
              <span className="font-semibold sm:font-medium text-slate-900 sm:text-slate-600 truncate max-w-[140px] sm:max-w-[220px]">
                {identitas.namaPondok}
              </span>
              <span className="hidden sm:inline text-slate-300 shrink-0">/</span>
              <span className="hidden sm:inline font-semibold text-slate-900 truncate">
                {activeNavTitle}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <a
              href={buildWaDevHref({
                pondok: identitas.namaPondok,
                role: isSuperAdmin
                  ? 'Developer'
                  : staffDoc?.role === 'muassis'
                    ? 'Muassis'
                    : staffDoc?.role === 'admin'
                      ? 'Staff TU & Admin'
                      : staffDoc?.role === 'bendahara'
                        ? 'Bendahara'
                        : 'Asatidz',
                modul: activeNavTitle,
              })}
              aria-label="Hubungi bantuan developer"
              title="Bantuan Developer"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 min-h-[36px] text-xs font-medium text-emerald-900 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100/80 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-3.5 h-3.5 shrink-0 text-emerald-800" />
              <span>WA Dev</span>
            </a>
            <button
              type="button"
              onClick={() => handleQuickAddLaporan()}
              className="px-3 sm:px-4 py-2 min-h-[36px] text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {isAsatidz ? 'Input Nilai' : 'Catat Laporan'}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {dataLoading ? (
            <div className="space-y-6">
              <div className="h-8 w-64 bg-slate-200/70 rounded-lg animate-pulse" />
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-28 bg-white border border-slate-200 rounded-xl p-5"
                  >
                    <div className="h-3 w-24 bg-slate-200/70 rounded" />
                    <div className="h-7 w-16 bg-slate-200/70 rounded mt-4" />
                  </div>
                ))}
              </div>
              <div className="h-64 bg-white border border-slate-200 rounded-xl" />
            </div>
          ) : (
            <>
              {(activeModule === 'dashboard' ||
                (activeModule === 'penggajian' && !canAccessPayroll) ||
                (activeModule === 'staf' && !isAdmin)) && (
                <DashboardView
                  santriList={santriList}
                  pengajarCount={
                    canAccessPayroll ? pengajarList.length : direktoriPengajarList.length
                  }
                  absensiList={absensiList}
                  laporanList={laporanList}
                  penggajianList={penggajianList}
                  kkmNilai={kkmNilai}
                  userJenjangAkses={userJenjangAkses}
                  userDirosahAkses={userDirosahAkses}
                  isAsatidz={isAsatidz}
                  canAccessPayroll={canAccessPayroll}
                  isAdmin={isAdmin}
                  onNavigate={setActiveModule}
                  onQuickAddLaporan={() => handleQuickAddLaporan()}
                  onSeedSample={handleSeedSample}
                  seeding={seeding}
                />
              )}

              {activeModule === 'santri' && (
                <SantriView
                  santriList={santriList}
                  absensiList={absensiList}
                  laporanList={laporanList}
                  staffList={staffList}
                  kkmNilai={kkmNilai}
                  kelasPerJenjang={kelasPerJenjang}
                  currentUserUid={user.uid}
                  currentUserEmail={user.email || ''}
                  isAdmin={isAdmin}
                  userJenjangAkses={userJenjangAkses}
                  onAddLaporanForSantri={(id) => handleQuickAddLaporan(id)}
                />
              )}

              {activeModule === 'absensi' && (
                <AbsensiView
                  santriList={santriList}
                  absensiList={absensiList}
                  staffList={staffList}
                  currentUserUid={user.uid}
                  currentUserEmail={user.email || ''}
                  userJenjangAkses={userJenjangAkses}
                />
              )}

              {activeModule === 'absensiGuru' && (
                <AbsensiGuruView
                  direktoriPengajarList={direktoriPengajarList}
                  userJenjangAkses={userJenjangAkses}
                />
              )}

              {activeModule === 'waliPortal' && (
                <PortalWaliView
                  mode="live"
                  santriList={santriList}
                  laporanList={laporanList}
                  dirosahList={dirosahList}
                  kkmNilai={kkmNilai}
                  initialUnlocked={false}
                />
              )}

              {activeModule === 'raport' && (
                <RaportPrintView
                  santriList={santriList}
                  laporanList={laporanList}
                  absensiList={absensiList}
                  identitas={identitas}
                  akademikConfig={akademikConfig}
                  initialSantriId={raportSantriId}
                  waliKelasName={
                    userKelasWali.length > 0 ? staffDoc?.displayName || '' : ''
                  }
                />
              )}

              {activeModule === 'akademik' && (
                <AkademikView
                  santriList={santriList}
                  pengajarList={direktoriPengajarList}
                  laporanList={laporanList}
                  dirosahList={dirosahList}
                  staffList={staffList}
                  kkmNilai={kkmNilai}
                  kelasPerJenjang={kelasPerJenjang}
                  akademikConfig={akademikConfig}
                  currentUserUid={user.uid}
                  currentUserEmail={user.email || ''}
                  currentUserDisplayName={
                    staffDoc?.displayName || user.displayName || ''
                  }
                  isAdmin={isAdmin}
                  isAsatidz={isAsatidz}
                  canAccessPayroll={canAccessPayroll}
                  userJenjangAkses={userJenjangAkses}
                  userDirosahAkses={userDirosahAkses}
                  userKelasWali={userKelasWali}
                  preselectedSantriId={preselectedSantriId}
                  openCreateSignal={openLaporanSignal}
                  onClearPreselected={() => setPreselectedSantriId(null)}
                  onPrintRaport={(santriId) => {
                    setRaportSantriId(santriId);
                    setActiveModule('raport');
                  }}
                />
              )}

              {activeModule === 'penggajian' && canAccessPayroll && (
                <PenggajianView
                  pengajarList={pengajarList}
                  direktoriPengajarList={direktoriPengajarList}
                  penggajianList={penggajianList}
                  laporanList={laporanList}
                  staffList={staffList}
                  currentUserUid={user.uid}
                  currentUserEmail={user.email || ''}
                  isMuassis={isMuassis}
                />
              )}

              {activeModule === 'staf' && isAdmin && (
                <PengaturanStafView
                  staffList={staffList}
                  currentUserUid={user.uid}
                  isSuperAdmin={isSuperAdmin}
                  isMuassis={isMuassis}
                  identitas={identitas}
                  akademikConfig={akademikConfig}
                  santriList={santriList}
                  direktoriPengajarList={direktoriPengajarList}
                  pengajarList={pengajarList}
                  absensiList={absensiList}
                  laporanList={laporanList}
                  penggajianList={penggajianList}
                  dirosahList={dirosahList}
                />
              )}
            </>
          )}
        </main>
      </div>

      <BantuanQnaModal
        open={bantuanModal.open}
        reason={bantuanModal.reason}
        onClose={() => setBantuanModal({ open: false, reason: 'manual' })}
        pondok={identitas.namaPondok}
        role={
          isSuperAdmin
            ? 'Developer'
            : staffDoc?.role === 'muassis'
              ? 'Muassis'
              : staffDoc?.role === 'admin'
                ? 'Staff TU & Admin'
                : staffDoc?.role === 'bendahara'
                  ? 'Bendahara'
                  : 'Asatidz'
        }
        modul={activeNavTitle}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainWorkspace />
    </ErrorBoundary>
  );
}

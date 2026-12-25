import React, { useEffect, useMemo, useState } from 'react';
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  Check,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  estimateIdentitasBase64Length,
  resolveLogoUrl,
} from '../lib/branding';
import {
  createStaffAuthAccount,
  db,
  FIREBASE_PROJECT_ID,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  computePayrollSharedEmails,
  computeSharedEmailsForJenjang,
  DEFAULT_DIROSAH_BY_JENJANG,
  getJenjangLabel,
  getKelasOptionsForJenjang,
  JENJANG_LIST,
} from '../lib/jenjangConfig';
import { buildPreviewBundle } from '../lib/previewData';
import {
  normalizeRaportTemplate,
  sanitizeTemplateForFirestore,
} from '../lib/raportTemplates';
import {
  AbsensiSantri,
  ASSET_MAX_LENGTH,
  BobotKategori,
  DEFAULT_BOBOT_KATEGORI,
  DEFAULT_FAVICON_URL,
  DEFAULT_KKM,
  DEFAULT_NAMA_PONDOK,
  DEFAULT_SEMESTER,
  DEFAULT_TAHUN_AJARAN,
  DirektoriPengajar,
  DirosahItem,
  FIELD_LIMITS,
  IdentitasPondok,
  JenjangAkses,
  LaporanAkademik,
  Pengajar,
  PengaturanAkademikConfig,
  PenggajianPengajar,
  RaportTemplateConfig,
  Santri,
  SemesterAktif,
  StaffAdmin,
  StaffRole,
} from '../types/pesantren';
import { AssetSlotInput } from './AssetSlotInput';
import { RaportPrintView } from './RaportPrintView';
import { RaportTemplateEditor } from './RaportTemplateEditor';

interface PengaturanStafViewProps {
  staffList: StaffAdmin[];
  currentUserUid: string;
  isSuperAdmin: boolean;
  isMuassis: boolean;
  identitas: IdentitasPondok;
  akademikConfig?: PengaturanAkademikConfig;
  santriList: Santri[];
  direktoriPengajarList: DirektoriPengajar[];
  pengajarList: Pengajar[];
  absensiList: AbsensiSantri[];
  laporanList: LaporanAkademik[];
  penggajianList: PenggajianPengajar[];
  dirosahList: DirosahItem[];
}

export const PengaturanStafView: React.FC<PengaturanStafViewProps> = ({
  staffList,
  currentUserUid,
  isSuperAdmin,
  isMuassis,
  identitas,
  akademikConfig,
  santriList,
  direktoriPengajarList,
  pengajarList,
  absensiList,
  laporanList,
  penggajianList,
  dirosahList,
}) => {
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<StaffRole>('akademik');
  const [jenjangAkses, setJenjangAkses] = useState<JenjangAkses>('TPQ');
  const [dirosahAkses, setDirosahAkses] = useState<string[]>([]);
  const [pengajarId, setPengajarId] = useState<string>('');
  const [kelasWali, setKelasWali] = useState<string[]>([]);
  const [editingStaff, setEditingStaff] = useState<StaffAdmin | null>(null);

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsConsoleSetup, setNeedsConsoleSetup] = useState(false);
  const [createdInfo, setCreatedInfo] = useState<{
    username: string;
    password: string;
    displayName: string;
    jenjangAkses: JenjangAkses;
    dirosahAkses: string[];
  } | null>(null);
  const [copied, setCopied] = useState(false);

  // Pondok window branding & Kop Raport assets state (local draft isolated from live view)
  const [namaPondokDraft, setNamaPondokDraft] = useState(identitas.namaPondok);
  const [alamatPondokDraft, setAlamatPondokDraft] = useState(identitas.alamatPondok || '');
  const [namaPengasuhDraft, setNamaPengasuhDraft] = useState(identitas.namaPengasuh || '');
  const [logoPondokDraft, setLogoPondokDraft] = useState(
    identitas.logoPondokUrl || identitas.logoDataUrl || ''
  );
  const [bannerKopDraft, setBannerKopDraft] = useState(identitas.bannerKopUrl || '');
  const [ttdPengasuhDraft, setTtdPengasuhDraft] = useState(identitas.ttdPengasuhUrl || '');
  const [stempelPondokDraft, setStempelPondokDraft] = useState(identitas.stempelPondokUrl || '');
  const [previewCoverDraft, setPreviewCoverDraft] = useState(identitas.previewCoverUrl || '');
  const [watermarkDraft, setWatermarkDraft] = useState(identitas.watermarkUrl || '');
  const [bgHalaman1Draft, setBgHalaman1Draft] = useState(identitas.bgHalaman1Url || '');
  const [bgHalaman2Draft, setBgHalaman2Draft] = useState(identitas.bgHalaman2Url || '');
  const [raportTemplateDraft, setRaportTemplateDraft] = useState<RaportTemplateConfig>(() =>
    normalizeRaportTemplate(identitas.raportTemplate)
  );
  const [savingBranding, setSavingBranding] = useState(false);
  const [brandingError, setBrandingError] = useState<string | null>(null);
  const [brandingSaved, setBrandingSaved] = useState(false);
  const [showRaportPreview, setShowRaportPreview] = useState(false);

  // Pengaturan Raport & Bobot Kategori state
  const [tahunAjaranDraft, setTahunAjaranDraft] = useState(
    akademikConfig?.tahunAjaranAktif || DEFAULT_TAHUN_AJARAN
  );
  const [semesterDraft, setSemesterDraft] = useState<SemesterAktif>(
    akademikConfig?.semesterAktif || DEFAULT_SEMESTER
  );
  const [tanggalRaportDraft, setTanggalRaportDraft] = useState(
    akademikConfig?.tanggalRaport || ''
  );
  const [bobotDraft, setBobotDraft] = useState<BobotKategori>(
    akademikConfig?.bobotKategori || { ...DEFAULT_BOBOT_KATEGORI }
  );
  const [savingAkademikCfg, setSavingAkademikCfg] = useState(false);
  const [akademikCfgError, setAkademikCfgError] = useState<string | null>(null);
  const [akademikCfgSaved, setAkademikCfgSaved] = useState(false);

  const previewBundle = useMemo(() => buildPreviewBundle(), []);

  useEffect(() => {
    setNamaPondokDraft(identitas.namaPondok);
    setAlamatPondokDraft(identitas.alamatPondok || '');
    setNamaPengasuhDraft(identitas.namaPengasuh || '');
    setLogoPondokDraft(identitas.logoPondokUrl || identitas.logoDataUrl || '');
    setBannerKopDraft(identitas.bannerKopUrl || '');
    setTtdPengasuhDraft(identitas.ttdPengasuhUrl || '');
    setStempelPondokDraft(identitas.stempelPondokUrl || '');
    setPreviewCoverDraft(identitas.previewCoverUrl || '');
    setWatermarkDraft(identitas.watermarkUrl || '');
    setBgHalaman1Draft(identitas.bgHalaman1Url || '');
    setBgHalaman2Draft(identitas.bgHalaman2Url || '');
    setRaportTemplateDraft(normalizeRaportTemplate(identitas.raportTemplate));
  }, [identitas]);

  useEffect(() => {
    if (!akademikConfig) return;
    setTahunAjaranDraft(akademikConfig.tahunAjaranAktif || DEFAULT_TAHUN_AJARAN);
    setSemesterDraft(akademikConfig.semesterAktif || DEFAULT_SEMESTER);
    setTanggalRaportDraft(akademikConfig.tanggalRaport || '');
    setBobotDraft(akademikConfig.bobotKategori || { ...DEFAULT_BOBOT_KATEGORI });
  }, [akademikConfig]);

  const identitasDraftObject: IdentitasPondok = useMemo(
    () => ({
      namaPondok: namaPondokDraft.trim() || DEFAULT_NAMA_PONDOK,
      logoDataUrl: logoPondokDraft.length <= ASSET_MAX_LENGTH.logoDataUrl ? logoPondokDraft : '',
      logoPondokUrl: logoPondokDraft.length <= ASSET_MAX_LENGTH.logoPondokUrl ? logoPondokDraft : '',
      alamatPondok: alamatPondokDraft.trim().slice(0, FIELD_LIMITS.ALAMAT_PONDOK_MAX),
      namaPengasuh: namaPengasuhDraft.trim().slice(0, FIELD_LIMITS.NAMA_MAX),
      bannerKopUrl: bannerKopDraft,
      ttdPengasuhUrl: ttdPengasuhDraft,
      stempelPondokUrl: stempelPondokDraft,
      previewCoverUrl: previewCoverDraft,
      watermarkUrl: watermarkDraft,
      bgHalaman1Url: bgHalaman1Draft,
      bgHalaman2Url: bgHalaman2Draft,
      raportTemplate: raportTemplateDraft,
    }),
    [
      namaPondokDraft,
      alamatPondokDraft,
      namaPengasuhDraft,
      logoPondokDraft,
      bannerKopDraft,
      ttdPengasuhDraft,
      stempelPondokDraft,
      previewCoverDraft,
      watermarkDraft,
      bgHalaman1Draft,
      bgHalaman2Draft,
      raportTemplateDraft,
    ]
  );

  const totalBase64Bytes = useMemo(
    () => estimateIdentitasBase64Length(identitasDraftObject),
    [identitasDraftObject]
  );

  const akademikDraftObject: PengaturanAkademikConfig = useMemo(
    () => ({
      kkmNilai: akademikConfig?.kkmNilai ?? DEFAULT_KKM,
      kelasPerJenjang: akademikConfig?.kelasPerJenjang,
      tahunAjaranAktif: tahunAjaranDraft.trim() || DEFAULT_TAHUN_AJARAN,
      semesterAktif: semesterDraft,
      tanggalRaport: tanggalRaportDraft,
      bobotKategori: bobotDraft,
    }),
    [akademikConfig, tahunAjaranDraft, semesterDraft, tanggalRaportDraft, bobotDraft]
  );

  const handleSaveBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    setBrandingError(null);
    setBrandingSaved(false);
    const cleanPondok = namaPondokDraft.trim().slice(0, 80);
    if (cleanPondok.length < 2) {
      setBrandingError('Nama pondok / aplikasi minimal 2 karakter.');
      return;
    }
    if (totalBase64Bytes > ASSET_MAX_LENGTH.totalBudgetBytes) {
      setBrandingError(
        `Total ukuran file gambar upload (~${Math.round(totalBase64Bytes / 1024)} KB) melebihi batas aman ${Math.round(ASSET_MAX_LENGTH.totalBudgetBytes / 1024)} KB per dokumen. Gunakan tautan URL HTTPS untuk banner/cover.`
      );
      return;
    }

    const legacyLogo =
      logoPondokDraft.length <= ASSET_MAX_LENGTH.logoDataUrl ? logoPondokDraft : '';
    const modernLogo =
      logoPondokDraft.length <= ASSET_MAX_LENGTH.logoPondokUrl ? logoPondokDraft : '';

    setSavingBranding(true);
    try {
      await setDoc(doc(db, 'pengaturan', 'identitas'), {
        namaPondok: cleanPondok,
        logoDataUrl: legacyLogo,
        logoPondokUrl: modernLogo,
        alamatPondok: alamatPondokDraft.trim().slice(0, FIELD_LIMITS.ALAMAT_PONDOK_MAX),
        namaPengasuh: namaPengasuhDraft.trim().slice(0, FIELD_LIMITS.NAMA_MAX),
        bannerKopUrl: bannerKopDraft,
        ttdPengasuhUrl: ttdPengasuhDraft,
        stempelPondokUrl: stempelPondokDraft,
        previewCoverUrl: previewCoverDraft,
        watermarkUrl: watermarkDraft,
        bgHalaman1Url: bgHalaman1Draft,
        bgHalaman2Url: bgHalaman2Draft,
        raportTemplate: sanitizeTemplateForFirestore(raportTemplateDraft),
        updatedBy: currentUserUid,
        updatedAt: serverTimestamp(),
      });
      setBrandingSaved(true);
      window.setTimeout(() => setBrandingSaved(false), 3000);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'pengaturan/identitas');
    } finally {
      setSavingBranding(false);
    }
  };

  const handleSaveAkademikConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setAkademikCfgError(null);
    setAkademikCfgSaved(false);
    const totalBobot =
      (Number(bobotDraft.harian) || 0) +
      (Number(bobotDraft.pts) || 0) +
      (Number(bobotDraft.pas) || 0) +
      (Number(bobotDraft.praktikHafalan) || 0);
    if (totalBobot !== 100) {
      setAkademikCfgError(`Total bobot penilaian harus 100% (saat ini ${totalBobot}%).`);
      return;
    }
    setSavingAkademikCfg(true);
    try {
      await setDoc(doc(db, 'pengaturan', 'akademik'), {
        kkmNilai: akademikConfig?.kkmNilai ?? DEFAULT_KKM,
        ...(akademikConfig?.kelasPerJenjang ? { kelasPerJenjang: akademikConfig.kelasPerJenjang } : {}),
        tahunAjaranAktif: tahunAjaranDraft.trim().slice(0, FIELD_LIMITS.TAHUN_AJARAN_MAX),
        semesterAktif: semesterDraft,
        tanggalRaport: tanggalRaportDraft,
        bobotKategori: {
          harian: Math.min(100, Math.max(0, Number(bobotDraft.harian) || 0)),
          pts: Math.min(100, Math.max(0, Number(bobotDraft.pts) || 0)),
          pas: Math.min(100, Math.max(0, Number(bobotDraft.pas) || 0)),
          praktikHafalan: Math.min(100, Math.max(0, Number(bobotDraft.praktikHafalan) || 0)),
        },
        updatedBy: currentUserUid,
        updatedAt: serverTimestamp(),
      });
      setAkademikCfgSaved(true);
      window.setTimeout(() => setAkademikCfgSaved(false), 3000);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'pengaturan/akademik');
    } finally {
      setSavingAkademikCfg(false);
    }
  };

  const allKelasOptions = useMemo(() => {
    const opts: string[] = [];
    JENJANG_LIST.forEach((j) => {
      getKelasOptionsForJenjang(j, akademikConfig?.kelasPerJenjang).forEach((k) => {
        opts.push(`${j} - ${k}`);
      });
    });
    return opts;
  }, [akademikConfig?.kelasPerJenjang]);

  const toggleKelasWali = (label: string) => {
    setKelasWali((prev) =>
      prev.includes(label)
        ? prev.filter((item) => item !== label)
        : prev.length < FIELD_LIMITS.KELAS_WALI_MAX
          ? [...prev, label]
          : prev
    );
  };

  const availableDirosahOptions = useMemo(() => {
    const jenjangTargets = jenjangAkses === 'Semua' ? JENJANG_LIST : [jenjangAkses];
    const seen = new Set<string>();
    const combined: string[] = [];

    dirosahList
      .filter((d) => jenjangAkses === 'Semua' || d.jenjang === jenjangAkses || d.jenjang === 'Semua')
      .forEach((d) => {
        const key = d.nama.trim().toLowerCase();
        if (key && !seen.has(key)) {
          seen.add(key);
          combined.push(d.nama.trim());
        }
      });

    jenjangTargets.forEach((j) => {
      (DEFAULT_DIROSAH_BY_JENJANG[j] || []).forEach((item) => {
        const key = item.nama.trim().toLowerCase();
        if (key && !seen.has(key)) {
          seen.add(key);
          combined.push(item.nama.trim());
        }
      });
    });

    dirosahAkses.forEach((d) => {
      const key = d.trim().toLowerCase();
      if (key && !seen.has(key)) {
        seen.add(key);
        combined.push(d.trim());
      }
    });

    return combined;
  }, [dirosahList, jenjangAkses, dirosahAkses]);

  const toggleDirosahSelection = (nama: string) => {
    setDirosahAkses((prev) =>
      prev.includes(nama)
        ? prev.filter((item) => item !== nama)
        : prev.length < 20
          ? [...prev, nama]
          : prev
    );
  };

  const resetForm = () => {
    setEditingStaff(null);
    setUsername('');
    setDisplayName('');
    setPassword('');
    setRole('akademik');
    setJenjangAkses('TPQ');
    setDirosahAkses([]);
    setPengajarId('');
    setKelasWali([]);
    setErrorMsg(null);
  };

  const startEditStaff = (staff: StaffAdmin) => {
    setEditingStaff(staff);
    setUsername(staff.username || '');
    setDisplayName(staff.displayName);
    setPassword('');
    setRole(staff.role);
    setJenjangAkses(staff.jenjangAkses || 'Semua');
    setDirosahAkses(staff.dirosahAkses || []);
    setPengajarId(staff.pengajarId || '');
    setKelasWali(staff.kelasWali || []);
    setErrorMsg(null);
    setCreatedInfo(null);
  };

  const syncSharedEmailsAcrossCollections = async (nextStaffList: StaffAdmin[]) => {
    const updates: Array<{
      col: string;
      id: string;
      sharedWithEmails: string[];
      jenjang?: string;
    }> = [];

    santriList.forEach((s) => {
      const jenjang = s.jenjang || 'Madin';
      updates.push({
        col: 'santri',
        id: s.id,
        jenjang,
        sharedWithEmails: computeSharedEmailsForJenjang(jenjang, nextStaffList),
      });
    });

    absensiList.forEach((a) => {
      const jenjang = a.jenjang || 'Madin';
      updates.push({
        col: 'absensiSantri',
        id: a.id,
        jenjang,
        sharedWithEmails: computeSharedEmailsForJenjang(jenjang, nextStaffList),
      });
    });

    laporanList.forEach((l) => {
      const jenjang = l.jenjang || 'Madin';
      updates.push({
        col: 'laporanAkademik',
        id: l.id,
        jenjang,
        sharedWithEmails: computeSharedEmailsForJenjang(jenjang, nextStaffList),
      });
    });

    direktoriPengajarList.forEach((p) => {
      const jenjang = p.jenjang || 'Semua';
      updates.push({
        col: 'direktoriPengajar',
        id: p.id,
        jenjang,
        sharedWithEmails: computeSharedEmailsForJenjang('Semua', nextStaffList),
      });
    });

    if (isMuassis) {
      pengajarList.forEach((p) => {
        updates.push({
          col: 'pengajar',
          id: p.id,
          sharedWithEmails: computePayrollSharedEmails(nextStaffList),
        });
      });

      penggajianList.forEach((g) => {
        updates.push({
          col: 'penggajianPengajar',
          id: g.id,
          sharedWithEmails: computePayrollSharedEmails(nextStaffList),
        });
      });
    }

    dirosahList.forEach((d) => {
      const jenjang = d.jenjang || 'Semua';
      updates.push({
        col: 'dirosah',
        id: d.id,
        jenjang,
        sharedWithEmails: computeSharedEmailsForJenjang(jenjang, nextStaffList),
      });
    });

    for (let i = 0; i < updates.length; i += 400) {
      const chunk = updates.slice(i, i + 400);
      const batch = writeBatch(db);
      chunk.forEach(({ col, id, sharedWithEmails, jenjang }) => {
        const payload: Record<string, unknown> = {
          sharedWithEmails,
          updatedAt: serverTimestamp(),
        };
        if (jenjang) {
          payload.jenjang = jenjang;
        }
        batch.update(doc(db, col, id), payload);
      });
      await batch.commit();
    }
  };

  const handleSubmitStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNeedsConsoleSetup(false);
    setCreatedInfo(null);

    const cleanName = displayName.trim();
    const effectiveJenjang: JenjangAkses =
      role === 'muassis' || role === 'admin' || role === 'bendahara'
        ? 'Semua'
        : jenjangAkses;
    const effectiveDirosah = role === 'akademik' ? dirosahAkses.slice(0, 20) : [];

    if (cleanName.length < 2) {
      setErrorMsg('Nama lengkap staf minimal 2 karakter.');
      return;
    }
    if (!isSuperAdmin && role === 'muassis') {
      setErrorMsg('Akun Muassis / Kyai Pondok dibuat melalui akun setup developer.');
      return;
    }
    if (!isMuassis && role === 'bendahara') {
      setErrorMsg('Akun Bendahara (keuangan) hanya dapat dibuat oleh Muassis / Kyai Pondok.');
      return;
    }

    if (editingStaff) {
      setSaving(true);
      try {
        await updateDoc(doc(db, 'admins', editingStaff.id), {
          displayName: cleanName.slice(0, 100),
          role,
          jenjangAkses: effectiveJenjang,
          dirosahAkses: effectiveDirosah,
          pengajarId: role === 'akademik' ? pengajarId : '',
          kelasWali: role === 'akademik' ? kelasWali.slice(0, FIELD_LIMITS.KELAS_WALI_MAX) : [],
          updatedAt: serverTimestamp(),
        });

        const nextStaffList = staffList.map((s) =>
          s.id === editingStaff.id
            ? {
                ...s,
                displayName: cleanName.slice(0, 100),
                role,
                jenjangAkses: effectiveJenjang,
                dirosahAkses: effectiveDirosah,
                pengajarId: role === 'akademik' ? pengajarId : '',
                kelasWali: role === 'akademik' ? kelasWali.slice(0, FIELD_LIMITS.KELAS_WALI_MAX) : [],
              }
            : s
        );
        await syncSharedEmailsAcrossCollections(nextStaffList);
        resetForm();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `admins/${editingStaff.id}`);
      } finally {
        setSaving(false);
      }
      return;
    }

    const cleanUsername = username.trim().toLowerCase();
    if (
      cleanUsername.length < 3 ||
      cleanUsername.length > 50 ||
      !FIELD_LIMITS.USERNAME_PATTERN.test(cleanUsername)
    ) {
      setErrorMsg(
        'Username minimal 3 karakter dan hanya boleh menggunakan huruf kecil, angka, titik (.), garis bawah (_), atau tanda hubung (-).'
      );
      return;
    }
    if (staffList.some((s) => s.username === cleanUsername)) {
      setErrorMsg(`Username "${cleanUsername}" sudah terdaftar. Gunakan username lain.`);
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Kata sandi minimal 6 karakter.');
      return;
    }

    setSaving(true);
    try {
      const { uid: newUid, email: staffEmail } = await createStaffAuthAccount(
        cleanUsername,
        password
      );

      const newStaffEntry: StaffAdmin = {
        id: newUid,
        uid: newUid,
        username: cleanUsername,
        email: staffEmail,
        displayName: cleanName.slice(0, 100),
        role,
        jenjangAkses: effectiveJenjang,
        dirosahAkses: effectiveDirosah,
        pengajarId: role === 'akademik' ? pengajarId : '',
        kelasWali: role === 'akademik' ? kelasWali.slice(0, FIELD_LIMITS.KELAS_WALI_MAX) : [],
        createdBy: currentUserUid,
      };

      await setDoc(doc(db, 'admins', newUid), {
        uid: newStaffEntry.uid,
        username: newStaffEntry.username,
        email: newStaffEntry.email,
        displayName: newStaffEntry.displayName,
        role: newStaffEntry.role,
        jenjangAkses: newStaffEntry.jenjangAkses,
        dirosahAkses: effectiveDirosah,
        pengajarId: role === 'akademik' ? pengajarId : '',
        kelasWali: role === 'akademik' ? kelasWali.slice(0, FIELD_LIMITS.KELAS_WALI_MAX) : [],
        createdBy: currentUserUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await syncSharedEmailsAcrossCollections([...staffList, newStaffEntry]);

      setCreatedInfo({
        username: cleanUsername,
        password,
        displayName: cleanName,
        jenjangAkses: effectiveJenjang,
        dirosahAkses: effectiveDirosah,
      });
      setUsername('');
      setDisplayName('');
      setPassword('');
      setDirosahAkses([]);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (
        code === 'auth/operation-not-allowed' ||
        code === 'auth/admin-restricted-operation'
      ) {
        setNeedsConsoleSetup(true);
        setErrorMsg(
          'Penyedia login Email/Password belum diaktifkan di Firebase Console.'
        );
      } else if (code === 'auth/email-already-in-use') {
        setErrorMsg(
          `Username "${cleanUsername}" sudah pernah dibuat di sistem autentikasi. Gunakan variasi username lain.`
        );
      } else {
        handleFirestoreError(err, OperationType.CREATE, 'admins');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteStaff = async (staff: StaffAdmin) => {
    if (staff.uid === currentUserUid) return;
    if (staff.role === 'muassis' && !isSuperAdmin) return;
    if (staff.role === 'bendahara' && !isMuassis) return;
    try {
      await deleteDoc(doc(db, 'admins', staff.id));
      if (editingStaff?.id === staff.id) {
        resetForm();
      }
      const remaining = staffList.filter((s) => s.id !== staff.id);
      await syncSharedEmailsAcrossCollections(remaining);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `admins/${staff.id}`);
    }
  };

  const handleCopyCredentials = () => {
    if (!createdInfo) return;
    const dirosahLine =
      createdInfo.dirosahAkses.length > 0
        ? `\nDirosah Diampu: ${createdInfo.dirosahAkses.join(', ')}`
        : '';
    const text = `Akses Maktab Pondok Pesantren\nNama: ${createdInfo.displayName}\nAkses Jenjang: ${getJenjangLabel(createdInfo.jenjangAkses)}${dirosahLine}\nUsername: ${createdInfo.username}\nKata Sandi: ${createdInfo.password}`;
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const roleLabels: Record<StaffRole, string> = {
    muassis: 'Muassis / Kyai Pondok (Penuh & Keuangan)',
    akademik: 'Guru / Asatidz (Meja Kerja Dirosah)',
    bendahara: 'Bendahara (Keuangan & Gaji)',
    admin: 'Staff TU & Admin (Semua Data & Nilai)',
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
          Akun & Hak Akses Asatidz & Staf
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Atur peran Staff TU & Admin (akses penuh non-keuangan), meja kerja Asatidz, serta identitas logo jendela website pondok
        </p>
      </div>

      {/* Modal Preview Raport dari Draft Pengaturan (tidak menimpa tampilan klien live) */}
      {showRaportPreview && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 overflow-y-auto p-3 sm:p-6">
          <div className="max-w-5xl mx-auto bg-slate-50 rounded-2xl p-4 sm:p-6 shadow-xl">
            <RaportPrintView
              santriList={santriList.length > 0 ? santriList : previewBundle.santri}
              laporanList={laporanList.length > 0 ? laporanList : previewBundle.laporan}
              absensiList={absensiList.length > 0 ? absensiList : previewBundle.absensi}
              identitas={identitasDraftObject}
              akademikConfig={akademikDraftObject}
              isPreview={true}
              previewBannerText="Pratinjau memakai DRAFT lokal Pengaturan (belum disimpan ke server). Perubahan aset hanya terlihat oleh klien setelah Anda menekan Simpan Identitas & Aset."
              onClose={() => setShowRaportPreview(false)}
            />
          </div>
        </div>
      )}

      {/* Identitas, Kop Raport & Aset Visual Pondok */}
      <form
        onSubmit={handleSaveBranding}
        className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Identitas, Kop Raport & Aset Visual Pondok
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Mengatur logo tab/sidebar, kop surat raport, tanda tangan pengasuh, stempel, sampul, dan watermark (mendukung Upload terkompresi atau URL HTTPS).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg max-w-full">
              <img
                src={resolveLogoUrl(identitasDraftObject) || DEFAULT_FAVICON_URL}
                alt="Pratinjau Tab"
                className="w-4 h-4 rounded object-contain shrink-0"
              />
              <span className="text-xs text-slate-700 font-medium truncate max-w-[160px]">
                {namaPondokDraft.trim() || DEFAULT_NAMA_PONDOK}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowRaportPreview(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg"
            >
              <FileText className="w-3.5 h-3.5" />
              Preview Raport
            </button>
          </div>
        </div>

        {brandingError && (
          <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {brandingError}
          </p>
        )}
        {brandingSaved && (
          <p className="text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
            Identitas pondok, informasi kop, dan aset visual berhasil diperbarui.
          </p>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="nama-pondok-input"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Nama Pondok / Judul Jendela
            </label>
            <input
              id="nama-pondok-input"
              type="text"
              required
              maxLength={80}
              value={namaPondokDraft}
              onChange={(e) => setNamaPondokDraft(e.target.value)}
              placeholder="Contoh: PP. Darul Hikmah"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>
          <div>
            <label
              htmlFor="nama-pengasuh-input"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Nama Pengasuh / Kyai (TTD Raport)
            </label>
            <input
              id="nama-pengasuh-input"
              type="text"
              maxLength={FIELD_LIMITS.NAMA_MAX}
              value={namaPengasuhDraft}
              onChange={(e) => setNamaPengasuhDraft(e.target.value)}
              placeholder="Contoh: KH. Abdullah Faqih"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>
          <div>
            <label
              htmlFor="alamat-pondok-input"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Alamat Lengkap Kop Raport
            </label>
            <input
              id="alamat-pondok-input"
              type="text"
              maxLength={FIELD_LIMITS.ALAMAT_PONDOK_MAX}
              value={alamatPondokDraft}
              onChange={(e) => setAlamatPondokDraft(e.target.value)}
              placeholder="Jl. Pesantren No. 1, Kec. ..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          <AssetSlotInput
            slotKey="logoPondokUrl"
            value={logoPondokDraft}
            onChange={(val) => {
              setLogoPondokDraft(val);
              setBrandingSaved(false);
            }}
            fallbackSrc={DEFAULT_FAVICON_URL}
            description="Logo sidebar, favicon tab browser, & kop raport."
          />
          <AssetSlotInput
            slotKey="bannerKopUrl"
            value={bannerKopDraft}
            onChange={(val) => {
              setBannerKopDraft(val);
              setBrandingSaved(false);
            }}
            description="Opsional: gambar banner kop surat siap cetak."
          />
          <AssetSlotInput
            slotKey="ttdPengasuhUrl"
            value={ttdPengasuhDraft}
            onChange={(val) => {
              setTtdPengasuhDraft(val);
              setBrandingSaved(false);
            }}
            description="TTD digital transparan pengasuh pondok."
          />
          <AssetSlotInput
            slotKey="stempelPondokUrl"
            value={stempelPondokDraft}
            onChange={(val) => {
              setStempelPondokDraft(val);
              setBrandingSaved(false);
            }}
            description="Stempel resmi transparan pada area pengesahan."
          />
          <AssetSlotInput
            slotKey="previewCoverUrl"
            value={previewCoverDraft}
            onChange={(val) => {
              setPreviewCoverDraft(val);
              setBrandingSaved(false);
            }}
            description="Opsional: gambar sampul preview raport."
          />
          <AssetSlotInput
            slotKey="watermarkUrl"
            value={watermarkDraft}
            onChange={(val) => {
              setWatermarkDraft(val);
              setBrandingSaved(false);
            }}
            description="Opsional: watermark halus di belakang tabel nilai."
          />
        </div>

        <RaportTemplateEditor
          value={raportTemplateDraft}
          onChange={(next) => {
            setRaportTemplateDraft(next);
            setBrandingSaved(false);
          }}
          bgHalaman1Url={bgHalaman1Draft}
          bgHalaman2Url={bgHalaman2Draft}
          onChangeBg1={(val) => {
            setBgHalaman1Draft(val);
            setBrandingSaved(false);
          }}
          onChangeBg2={(val) => {
            setBgHalaman2Draft(val);
            setBrandingSaved(false);
          }}
        />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <p className="text-[11px] text-slate-500">
            Penggunaan file upload (inline):{' '}
            <strong
              className={
                totalBase64Bytes > ASSET_MAX_LENGTH.totalBudgetBytes
                  ? 'text-red-700'
                  : 'text-slate-700'
              }
            >
              ~{Math.round(totalBase64Bytes / 1024)} KB
            </strong>{' '}
            / {Math.round(ASSET_MAX_LENGTH.totalBudgetBytes / 1024)} KB batas aman. Gunakan URL HTTPS jika aset berukuran besar.
          </p>
          <button
            type="submit"
            disabled={savingBranding}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors shrink-0"
          >
            {savingBranding ? 'Menyimpan...' : 'Simpan Identitas & Aset'}
          </button>
        </div>
      </form>

      {/* Pengaturan Tahun Ajaran, Semester & Bobot Kategori Nilai */}
      <form
        onSubmit={handleSaveAkademikConfig}
        className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Pengaturan Raport, Semester & Bobot Nilai
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Dipakai otomatis pada cetak Raport PDF dan perhitungan nilai berbobot opsional (total bobot 100%).
            </p>
          </div>
          <span className="text-xs font-medium text-slate-600 tabular-nums">
            Total Bobot:{' '}
            <strong>
              {(Number(bobotDraft.harian) || 0) +
                (Number(bobotDraft.pts) || 0) +
                (Number(bobotDraft.pas) || 0) +
                (Number(bobotDraft.praktikHafalan) || 0)}
              %
            </strong>
          </span>
        </div>

        {akademikCfgError && (
          <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {akademikCfgError}
          </p>
        )}
        {akademikCfgSaved && (
          <p className="text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
            Pengaturan raport & bobot kategori nilai berhasil disimpan.
          </p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Tahun Ajaran Aktif
            </label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.TAHUN_AJARAN_MAX}
              value={tahunAjaranDraft}
              onChange={(e) => setTahunAjaranDraft(e.target.value)}
              placeholder="2026/2027"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Semester Aktif
            </label>
            <select
              value={semesterDraft}
              onChange={(e) => setSemesterDraft(e.target.value as SemesterAktif)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            >
              <option value="Ganjil">Ganjil</option>
              <option value="Genap">Genap</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Tanggal Penetapan Raport
            </label>
            <input
              type="date"
              value={tanggalRaportDraft}
              onChange={(e) => setTanggalRaportDraft(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {(
            [
              { key: 'harian', label: 'Harian / Tugas (%)' },
              { key: 'pts', label: 'PTS / UTS (%)' },
              { key: 'pas', label: 'PAS / UAS (%)' },
              { key: 'praktikHafalan', label: 'Praktik / Hafalan (%)' },
            ] as Array<{ key: keyof BobotKategori; label: string }>
          ).map((item) => (
            <div key={item.key}>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                {item.label}
              </label>
              <input
                type="number"
                min={0}
                max={100}
                value={bobotDraft[item.key] ?? 0}
                onChange={(e) =>
                  setBobotDraft((prev) => ({
                    ...prev,
                    [item.key]: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                  }))
                }
                className="w-full px-3 py-2 text-sm tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>
          ))}
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingAkademikCfg}
            className="px-5 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors"
          >
            {savingAkademikCfg ? 'Menyimpan...' : 'Simpan Pengaturan Raport'}
          </button>
        </div>
      </form>

      {needsConsoleSetup && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 space-y-2.5 text-sm text-amber-950">
          <p className="font-semibold">
            Aktifkan Metode Login Email/Password di Firebase Console (Sekali Saja)
          </p>
          <ol className="list-decimal list-inside space-y-1 text-amber-900">
            <li>
              Buka halaman{' '}
              <a
                href={`https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/providers`}
                target="_blank"
                rel="noreferrer"
                className="underline font-medium inline-flex items-center gap-1"
              >
                Sign-in method di Firebase Console
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              .
            </li>
            <li>Klik <strong>Email/Password</strong>, aktifkan tombol <strong>Enable</strong>, lalu klik <strong>Save</strong>.</li>
            <li>Kembali ke halaman ini dan klik ulang <strong>Buat Akun Asatidz</strong>.</li>
          </ol>
        </div>
      )}

      {createdInfo && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 text-sm text-emerald-950">
            <p className="font-semibold">
              Akun untuk {createdInfo.displayName} ({getJenjangLabel(createdInfo.jenjangAkses)}) berhasil dibuat.
            </p>
            <p className="font-mono text-xs text-emerald-900">
              Username: <strong>{createdInfo.username}</strong> · Kata Sandi:{' '}
              <strong>{createdInfo.password}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyCredentials}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-emerald-900 bg-white border border-emerald-300 hover:bg-emerald-100/50 rounded-lg shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Tersalin' : 'Salin Info Login'}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmitStaff}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-4 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">
              {editingStaff
                ? `Ubah Akses · @${editingStaff.username || editingStaff.email}`
                : 'Buat Akun Guru / Staf Baru'}
            </h2>
            {editingStaff && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800"
              >
                <X className="w-3.5 h-3.5" />
                Batal
              </button>
            )}
          </div>

          {errorMsg && !needsConsoleSetup && (
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {errorMsg}
            </p>
          )}

          {!editingStaff && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Username Masuk
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Contoh: guru_tpq_maryam"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
              <p className="text-xs text-slate-400 mt-1">
                Huruf kecil, angka, titik (.), garis bawah (_), atau tanda hubung (-).
              </p>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nama Lengkap Guru / Staf
            </label>
            <input
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Contoh: Ustadzah Siti Maryam"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          {!editingStaff && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Kata Sandi Awal
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full pl-3 pr-10 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Sembunyikan sandi' : 'Lihat sandi'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Peran Akses
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as StaffRole)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              >
                <option value="akademik">Guru / Asatidz (Meja Kerja Dirosah)</option>
                <option value="admin">Staff TU & Admin (Semua Data & Nilai)</option>
                {isMuassis && (
                  <option value="bendahara">Bendahara (Keuangan & Gaji)</option>
                )}
                {isSuperAdmin && (
                  <option value="muassis">Muassis / Kyai Pondok</option>
                )}
              </select>
              {!isMuassis && (
                <p className="text-[11px] text-slate-400 mt-1">
                  Akses keuangan & akun Bendahara dikelola khusus oleh Muassis / Kyai Pondok.
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Sub Kategori Jenjang
              </label>
              <select
                disabled={role === 'muassis' || role === 'admin' || role === 'bendahara'}
                value={
                  role === 'muassis' || role === 'admin' || role === 'bendahara'
                    ? 'Semua'
                    : jenjangAkses
                }
                onChange={(e) => setJenjangAkses(e.target.value as JenjangAkses)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              >
                <option value="TPQ">Khusus TPQ</option>
                <option value="Madin">Khusus Madin</option>
                <option value="Sekolah">Khusus Sekolah</option>
                <option value="Semua">Semua Jenjang</option>
              </select>
            </div>
          </div>

          {role === 'akademik' && (
            <div className="space-y-4 pt-1">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tautkan ke Data Guru (Direktori Pengajar)
                </label>
                <select
                  value={pengajarId}
                  onChange={(e) => setPengajarId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                >
                  <option value="">Belum ditautkan (opsional)</option>
                  {direktoriPengajarList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nama} ({p.nip} · {p.jenjang})
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500 mt-1">
                  Menghubungkan akun login asatidz ke data guru non-keuangan (tidak membuka akses gaji).
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-medium text-slate-700">
                    Kelas Binaan Wali Kelas (Maks {FIELD_LIMITS.KELAS_WALI_MAX})
                  </label>
                  {kelasWali.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setKelasWali([])}
                      className="text-[11px] font-medium text-slate-500 hover:text-slate-800"
                    >
                      Reset ({kelasWali.length})
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                  {allKelasOptions.map((label) => {
                    const selected = kelasWali.includes(label);
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() => toggleKelasWali(label)}
                        className={`px-2 py-1 text-[11px] font-medium rounded border transition-colors ${
                          selected
                            ? 'bg-teal-700 text-white border-teal-700'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Wali kelas dapat melihat rekap nilai & absensi seluruh santri di kelasnya, menambahkan catatan wali, mengunci nilai, serta mencetak Raport PDF.
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-medium text-slate-700">
                    Dirosah / Pelajaran yang Diampu
                  </label>
                  {dirosahAkses.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setDirosahAkses([])}
                      className="text-[11px] font-medium text-slate-500 hover:text-slate-800"
                    >
                      Reset ({dirosahAkses.length})
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                  {availableDirosahOptions.map((item) => {
                    const selected = dirosahAkses.includes(item);
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => toggleDirosahSelection(item)}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors ${
                          selected
                            ? 'bg-teal-700 text-white border-teal-700'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {item}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Pilih satu atau beberapa dirosah agar meja kerja asatidz hanya menampilkan pelajaran tersebut. Biarkan kosong jika asatidz boleh menginput semua dirosah pada jenjangnya.
                </p>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors"
          >
            {editingStaff ? (
              saving ? 'Menyimpan...' : 'Simpan Perubahan Akses'
            ) : (
              <>
                <Plus className="w-4 h-4" />
                {saving ? 'Membuat Akun...' : 'Buat Akun Asatidz'}
              </>
            )}
          </button>
        </form>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 sm:px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">
              Daftar Akun Asatidz & Staf ({staffList.length})
            </h2>
          </div>
          {staffList.length === 0 ? (
            <div className="p-6 text-sm text-slate-500">
              Belum ada akun guru/staf yang dibuat. Buat akun di formulir dan tentukan akses jenjang serta dirosah yang diampu.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {staffList.map((st) => {
                const canManageRow =
                  st.uid !== currentUserUid &&
                  (st.role !== 'muassis' || isSuperAdmin) &&
                  (st.role !== 'bendahara' || isMuassis);
                return (
                  <div
                    key={st.id}
                    className="px-4 sm:px-5 py-3.5 flex items-start sm:items-center justify-between gap-3 text-sm"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-slate-900 truncate">{st.displayName}</p>
                      <p className="text-xs text-slate-500 break-words">
                        <span className="font-mono font-semibold text-slate-800">
                          @{st.username || st.email}
                        </span>{' '}
                        · {roleLabels[st.role] || st.role} ·{' '}
                        <span className="font-medium text-teal-700">
                          {getJenjangLabel(st.jenjangAkses || 'Semua')}
                        </span>
                      </p>
                      {st.role === 'akademik' && (
                        <div className="text-[11px] text-slate-500 mt-0.5 space-y-0.5">
                          <p className="line-clamp-2 sm:truncate">
                            Dirosah:{' '}
                            {st.dirosahAkses && st.dirosahAkses.length > 0
                              ? st.dirosahAkses.join(', ')
                              : 'Semua dirosah jenjang'}
                          </p>
                          {(st.pengajarId || (st.kelasWali && st.kelasWali.length > 0)) && (
                            <p className="text-teal-700">
                              {st.pengajarId
                                ? `Guru: ${direktoriPengajarList.find((p) => p.id === st.pengajarId)?.nama || st.pengajarId}`
                                : ''}
                              {st.pengajarId && st.kelasWali && st.kelasWali.length > 0 ? ' · ' : ''}
                              {st.kelasWali && st.kelasWali.length > 0
                                ? `Wali Kelas: ${st.kelasWali.join(', ')}`
                                : ''}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                    {canManageRow && (
                      <div className="inline-flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEditStaff(st)}
                          className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md"
                          aria-label={`Ubah akses ${st.displayName}`}
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteStaff(st)}
                          className="p-2 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md"
                          aria-label={`Cabut akses ${st.displayName}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

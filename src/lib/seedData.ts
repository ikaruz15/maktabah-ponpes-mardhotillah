import { doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { getCurrentMonthISO, getTodayISO } from './format';
import { computePayrollSharedEmails, computeSharedEmailsForJenjang } from './jenjangConfig';
import { StaffAdmin } from '../types/pesantren';

export async function seedSamplePesantrenData(
  uid: string,
  userEmail: string,
  staffList: StaffAdmin[],
  includePayroll = false
): Promise<void> {
  const today = getTodayISO();
  const currentMonth = getCurrentMonthISO();

  const emailsTPQ = computeSharedEmailsForJenjang('TPQ', staffList, userEmail);
  const emailsMadin = computeSharedEmailsForJenjang('Madin', staffList, userEmail);
  const emailsSekolah = computeSharedEmailsForJenjang('Sekolah', staffList, userEmail);
  const emailsSemua = computeSharedEmailsForJenjang('Semua', staffList, userEmail);
  const emailsPayroll = computePayrollSharedEmails(staffList, userEmail);

  const emailsFor = (j: 'TPQ' | 'Madin' | 'Sekolah') =>
    j === 'TPQ' ? emailsTPQ : j === 'Madin' ? emailsMadin : emailsSekolah;

  const sampleSantri = [
    {
      id: 'santri-2019-0001',
      nis: 'PPMT010120190001',
      namaLengkap: 'Ahmad Fauzan Al-Hafidz',
      jenisKelamin: 'Putra',
      jenjang: 'Madin' as const,
      kelasMarhalah: 'Wustha 2',
      asrama: 'Asrama Al-Farabi',
      namaWali: 'Bpk. H. Sulaiman',
      kontakWali: '0812-3456-7801',
      status: 'Menetap',
      targetHafalanJuz: 10,
      capaianHafalanJuz: 7,
    },
    {
      id: 'santri-2022-0002',
      nis: 'PPMT100720220002',
      namaLengkap: 'Muhammad Zidni Ilman',
      jenisKelamin: 'Putra',
      jenjang: 'TPQ' as const,
      kelasMarhalah: 'Jilid 4',
      asrama: 'Non-Asrama / Sore',
      namaWali: 'Bpk. Rahmat Hidayat',
      kontakWali: '0813-9821-4402',
      status: 'Kalong',
      targetHafalanJuz: 2,
      capaianHafalanJuz: 1,
    },
    {
      id: 'santri-2021-0003',
      nis: 'PPMT150720210003',
      namaLengkap: 'Aisyah Azzahra Putri',
      jenisKelamin: 'Putri',
      jenjang: 'Madin' as const,
      kelasMarhalah: 'Ulya 1',
      asrama: 'Asrama Khadijah',
      namaWali: 'Ibu Hj. Fatimah',
      kontakWali: '0856-7712-9003',
      status: 'Menetap',
      targetHafalanJuz: 15,
      capaianHafalanJuz: 12,
    },
    {
      id: 'santri-2023-0004',
      nis: 'PPMT120720230004',
      namaLengkap: 'Nadia Safira Kamilah',
      jenisKelamin: 'Putri',
      jenjang: 'Sekolah' as const,
      kelasMarhalah: 'Kelas 8A (SMP)',
      asrama: 'Asrama Aisyah',
      namaWali: 'Bpk. Hendra Kusuma',
      kontakWali: '0811-2290-3304',
      status: 'Menetap',
      targetHafalanJuz: 5,
      capaianHafalanJuz: 4,
    },
    {
      id: 'santri-2024-0005',
      nis: 'PPMT180720240005',
      namaLengkap: 'Rafiandra Rizky Pratama',
      jenisKelamin: 'Putra',
      jenjang: 'TPQ' as const,
      kelasMarhalah: 'Jilid 2',
      asrama: 'Non-Asrama / Sore',
      namaWali: 'Ibu Nurhayati',
      kontakWali: '0821-5501-1105',
      status: 'Kalong',
      targetHafalanJuz: 1,
      capaianHafalanJuz: 0.5,
    },
    {
      id: 'santri-2019-0006',
      nis: 'PPMT050720190006',
      namaLengkap: 'Hafshah Maulida Hasan',
      jenisKelamin: 'Putri',
      jenjang: 'Sekolah' as const,
      kelasMarhalah: 'Kelas 12 (Alumni MA)',
      asrama: 'Alumni',
      namaWali: 'Bpk. Drs. Hasanuddin',
      kontakWali: '0819-4432-8806',
      status: 'Alumni',
      targetHafalanJuz: 8,
      capaianHafalanJuz: 8,
    },
  ] as const;

  const samplePengajar = [
    {
      id: 'ust-001',
      nip: 'UST-001',
      nama: 'Ustadz H. Abdullah Mansyur, Lc.',
      jenjang: 'Madin' as const,
      jabatan: 'Pengampu Kitab & Tahfidz Madin',
      bidangAjar: 'Fiqih & Tahfidz',
      gajiPokok: 3200000,
      tunjanganTetap: 850000,
      honorPerSesi: 65000,
      status: 'Aktif',
    },
    {
      id: 'ust-002',
      nip: 'UST-002',
      nama: 'Ustadz Muhammad Yusuf, S.Pd.I',
      jenjang: 'Sekolah' as const,
      jabatan: 'Guru Mapel Sekolah Formal',
      bidangAjar: 'Matematika & PAI',
      gajiPokok: 2800000,
      tunjanganTetap: 600000,
      honorPerSesi: 55000,
      status: 'Aktif',
    },
    {
      id: 'ust-003',
      nip: 'UST-003',
      nama: 'Ustadzah Siti Maryam, Al-Hafidzah',
      jenjang: 'TPQ' as const,
      jabatan: 'Koordinator Pengajar TPQ',
      bidangAjar: "Yanbu'a & Tajwid Dasar",
      gajiPokok: 2400000,
      tunjanganTetap: 550000,
      honorPerSesi: 45000,
      status: 'Aktif',
    },
    {
      id: 'ust-004',
      nip: 'UST-004',
      nama: 'Ustadz Ahmad Baihaqi',
      jenjang: 'Semua' as const,
      jabatan: 'Musyrif Lintas Jenjang',
      bidangAjar: 'Bahasa Arab & Pembinaan Akhlak',
      gajiPokok: 2600000,
      tunjanganTetap: 500000,
      honorPerSesi: 50000,
      status: 'Aktif',
    },
  ] as const;

  try {
    const masterBatch = writeBatch(db);
    for (const s of sampleSantri) {
      masterBatch.set(doc(db, 'santri', s.id), {
        nis: s.nis,
        namaLengkap: s.namaLengkap,
        jenisKelamin: s.jenisKelamin,
        jenjang: s.jenjang,
        kelasMarhalah: s.kelasMarhalah,
        asrama: s.asrama,
        namaWali: s.namaWali,
        kontakWali: s.kontakWali,
        status: s.status,
        targetHafalanJuz: s.targetHafalanJuz,
        capaianHafalanJuz: s.capaianHafalanJuz,
        sharedWithEmails: emailsFor(s.jenjang),
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const p of samplePengajar) {
      masterBatch.set(doc(db, 'direktoriPengajar', p.id), {
        nip: p.nip,
        nama: p.nama,
        jenjang: p.jenjang,
        jabatan: p.jabatan,
        bidangAjar: p.bidangAjar,
        status: p.status,
        sharedWithEmails: emailsSemua,
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (includePayroll) {
        masterBatch.set(doc(db, 'pengajar', p.id), {
          nip: p.nip,
          nama: p.nama,
          jenjang: p.jenjang,
          jabatan: p.jabatan,
          bidangAjar: p.bidangAjar,
          gajiPokok: p.gajiPokok,
          tunjanganTetap: p.tunjanganTetap,
          honorPerSesi: p.honorPerSesi,
          status: p.status,
          sharedWithEmails: emailsPayroll,
          createdBy: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
    await masterBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'santri & pengajar (seed)');
  }

  try {
    const childBatch = writeBatch(db);

    const absensiStatuses: Array<{ status: 'Hadir' | 'Sakit' | 'Izin' | 'Alfa'; catatan: string }> = [
      { status: 'Hadir', catatan: '' },
      { status: 'Hadir', catatan: '' },
      { status: 'Hadir', catatan: '' },
      { status: 'Hadir', catatan: '' },
      { status: 'Sakit', catatan: 'Izin istirahat (demam ringan)' },
      { status: 'Izin', catatan: 'Izin acara keluarga sampai Ahad sore' },
    ];

    sampleSantri.forEach((s, idx) => {
      const att = absensiStatuses[idx];
      const absensiId = `${today}_${s.id}`;
      childBatch.set(doc(db, 'absensiSantri', absensiId), {
        santriId: s.id,
        santriNama: s.namaLengkap,
        jenjang: s.jenjang,
        kelasMarhalah: s.kelasMarhalah,
        tanggal: today,
        sesi: 'Harian',
        status: att.status,
        catatan: att.catatan,
        sharedWithEmails: emailsFor(s.jenjang),
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    const sampleLaporan = [
      {
        id: 'lap-2026-001',
        santriId: 'santri-2026-001',
        santriNama: 'Ahmad Fauzan Al-Hafidz',
        jenjang: 'Madin' as const,
        kelasMarhalah: 'Wustha 2',
        pengajarId: 'ust-001',
        pengajarNama: 'Ustadz H. Abdullah Mansyur, Lc.',
        periode: 'Pekan 1 · Des 2026',
        jenisPeriode: 'Pekanan',
        tanggalInput: today,
        hafalanSuratTerakhir: 'Nadhom Imrithi Bait 1-45',
        capaianJuz: 7,
        nilaiTahfidz: 92,
        kitabMateri: 'Fathul Qarib (Fiqih Lanjutan)',
        nilaiDiniyah: 88,
        nilaiAkhlak: 94,
        aspekTambahan: [
          { nama: 'Nahwu Shorof', nilai: 89 },
          { nama: "Qira'atul Kutub", nilai: 91 },
        ],
        nilaiSyafaat: 0,
        predikat: 'Mumtaz',
        catatanPerkembangan:
          'Pemahaman kaidah fiqih dan kelancaran membaca kitab gundul sangat baik.',
      },
      {
        id: 'lap-2026-002',
        santriId: 'santri-2026-002',
        santriNama: 'Muhammad Zidni Ilman',
        jenjang: 'TPQ' as const,
        kelasMarhalah: 'Jilid 4',
        pengajarId: 'ust-003',
        pengajarNama: 'Ustadzah Siti Maryam, Al-Hafidzah',
        periode: 'Pekan 1 · Des 2026',
        jenisPeriode: 'Pekanan',
        tanggalInput: today,
        hafalanSuratTerakhir: "Yanbu'a Jilid 4 hal. 26 / Al-Ghasyiyah",
        capaianJuz: 1,
        nilaiTahfidz: 86,
        kitabMateri: 'Doa Harian & Surat Pendek',
        nilaiDiniyah: 84,
        nilaiAkhlak: 90,
        aspekTambahan: [
          { nama: 'Kelancaran Makhraj', nilai: 85 },
          { nama: 'Menulis Huruf Hijaiyah', nilai: 88 },
        ],
        nilaiSyafaat: 0,
        predikat: 'Jayyid Jiddan',
        catatanPerkembangan:
          'Makhraj huruf qalqalah sudah tepat; siap naik ke evaluasi jilid berikutnya.',
      },
      {
        id: 'lap-2026-003',
        santriId: 'santri-2026-004',
        santriNama: 'Nadia Safira Kamilah',
        jenjang: 'Sekolah' as const,
        kelasMarhalah: 'Kelas 8A (SMP)',
        pengajarId: 'ust-002',
        pengajarNama: 'Ustadz Muhammad Yusuf, S.Pd.I',
        periode: 'Desember 2026',
        jenisPeriode: 'Bulanan',
        tanggalInput: today,
        hafalanSuratTerakhir: 'Kompetensi Aljabar & Sistem Persamaan',
        capaianJuz: 4,
        nilaiTahfidz: 91,
        kitabMateri: 'Matematika',
        nilaiDiniyah: 89,
        nilaiAkhlak: 93,
        aspekTambahan: [
          { nama: 'Matematika', nilai: 92 },
          { nama: 'IPA', nilai: 88 },
          { nama: 'Bahasa Indonesia', nilai: 90 },
        ],
        nilaiSyafaat: 0,
        predikat: 'Mumtaz',
        catatanPerkembangan:
          'Aktif saat praktikum dan menyelesaikan seluruh tugas proyek tepat waktu.',
      },
      {
        id: 'lap-2026-004',
        santriId: 'santri-2026-005',
        santriNama: 'Rafiandra Rizky Pratama',
        jenjang: 'TPQ' as const,
        kelasMarhalah: 'Jilid 2',
        pengajarId: 'ust-003',
        pengajarNama: 'Ustadzah Siti Maryam, Al-Hafidzah',
        periode: 'Pekan 1 · Des 2026',
        jenisPeriode: 'Pekanan',
        tanggalInput: today,
        hafalanSuratTerakhir: 'Iqro Jilid 2 hal. 14 / An-Nas',
        capaianJuz: 0.5,
        nilaiTahfidz: 64,
        kitabMateri: "Yanbu'a / Iqro Dasar",
        nilaiDiniyah: 68,
        nilaiAkhlak: 75,
        aspekTambahan: [{ nama: 'Kelancaran Makhraj', nilai: 62 }],
        nilaiSyafaat: 0,
        predikat: 'Perlu Bimbingan',
        catatanPerkembangan:
          'Perlu latihan tambahan membedakan panjang harakat mad thabi’i.',
      },
    ];

    for (const lap of sampleLaporan) {
      childBatch.set(doc(db, 'laporanAkademik', lap.id), {
        ...lap,
        sharedWithEmails: emailsFor(lap.jenjang),
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (includePayroll) {
      const sessionCounts = [24, 22, 24, 20];
      const payStatuses: Array<'Dibayar' | 'Disetujui' | 'Draf'> = [
        'Dibayar',
        'Disetujui',
        'Disetujui',
        'Draf',
      ];

      samplePengajar.forEach((p, idx) => {
        const sesi = sessionCounts[idx];
        const totalHonor = sesi * p.honorPerSesi;
        const totalGaji = p.gajiPokok + p.tunjanganTetap + totalHonor;
        const slipId = `${currentMonth}_${p.id}`;
        childBatch.set(doc(db, 'penggajianPengajar', slipId), {
          pengajarId: p.id,
          pengajarNama: p.nama,
          jabatan: p.jabatan,
          bulanTahun: currentMonth,
          jumlahSesiHadir: sesi,
          gajiPokok: p.gajiPokok,
          tunjanganTetap: p.tunjanganTetap,
          honorPerSesi: p.honorPerSesi,
          totalHonorMengajar: totalHonor,
          potongan: 0,
          totalGaji,
          statusPembayaran: payStatuses[idx],
          catatan: 'Terintegrasi dengan kegiatan mengajar bulanan',
          sharedWithEmails: emailsPayroll,
          createdBy: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
    }

    await childBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'child collections (seed)');
  }
}

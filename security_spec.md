# Security Specification — Maktab HRIS & Akademik Pondok Pesantren

## 1. Data Invariants
1. **Verified Authentication**: Every read and write requires `request.auth != null && request.auth.token.email_verified == true`.
2. **Identity & Creator Integrity**: Every newly created record must stamp `createdBy == request.auth.uid`, and `createdBy` + `createdAt` remain immutable on update.
3. **Temporal Integrity**: `createdAt == request.time` on create; `updatedAt == request.time` on update.
4. **Relational Existence**:
   - `absensiSantri` documents cannot be created unless the referenced `santriId` exists in `/santri/{santriId}`.
   - `laporanAkademik` documents cannot be created unless both `/santri/{santriId}` and `/pengajar/{pengajarId}` exist.
   - `penggajianPengajar` documents cannot be created unless `/pengajar/{pengajarId}` exists.
5. **Terminal State Locking**: Once a `penggajianPengajar` slip reaches `statusPembayaran == 'Dibayar'`, non-admin staff cannot modify or delete it; only `isAdmin()` can override/correct it.
6. **Privilege Escalation Prevention**: Only `isSuperAdmin()` (bootstrapped owner email) or an existing `admin` in `/admins/{uid}` can create, update, or delete `/admins/{adminId}` staff role records. Users cannot self-assign roles.
7. **PII Isolation & Query Enforcement**: Staff email addresses in `/admins` are readable only by the owner (`adminId == request.auth.uid`) or an admin. Every `allow list` rule evaluates `resource.data` directly without `get()`/`exists()` calls.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated Read/Write**: Read `/santri` with `auth: null` -> `PERMISSION_DENIED`.
2. **Unverified Email Spoofing**: Request with `email: 'muhamadaliidris97@gmail.com'` and `email_verified: false` -> `PERMISSION_DENIED`.
3. **Self-Assigned Admin Role Escalation**: Non-admin user attempts `setDoc('/admins/' + uid, { role: 'admin', ... })` -> `PERMISSION_DENIED`.
4. **Shadow Field Injection on Santri**: Create `/santri/s1` including ghost field `isVip: true` -> `PERMISSION_DENIED` (blocked by `keys().hasOnly(...)`).
5. **Identity Spoofing (`createdBy` Forgery)**: Create `/santri/s1` with `createdBy: 'other-uid'` -> `PERMISSION_DENIED`.
6. **Client-Forged Timestamp**: Create `/santri/s1` with `createdAt: '2020-01-01'` instead of `request.time` -> `PERMISSION_DENIED`.
7. **Path Variable ID Poisoning**: Create `/santri/invalid$id!with/junk` -> `PERMISSION_DENIED` (blocked by `isValidId`).
8. **Orphaned Attendance Record**: Create `/absensiSantri/a1` referencing non-existent `santriId: 'ghost-santri'` -> `PERMISSION_DENIED` (blocked by `exists(...)`).
9. **Orphaned Academic Report**: Create `/laporanAkademik/r1` referencing non-existent `pengajarId: 'ghost-teacher'` -> `PERMISSION_DENIED`.
10. **Value Poisoning on Score/Numeric Range**: Create `/laporanAkademik/r1` with `nilaiTahfidz: 999` or `capaianJuz: 45` -> `PERMISSION_DENIED`.
11. **Terminal Payroll Tampering**: Non-admin staff updates `/penggajianPengajar/p1` when `existing().statusPembayaran == 'Dibayar'` -> `PERMISSION_DENIED`.
12. **Oversized Array / String Exhaustion (DoW)**: Create `/santri/s1` with `namaLengkap` length > 120 or `sharedWithEmails` size > 10 -> `PERMISSION_DENIED`.

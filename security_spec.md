# Security Specification — WARTELSUS DIGITAL

## 1. Data Invariants
1. **Single Authorized Administrator**: Only the verified Google account matching the configured administrator email (`benylakz19@gmail.com`) with `email_verified == true` may read, list, create, update, or delete documents in `wbp`, `nomor_telepon`, `transaksi`, and `pengaturan`.
2. **No Shadow Fields**: Every write payload must satisfy `keys().hasAll(...)` and `keys().hasOnly(...)` matching `firebase-blueprint.json`.
3. **Immutable Ownership & Timestamps**: `createdByUid` and `createdAt` are immutable after creation; `createdAt` (on create) and `updatedAt` (on create/update) must equal `request.time`.
4. **Relational Consistency**: Creating a `nomor_telepon` or `transaksi` document requires that the referenced `wbp/{wbpId}` exists (`exists(...)`), and creating a `transaksi` requires the referenced WBP to have `status == 'Aktif'`.
5. **Bounded Arrays & Strings**: `daftarPetugas` in `pengaturan` is bounded to `1..20` entries, and all string fields enforce explicit `.size()` bounds.

## 2. The Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read on `/wbp/WBP-001`.
2. Signed-in user with a different email (`attacker@gmail.com`) reading `/transaksi`.
3. Signed-in user with matching email (`benylakz19@gmail.com`) but `email_verified: false` (Email Spoofing).
4. Shadow field injection on `/wbp/WBP-999` (`{ ..., isAdmin: true }`).
5. Oversized ID poisoning (`/wbp/${'A'.repeat(200)}`).
6. Invalid `blok` enum (`blok: "Z"`) on `/wbp/WBP-001`.
7. Client-forged `createdAt` timestamp (`createdAt: "2020-01-01"`) instead of server `request.time`.
8. Mutating immutable `createdAt` or `createdByUid` during `/wbp/WBP-001` update.
9. Orphaned `nomor_telepon` creation referencing non-existent `wbpId: "WBP-MISSING"`.
10. Orphaned or inactive WBP `transaksi` creation (`wbpId` missing or `status == "Nonaktif"`).
11. Unbounded `daftarPetugas` array (`size > 20`) or non-string element in `/pengaturan/umum`.
12. Unauthorized access to any unlisted collection (`/users/123` or `/admins/123`).

# Security Specification — WARTELSUS DIGITAL

## 1. Data Invariants
1. **Loginless Operational Access (By User Request)**: Any officer/operator can read, list, create, update, and record wartelsus transactions directly without email login.
2. **No Shadow Fields**: Every write payload must satisfy `keys().hasAll(...)` and `keys().hasOnly(...)` matching `firebase-blueprint.json`.
3. **Immutable Audit & Timestamps**: `id`, `wbpId` (on `nomor_telepon`), `createdByUid`, and `createdAt` are immutable after creation; `createdAt` (on create) and `updatedAt` (on create/update) must equal `request.time`. `wbp`, `nomor_telepon`, and `pengaturan` documents cannot be deleted.
4. **Relational Consistency**: Creating a `nomor_telepon` or `transaksi` document requires that the referenced `wbp/{wbpId}` exists (`exists(...)`), and creating a `transaksi` requires the referenced WBP to have `status == 'Aktif'` and the referenced phone number to have `aktif == true`.
5. **Bounded Arrays & Strings**: `daftarPetugas` in `pengaturan` is bounded to `1..20` entries, and all string fields enforce explicit `.size()` bounds.

## 2. Adversarial Payloads (Expected: PERMISSION_DENIED)
1. Shadow field injection on `/wbp/WBP-999` (`{ ..., isAdmin: true }`).
2. Oversized ID poisoning (`/wbp/${'A'.repeat(200)}`).
3. Invalid `blok` enum (`blok: "Z"`) on `/wbp/WBP-001`.
4. Client-forged `createdAt` timestamp (`createdAt: "2020-01-01"`) instead of server `request.time`.
5. Mutating immutable `createdAt` or `createdByUid` during `/wbp/WBP-001` update.
6. Orphaned `nomor_telepon` creation referencing non-existent `wbpId: "WBP-MISSING"`.
7. Orphaned or inactive WBP `transaksi` creation (`wbpId` missing or `status == "Nonaktif"`).
8. Unbounded `daftarPetugas` array (`size > 20`) or non-string element in `/pengaturan/umum`.
9. Deleting a `wbp` or `nomor_telepon` document instead of toggling status.
10. Access to any unlisted collection (`/users/123` or `/admins/123`).

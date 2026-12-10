# Security Specification — Cadence Cloud Sync

## Data Invariants
1. All cloud documents live under `/users/{userId}/...` and belong strictly to that authenticated, email-verified user (`request.auth.uid == userId && request.auth.token.email_verified == true`).
2. Every document embeds `ownerId == request.auth.uid`, which is immutable after creation (`incoming().ownerId == existing().ownerId`).
3. Every `create` and `update` validates exact allowed keys (`hasAll` / `hasOnly` on create, `affectedKeys().hasOnly(...)` action branches on update), string lengths, numeric ranges, and server timestamps (`request.time`).
4. Listening history entries are append-only (`allow update: if false`).
5. No blanket `allow list` or `allow read: if isSignedIn()` rules exist; every `list` rule explicitly verifies `resource.data.ownerId == request.auth.uid`.

## Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated read on `/users/u1/tracks/t1` -> denied (`request.auth == null`).
2. Cross-user read by `u2` on `/users/u1/tracks/t1` -> denied (`uid != userId`).
3. Unverified email user (`email_verified: false`) writing `/users/u1/tracks/t1` -> denied.
4. Identity spoofing: `u1` creates track with `ownerId: "u2"` -> denied.
5. Shadow field injection: `u1` creates track with extra `"isAdmin": true` -> denied (`hasOnly`).
6. Resource exhaustion: `u1` creates track with 5,000-char `title` -> denied (`title.size() <= 200`).
7. Invalid ID poisoning: `u1` creates `/users/u1/tracks/bad id!` -> denied (`isValidId`).
8. Invalid enum format: `u1` creates track with `format: "EXE"` -> denied.
9. Client timestamp forgery: `u1` creates track with past `createdAt` instead of `request.time` -> denied.
10. Immutable field mutation: `u1` updates track to change `createdAt` or `ownerId` -> denied.
11. Unbounded playlist array: `u1` writes playlist with 501 `trackIds` -> denied (`trackIds.size() <= 500`).
12. History tampering: `u1` attempts `update` on `/users/u1/listeningHistory/e1` -> denied (`allow update: if false`).

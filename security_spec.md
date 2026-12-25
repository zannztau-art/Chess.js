# Security Specification — chess.js Firestore Rules

## 1. Data Invariants
1. All player PII (`email`, `provider`) lives exclusively in `users_private/{uid}` and is readable/writable only by `request.auth.uid == uid`.
2. Public leaderboard profiles in `players/{uid}` contain zero PII. On creation, ELO must start at `1200` and all counters (`gamesPlayed`, `wins`, `losses`, `draws`) must be `0`.
3. On profile updates, only two explicit action branches are permitted: (a) profile appearance (`displayName`, `photoURL`, `updatedAt`), or (b) bounded single-match ELO update (`gamesPlayed == old + 1`, `abs(newElo - oldElo) <= 64`, `wins + losses + draws == gamesPlayed`).
4. Match history documents in `matches/{matchId}` are immutable (`update`/`delete` denied), owned by `ownerId == request.auth.uid`, and for rated matches must be accompanied by an existing player profile (`existsAfter`).
5. Every write requires `request.auth != null`, `request.auth.token.email_verified == true`, valid ID regex, strict `hasAll`/`hasOnly` keys, string size caps, and server `request.time` timestamps.

## 2. "Dirty Dozen" Attack Payloads
1. **Unauthenticated read of `users_private/{uid}`** -> DENIED
2. **Non-owner read of another user's `users_private/{otherUid}`** -> DENIED
3. **Unverified email write to `players/{uid}`** -> DENIED
4. **Creating `players/{uid}` with spoofed `elo: 2500`** -> DENIED
5. **Creating `players/{uid}` with ghost field `isAdmin: true`** -> DENIED
6. **Updating `players/{uid}` with ELO jump `+500` in one match** -> DENIED
7. **Updating `players/{uid}` with mismatched `wins + losses + draws != gamesPlayed`** -> DENIED
8. **Updating another user's `players/{otherUid}`** -> DENIED
9. **Creating `matches/{matchId}` with spoofed `ownerId: otherUid`** -> DENIED
10. **Creating `matches/{matchId}` with client-forged past `createdAt` timestamp** -> DENIED
11. **Mutating or deleting an existing `matches/{matchId}` record** -> DENIED
12. **Resource poisoning with 1KB+ document ID or 20KB PGN string** -> DENIED

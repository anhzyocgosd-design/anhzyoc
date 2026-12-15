# Security Specification & Red Team Audit — Tuk-Tuk Rally Drift

## 1. Data Invariants
1. **Owner-Only Private PII (`/users/{userId}`)**: User profiles containing `email` can only be read (`get`) and mutated (`create`, `update`) by the authenticated, email-verified owner (`request.auth.uid == userId`). Collection `list` on `/users` is strictly disabled (`allow list: if false`).
2. **Unique Global Nicknames (`/nicknames/{nicknameId}`)**: Each nickname slug is a document ID under `/nicknames/{nicknameId}` storing only `{ uid, nickname, createdAt, updatedAt }` (zero PII). `allow create` requires verified auth and `uid == request.auth.uid`, guaranteeing uniqueness. `allow update: if false;` prevents hijacking. `allow delete` is restricted to the owning `uid` so players can release their old nickname when switching. `allow list: if false;` prevents scraping.
3. **Public Scoreboard Without PII (`/leaderboard/{userId}`)**: Leaderboard entries never store `email`. One record per player (`userId` document ID) prevents score flooding. Scores are bounded `[0, 10000000]` and updates cannot downgrade a player's best score (`incoming().score >= existing().score`).
4. **Immutable Identity & Server Timestamps**: `uid`, `email`, and `createdAt` cannot be modified after creation, and `createdAt`/`updatedAt` must equal `request.time`.
5. **Strict Payload Boundaries**: Every create and update is guarded by `hasAll`, `hasOnly`, `affectedKeys().hasOnly()`, `isValidId()`, type checks, regex patterns, and string `.size()` limits.
6. **Garage Economy & Inventory Bounds (`/users/{userId}`)**: `coins` is a bounded integer (`0 <= coins <= 10000000`), `bombCount` is a bounded integer (`0 <= bombCount <= 10`). `ownedItems` and `equippedItems` are bounded lists (`size() <= 7`) strictly restricted to known item IDs via `.hasOnly([...])`, and `equippedItems` must be a subset of `ownedItems`.
7. **Global Multiplayer Rooms (`/mp_rooms/{roomCode}`)**: Room listing (`list`) is strictly constrained to `resource.data.visibility == 'public'` so private rooms cannot be enumerated. Creating a room requires verified auth and `hostId == request.auth.uid`. Room updates are tiered: the host can update phase/stages/bots/heartbeat or transfer host to an existing human racer, while joining/leaving players can only update `playerCount`, `humanCount`, and `updatedAt`.
8. **Room Racers Master Gate (`/mp_rooms/{roomCode}/racers/{racerId}`)**: Racers subcollection validates parent room existence via `exists()`/`get()`. Human racers can only create/update/delete their own document (`racerId == request.auth.uid`, `ownerUid == request.auth.uid`, `isBot == false`). Only the room's `hostId` can create/update/delete bot slots (`isBot == true`) or reset/advance racer stage states.

## 2. Adversarial "Dirty Dozen" Payloads Blocked
1. Unauthenticated create on `/leaderboard/user1` or `/mp_rooms/TK1234` -> **DENIED** (`isVerified()` fails).
2. Unverified email (`email_verified: false`) create on `/leaderboard/user1` or `/mp_rooms/TK1234` -> **DENIED** (`isVerified()` fails).
3. Spoofed `uid` or `hostId` (`hostId: "otherUser"`) on `/mp_rooms/TK1234` -> **DENIED** (`incoming().hostId == request.auth.uid` fails).
4. Ghost field (`isAdmin: true`) injected on `/users/user1`, `/mp_rooms/TK1234`, or `/mp_rooms/TK1234/racers/user1` -> **DENIED** (`keys().hasOnly(...)` fails).
5. Listing private multiplayer rooms (`list /mp_rooms` without `visibility == 'public'`) -> **DENIED** (`resource.data.visibility == 'public'` fails).
6. Non-host trying to start match, change stages, or kick another racer in `/mp_rooms/TK1234` -> **DENIED** (`existing().hostId == request.auth.uid` fails).
7. Human racer impersonating another racer (`create /mp_rooms/TK1234/racers/otherUid`) -> **DENIED** (`racerId == request.auth.uid` fails).
8. Oversized strings (`name` 200 chars, `roomCode` 300 chars) or out-of-range stages (`[1, 99, 2, 3]`) -> **DENIED** (`.size()` & stage bounds fail).
9. Cross-user read (`get /users/otherUser`) -> **DENIED** (`isOwner(userId)` fails).
10. User or nickname enumeration (`list /users` or `list /nicknames`) -> **DENIED** (`allow list: if false`).
11. Client-forged timestamp (`createdAt: Timestamp(2020)`) -> **DENIED** (`incoming().createdAt == request.time` fails).
12. Querying `/leaderboard` without `score >= 0` constraint -> **DENIED** (`existing().score >= 0`).

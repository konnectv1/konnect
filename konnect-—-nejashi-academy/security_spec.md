# Konnect Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Identity Integrity**: No user may create or update a document under another user's `uid`/`userId`/`authorId`/`ownerId` unless explicitly authorized as an active verified Admin.
2. **No Self-Privilege Escalation**: A student or teacher cannot mutate their own `role` or `adminLevel` on `/users/{userId}` or write to `/admins/{userId}`.
3. **PII Isolation**: Email and guardian details live under `/users/{userId}/private/info` and are only readable by `request.auth.uid == userId` or `isAdmin()`.
4. **Role-Gated Creation**: Only Teachers or Admins can publish Announcements, Resources, Assignments, or Academic Calendar events. Students can only create Personal Calendar events (`ownerId == request.auth.uid`), Focus Sessions, Game Scores, Community Posts/Comments, Friend Requests, and Boasts.
5. **Bounded Strings & Strict Keys**: Every string field enforces `.size()` limits, every ID enforces `^[a-zA-Z0-9_\-]+$`, and every `create`/`update` enforces `hasOnly(...)` key allowlists.
6. **Temporal Integrity**: `createdAt` is immutable on update and equals `request.time` on creation.

## 2. Dirty Dozen Attack Payloads (All Must Return PERMISSION_DENIED)
1. Student tries to create `/users/student1` with `role: 'admin'` and `adminLevel: 'super_admin'`.
2. Student tries to add a shadow field `isVerified: true` to `/communityPosts/{postId}`.
3. Unauthenticated user tries to read `/users/student1/private/info`.
4. Unverified email (`email_verified: false`) tries to create an announcement.
5. Student tries to create an `/announcements/{id}` document.
6. Student tries to edit another student's `/communityPosts/{postId}` body.
7. Student tries to delete a teacher's `/assignments/{id}` record.
8. User tries to list `/notifications` without scoping `resource.data.userId == request.auth.uid`.
9. User injects a 2,000-character ID into `/boasts/{boastId}`.
10. Student updates `/focusSessions/{id}` after creation to inflate `durationMinutes: 99999`.
11. Student tries to accept a `friendRequest` where `toUid != request.auth.uid`.
12. Student modifies `createdAt` or `authorId` on an existing `/communityPosts/{postId}`.

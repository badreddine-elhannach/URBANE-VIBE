# URBAN VIBE Security Specification

## 1. Data Invariants
- A `UserProfile` document at `/users/{userId}` can only be read, created, or updated by the verified authenticated user whose `request.auth.uid == userId`.
- `uid` and `createdAt` on `/users/{userId}` are immutable after creation; `updatedAt` must equal `request.time`.
- `wishlistIds` is strictly bounded to at most 50 string entries.
- An `Order` document at `/orders/{orderId}` can only be created with `userId == request.auth.uid`, initial `status == 'confirmed'`, and `createdAt == request.time`.
- Orders are immutable for clients once created (terminal/immutable client receipt) and can only be read or listed when `resource.data.userId == request.auth.uid`.

## 2. Adversarial Payloads Tested
1. Unauthenticated read/write to `/users/{userId}`.
2. Unverified email (`email_verified == false`) write attempt.
3. Cross-user read/write (`/users/otherUser` or `/orders/otherOrder`).
4. Oversized document ID (`> 128` chars or invalid characters).
5. Shadow field injection (`isAdmin: true`, `role: 'admin'`).
6. UID spoofing (`userId: 'victimUid'`).
7. Unbounded `wishlistIds` array (`> 50` items) or non-string first element.
8. Invalid `preferredLanguage` value (e.g. `'de'`).
9. Forged `createdAt` or `updatedAt` client timestamp (`!= request.time`).
10. Mutating immutable `createdAt` or `uid` during profile update.
11. Creating an order with `status: 'shipped'` instead of `'confirmed'`.
12. Blanket `orders` list query without `userId == request.auth.uid` filter.

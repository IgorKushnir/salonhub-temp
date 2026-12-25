# Design

## Context

See proposal.md for motivation and `specs/` for behavior. What exists today:

- Tables, entities, Zod contracts and DTOs for users, identities, sessions and OTP. Hash helpers are in `common/crypto/hash.ts`; `checkRefreshToken` is in `rules/identity.ts`.
- No controllers except `health`, no guard, no rate limiting, no HTTP-level tests.
- `users.name` is one column. `BusinessService.create` splits it to fill the owner's employee record, and `ClientService` copies it.
- The web client keeps one access token in `localStorage` and clears it on any 401. `ApiError.code` holds the axios code (`ERR_BAD_REQUEST`), not the server's `code`.
- `users` is referenced with `RESTRICT` by businesses, appointments (`created_by`), reviews and moderation events; with `SET NULL` by clients and employees; with `CASCADE` by sessions, identities, favorites and notifications. `media` has no foreign key to its owner.

## Goals / Non-Goals

**Goals:** a guard and session flow later endpoints can reuse; no route to take over an account through an unverified email; no secrets in responses.

**Non-Goals:** roles, OAuth access to Google/Apple APIs, a message sender, cookie-based auth.

## Decisions

### 1. Endpoints

| Method and path         | Auth   | Body → result                                          |
| ----------------------- | ------ | ------------------------------------------------------ |
| `POST /users`           | public | `RegisterUserSchema` → 201 `AuthResultSchema`          |
| `GET /users/me`         | bearer | → `UserSchema`                                         |
| `PATCH /users/me`       | bearer | `UpdateUserSchema` → `UserSchema`                      |
| `DELETE /users/me`      | bearer | → 204                                                  |
| `POST /auth/login`      | public | `LoginSchema` → 200 `AuthResultSchema`                 |
| `POST /auth/provider`   | public | `ProviderLoginSchema` → 200 `AuthResultSchema`         |
| `POST /auth/refresh`    | public | `RefreshSessionSchema` → 200 `TokenPairSchema`         |
| `POST /auth/logout`     | bearer | → 204                                                  |

`AuthResultSchema` is `{ user: UserSchema, tokens: TokenPairSchema }`, so a client needs no second request. `/users/me` instead of `/users/:id` means there is no ownership check to forget. Responses are parsed with the contract before sending, so `password_hash` cannot leak and dates become ISO strings.

### 2. Contracts

- `UserSchema`: `name` → `first_name` (required) and `last_name` (nullable), both max 80 like employees; plus `birthday` (nullable date) and `news_subscribed` (boolean).
- `last_name` is nullable because Google and Apple may not return one. Registration and profile updates require it.
- `CreateUserSchema` stays the general shape (at least one contact). `RegisterUserSchema` is stricter: email, phone and password are required. The repeated password exists only in the form schema.
- `UserRecordSchema` (server-only) also gets `email_verified_at` and `deleted_at`.
- `userDisplayName(user)` in `rules/identity.ts` replaces reads of `name`. `ClientService` cuts the result to the client name limit. `BusinessService` stops splitting; a missing last name stays `-`.
- `loginSchema` becomes `LoginSchema`, built from the shared email and password schemas. It is unused today.

### 3. Migration

One hand-reviewed migration on `users`: add the columns, fill `first_name` with the first word of `name` and `last_name` with the rest, drop `name`, and change `ck_users_contact` to `email IS NOT NULL OR phone IS NOT NULL OR deleted_at IS NOT NULL`. `down` joins the names back. It cannot restore the old check while deleted accounts exist, because they have no contact, so `down` gives them the placeholder email `deleted-<id>@invalid`.

### 4. Tokens and sessions

- **Access token**: JWT (HS256, `jose`), 15 minutes, with `sub` = user id and `sid` = session id. `JWT_SECRET` must have at least 32 characters or the API does not start.
- **Guard**: verifies the JWT, then loads the session by primary key. One cheap query per request makes logout and deletion immediate. The alternative, trusting the JWT alone, leaves access open for up to 15 minutes.
- **Refresh token**: `<session_id>.<random>`. Only the current hash is stored, so the id is needed to find the session when an old token is reused. The id is not secret.
- **Rotation**: in a transaction with the session row locked, decided by `checkRefreshToken`. The revocation must be committed before the 401 is thrown, or the rollback would undo it. A wrong random part revokes the session as the existing spec requires; someone who knows only a session id could therefore end it, but the id appears only inside that user's own tokens.
- `device` is the `User-Agent` header, cut to 255 characters.
- The guard is applied per controller with `@UseGuards` and a `@CurrentUser()` decorator. Public catalog endpoints will outnumber private ones, so a global guard gives little.

### 5. Google and Apple

- The browser gets an ID token (Google Identity Services; Sign in with Apple JS in popup mode) and sends it to `POST /auth/provider`. The API verifies it with `jose` against the provider's public keys, issuer and our client ID.
- An authorization-code flow was rejected: it needs client secrets and an Apple private key, and we do not call provider APIs.
- Verification sits behind an injectable `ProviderTokenVerifier`, so tests use locally signed tokens and never reach the network.
- **Matching** follows the provider-login spec. `email_verified_at` records proof; it is set when a provider confirms the account's email. Alternatives for an unproven email: link silently (allows takeover by pre-registration), or link and wipe the password and phone (removes data of honest users, who have no password reset).
- Known limit: a person whose email was registered by somebody else cannot connect it until email verification or password reset exists.
- A unique violation during a first sign-in means a parallel request won; the lookup is repeated once.
- Google requires its own rendered button, so the shared component hosts Google's icon button instead of a custom one. Apple allows a custom button.

### 6. Deletion

One transaction with the user row locked `FOR UPDATE`, which also blocks new rows that reference the user:

1. Owns a business → 409 `USER_OWNS_BUSINESS`.
2. Delete the avatar media, and one-time codes for the user's email and phone.
3. No appointments, reviews or moderation events → delete the row; foreign keys handle the rest.
4. Otherwise clear the personal columns, set `deleted_at`, delete identities, sessions, favorites and notifications, and unlink clients and employees.

Upcoming appointments are not cancelled: cancelling has its own rules and no endpoint yet.

### 7. Errors and limits

- `UNIQUE_CONFLICT` does not say which field is taken. The user service maps the constraint names `uq_users_email` and `uq_users_phone` to `EMAIL_TAKEN` and `PHONE_TAKEN`. The database stays the judge, so simultaneous requests are covered.
- Registration necessarily reveals that an email is taken; login does not. For an unknown email login checks the password against a fixed dummy hash.
- `@nestjs/throttler` with in-memory counters, 10 per minute per IP on `POST /users`, `/auth/login` and `/auth/provider`. The exception is mapped to our error body. Behind a proxy, `trust proxy` must be set; with several API instances the counters need shared storage.

### 8. Web

- **Routes**: `/login` (`/vkhid`), `/login/phone` (`/vkhid/telefon`), `/registration` (`/reiestratsiia`), `/profile` (`/profil`). The profile page is `noindex`.
- **Tokens**: the refresh token goes to `localStorage` in a second token store, matching the project's Bearer approach. An httpOnly cookie resists XSS better but needs CSRF protection and a different client for mobile.
- **Refresh**: `createApiClient` gets an optional `refresh` callback. On a 401 for a request that carried a token it refreshes once and repeats the request. Tabs are serialized with the Web Locks API; after getting the lock, a tab first checks whether another one already stored new tokens. Without this, two tabs would trigger reuse detection and sign the user out.
- `ApiError.code` takes the server's `code` first and falls back to the axios code.
- **Protected pages** are guarded in the browser, because the Next.js server never sees the tokens.
- **Redirect**: resolved against the site origin and accepted only when the origin is unchanged.
- **Validation messages**: Zod messages are English, so forms translate by field and issue code through one helper.
- **Form fields without `Controller`**: phone, date and checkbox components use `watch` and `setValue`.
- New shared components: `PasswordInput`, `OtpInput`, `GoogleSignInButton`, `AppleSignInButton`.

## Risks / Trade-offs

- [Tokens in `localStorage` can be read by an XSS] → short access tokens, rotation with reuse detection, no raw HTML rendering.
- [A lost refresh response makes the next refresh look like reuse] → the user signs in again; accepted because reuse detection is already specified.
- [Apple login does not work on `localhost`] → develop with a stubbed verifier, and check on an HTTPS domain registered at Apple.
- [Provider scripts load from Google and Apple] → load them only on login and registration.
- [Email and phone are unverified] → `ClientService.findOrCreateForUser` matches salon clients by them. No endpoint calls it yet; before online booking ships it must require a verified contact.
- [Business owners have no way to delete their account] → the message explains it; a transfer or closing feature is needed later.

## Migration Plan

1. Set `JWT_SECRET`, `GOOGLE_CLIENT_ID` and `APPLE_CLIENT_ID` for the API, and `NEXT_PUBLIC_GOOGLE_CLIENT_ID`, `NEXT_PUBLIC_APPLE_CLIENT_ID` and `NEXT_PUBLIC_APPLE_REDIRECT_URI` for the web.
2. Run the migration and deploy the API and web together: `name` is a breaking change.
3. Rollback: deploy the previous version and revert the migration. Birthdays and news subscriptions are lost.

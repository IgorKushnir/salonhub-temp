# Tasks

Order: 1 → 2 → 3 → 4. After group 1 the existing code works with the new user fields; group 2 completes the API, group 3 the web app.

## 1. User fields

- [x] 1.1 Shared and backend: contracts and migration for the new user fields
  - **Description:** Replace `name` with first and last name, add birthday, news subscription and the two server-only dates, and define the request and response shapes of all new endpoints. See design sections 2 and 3.
  - **Required changes:**
    - `schemas/identity.ts`: new user fields; `RegisterUserSchema` and its form variant with the repeated password; `ProviderLoginSchema`; `AuthResultSchema`; updated `UpdateUserSchema` and `PublicUserSchema`. `schemas/login.ts`: `LoginSchema`. `schemas/records.ts`: `email_verified_at`, `deleted_at`.
    - `rules/identity.ts`: `userDisplayName`, access-token and session lifetimes.
    - `User` entity and one reversible migration, exported from `migrations/index.ts`.
    - Replace uses of `name` in `BusinessService`, `ClientService`, test factories and tests.
    - Update `docs/data-model.md`: user fields, `deleted_at`, the changed contact check.
  - **Acceptance criteria:**
    - Schema tests cover every validation scenario in the `users` and `user-editing` specs, including birthday tomorrow, birthday before 1900, missing phone, different passwords, and `email` in a profile update.
    - A DB test migrates a row named `Anna Maria Koval` to `Anna` / `Maria Koval` and a row named `Anna` to `Anna` / `NULL`, and `down` restores both names, also when a deleted account exists.
    - The existing contract, "matches the entities" and revert tests pass; `pnpm typecheck`, `pnpm test` and `pnpm --filter @salonhub/api test:db` pass.

## 2. API

- [x] 2.1 Backend: sessions, password login and user CRUD
  - **Description:** Endpoints to register, log in, refresh, log out, and read, update and delete one's own account. See design sections 1, 4, 6 and 7.
  - **Required changes:**
    - Add `jose`, `@nestjs/throttler`, and for tests `@nestjs/testing` and `supertest`.
    - Session service (issue, rotate, revoke), auth guard, `@CurrentUser()`, startup check of `JWT_SECRET`.
    - Auth and user controllers, services and DTOs; `EMAIL_TAKEN` / `PHONE_TAKEN` mapping; avatar ownership check; deletion or anonymization.
    - Rate limits with our error body. New variables in `.env.example`.
    - An HTTP test helper that starts the app against the test database.
  - **Acceptance criteria:**
    - `*.db.test.ts` HTTP tests cover each API scenario of the `users`, `user-editing`, `user-preview`, `user-deletion`, `sessions`, `session-login` and `session-logout` specs.
    - Two simultaneous registrations with one email give one 201 and one 409 `EMAIL_TAKEN`.
    - Reusing a rotated refresh token returns 401, and `revoked_at` is set in the database afterwards.
    - After anonymization no column of `users`, `auth_identities`, `sessions`, `otp_codes`, `favorites`, `notifications` or `media` holds the user's email, phone, name or birthday.
    - No response body in the tests contains `password_hash` or `refresh_token_hash`.
    - The API refuses to start without `JWT_SECRET` or with one shorter than 32 characters.

- [x] 2.2 Backend: Google and Apple login
  - **Description:** `POST /auth/provider` with token verification and safe account matching. See design section 5.
  - **Required changes:**
    - `ProviderTokenVerifier` for both providers (public keys, issuer, audience, expiry, verified email).
    - Matching: known identity, new account, proven email, unproven email with password.
    - `GOOGLE_CLIENT_ID` and `APPLE_CLIENT_ID` in `.env.example`; a missing one answers 503.
  - **Acceptance criteria:**
    - Verifier unit tests with locally signed tokens reject a wrong audience, wrong issuer, expired token and wrong signature, without network access.
    - `*.db.test.ts` tests cover each API scenario of the `provider-login` spec.
    - A test registers an account with a password, signs in with a Google token for the same email, and asserts 409 `ACCOUNT_LINK_REQUIRED` with no new rows in `auth_identities` and `sessions`.

## 3. Web

- [x] 3.1 Frontend: registration, login and profile
  - **Description:** Pages for registering, logging in, and viewing, editing and deleting the profile, laid out like the reference pages with SalonHub tokens. See design section 8.
  - **Required changes:**
    - API client: server error codes, a single shared refresh, repeat after refresh; refresh-token store in `apps/web/src/lib/api.ts`.
    - Queries and mutations for register, login, provider login, logout, and reading, updating and deleting the profile, with keys in `queryKeys`.
    - `PasswordInput`, `GoogleSignInButton` and `AppleSignInButton` in shared components, each with tests.
    - `/login`, `/registration` and `/profile` pages with localized paths, `alternates` metadata on the public ones, `noindex` on the profile.
    - Password dialog for connecting accounts, delete confirmation with `ConfirmModal`, header link, redirect helper, form error translation. All texts in `en.json` and `ua.json`.
  - **Acceptance criteria:**
    - Component and query tests cover each web scenario of the `users`, `user-editing`, `user-preview`, `user-deletion`, `session-login`, `session-logout`, `sessions` and `provider-login` specs.
    - Client tests: five parallel 401s cause exactly one refresh; a rejected refresh clears the tokens; a network failure keeps them.
    - Redirect tests reject `https://evil.example`, `//evil.example`, `/\evil.example` and `javascript:alert(1)`.
    - The message key test passes; there are no hard-coded texts or colors; `pnpm lint`, `pnpm typecheck` and `pnpm build` pass.

- [x] 3.2 Frontend: login-by-phone screens
  - **Description:** The two screens for people who booked without an account, without any logic behind them. See the `otp-login-screens` spec.
  - **Required changes:**
    - `OtpInput` in shared components with tests: typing, paste, backspace, a label for screen readers.
    - `/login/phone` page with the phone and code steps and the "coming soon" notice, linked from the login page. Texts in both languages.
  - **Acceptance criteria:**
    - Tests cover each scenario of the `otp-login-screens` spec.
    - A test with a stub client completes both steps and asserts that no API method was called and no token was stored.

## 4. Integration check

- [ ] 4.1 Check the whole flow in a browser
  - **Description:** Confirm that API and web work together on the local database.
  - **Required changes:** none, except fixes for problems found.
  - **Acceptance criteria:**
    - In both languages: register, log out, log in, edit the profile, reload, delete the account; afterwards logging in with it fails.
    - With an expired access token and two open tabs, both tabs load the profile and the user stays signed in.
    - Google login creates an account on `localhost` with a real client ID. Apple login is checked on the registered HTTPS domain. If credentials are not available yet, this task stays open and says which check is missing.
  - **Status (2026-12-25):** everything except Apple is checked, including Google login on `localhost` with a real client ID. Missing: Apple login. It is switched off for now by leaving its IDs empty.

## Workflow follow-up

- When syncing the specs, update the Purpose sections (story and field lists) of `user/users`, `user/user-editing`, `user/user-preview`, `session/sessions` and `auth-identity/auth-identities`: first and last name, the new fields, and links to the new specs. Deltas do not change that text.

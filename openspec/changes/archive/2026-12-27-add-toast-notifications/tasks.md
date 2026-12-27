# Tasks

## 1. Toasts and their wiring

- [x] 1.1 Build the toast component and connect it to mutations.
  - Required changes: `packages/shared/src/components/Toast/` (`Toast.tsx`, `Toast.test.tsx`, `index.ts`, export from `components/index.ts`); typed mutation `meta` and the success key type; `Toasts` used by `Providers` and `apps/web/src/test/render.tsx`; `toast` namespace with the generic success message and close label in `en.json` and `ua.json`.
  - Acceptance: component tests cover the position classes (`top-24 right-4`, above `z-50`), closing after 5s and 8s, pause on hover and focus, the close button, stacking and the two live regions. Handler tests show a toast on success and on error, and none for `success: false`, `fieldCodes` and `silentCodes`. `pnpm --filter @salonhub/shared test` and `pnpm --filter @salonhub/web test` pass.

## 2. Move all messages to toasts

- [x] 2.1 Sign-in and account: login, Google and Apple, registration, logout, profile save, account deletion.
  - Required changes: `meta` in `queries/session.ts` and `user.ts`; remove the server-error `Notice` from `LoginForm`, `ProviderSignIn` (the password dialog too), `RegistrationForm`, `Profile`, `ProfileForm`.
  - Acceptance: tests show that wrong credentials give exactly one toast and no error in the form; a successful sign-in gives none; `ACCOUNT_LINK_REQUIRED` only opens the dialog; `EMAIL_TAKEN` and `PHONE_TAKEN` stay at their fields with no toast; a provider SDK failure gives a toast.
- [x] 2.2 Business management: business, location, hours, booking settings, approval, procedures, suggestions, discounts, reminders, employees, invites, clients, visits.
  - Required changes: `meta` (and the optional `errorMessage`) in the matching hooks, with a specific success key where "saved" would be wrong (created, deleted, sent); remove server-error and success `Notice`s, the message box of `useVisits` and the unused `error` prop of `DeleteButton`.
  - Acceptance: each component's tests expect a toast for success and failure and no inline line; `SLUG_TAKEN` and `CLIENT_PHONE_TAKEN`/`CLIENT_EMAIL_TAKEN` stay at their fields with no toast, in every caller of those hooks; visits-in-the-way keeps its count and date; deleting and leaving a page still shows the toast.
- [x] 2.3 Admin, public and booking: business decision, suggestion decision, admin invites and removal, favorites, invite acceptance, booking by account and as guest.
  - Required changes: `meta` in `queries/admin.ts`, `favorite.ts`, `invite.ts`, `booking.ts`; remove the matching `Notice`s as described in design.md, "Cases that change the page as well".
  - Acceptance: tests show one toast and no inline duplicate for a refused booking; wrong and expired codes stay at the code field with no toast; `CODE_ALREADY_SENT` and an invalid invite show no toast; an added and a removed favorite each show one.

## 3. Integration check

- [x] 3.1 Check the whole change.
  - Required changes: none beyond fixes of what the checks find.
  - Acceptance: a test proves that every success key used by a mutation exists in `en.json` (and `ua.json`, by the key-set test); a search finds no `Notice tone="error"` or `"success"` that shows a mutation's result; `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build` pass; in the running app, at desktop and 375px width, a failed login and a saved form show toasts that leave the header visible and appear over an open dialog.

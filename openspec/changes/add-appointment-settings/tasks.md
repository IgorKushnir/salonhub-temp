# Tasks

## 1. Backend: reminder settings and channel providers

- [x] 1.1 Add the Zod reminder schema in `packages/shared/schemas`: at most three offsets, each positive, unique and at most 10 080 minutes; channels `EMAIL` and `SMS` only on this page; `PUSH` not accepted from this page. Derive types with `z.infer`; put pure rules in `packages/shared/src/rules`.
  - Acceptance: unit tests reject four offsets, duplicates, 0 or above 10 080; an empty offset list is accepted (switch off); `PUSH` from this page is rejected.
- [x] 1.2 Add API `GET` and `PUT` for reminder settings and `GET` for the channels that have a provider, guarded to `OWNER` and `MANAGER`, DTOs via `createZodDto`. SMS is available when `SMS_SENDER` is set; email is unavailable until an email sender exists.
  - Acceptance: an `EMPLOYEE` calling `PUT` gets HTTP 403; saving `EMAIL` while no email provider is configured returns HTTP 400 and stores nothing; a DB test saves offsets and channels and reads them back unchanged.
- [x] 1.3 Check that the existing reminder settings row needs no provider column (no migration unless offsets cannot be stored as they are now).
  - Acceptance: the decision is recorded in `design.md`; no provider column is added.

## 2. Frontend: reminders page, home cards and translations

- [x] 2.1 Add the route `appointment-reminders` under `app/[locale]/businesses/[business_id]/`, with EN and UA pathnames in `routing.pathnames`, calling `setRequestLocale`, with `alternates` metadata.
  - Acceptance: the page opens in EN and UA from the home page.
- [x] 2.2 Add shared components `ReminderOffsetRows`, `ChannelCheckboxes`, `TeamCopyCheckboxes` and `ReminderHomeCard` in `packages/shared/src/components/<Name>/`, each with `<Name>.tsx`, `<Name>.test.tsx`, `index.ts`, exported from `components/index.ts`.
  - Acceptance: each has a passing test; only theme tokens from `packages/tokens` are used.
- [x] 2.3 Add queries and mutations for reminder settings and the channel list in `packages/shared/queries`, keys in `queries/keys.ts`, using `useApi()`.
  - Acceptance: query tests pass with a stub client in `<ApiProvider>`; no direct `fetch` or raw axios.
- [x] 2.4 Build the reminders page with react-hook-form and the Zod resolver: switch, up to three reminders, "All channels" with Email and SMS, and team copies with "send to all".
  - Acceptance: switch off saves an empty list; a new switch-on shows one 4-hour reminder; Email is disabled with the note while no email provider is configured; an `EMPLOYEE` sees the access-denied text.
- [x] 2.5 On the business home page, show "Booking settings" and "Reminders" cards for `OWNER` and `MANAGER`, the reminders card showing on/off and the first reminder.
  - Acceptance: owner sees both cards; employee sees neither (page test).
- [x] 2.6 Add all new text to `en.json` and `ua.json`.
  - Acceptance: the translation key-set test passes; no hard-coded strings in components.

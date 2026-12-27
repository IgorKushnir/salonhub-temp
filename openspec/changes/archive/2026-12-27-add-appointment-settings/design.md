# Design

## Context

The reference was checked in Chrome (signed in). Findings are in `proposal.md`. Existing code: reminder data in `reminder-setting/reminder-settings`, the SMS registry in `apps/api/src/sms/sms-sender.ts` (`SMS_SENDER`, `log` in development), no email sender yet, and the booking limits page at `/businesses/[business_id]/booking-settings`.

The owner decided that the platform sets providers, not the business.

## Assumptions to confirm

1. `/profile/home` in the reference corresponds to the SalonHub business home page `/businesses/[business_id]`. Both pages are reached from cards there.
2. PUSH is hidden on the page because the reference does not show it. The data model keeps it.
3. While no email provider is configured, the Email checkbox is shown disabled, so the page matches the reference without offering a channel that cannot send.

## Goals / Non-Goals

**Goals**
- One reminders page matching the reference: switch, up to three reminders, Email and SMS channels, team copies.
- Providers are chosen by the platform per channel, in server configuration.

**Non-Goals**
- Email sending, templates, delivery reports, per-client overrides.
- A business-level provider choice.
- Changing the booking limits page.

## Decisions

### Providers
- Server configuration names the provider for each channel: `SMS_SENDER` for SMS (`log` in development), and a matching email setting once an email sender exists (none for now).
- The API reports which channels have a provider. The page disables channels without one.
- Businesses never store a provider. No provider columns and no migration for providers.
- A channel without a configured provider cannot be saved as on; the API rejects it with a clear error.

### Off state
- The switch maps to the offset list: switch off saves an empty list (no reminders). Switch on with an empty list shows one default reminder, 4 hours before.

### Reminder rows
- Each reminder is a number and a unit (minutes, hours or days), stored as minutes. Maximum three rows, each at most 7 days (10 080 minutes), unique.

### Channels and team copies
- Channel checkboxes: `EMAIL` and `SMS`. The "All channels" box selects or clears the enabled ones.
- Team copies: "send to all" selects `OWNER`, `MANAGER`, `EMPLOYEE`; team copies use the same channels as the client, as the reference states.

### Storage
- Reuse the existing reminder row for offsets, channels and copy roles. No new columns for providers.

### Validation
- Rules in `packages/shared/src/rules`; Zod schema in `packages/shared/schemas`; types via `z.infer`.
- A channel that has no configured provider fails validation in both the form and the API.

### Frontend
- react-hook-form with the Zod resolver; controlled inputs; no `Controller`.
- Components in `packages/shared/src/components/<Name>/`: `ReminderOffsetRows`, `ChannelCheckboxes`, `TeamCopyCheckboxes`, `ReminderHomeCard`.
- Queries and mutations in `packages/shared/queries` with keys in `queries/keys.ts`, using `useApi()`.

## Risks / Trade-offs

- **Email shown disabled** → owners see a channel they cannot use yet; the note explains why. It becomes enabled when the platform adds an email provider.
- **Platform changes a provider** → no business action is needed, which is the intended behaviour.

## Migration Plan

1. API endpoints and the channel-provider report.
2. Reminders page and home cards in one release.
3. Rollback: home cards revert to the booking card only; no data change.

## Open Questions

- Which email provider the platform enables first.

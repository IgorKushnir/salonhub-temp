# Proposal

## Why

Owners need to control how clients are reminded about visits. The business profile has no reminders page, and the reminder data (`reminder-settings`) cannot be edited yet.

The reference profile was read in a signed-in Chrome session on 2026-12-27:

- `/profile/business/appointment-settings` is the page "Обмеження часу онлайн-запису" (booking limits). It is already specified by `business/booking-settings` and does not change in this change.
- `/profile/business/appointment-reminders` is the page "Нагадування про візит" (visit reminders). It has an on/off switch, up to three reminders per visit (each "send N minutes, hours or days before the visit", default 4 hours), channels Email and SMS with an "All channels" box, and team copies ("send to all", owner, managers, employees), sent through the same channels as the client.
- The reference has no provider setting. The platform decides which provider sends each channel, and the business does not choose one. This matches the reference.

## What Changes

- Add the visit reminders page at `/businesses/[business_id]/appointment-reminders`, matching the reference: on/off switch, up to three reminders, channels Email and SMS, team copies.
- The email and SMS providers are set by the platform, separately for each channel, in server configuration. Businesses do not choose a provider and no provider is stored per business.
- The Email checkbox is shown but disabled while no email provider is configured, with a short note that email reminders are not available yet.
- The business home page gets two cards for `OWNER` and `MANAGER`: "Booking settings" (existing page, unchanged) and "Reminders" (new page).
- Reminders are limited to three per visit. The page offers only `SMS` and `EMAIL`; `PUSH` stays in the data model but is not offered here.

**Out of scope:** the email integration (none exists yet), message templates, delivery reports, per-client reminder overrides, and a business-level provider choice.

## Capabilities

### New Capabilities

- `reminder-setting/reminder-editing`: the visit reminders page: switch, reminder list, channels, team copies, save.
- `reminder-setting/notification-providers`: the platform-set provider per channel and how the page shows channels without a provider.

### Modified Capabilities

- `reminder-setting/reminder-settings`: at most three reminders, channels `SMS` and `EMAIL` on this page, and an off state.
- `business/business-home`: the home page shows the "Booking settings" and "Reminders" cards for `OWNER` and `MANAGER`.

## Impact

- **Web app**: new page `app/[locale]/businesses/[business_id]/appointment-reminders`; home page cards; react-hook-form with the Zod resolver.
- **Shared package**: reminder schemas in `packages/shared/schemas`, rules in `packages/shared/src/rules`, queries in `packages/shared/queries`.
- **API**: read and save endpoints for reminder settings, guarded to `OWNER` and `MANAGER`; a read-only list of channels that have a provider, built from server configuration (SMS from `SMS_SENDER`, email empty).
- **Database**: no provider columns. Only the existing reminder settings are used; a migration is needed only if the offsets cannot already be stored.
- **Translations**: new keys in `en.json` and `ua.json`; new localized route in `routing.pathnames`.

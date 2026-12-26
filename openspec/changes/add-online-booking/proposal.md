# Proposal

## Why

Clients can find a salon on SalonHub but cannot book it: the "Book" button on the business page is disabled and visits are arranged by phone. Many people will not create an account just to book once, so booking has to work with an account and with only a phone number.

The page follows the booking page of MAKEUP Hub (`/service/procedure/...`) as the reference.

## What Changes

**Booking page**

- "Book" on a procedure opens a page with the employees who perform it, a month calendar, and the free times of the chosen day in three groups: morning, day and evening.
- A summary next to it shows the salon, procedure, employee, date, time, duration and price.
- "Continue" leads to the contact step, and booking ends with a confirmation on the same page.
- The choice is kept in the address, so it survives a reload and signing in.

**Two ways to book**

- **With an account**: a signed-in client only confirms. A visitor can sign in or register in any existing way and returns to the chosen time.
- **With a phone only**: name, phone and a 6-digit code sent to that phone. No account is created and nobody is signed in.

**Codes**

- Requesting and checking codes works completely, with limits per phone and per address.
- SMS is not connected yet. In development the code is written to the API log. In production booking by phone stays **switched off** until an SMS provider is added, and the page then offers only booking with an account.

**Rules**

- Only times that are really free are offered, and they are checked again when booking. The limits from the booking settings take effect.
- A client can have at most 5 upcoming online visits in one business, so nobody can fill up the calendar of a salon.
- **BREAKING** (contracts and database, not used by any client yet): `created_by` of an appointment can be empty for guest bookings, and online booking no longer accepts `comment`, which is a note of the team.

Differences from the reference, on purpose:

- With several employees nobody is chosen in advance, because price and duration can depend on the person.
- Phones of the salon are shown at once, as on the business page.
- Only the first two parts of the reference (date and time, summary) could be viewed. The contact step and the confirmation are our own design.

Not in scope, each a separate task: connecting an SMS provider, login by phone code, a page with own visits, cancelling or moving a visit by the client, "any employee", several procedures in one visit, a message to the salon, payments, managing shifts and time off.

**Depends on** `add-business-management`, `add-procedure-employee-management`, `add-admin-panel`, `add-public-marketplace`, `add-appointment-client-management` and `add-calendar`, which must be implemented and archived first.

## Capabilities

### New Capabilities

- `appointment/online-booking`: the booking page, from the choice of employee and time to the confirmation, and booking with an account.
- `appointment/guest-booking`: booking with a name and a confirmed phone, without an account.

### Modified Capabilities

- `appointment/appointments`: the rules every online booking must pass, the limit of upcoming visits, and visits without a creator.
- `shift/shift-availability`: which hours count as working time, and reading free times publicly.
- `client/clients`: how a guest is matched to a client of the business.
- `otp-code/otp-codes`: requesting a code, its limits and its delivery.
- `business/business-preview`: a working "Book" button instead of the note that booking is coming soon.

## Impact

- **Shared**: booking contracts and queries; the OTP purpose `BOOKING`; `Calendar` with unavailable days; new `SlotPicker` and `ChoiceCards` components.
- **API**: public endpoints for booking options and free times; three endpoints for booking; an OTP service with a replaceable SMS sender; `AppointmentService`, `ClientService`; one migration on `appointments` and `otp_codes`.
- **Web**: one page with a localized route; the "Book" button; EN and UA messages.
- **Environment**: optional `SMS_SENDER`.
- **Dependencies**: none.
- **Docs**: `docs/data-model.md`, `.env.example`.

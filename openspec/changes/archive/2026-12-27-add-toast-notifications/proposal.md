# Proposal

## Why

The answer to a user's action is shown in different places: a line of text above a button, a box in the calendar, or nowhere at all after a success. Such messages are easy to miss, above all below a long form or behind a dialog, so users need one predictable place for them.

## What Changes

- Toast messages appear at the top right of every page, about 96px from the top, so they do not cover the header.
- Every change that the user asks the server for (`POST`, `PUT`, `PATCH`, `DELETE`) shows a toast when it succeeds and when it fails.
- A failed login, by email and password or through Google or Apple, shows a toast.
- Inline messages about the answer of the server are removed: the error lines above the buttons and the "Saved" style lines. Toasts replace them.
- Validation errors stay at their fields, including those that the server finds (taken email, phone or web address, wrong or expired code).

Assumptions, to be corrected before implementation if wrong:

- A successful sign-in shows **no** toast: the page already changes. Registration, logout and every other change do show one.
- Failures to **load** a page keep their "try again" block; loading is not one of the listed methods.
- Messages that are the state of a page stay where they are (invite link not valid, login by phone not available yet, "link copied").
- Requests that the user did not ask for stay silent (renewing the session, reading an invite link).

## Capabilities

### New Capabilities
- `toast/toast-notifications`: where and how toasts appear, which actions get one and which errors stay inline.

### Modified Capabilities
- `session/session-login`: a failed login is told in a toast instead of an error inside the form.

## Impact

- `packages/shared`: new toast component; every mutation in `queries/` says what its toast is.
- `apps/web`: the query client shows the toasts; about 25 components lose their inline messages; their tests and the shared test render helper change.
- `packages/internationalization`: new EN and UA success messages.
- No API, database or dependency changes.

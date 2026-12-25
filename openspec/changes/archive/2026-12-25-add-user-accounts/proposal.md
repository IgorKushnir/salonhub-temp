# Proposal

## Why

SalonHub has contracts and tables for users, sign-in identities and sessions, but nobody can create an account or sign in: there are no user endpoints and no screens. Booking, favorites, reviews and business management all need a signed-in user, so this is the first feature to build on the domain model.

The screens follow the MAKEUP Hub login and registration pages as the reference.

## What Changes

- **Registration**: a public endpoint and page that create an account and sign the person in. Fields as in the reference: first name, last name, birthday (optional), phone, email, news subscription, password, repeat password.
- **Own account endpoints**: a signed-in user can read, update and delete their own account. There is no admin access to other people's accounts and no list of users.
- **Email and password login**, token refresh and logout, using the existing session rules.
- **Google and Apple login**, fully working: the first sign-in creates an account or connects to an existing one.
- **SMS-code login, screens only**: phone and code screens for people who booked without an account. No code is sent and nobody is signed in; the screens say so.
- **Profile page**: view and edit the profile, log out, delete the account.
- **Account deletion**: an account with no history is removed. An account with appointments or reviews is anonymized. A business owner cannot delete their account while they own a business.
- **BREAKING**: `name` on a user is replaced by `first_name` and `last_name` in the contracts and the database. New fields: `birthday`, `news_subscribed`. Existing rows are migrated.
- Left out compared to the reference: "Already have a Makeup account?", because it belongs to another platform.

Not in scope: sending or checking one-time codes, email verification, password reset and change, changing email or phone, avatar upload, booking pages, user administration, mobile apps.

## Capabilities

### New Capabilities
- `user/user-deletion`: how a user deletes their account and what stays afterwards.
- `session/session-login`: signing in with email and password, and the login page.
- `session/session-logout`: ending the current session.
- `auth-identity/provider-login`: signing in with Google or Apple, and how accounts are matched.
- `otp-code/otp-login-screens`: the SMS-code login screens, without the logic behind them.

### Modified Capabilities
- `user/users`: first and last name instead of one name, new fields, and the registration endpoint and page.
- `user/user-editing`: the list of editable fields, and editing on the profile page.
- `user/user-preview`: first and last name in the public view, and reading one's own profile.
- `session/sessions`: requests are authorized by a live session, and the web app renews sign-in without interrupting the user.

## Impact

- **Shared**: identity and login schemas, a display-name rule, the API client (token refresh, server error codes), user and session queries, new components (password input, code input, Google and Apple buttons).
- **API**: first controllers besides health; user and auth modules, an auth guard, rate limiting; one migration on `users`. `BusinessService`, `ClientService` and test factories use the old `name`.
- **Web**: login, phone login, registration and profile pages; localized routes; header links; EN and UA messages.
- **New dependencies**: `jose`, `@nestjs/throttler`; `@nestjs/testing` and `supertest` for tests.
- **Needed from the owner**: a Google OAuth client ID, and an Apple Developer Services ID with a registered HTTPS domain and return URL. A `JWT_SECRET` per environment.

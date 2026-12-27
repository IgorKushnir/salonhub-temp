# Design

## Context

- All changes go through about 40 TanStack Query mutations in `packages/shared/src/queries`. App code never calls `useMutation` itself.
- Each component translates its own `mutation.error` with `useErrorMessage` (or `useVisitsInTheWayMessage`) and renders `<Notice tone="error">`.
- There is no toast component and no toast library. `Modal` uses `z-50` and traps focus.
- `Providers` sits inside `NextIntlClientProvider` in the `[locale]` layout and creates the `QueryClient`.
- The header is about 73px high and is not sticky.

## Goals / Non-Goals

**Goals:**
- A new mutation gets an error toast without any code in its component.
- One place decides whether a mutation is announced.

**Non-Goals:**
- Toasts for queries, action buttons inside toasts (undo), server-sent notifications.

## Decisions

### Own component, no library
`packages/shared/src/components/Toast/` exports `ToastProvider` (holds the list and renders the viewport in a portal) and `useToast()` (`success(text)`, `error(text)`). The close button's label is a prop of the provider. The viewport is `fixed top-24 right-4 left-4 sm:left-auto sm:w-96 z-60`, styled with `success*` and `danger*` tokens. Its live regions are always mounted, so that screen readers notice new text.
*Alternative:* `sonner` or `react-hot-toast`. Rejected: the project builds its own components, and the need is small.

### One listener on the mutation cache
`Toasts` (in `apps/web`, inside `Providers`) holds the `ToastProvider` and subscribes to the mutation cache of the query client. The cache reports also a request whose component is gone (delete and leave), which call-level callbacks do not. The shared test render helper wraps every page in `Toasts`, so tests see the real behaviour.
*Alternative:* a `createQueryClient` factory with `MutationCache` callbacks. Rejected: every test client would have to be built with it.
*Alternative:* `useToast` in every component. Rejected: some 40 places to remember, and messages are lost on navigation.

### `meta` of a mutation describes its toast
Declared through TanStack's `Register` interface, set by the hooks in `queries/`:

- `success`: a key of the `toast` messages, or `false` for none. Missing means the generic "saved".
- `fieldCodes`: error codes that the form shows at a field; no toast for them.
- `isAtField`: the same when the code alone does not tell (a taken client contact has a field message only when the answer names the client).
- `silentCodes`, `silentStatuses`: failures that the page handles itself (`ACCOUNT_LINK_REQUIRED`, `CODE_ALREADY_SENT`, an invite that is not valid).
- `successMessage`: a text of the component's own (the name in the answered suggestion).
- `errorMessage`: optional `(error) => string | undefined` that replaces the translated code.

The key type lives in `packages/shared/src/types`; a web test checks that every key exists in `en.json`.

Errors are on by default, so forgetting `meta` never hides a failure.

### Messages that need the component's context
Hooks take an optional `errorMessage` that the component passes and the hook puts into `meta`:

- Employee update and delete, client delete: the visits-in-the-way text, which needs the business time zone.
- Appointment status: `appointments.already_changed`.
- Booking by account: `booking.session_over` on 401.

### Cases that change the page as well
- Booking refused (time taken, or an option no longer available): the step still goes back as today. The explanation comes as a toast; the `problem` state is removed. The "not free" line stays only when fresh data, not a refused request, has found the time taken.
- `ALREADY_IN_CATALOG`: toast, and the "choose existing" button stays.
- Admin suggestion already decided: the dialog closes as today, with a toast.
- A failed Apple sign-in window is not a request: `ProviderSignIn` calls `useToast` itself. The Google button reports only that its script did not load, when the page opens, so that message stays in the page like other load failures.
- Booking settings share the business update hook but need no approval, so they ask for the plain "saved".

## Risks / Trade-offs

- [A hook lists `fieldCodes`, but one of its callers has no such field, so the error is shown nowhere] → check every caller of such a hook and test each.
- [Tests find errors by `role="alert"` inside forms] → the shared render helper includes the toast provider, so they find the toast; assertions about the place are updated.
- [`aria-modal` can hide a toast from some screen readers while a dialog is open] → accepted; the live region is announced by common readers.
- [A dialog traps focus, so the close button cannot be reached by keyboard] → accepted; toasts close by themselves.

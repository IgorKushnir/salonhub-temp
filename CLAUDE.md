# SalonHub

pnpm + Turborepo monorepo. Use **pnpm** only (never npm/yarn). Specs live in `openspec/`.

- `apps/web` — Next.js (Turbopack) + Tailwind v4
- `apps/api` — NestJS
- `packages/shared` — shared components, queries, schemas, types
- `packages/internationalization` — EN/UA JSON messages, locales and localized routes
- `packages/tokens` — design tokens (`theme.css` is the Tailwind theme)

## Bug fixes

- First write a test that fails because of the bug, then fix the code until it passes. If a test is not possible, say why.

## Frontend rules

### Styling
- Always use tokens from the Tailwind theme (`packages/tokens/theme.css`): `primary-*`, `secondary-*`, `text-text-primary`, `text-text-secondary`. No hard-coded hex values, arbitrary colors (`bg-[#...]`) or raw palette classes like `bg-purple-600`.
- If a needed token is missing, add it to `theme.css` first, then use it.

### Components
- Use components from `packages/shared/components`. Check there before writing UI.
- If none fits, create the component there (not inline in the app) so it is reusable.
- Every component lives in its own folder: `packages/shared/src/components/<Name>/` with `<Name>.tsx`, `<Name>.test.tsx` and an `index.ts` re-export. Export it from `components/index.ts`.
- Every component gets tests (colocated in its folder, `*.test.tsx`).

### API requests
- Use TanStack Query for all API requests.
- Put queries and mutations in `packages/shared/queries`. Do not call `useQuery`/`useMutation` directly in app code.
- HTTP goes through the axios service in `packages/shared/src/api` (import from `@salonhub/shared/api`). Never use `fetch` or a raw `axios` import for API calls.
  - In queries/mutations, get the client with `useApi()` (from `ApiProvider`) and call `api.get<T>(url)`, `api.post<T>(url, body)`, etc. They resolve to the response body.
  - Auth is a Bearer token: the client adds `Authorization: Bearer <token>` from `getToken`. The web app's client and token store live in `apps/web/src/lib/api.ts` (`apiClient`, `tokenStore`, `refreshTokenStore`); after login call `storeTokens(tokens)`, on logout `clearTokens()`. An expired token is refreshed by the client. Never add the header by hand.
  - Errors are thrown as `ApiError` (`status`, `code`, `data`, `isUnauthorized`); a 401 triggers `onUnauthorized`.
  - Add each query key to `queryKeys` in `packages/shared/queries/keys.ts`; follow `queries/health.ts` as the template. Type responses from Zod schemas/shared types.
  - Test queries by passing a stub client to `<ApiProvider>` (see `health.test.tsx`).
  - Base URL comes from `NEXT_PUBLIC_API_URL`.

### Validation and types
- Validation schemas are written with Zod and live in `packages/shared/schemas`.
- Extract types from schemas (`z.infer<typeof schema>`) whenever possible instead of declaring them by hand.
- Types that are not derived from schemas live in `packages/shared/types`. Reuse them; do not redeclare.

### Forms
- Use react-hook-form with the Zod schema (via the zod resolver).
- Use controlled inputs: pass `value` explicitly or use `register`.
- Avoid the `Controller` component and the `control` prop where possible.

### Internationalization
- All user-facing text goes through `next-intl` and the JSON messages in `packages/internationalization/messages`. No hard-coded strings in components.
- Add every new key to both `en.json` and `ua.json` (a test fails if the key sets differ).
- Use `Link`, `useRouter`, `usePathname` and `getPathname` from `@/i18n/navigation`, never `next/link` or `next/navigation` for internal links, so URLs stay localized and typed.
- New localized routes: add the pathname (with its EN and UA variants) to `routing.pathnames` in `packages/internationalization/src/index.ts`, e.g. `/en/kyiv/salons` and `/ua/kyiv/salony`. Pages live under `app/[locale]/` and call `setRequestLocale(locale)`.
- Add `alternates` metadata with `localizedAlternates()` from `@/lib/seo` on public pages (canonical + hreflang).
- URL prefix for Ukrainian is `ua`; `<html lang>` and hreflang use `uk` (`htmlLang` map).

## Data and API rules

See `docs/data-model.md` for the entities, constraints and database commands.

- Contract fields and entity properties are `snake_case`, identical on the wire and in the database. Do not add a mapper.
- Money is an integer in minor units plus a currency code. Never use floats for stored amounts.
- Instants are ISO 8601 UTC; dates, shifts and working hours are local to the business `timezone`.
- Pure domain rules shared by clients and the API (status transitions, availability) live in `packages/shared/src/rules`.
- Schemas with hashes or other secrets go in `schemas/records.ts` and are exported only from `@salonhub/shared/server`.
- API DTOs extend `createZodDto(SomeSchema)`; never write their fields by hand. The global `ZodValidationPipe` validates them.
- Never use TypeORM `synchronize`. Every schema change needs a reversible migration, exported from `database/migrations/index.ts`.
- Rules that must hold under concurrency (uniqueness, no double booking) are database constraints, not only application checks.
- API unit tests are `*.test.ts` (no database); tests that need Postgres are `*.db.test.ts` and run with `pnpm --filter @salonhub/api test:db`.

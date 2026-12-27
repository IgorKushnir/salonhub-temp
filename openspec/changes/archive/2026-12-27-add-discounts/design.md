# Design

## Context

The reference page (read in a signed-in browser) is an editable list titled "Знижки" with a single "Save" button. Each row has a name, a size and a type (% or ₴). Discounts are chosen later, when a visit is completed. Project rules apply: snake_case fields, integer minor units for money, pure domain rules in `packages/shared/src/rules`, database constraints for invariants, Zod schemas, TanStack Query, theme tokens.

## Decision: Interpreter pattern now?

**Recommendation: do not use the GoF Interpreter pattern.** The data is a flat list of simple values with no composition. An expression tree would add parser code and move the "size matches type" rule out of database constraints into application code, which the project rules forbid. Use a discriminated union of types instead: `PERCENT` and `FIXED_AMOUNT`, each with its own rule in `packages/shared/src/rules/discounts.ts`.

Revisit the Interpreter pattern only if discounts need combinable conditions (for example, "20% for new clients, only on Mondays"). That would be a new change with a real second use case; existing rows would stay valid.

## Data model

Table `discounts`:

- `id`, `business_id` (FK, cascade), `name` (text, 1–80 characters, trimmed, unique per business), `type` (enum `PERCENT`, `FIXED_AMOUNT`), `size` (integer), `currency` (char(3), nullable), `position` (integer, keeps the list order), `created_at`.
- `CHECK`: `type = 'PERCENT'` implies `size BETWEEN 1 AND 100` and `currency IS NULL`; `type = 'FIXED_AMOUNT'` implies `size > 0` and `currency IS NOT NULL`.
- Unique `(business_id, name)`.

Saving replaces the whole list in one transaction: rows are deleted and inserted again for that business. Concurrent saves are serialized by the business lock taken in `access.enter`, as for procedures: a second save waits for the first and then replaces the list again.

Fixed amounts are stored in the business currency's minor units. Their currency is copied from the business, not chosen per row.

Migration: reversible, exported from `database/migrations/index.ts`. No TypeORM `synchronize`.

## Amount rule

`discountAmount(discount, priceMinor)` in `packages/shared/src/rules/discounts.ts`:

- `PERCENT`: `round_half_up(priceMinor * size / 100)`, integer arithmetic only.
- `FIXED_AMOUNT`: `min(size_minor, priceMinor)`.

Both are used by the web app for preview and by the API later when a discount is applied to a visit.

## API

- `GET /businesses/:business_id/discounts` → the list in `position` order. Guarded to `OWNER` and `MANAGER`.
- `PUT /businesses/:business_id/discounts` → replaces the list. Body is `{ discounts: [...] }`, a DTO from `createZodDto` built on `SaveDiscountsSchema`; the global `ZodValidationPipe` validates it. Errors use the existing `ApiError` codes.

## Web app

- Route `app/[locale]/businesses/[business_id]/discounts/page.tsx` with `setRequestLocale`, plus `routing.pathnames` entries for EN and UA. Not public, so no `localizedAlternates()`.
- Components in `packages/shared/src/components/`: `DiscountRowEditor` (name, size, type select, remove) and `DiscountListEditor` (rows, add, save), each in its own folder with a test and `index.ts`.
- Form: react-hook-form with the Zod resolver, controlled inputs, no `Controller`.
- Queries: `discountKeys` in `packages/shared/queries/keys.ts`; `useDiscountsQuery` and `useSaveDiscountsMutation` in `packages/shared/src/queries/discounts.ts`, following `health.ts`.
- Styling uses theme tokens only. All text goes through `next-intl`.

## Assumptions

- The page has no validity dates, no per-discount scope and no stacking. Those are not visible on the reference page.
- Entry point: a discounts block on `/profile/home`, confirmed by the user.
- Names are unique per business, confirmed by the user.

## Risks

- Replacing the whole list can overwrite an edit made in another tab. The business lock serializes saves, so the last save wins, as for the other forms of the business. Rejecting stale saves would need a list version, which is out of scope.

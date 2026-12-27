# Tasks

## 1. Backend: storage, amount rule and API

**Description:** Store the business's ready discounts, compute their amounts, and let owners and managers read and save the list.

**Required changes:**

- Reversible migration for `discounts` with the `CHECK` constraints and the unique `(business_id, name)` index, exported from `database/migrations/index.ts`.
- Zod schemas in `packages/shared/schemas` for a discount and for the list; types derived with `z.infer`.
- Pure rule `discountAmount` in `packages/shared/src/rules/discounts.ts`.
- Query keys and queries in `packages/shared/queries` (`discountKeys`, `useDiscountsQuery`, `useSaveDiscountsMutation`).
- `GET` and `PUT` endpoints `/businesses/:business_id/discounts`, guarded to `OWNER` and `MANAGER`, with DTOs from `createZodDto`.

**Acceptance criteria:**

- `pnpm --filter @salonhub/api test:db` passes, including: a percent size of 0 or 101 is rejected by the database; a fixed discount with a currency of NULL is rejected by the database; two discounts with the same name in one business are rejected by the database.
- The migration runs up and down without error, on an empty database and on one with discounts.
- Unit tests for `discountAmount` cover: 20% of 80000 is 16000; 33% of 100 rounds half up to 33; a fixed discount above the price is limited to the price. All pass.
- A `PUT` with an invalid row returns HTTP 400 and changes nothing (checked in a test).
- An `EMPLOYEE` calling either endpoint receives HTTP 403 in a test.

### Checklist

- [x] 1.1 Write the reversible migration with CHECK constraints and unique name index, and export it from `database/migrations/index.ts`
- [x] 1.2 Add discount and list schemas with derived types in `packages/shared/schemas`
- [x] 1.3 Implement `discountAmount` in `packages/shared/src/rules/discounts.ts` with unit tests
- [x] 1.4 Add `discountKeys`, `useDiscountsQuery` and `useSaveDiscountsMutation` in `packages/shared/queries`
- [x] 1.5 Add `GET` and `PUT` endpoints with role guard and DTOs, and tests for validation and roles

## 2. Frontend: Discounts page

**Description:** Let owners and managers edit the list of ready discounts and save it.

**Required changes:**

- Route `app/[locale]/businesses/[business_id]/discounts/page.tsx` with `setRequestLocale`, and `routing.pathnames` entries for EN and UA.
- Shared components `DiscountRowEditor` and `DiscountListEditor` in `packages/shared/src/components/<Name>/`, each with `<Name>.tsx`, `<Name>.test.tsx` and `index.ts`, exported from `components/index.ts`.
- A discounts block on the profile home page (`/profile/home`) that links to the page, shown only to `OWNER` and `MANAGER`.
- react-hook-form with the shared Zod schema via the zod resolver; controlled inputs.
- New message keys in `en.json` and `ua.json`; colours from theme tokens only.

**Acceptance criteria:**

- `DiscountListEditor` tests cover: the empty state; adding a row defaults the type to %; removing a row; a valid list calls save once with the expected body; an invalid row shows an error and sends nothing.
- `DiscountRowEditor` tests cover the type switch between % and ₴ and the size limit of 100 for %.
- `en.json` and `ua.json` have identical key sets (the existing test passes).
- No hard-coded hex colours or raw palette classes appear in the new files (`grep` finds no matches).
- `pnpm --filter web test` and `pnpm lint` pass.
- Manually, in the running app with a seeded owner account: a 20% discount saved, then shown after a reload.

### Checklist

- [x] 2.1 Add `DiscountRowEditor` and `DiscountListEditor` with tests and `index.ts` exports
- [x] 2.2 Add the Discounts route with EN and UA `routing.pathnames` entries and message keys in both JSON files
- [x] 2.3 Wire the list to `useDiscountsQuery` and `useSaveDiscountsMutation`
- [x] 2.4 Add the discounts block on the profile home page for `OWNER` and `MANAGER`, with test

## Order

Task 1 comes first; task 2 uses its schemas and queries. Both are archived together.

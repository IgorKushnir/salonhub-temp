# Proposal

## Why

Salon owners give the same discounts again and again, for example 20% off for new clients, and today they have to work them out by hand at every visit. The business profile needs a Discounts page where the owner keeps a short list of ready discounts. When a visit is completed, the staff member picks one of them for a service or for the whole check, in one click.

The reference page (`hub.makeup.com.ua/profile/business/discounts`, read in a signed-in browser) confirms this model: "ready discounts, chosen when a visit is completed, for a service or for the whole check", each with a name, a size in percent (%) or in hryvnia (₴), and a type.

## What Changes

- Add a **Discounts** page under the business profile that shows the business's ready discounts as an editable list, with a "Save" button for the whole list.
- Each discount has: a name, a size (a positive whole number) and a type, `PERCENT` (1–100) or `FIXED_AMOUNT` (in the business currency, stored in minor units).
- The owner or manager can add, change and remove discounts in the list; the list is saved in one request.
- The list is the source for the choice made at a completed visit. Choosing a discount at a visit is **out of scope** for this change and is a separate change.
- Only `OWNER` and `MANAGER` can open and save the page. `EMPLOYEE` has no access.
- The data model allows new discount types later without changing existing rows (see `design.md`).

**Out of scope:** choosing a discount at a visit, applying it to the price, the reports, promo codes, validity dates, and discounts that combine with each other. Each would be a separate change.

**Entry point (confirmed):** a discounts block on the profile home page (`/profile/home`) that links to the Discounts page.

## Capabilities

### New Capabilities

- `discount/discounts`: the discount entity (name, size, type), validation, and the rule that turns a discount into an amount for a price or a whole check. Pure rules live in `packages/shared/src/rules`.
- `discount/discount-listing`: the Discounts page with the editable list, empty state, add/remove rows and the save action.

### Modified Capabilities

None. The business profile gets a link to the new page, which is treated as part of `discount/discount-listing`, not as a change to the business home requirements.

## Impact

- **Database**: new `discounts` table (business, name, size, type), reversible migration exported from `database/migrations/index.ts`. Rows are replaced as a set on save.
- **Shared package**: schemas in `packages/shared/schemas`, types derived from them, rules in `packages/shared/src/rules`, query keys and queries in `packages/shared/queries`.
- **API**: list and save endpoints, guarded to `OWNER` and `MANAGER`.
- **Web app**: a Discounts page under `app/[locale]/businesses/[business_id]/discounts`, react-hook-form with the Zod resolver for the list.
- **Translations**: new keys in `en.json` and `ua.json`; new localized route in `routing.pathnames`.

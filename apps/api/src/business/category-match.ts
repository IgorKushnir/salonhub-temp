/**
 * SQL condition: a business belongs to a category as its main one, or through an active procedure.
 * The public search and the list of categories of a city must agree, so both use it.
 */
export const inCategory = (business: string, category_id: string): string =>
  `(${business}."category_id" = ${category_id} OR EXISTS (
    SELECT 1 FROM "procedures" AS "offered"
    JOIN "procedure_groups" AS "offered_group" ON "offered_group"."id" = "offered"."group_id"
    WHERE "offered"."business_id" = ${business}."id" AND "offered"."status" = 'ACTIVE'
      AND "offered_group"."category_id" = ${category_id}))`;

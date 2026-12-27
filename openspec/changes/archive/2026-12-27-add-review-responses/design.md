# Design

## Context

See proposal.md. What exists today:

- `reviews` table with `UNIQUE(appointment_id)`, rating totals kept under a business lock.
- `ReviewService.create / reply / moderate / listPublic`; only `listPublic` has a controller.
- `assertCanReview` checks `clients.user_id` and `status = 'COMPLETED'`.
- `reply()` looks the review up by id only and does not check which business it belongs to.
- `BusinessReviews` on the public page already renders reviews and replies.
- No endpoint returns a client's own appointments.

## Goals / Non-Goals

**Goals:** expose the existing review logic safely and add the two pages.

**Non-Goals:** moderation endpoints and screens (`moderate` stays without a controller),
notifications, guest reviews, automatically completing appointments.

## Decisions

### Ownership of a visit is `created_by` + `source = 'ONLINE'`
Not `clients.user_id`. A client record is linked to an account when an online booking matches its
phone or email, which the account may not have proved. Listing by the record would show the visits
staff entered for another person. `assertCanReview` changes to the same rule, so the list and the
check cannot disagree. Alternative (verified-phone linking, which would also cover guests) was left
out on purpose.

### Eligibility is one pure rule
`canReview(appointment, now)` in `packages/shared/src/rules/review.ts`:
`COMPLETED`, or `SCHEDULED` with `ends_at <= now - 24h`. The API uses it for the check and sends
`can_review` with each visit (also false when reviewed, when the user works in the business, or the
business is deleted), so the web never re-derives it. A background job that completes visits was
rejected: it would change statuses, client statistics and staff pages.

A hidden business that is not deleted can still be reviewed; the review shows when it is public again.

### Endpoints
- `GET /me/visits?period=upcoming|past&page&page_size` (auth)
- `POST /reviews` with `CreateReviewSchema` (auth, `RateLimitGuard`)
- `GET /businesses/:business_id/reviews?unanswered&page&page_size` → items, `total`, `unanswered`
- `PUT /businesses/:business_id/reviews/:id/reply`
- `DELETE /businesses/:business_id/reviews/:id/reply`

The business routes get the actor from `BusinessAccessService.actor` and select the review by `id`
**and** `business_id`.

### Deleted replies are soft deleted
New column `reviews.reply_deleted_at`. The text and `replied_at` stay, so `ck_reviews_reply` still
holds and the 30 days cannot be restarted by deleting and posting again. Every mapping to a response
treats a deleted reply as none. Posting again writes the text and clears the column. Alternative
(set both fields to null) loses history and resets the window.

### "Unanswered"
`status = 'PUBLISHED' AND (reply_text IS NULL OR reply_deleted_at IS NOT NULL)`. The home card asks
the list endpoint with `page_size=1` and reads `unanswered`, so the business contract does not grow.

### Procedure name in reviews
Joined through `reviews.appointment_id → appointments.procedure_id`. Procedures with appointments
are only soft deleted, so the name is always there.

### Web
- Routes `/visits` (ua `/vizyty`) and `/businesses/[business_id]/reviews` (ua
  `/biznesy/[business_id]/vidhuky`).
- New shared component `RatingInput` (radio group of five stars). The review form uses `Modal`,
  `Textarea` and react-hook-form with the Zod schema; tabs use `Tabs`.
- Creating a review invalidates the visits and the public reviews; a reply change invalidates the
  business reviews and the public reviews.

## Risks / Trade-offs

- [A salon marks a visit no-show or cancelled to block a review] → accepted; it is visible to the
  client in My visits, and a posted review survives later status changes.
- [A client who did not come reviews an unmarked visit after 24 hours] → staff have 24 hours to mark
  no-show; admins can hide reviews in the database until a moderation screen exists.
- [Staff add a second account to review themselves] → not detected.
- [Salons that had only staff-entered or guest visits get no reviews] → accepted for this change.

## Migration Plan

One reversible migration: add `reviews.reply_deleted_at` and a partial index on
`appointments (created_by, starts_at) WHERE source = 'ONLINE'`. No data changes on the way up; rollback
drops both and first erases the replies that were deleted, which would be public again otherwise.

# Proposal

## Why

The public business page already shows ratings, reviews and replies, but nobody can create them: the
API has the logic without any endpoint, clients have no list of their visits, and businesses have no
list of their reviews. This change closes the loop: book, visit, review, reply, publish.

## What Changes

- New page **My visits** for a signed-in client: upcoming and past visits across businesses, linked
  from the site header and the booking confirmation. No cancelling or rescheduling.
- A client leaves **one review per visit** from that page: 1–5 stars and an optional text. It cannot
  be edited or deleted.
- A visit can be reviewed when staff marked it completed, **or 24 hours after it ended if nobody
  marked it**. Today only completed visits can, and nothing completes them automatically.
- "The person who booked" now means the account that booked online while signed in. Guest bookings
  and visits entered by staff cannot be reviewed.
- People who work in a business cannot review it.
- New page **Reviews** for the owner and managers of a business: all reviews, a filter for those
  without a reply, and posting, editing and deleting the reply.
- A reply can be deleted within 30 days of being first posted. Deleting hides it (soft delete).
- The public page also names the procedure of each review.

Not included: editing reviews, guest reviews, admin screens for hiding reviews, notifications about
new reviews or replies, review photos, sorting and rating breakdown.

## Capabilities

### New Capabilities

- `appointment/client-visits`: the list of a client's own visits and what each one shows.
- `review/review-listing`: the reviews page of a business for its owner and managers.

### Modified Capabilities

- `review/reviews`: who may review and when, writing a review from My visits, procedure name in the
  public list.
- `review/review-replies`: replying through the API and the web, deleting a reply.
- `business/business-home`: a "Reviews" card for the owner and managers.

## Impact

- API: new endpoints for a client's visits, creating a review, listing a business's reviews and
  managing replies. `ReviewService` eligibility changes; its reply method gains a business check.
- Database: one migration (`reviews.reply_deleted_at`, an index on the booker of appointments).
- Shared: schemas, rules, queries, a star input component.
- Web: two new localized routes, header link, business home card, public review list, EN and UA texts.

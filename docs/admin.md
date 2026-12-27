# Admin panel

Admins approve businesses, answer suggestions for the catalog and invite other admins. An admin is a
normal account with the mark `users.is_admin`. The panel is at `/en/admin` and `/ua/admin`; the
header links to it for admins only.

## The first admin

Run a command on the server with the email of the person. It prints a link to send them.

Locally, from the repository root:

```bash
pnpm --filter @salonhub/api admin:invite anna@example.com
```

In production, inside the API container:

```bash
node dist/admin/invite.js anna@example.com
```

- The link is Ukrainian. Add `en` after the email for the English page.
- The command needs `DATABASE_URL` and `NEXT_PUBLIC_SITE_URL`, the address of the web app. The API
  itself does not use the second one, so set it for the container or only for this command.
- The person opens the link, signs in or registers **with this email**, and confirms.
- The link works once, for 48 hours, and is shown only once. Run the command again for a new one;
  the previous link then stops working.

Use the same command when no admin is left, for example after two admins removed each other or the
last one deleted their account.

## Inviting and removing admins

Admins do this on the page "Admins" of the panel. An invite works like the one of the command:
48 hours, one use, one email. SalonHub does not send it, so the admin does.

Removing an admin takes effect with their next request. Their account and decisions stay, and the
invites they created and nobody accepted yet are revoked. Admins cannot remove themselves.

Emails typed at registration are not verified yet. Somebody who has the link **and** knows the
invited email could register it first, so send links privately and check the list of admins.

## Private data

Answers for the panel are built from the narrow schemas in `packages/shared/src/schemas/admin.ts`,
and the queries select only those columns. Contacts of owners and employees, clients and visits must
never be added. A test compares every key with a fixed list, so a new field needs a change there.

Every controller below `/admin` has `@UseGuards(AuthGuard, AdminGuard)` on the class. A test calls
all routes with that prefix as a visitor and as a business owner.

## Answering suggestions

Businesses suggest categories and groups in one language. There are three answers:

- **Add** makes the entry available to everyone at once. Check first that the catalog has nothing
  similar. Write both names like the existing ones: a noun, a capital letter only at the beginning,
  no name of a salon or brand. The slug follows the English name and appears in public addresses. It
  cannot be changed in the panel later, so keep it short and general, such as `nail-extensions`.
- **Use an existing entry** when the catalog has the same thing under another name. Use it also for
  equal suggestions of other businesses after the first one was added.
- **Reject** with a reason. The business reads it.

A new category goes to the end of the catalog and gets the group "Other". A new group goes to the
end of its category, before "Other". The panel cannot change or remove an entry afterwards.

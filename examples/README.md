# Examples

## Timed Tickets

[`timed-tickets/`](timed-tickets/) describes a fictional product for booking
timed entry to a venue. Visitors pick a slot, pay, and can cancel, join a
waitlist and earn loyalty points.

| File | Shows |
|---|---|
| [`product.spec.yaml`](timed-tickets/product.spec.yaml) | The root: product, version, settled window, terms, tags, a declared link kind, and an invariant |
| `checkout`, `bookings`, `slots`, `notifications` `.spec.yaml` | The tree and its intents, split across files, with links between subjects |
| [`builds/legacy-web.claims.yaml`](timed-tickets/builds/legacy-web.claims.yaml) | The current build: mostly `same-as-intent`, with four claims that differ |
| [`builds/rewrite.claims.yaml`](timed-tickets/builds/rewrite.claims.yaml) | A rewrite in progress: checkout is built, cancelling and the waitlist aren't |
| [`reports/`](timed-tickets/reports/) | One verification run per build |
| [`expected.yaml`](timed-tickets/expected.yaml) | Every state and flag a tool should work out, as of a fixed moment |

### What to look for

- **Each kind of mismatch**, in `legacy-web`:
  - **improvement:** a full slot hides 'Buy' instead of disabling it
    (`checkout/full-slot/feedback`);
  - **stale claim:** refunds are claimed to go back as a voucher, but a card
    refund went back to the card (`payments/refund#card`);
  - **bug:** the cancellation email states neither the amount nor when it
    arrives (`notifications/cancellation-email`).
- **An effect chain:** cancelling a booking changes the slot's capacity,
  which triggers a waitlist offer, which triggers a waitlist email.
  Everything downstream of `bookings/cancel` is reachable by following
  links.
- **A link mismatch:** the intent says cancelling takes loyalty points back.
  `legacy-web` doesn't claim that link, and the report confirms the points
  stay. That's an improvement still to build.
- **An unrecorded effect:** in `rewrite`, the confirmation page sends a
  second booking email. Nobody intended or claimed that link, so it's
  flagged.
- **Unconstrained detail:** `rewrite` claims saved cards at checkout, which
  the spec doesn't mention.
- **Wanted, not built:** everything `rewrite` hasn't claimed yet, including
  links on subjects whose links it hasn't listed (`slots/capacity`).

## WordPress

[`wordpress/`](wordpress/) describes how WordPress core behaves: writing and
publishing, comments and moderation, accounts, privacy requests, and the
emails each of them sends. It shows the format on software everyone knows,
and links between parts that live far apart in its code.

| File | Shows |
|---|---|
| [`product.spec.yaml`](wordpress/product.spec.yaml) and the other `.spec.yaml` files | The intents, from WordPress's documented behaviour |
| [`builds/7-2-rc1.claims.yaml`](wordpress/builds/7-2-rc1.claims.yaml) | What the code does, read from [`wordpress-develop`](https://github.com/WordPress/wordpress-develop) at commit `750136d3ec3023d77eb4488f4a07b81049cfbdcf` (7.2 RC1). Each `source` is a file and the functions in it |
| [`expected.yaml`](wordpress/expected.yaml) | Every state and flag a tool should work out, as of a fixed moment |

### What to look for

- **Effects far from their cause:** trashing a post changes the comment
  count, the category counts, and the home page setting when the post was
  the home page; 30 days later the trash is emptied.
- **Timed effects:** an export file is deleted 3 days after it's made, and a
  disallowed comment is deleted 30 days after it goes to the trash.
- **A mismatch:** a scheduled post is meant to publish at its date, but it's
  published by scheduled work that only runs when someone visits the site
  (`posts/schedule`).
- **Nothing is verified yet:** there are no reports, so every state is
  unverified except the mismatch.

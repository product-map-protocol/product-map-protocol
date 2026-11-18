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

[`wordpress/`](wordpress/) describes how **WordPress 7.1.4** core behaves:
writing and publishing, comments and moderation, accounts, privacy
requests, scheduled work, and the emails each of them sends. It shows the
format on software everyone knows, and links between parts that live far
apart in its code.

| File | Shows |
|---|---|
| [`product.spec.yaml`](wordpress/product.spec.yaml) and the other `.spec.yaml` files | The intents, from WordPress's documented behaviour |
| [`builds/7-1-4.claims.yaml`](wordpress/builds/7-1-4.claims.yaml) | What WordPress 7.1.4 does, read from [`wordpress-develop`](https://github.com/WordPress/wordpress-develop) at tag `7.1.4` (commit `0afb74de8c3fe4c1869e44b62b0418d67b11aa4c`). Each `source` is a file and the functions in it |
| [`reports/7-1-4.observations.yaml`](wordpress/reports/7-1-4.observations.yaml) | One verification run against WordPress 7.1.4, made by [`verify/run.sh`](wordpress/verify/run.sh) |
| [`drafts/run-scheduled-work-on-time.draft.yaml`](wordpress/drafts/run-scheduled-work-on-time.draft.yaml) | A planned fix, as a `pipviz` draft. Drafts aren't part of the standard |
| [`expected.yaml`](wordpress/expected.yaml) | Every state and flag a tool should work out, as of a fixed moment |

### What to look for

- **A gap, verified.** WordPress is meant to publish a scheduled post at its
  time (`posts/schedule`). It does so when someone next visits the site,
  because all of its scheduled work waits for a visit
  (`site/scheduled-work`). The verification run scheduled a post, made no
  visits, and found it unpublished 91 seconds after it was due; one visit
  published it. Both parts read as improvements the build still needs.
- **What the gap reaches.** The same wait holds back emptying the trash,
  deleting old exports, clearing unused drafts and automatic updates.
- **The fix, planned.** The draft adds a server timer that runs scheduled
  work every minute. Every effect further on is decided: what the timer
  changes is linked, and what only happens sooner is marked as not
  affected. `pipviz requirements run-scheduled-work-on-time` turns it into
  a requirements document.
- **Effects far from their cause:** trashing a post changes the comment
  count, the category counts, and the home page setting when the post was
  the home page.

To see it, from this folder:

```sh
pipviz view --product wordpress
```

and open
`http://localhost:4747/?subject=site/server-timer&draft=run-scheduled-work-on-time`
for the fix, or `?view=all` for every part and link at once.

To repeat the verification run (it needs Node 24 and takes about three
minutes): `wordpress/verify/run.sh`.

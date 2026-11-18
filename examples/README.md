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

[`wordpress/`](wordpress/) describes how core **WordPress 7.1.4** behaves:
writing and publishing posts, comments and moderation, accounts, privacy
requests, scheduled work, and the emails these send. We picked WordPress
because most people know how it works, and because some of its effects
happen a long way, in the code, from what causes them.

| File | Shows |
|---|---|
| [`product.spec.yaml`](wordpress/product.spec.yaml) and the other `.spec.yaml` files | The intents, taken from WordPress's documentation |
| [`builds/7-1-4.claims.yaml`](wordpress/builds/7-1-4.claims.yaml) | What WordPress 7.1.4 does, read from [`wordpress-develop`](https://github.com/WordPress/wordpress-develop) at tag `7.1.4` (commit `0afb74de8c3fe4c1869e44b62b0418d67b11aa4c`). Each `source` names a file and the functions in it |
| [`reports/7-1-4.observations.yaml`](wordpress/reports/7-1-4.observations.yaml) | The results of one check against WordPress 7.1.4, made with [`verify/run.sh`](wordpress/verify/run.sh) |
| [`drafts/run-scheduled-work-on-time.draft.yaml`](wordpress/drafts/run-scheduled-work-on-time.draft.yaml) | A planned fix, saved as a `pipviz` draft. Drafts aren't part of the standard |
| [`expected.yaml`](wordpress/expected.yaml) | Every state and flag a tool should work out, as of a fixed moment |

### What to look for

- The documentation says a scheduled post is published at its time
  (`posts/schedule`), but it's actually published the next time someone
  visits the site, because WordPress only runs scheduled work on a
  page load (`site/scheduled-work`). The check scheduled a post, made no
  visits, and the post was still unpublished 91 seconds after it was due.
  One visit published it. Both parts are marked as improvements the build
  still needs.
- Emptying the trash, clearing unused drafts, deleting old privacy exports
  and automatic updates all wait for a page load in the same way.
- The draft fixes this with a timer on the server that runs scheduled work
  every minute. It goes through everything further along that the timer
  could affect: what the timer changes is linked, and what just happens
  sooner is marked as not affected. Run
  `pipviz requirements run-scheduled-work-on-time` to turn it into a
  requirements document.
- Trashing a post changes the comment count and the category counts, and
  resets the home page setting if that post was the home page.

To look at it, run this from the `examples/` folder:

```sh
pipviz view --product wordpress
```

Then open
`http://localhost:4747/?subject=site/server-timer&draft=run-scheduled-work-on-time`
to see the fix, or add `?view=all` to see every part and link at once.

To repeat the check, run `wordpress/verify/run.sh`. It needs Node 24 and
takes about three minutes.

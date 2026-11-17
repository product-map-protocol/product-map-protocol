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

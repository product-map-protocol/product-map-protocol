# RFC 0006: Links and effects

- **Status:** Accepted
- **Authors:** Project maintainers
- **Created:** 2026-11-17
- **Requires:** [RFC 0001](0001-foundation.md), [RFC 0003](0003-observations-and-verification.md), [RFC 0005](0005-vocabulary.md)

## Summary

The tree says how a product's behaviour refines into detail. It doesn't say
how one part of the product connects to another: that paying leads to a
confirmation, or that cancelling a booking sends an email and reverses
loyalty points. This RFC adds **links**: typed connections between subjects,
across the tree.

Links make two things possible:

- **Seeing a flow in context.** Any subject's downstream effects can be
  found by following its links.
- **Flagging unaccounted effects.** A change to the product, planned in the
  spec or made in the code, can be checked mechanically for effects it
  doesn't account for.

Links are records like everything else: intended in the spec, claimed per
build, observed in reports. The mismatch table from RFC 0001 reads them
exactly as it reads statements.

## Motivation

A product decision is rarely about one subject. A new step slotted into
checkout may change what gets paid, what the confirmation email says, how
many loyalty points are earned and what a later refund returns. Today the
spec can describe each of those subjects, but nothing in it connects them,
so the person planning the step has to know about every one.

Effects are also where products drift fastest. Code adds an email here and a
background update there, and nobody writes them down. Recording links as
claims that agents keep current, and as intents that humans confirm, keeps
that knowledge accurate without hand maintenance.

## Links

A link connects one subject (`from`) to another (`to`) with a `kind`. It's
written under the subject it leaves:

```yaml
subjects:
  - id: checkout/pay
    intent: The visitor pays the total for the chosen tickets.
    links:
      - leads-to: checkout/confirmation
      - triggers: notifications/booking-email
        within: 5 minutes
      - changes: loyalty/points-balance
```

- **Each link item has exactly one kind key**, whose value is the target
  subject's ID, and an optional `within` duration.
- **Targets are subjects.** Every target must be a subject in the spec or in
  a claims set, with at least one statement (RFC 0001, rule 4). An email, a
  balance or a record is a subject described by its behaviour, not a data
  type.
- **Links connect, they don't compare.** A link may join subjects at any two
  levels of the tree. The rule against comparing statements across levels
  (RFC 0001) is about statements, and a link isn't one.
- **Links aren't inherited.** A parent's links don't apply to its children,
  or the other way round.
- **A link's identity is `from`, `kind` and `to`.** There is at most one link
  per identity in a file.

### Kinds

Three kinds are core. Their meaning is fixed by the standard, and tools may
rely on it:

| Kind | Means | Effect |
|---|---|---|
| `leads-to` | The next step a user can take from here | no |
| `triggers` | When this happens, that happens too | yes |
| `changes` | This alters the state of that subject | yes |

A spec may **declare** more kinds, the way it declares tags:

```yaml
link-kinds:
  requires: You can't do this until that holds.
  notifies:
    meaning: A person outside the flow is told about this.
    effect: true
```

- The short form is the meaning. The long form adds `effect`, which defaults
  to `false`.
- A declared kind may not reuse a core kind's name. Only core or declared
  kinds may be used.
- Tools that don't know a declared kind still parse it, draw it and follow
  it.
- A declared kind that turns up across many products can become core
  through an RFC.

**Effect** marks the kinds whose target is something the product does or
changes as a consequence, rather than somewhere the user can go next. It's
the only property of a kind that the flag rules use, so the rules never name
a kind.

### Downstream

**Downstream of X** is every subject reachable from X by following links of
any kind, together with the links that reach them. Following stops at
subjects already visited, so cycles, such as a retry loop, are finite.

For a build, downstream follows the spec's intended links and that build's
claimed links, each marked with its record. Downstream is what a visualiser
shows when someone selects a subject, and it's the basis of the flag rules.

## Links as records

Which record a link is comes from the file it's in, as for statements:

| File | Links are |
|---|---|
| Spec | Intents: how the product should connect |
| Claims set | Claims: how this build is believed to connect |
| Report | Observed: seen to happen, with evidence |

Links in the spec need their subject to have an intent. A claims set
entry lists its links next to its claim:

```yaml
subjects:
  - id: checkout/pay
    same-as-intent: true
    links:
      - leads-to: checkout/confirmation
      - triggers: notifications/booking-email
        within: 5 minutes
```

- `same-as-intent` covers the statement only. Claimed links are always
  listed, because they change with the code and agents keep them current.
- **Leaving out `links` means the build's links haven't been claimed yet.**
  `links: []` claims that the subject has none. The two are different, just
  as RFC 0005 keeps a missing claim apart from `same-as-intent`.

### Reading link mismatches

Intended links are what the product needs. A build mismatches when, for a
subject whose links it has claimed:

- an intended link is missing from the claims; or
- an intended and a claimed link have the same identity but a different
  `within`.

The latest observation of the link reads the mismatch with RFC 0001's table:

| Observation matches | Meaning |
|---|---|
| The claim | **Improvement** to build |
| The intent | **Stale claim**: update it |
| Neither | **Bug**, or our understanding is wrong |

A claimed link with no intended link is **unconstrained**, which is normal.
Most effects in a real product are never confirmed one by one. An intended
link on a subject whose links haven't been claimed is **wanted, not built**
until they are.

## Observing links

A report records links seen during a check, under the result for the
subject they leave:

```yaml
results:
  - id: checkout/pay
    checked: both
    at: 2026-11-17T10:02:00Z
    result: matches
    evidence:
      - ref: https://ci.example.test/runs/9120/steps/4
    negative-control:
      result: does-not-match
      evidence:
        - ref: https://ci.example.test/runs/9120/steps/5
    links:
      - triggers: notifications/booking-email
        result: matches
        evidence:
          - ref: https://mail.example.test/messages/77
        negative-control:
          result: does-not-match
          evidence:
            - text: No booking email was sent when payment was declined.
      - changes: loyalty/waitlist-position
        result: matches
        evidence:
          - text: The visitor's waitlist position was cleared.
        negative-control:
          result: does-not-match
          evidence:
            - text: The position stayed when payment was declined.
```

- An observed link has the same results and evidence rules as an
  observation (RFC 0003). A `matches` needs a negative control.
- **Verifiers record every link they see from the subject they checked,**
  not only the ones they were asked about. That's how effects nobody wrote
  down get found.

## Flags

A flag is a finding that a person should look at. The standard defines the
flags so that every tool raises the same ones, and how a tool presents them
is up to the tool. Each flag has a code and a level: `error`, `warning` or
`info`.

### In one snapshot

These hold for a spec, plus any claims sets and reports:

| Code | Level | Raised when |
|---|---|---|
| `dangling-link` | error | A link's target isn't a subject anywhere |
| `undeclared-link-kind` | error | A link uses a kind that is neither core nor declared |
| `unrecorded-link` | warning | An observed link matches no intended or claimed link |
| `link-mismatch` | warning | An intended and a claimed link mismatch (read with the table above) |

### Across a change

A change compares two snapshots: two versions of the spec, or two versions
of a build's claims set. A subject is **touched** when the change adds it,
or alters its statement or its links.

| Code | Level | Raised when |
|---|---|---|
| `unlinked-downstream-effect` | warning | A touched subject has an effect link downstream that it doesn't link to itself, and that the change makes relevant (below) |
| `claimed-link-removed` | warning | A claims set change removes a link |
| `intended-link-removed` | info | A spec change removes a link |

**`unlinked-downstream-effect` is how a change accounts for effects.** When
a new step is slotted into a flow, every effect link downstream of it is
listed, nearest first, with the path that reaches it. For each one, whoever
makes the change decides: link to it, because the new step affects it, or
leave it, because it doesn't.

Which downstream effects are relevant depends on what the change did to the
subject:

- **Added, or its statement changed:** every effect downstream of it. What
  the subject does is new, so anything after it may be affected.
- **Only its links changed:** the effects downstream of it now that weren't
  before. Re-routing a step to pass through a new one shouldn't re-raise
  everything it already led to.

The flags belong to the change, not to the spec. Once the change is accepted, they don't come back, and the spec never
fills up with "doesn't affect" notes.

**Agents can't silence flags by deleting things.** A claimed link that
disappears is always `claimed-link-removed`, a warning for a human to
review, never a deliberate drop. Only a human removing an intended link
from the spec drops it on purpose, and that's still reported as `info`.

Levels say how serious a flag is. Whether a warning blocks a merge is up to
each project's tooling.

## Safety

`side-effects` (RFC 0005) stays as it is. It says what checking a subject
does outside the product, such as charging a real card, so verifiers know
where they may run. Links describe connections inside the product. A subject
that `triggers` a payment subject still declares `charges a card` in its own
`side-effects` if checking it charges one.

## Drawbacks

- Effect subjects add to the spec's size: each email or balance an effect
  reaches is a subject with its own statement.
- `unlinked-downstream-effect` can list a lot of effects for a step early in
  a long flow. Tools need to show the list nearest first, and grouped.
- Claimed links double the review surface for agents' claims-set changes.

## Alternatives

- **Links in a top-level list**, instead of under the `from` subject. Easier
  to scan as a graph, but they don't move with their subtree, and they read
  less like product language.
- **A fixed set of kinds only.** Simpler for tools, but nobody can yet say
  what the full set should be.
- **Recording "doesn't affect" in the spec.** It would make flags permanent
  and resolvable in the file, but would fill the spec with negative
  statements that drift.
- **The tree as just another link kind.** Rejected in favour of keeping the
  tree as the backbone (RFC 0001), so that statements are compared only
  within one level.

## Changes to other RFCs

- **0001:** the model gains links, and the RFC table gains this RFC. The
  non-goal "No renderer in this repo yet" becomes: a reference visualiser
  may live in this repository, as a consumer of the standard, never a source
  of format features.
- **0003:** reports record observed links under each result.
- **0005:** adds `links` (spec subjects and claims set entries), `link-kinds`
  (spec files), and `links` (report results).

## Open questions

- Whether `unlinked-downstream-effect` needs a bound on how far downstream
  it looks, or whether ordering by distance is enough. The example product
  and the visualiser should show which.
- Whether a link can target an invariant, an examples row, or another
  product.
- Whether `within` on a `triggers` link and `within` on the target's own
  statement can disagree, and which wins.

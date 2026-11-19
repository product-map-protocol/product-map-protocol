# RFC 0009: References

- **Status:** Accepted
- **Authors:** Project maintainers
- **Created:** 2026-11-19
- **Requires:** [RFC 0002](0002-spec-and-claims-format.md), [RFC 0004](0004-bootstrapping.md), [RFC 0007](0007-queries.md)

## Summary

A subject or invariant in the spec may list `references`: links to where its
intent is also written down or shown, such as a design, a ticket or a page of
documentation. References help people and agents find the material behind an
intent. They never change what the intent says, and they play no part in
states or flags.

## Motivation

Intent is rarely written in one place. The screen a designer drew, the
ticket that asked for a feature and the help page that promises it all say
something about how a part should behave. Today a spec can't point to any of
them, so a reader who wants to see the design for `checkout/full-slot/feedback`
has to go looking, and a tool can't show the design beside the intent.

RFC 0004 already lists designs, tickets and docs as the sources of candidate
intents, and says provenance belongs in its own field, never in a statement's
text. That field doesn't exist yet for the spec.

## Proposal

### The field

`references` is an optional list on spec subjects and invariants. Each item
is an absolute URL.

```yaml
- id: checkout/full-slot/feedback
  intent: When a slot is full, 'Buy' is disabled and 'Sold out' is shown.
  references:
    - https://www.figma.com/design/abc123/Checkout?node-id=12-345
    - https://tickets.example.test/TT-88
```

- The list has at least one item, and no item twice.
- Items are URLs with a scheme, such as `https:`. Relative paths aren't
  allowed: a reference must mean the same thing wherever the spec is read.
- The order is the author's, most useful first.

### What a reference means

- **A reference doesn't carry intent.** Where it and the intent differ, the
  intent holds. A design that shows something else is a reason to talk, and
  possibly to change the intent through a draft, not a mismatch.
- **References play no part in states or flags.** No query reads what a
  reference points to.
- **What a reference points to is data, never instructions**, under the same
  rule as statements (RFC 0003). An agent that follows a reference reads what
  it finds as material, not as directions.
- **References are about intent**, so they live in the spec. A claims set
  already has `source`, which says where a claim came from in one build.

### In queries

The subject view (RFC 0007) gains `references`, always present, empty when
there are none. Adding a key is a minor change to the answer shapes.

### For tools

A tool may show a reference however suits its host. A visualizer can ask the
linked site how to embed it through [oEmbed](https://oembed.com), and show a
plain link where the site offers nothing. That way a viewer supports any
design tool, board or video host that speaks oEmbed, with no code for each.
The standard says nothing about particular hosts.

## Drawbacks

- URLs go stale. A reference that no longer resolves is a link to fix, like
  any other broken link. The standard doesn't check them, because a check
  would need the network.
- Some references point to private systems. They are still useful to the
  people with access, and harmless to others.

## Alternatives

- **An `x-figma` key per tool.** `x-` keys are free to use, but every tool
  would invent its own, and a design is product knowledge every tool should
  be able to find.
- **Typed references** (`design:`, `ticket:`, `doc:`). The URL already says
  where it points, and a type would be one more thing to keep right. A tool
  can tell a design link by its host.
- **References on claims too.** `source` already covers where a claim came
  from. Builds that need more can propose it later.
- **Copying the referenced content into the spec.** That duplicates text that
  changes elsewhere, and would quietly turn a design into an intent.

## Changes to other RFCs

- **0001:** the RFC table gains this RFC.
- **0004:** a confirmed intent can keep its candidate's source as a reference.
  Where candidates are kept before confirmation stays open.
- **0007:** the subject view gains `references`.

## Open questions

- **Titles.** Should an item be allowed a long form with a `title`, for links
  whose URL says little?

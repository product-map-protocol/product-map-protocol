# RFC 0008: Confirming on a person's instruction

- **Status:** Accepted
- **Authors:** Project maintainers
- **Created:** 2026-11-18
- **Requires:** [RFC 0004](0004-bootstrapping.md), [RFC 0006](0006-links-and-effects.md)

## Summary

An agent may write an intent into the spec when a person explicitly tells it
to, after it has shown them exactly what will be written and every effect the
change leaves unaccounted for. The agent still never decides an intent itself.
The reference skills grow to cover the whole life of a change: understanding
the product, describing a change, building it and verifying it.

## Motivation

People increasingly change products by describing what they want to an agent.
A product person says "scheduled posts should go out on time, even when nobody
visits the site", and expects the agent to do the rest. Under the rule as
written, the agent can only prepare a proposal, and the person has to confirm
it in another tool. That extra step adds no safety: what protects the spec is
that a person decides, with the whole change in front of them, not where they
click.

The rule also says nothing about what the person must see. A confirmation is
only real if the person knows what they are agreeing to, including the
consequences they didn't mention, such as an email that now goes out or data
that now gets deleted.

## Proposal

### The rule

An agent never decides an intent. It may write one, or turn a claim into one,
only when all of these hold:

1. A person has explicitly told it to, in so many words. Agreement with a
   summary, silence, or an instruction given before the change was shown
   doesn't count.
2. Just before, it showed the person exactly what will be written: each
   intent, link and removal, and the spec's new version.
3. It showed every effect further on that the change doesn't link to
   ([RFC 0006](0006-links-and-effects.md)), and the person decided each one:
   linked, or recorded as not affected.
4. It pointed out the consequences that reach people or anything outside the
   product, such as messages sent, payments taken or data removed, even when
   the change links to them on purpose.

Everything else about intents is unchanged. Claims never become intents by
themselves, conflicting intents are settled between the people who own them,
and an intent in the spec has no draft status.

### Reference skills

The reference skills ([RFC 0004](0004-bootstrapping.md)) become:

| Skill | Does |
|---|---|
| **bootstrap** | Builds a tree of claims from an existing build |
| **explain** | Answers questions about the product in product terms, using the queries ([RFC 0007](0007-queries.md)) |
| **change** | Turns a change a person describes into the format, works through its effects with them, and writes it on their instruction |
| **build** | Changes a build to match the spec, and keeps its claims current |
| **observe** | Checks a build, or exactly what a change touched, and writes a report |
| **reconcile** | Reads mismatches into improvements, stale claims and bugs |

A change is finished when what it touched is observed: every subject and link
it added, changed or recorded as not affected is `settled` in the build that
carries it.

## Drawbacks

- An agent can misreport what it will write. The rule makes that a violation,
  not something a format can prevent. Tools that write the spec should show
  the change from the files themselves, not from the agent's summary.

## Alternatives

- **Confirming only in a separate tool.** It keeps the old wording, but the
  person sees the same change either way, and the extra step pushes people to
  confirm without reading.
- **No agent ever writes the spec.** Every change would be copied by hand
  from the agent's proposal, which is where mistakes come in.

## Changes to other RFCs

- **0001:** the RFC table gains this RFC; the agent file states this rule.
- **0004:** confirmation follows this RFC; the reference skills are the ones
  above.
- **0007:** the open question on writing no longer assumes agents can't
  confirm.

## Open questions

- **Recording who confirmed.** Should the spec record the person on whose
  instruction an intent was written? Today the version history and the
  repository's history are the record.

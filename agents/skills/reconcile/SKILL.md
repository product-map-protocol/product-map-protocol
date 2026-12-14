---
name: reconcile
description: Read where a build of a product differs from its Product Map Protocol spec, and turn each difference into the work it implies, such as an improvement to build, a claim to update or a bug to fix. Use after observing a build, or when asked what's wrong or what to work on next.
---

# Reconcile

When the intent and a build's claim differ, the latest observation tells
you what kind of problem it is
([spec/v0.1/model.md](https://github.com/product-map-protocol/product-map-protocol/blob/main/spec/v0.1/model.md#reading-a-mismatch)).

Tools are on the `pmpviz mcp` server, or the `pmpviz` command.

## Steps

1. `states` for the build, and `flags` for link problems and links seen
   that nobody recorded.
2. For each subject or link that isn't `settled`, `describe` it and sort it:

   | State | Work |
   |---|---|
   | `improvement` | The build doesn't do what's intended yet. Propose building it (`build` skill) |
   | `stale-claim` | The build does what's intended. Update the claim |
   | `bug` | Matches neither. Propose a fix, or say what isn't understood |
   | `mismatch` | They differ, and recent checks don't say which one the build does. Observe both |
   | `unverified` | Not checked recently. Observe it |
   | `wanted-not-built` | Intended, never built. Propose building it |
   | `unconstrained` | Built, never intended. Usually fine: any way of meeting the parent's intent is. Raise it only if it matters, and a person decides (`change` skill) |

3. For an unrecorded link, the code does something nobody wrote down.
   Record it in the claims set, then ask whether it's intended.
4. Give the person the list, most important first: anything that reaches
   people or the outside world, then bugs, then the rest. Say what each
   one means in product terms, and what you propose.

## Rules

- Update claims to match what was observed. Never update an intent to
  match a claim: that's a person's call, through the `change` skill.
- Never remove a link to make a flag go away.

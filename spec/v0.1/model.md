# Model

## Subjects and the tree

A **subject** is a stable place in the product that statements can be about,
such as "buying for a full slot". It has an ID and no text of its own.

Subjects form a **tree of refinement**. A child is a more detailed version of
its parent, and the tree is the product's design, down to individual
interactions.

- A subject's ID is its path in the tree: `checkout/full-slot/feedback`. Its
  parent is the ID without the last segment.
- Every prefix of a subject's ID must itself be a subject.
- A subject must have at least one statement, in the spec or in a claims set.
  An area nobody has described is a to-do outside the tree, not an empty node.
- The tree is split by product area as a user sees it, never by code module,
  service or team.
- Statements at different levels must never be compared. If one statement is
  more detailed than another, it belongs to a child subject.
- Subject IDs are never reused. A subject that's removed is retired, and its
  ID stays reserved.

## Statements

A **statement** is a checkable sentence about a subject.

- It must be checkable as true or false. It describes observable state or
  events, never a quality.
- It must not name a language, framework, selector, endpoint or database.
- Its preconditions (`given`) must be stated fully enough for a verifier to
  find or create them.
- An outcome that happens later must have a time bound (`within`).
- Its domain words should be declared as **terms**, each with a plain
  definition.
- It may carry an **examples table**. Each row is checked as a case of its
  own, addressed as `subject-id#row-id`.

An **invariant** is a statement about every case rather than one. It applies
to one or more subtrees, and sits beside the tree, not in it.

## Three records

| Record | Says | Belongs to | Written by | Lives in |
|---|---|---|---|---|
| **Intent** | How the product should behave | The product | Confirmed by a human | The spec |
| **Claim** | How a build is believed to behave | One build | Mostly agents | That build's claims set |
| **Observation** | It was seen true or false, at a time, with evidence | One build, one moment | Verifiers | Reports |

- A subject has at most one intent, and at most one claim per build.
- When a claim agrees with the intent, it's the same statement, and the claims
  set says so with `same-as-intent: true`. It doesn't copy the intent.
- Observations are never edited. Newer ones supersede them.
- **An agent never decides an intent.** It may write one, or turn a claim
  into one, only on a person's explicit instruction, after showing exactly
  what will be written and every effect it leaves unaccounted for
  ([RFC 0008](../../rfcs/0008-confirming-on-instruction.md)).
- Conflicting intents are settled between the people who own them, never by a
  tool.

A **build** is one implementation of the product: a codebase, a branch, a
deployment or a rewrite. One spec can sit over many builds. A rewrite starts
with no claims, and is done for a subtree when every intent in it has a
matching claim backed by a recent `matches`.

## Links

A **link** connects one subject (`from`) to another (`to`), across the tree,
with a **kind**.

| Kind | Means | Effect |
|---|---|---|
| `leads-to` | The next step a user can take from here | no |
| `triggers` | When this happens, that happens too | yes |
| `changes` | This alters the state of that subject | yes |

- A spec may declare more kinds, with a meaning and whether each is an
  effect. A declared kind must not reuse a core kind's name.
- A tool that doesn't know a declared kind must still read it, show it and
  follow it.
- An **effect** is a link whose kind is marked as one. Rules about effects
  use this mark, never a kind's name.
- A link's identity is its `from`, `kind` and `to`. A link may also have a
  time bound, `within`.
- Every link target must be a subject. An email, a balance or a record is a
  subject described by its behaviour.
- Links may join subjects at any two levels. A link is a connection, not a
  comparison.
- Links aren't inherited. A parent's links don't apply to its children, or
  the other way round.
- Links are records like statements. A link in the spec is intended, a link in
  a claims set is claimed, and a link in a report is observed.

**Downstream** of a subject is everything reachable from it by following
links of any kind, nearest first. Following stops at subjects already
reached, so cycles are finite. For a build, downstream follows the spec's
intended links and that build's claimed links.

## States

Tools work out a **state** for every subject, examples row, invariant and
link in a build, as of a moment. States are computed, and never written in a
file.

Each rule reads the latest **recent** observation of the intent, the claim or
both. Recent means no older than the spec's `settled-within`, counted back
from the moment the state is worked out. States can also be worked out for one
[revision](files.md#the-claims-set) of the build: then an observation is
recent only if its report names that revision, too. Teams that verify every
revision they ship use this to see exactly what was checked on the code in
front of them. Everyone else gets states that age with time alone.

| State | When |
|---|---|
| `wanted-not-built` | There's an intent and no claim |
| `unconstrained` | There's a claim and no intent |
| `settled` | Intent and claim are the same statement, and it `matches` |
| `bug` | Intent and claim are the same statement, and it `does-not-match`; or they differ and both `does-not-match` |
| `unverified` | Intent and claim are the same statement, with no recent `matches` or `does-not-match` |
| `stale-claim` | Intent and claim differ, and the intent `matches` |
| `improvement` | Intent and claim differ, the intent `does-not-match` and the claim `matches` |
| `mismatch` | Intent and claim differ, and the results don't decide any of the above |

- Only `matches` settles a subject. `inconclusive` and `unstable` show that a
  check ran, not that the statement holds.
- If the intent `matches`, the claim is stale whatever its own result.
- A subject with an examples table has a state per row, and none of its own.
- An unconstrained subject isn't a problem. Most fine detail in a real product
  is unconstrained: any way of meeting the parent's intent is fine.

For links:

- An intended link is `wanted-not-built` while the build hasn't claimed the
  subject's links. A claims set entry with no `links` key hasn't claimed them,
  and `links: []` claims that there are none.
- If the build has claimed the subject's links and an intended link is missing
  from them, the claim is that the link doesn't exist. An observed
  `does-not-match` for that link is the claim matching.
- An intended and a claimed link with the same identity but a different
  `within` differ.
- A claimed link with no intended link is `unconstrained`.

## Reading a mismatch

The states for differing records turn "a check failed" into one of three
pieces of work:

| State | Means | Work |
|---|---|---|
| `improvement` | The build does what the claim says, not what's wanted | Change the build |
| `stale-claim` | The build does what's wanted, and the claim is out of date | Update the claim |
| `bug` | The build does something nobody described | Fix the build, or correct the understanding |

No reading ever turns a claim into an intent. If a team decides to keep what
a build does, a person writes that behaviour as an intent and confirms it.

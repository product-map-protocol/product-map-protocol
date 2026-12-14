---
name: change
description: Turn a change a person describes ("scheduled posts should go out on time even when nobody visits") into a draft for a product's Product Map Protocol definition, walk them through everything it affects, and write it into the spec when they explicitly say to. Use when someone asks for new or different product behaviour.
---

# Change the product

The person decides what the product should do. Your job is to write it down
exactly, show them everything it touches, and write it into the spec only
when they tell you to ([RFC 0008](https://github.com/product-map-protocol/product-map-protocol/blob/main/rfcs/0008-confirming-on-instruction.md)).

Tools are on the `pmpviz mcp` server: `search`, `describe`, `downstream`,
`review-draft`, `confirm-draft`.

## 1. Place it

`search` and `describe` the parts the person mentions. Decide which of these
the change is, and say it back:

- a new step: a new subject under the right parent, with a new kebab-case ID;
- a different intent for an existing subject;
- a new link, or a link removed.

Reuse existing IDs. Never put two levels of detail in one statement: more
detail goes in a child subject.

## 2. Write the draft

Write `drafts/<name>.draft.yaml` in the product folder, where `<name>` is a
kebab-case form of the title. The format is
[`draft.schema.json`](https://github.com/product-map-protocol/product-map-protocol/blob/main/tools/pmpviz/schema/draft.schema.json):

```yaml
title: Run scheduled work on time
why: Scheduled posts go out late on quiet sites.
spec-version: 1.0.0          # the spec's current version
steps:
  - id: site/server-timer
    intent: A timer on the server runs the site's scheduled work every minute.
    links:
      - triggers: site/scheduled-work
        within: 1 minute
remove-links: []             # { from: <id>, <kind>: <id> }
not-affected: []             # the same shape, filled in step 3
```

How everyday words map to the format:

| The person says | Write |
|---|---|
| "when X happens, Y happens" | on X: `triggers: Y` |
| "then", "next", the next step of a journey | on X: `leads-to: Y` |
| "X updates / changes Y" | on X: `changes: Y` |
| "within a minute", "by the next day" | `within: 1 minute`, `within: 1 day` |
| "only if", "as long as" | `given: [the condition]` |

Statements stay free of technology: no screens, endpoints, tables or
function names. If a time bound, a condition or who it's for is missing, ask.
Never guess one.

## 3. Go through what it affects

Run `review-draft`. Then, with the person:

- **Each open effect** (`flags`): ask in plain words, naming the path. "The
  timer runs scheduled work, which empties the trash. Should emptying the
  trash run on the timer too?" Yes: add the link to the step. No: add it to
  `not-affected`. Never decide one yourself.
- **Everything newly reached** (`reached`): list it. Call out anything that
  reaches people or the outside world, such as emails, notifications,
  payments and deletions, or anything with `side-effects`, even when it's
  linked on purpose: "This also means subscribers get the new-post email on
  time."
- **What stands in the way** (`blockers`): fix or ask.

Run `review-draft` again after every edit, until `ready` is true.

## 4. Play it back

In the person's words: what changes, what it sets off, what it leaves alone,
and what's still open. Show the plan: each intent, link and removal that
will be written, and the version the spec moves to. Offer to show it on the
map: `pmpviz view`, then open `?draft=<name>`.

## 5. Write it, when told to

Only when the person explicitly says to ("yes, confirm it"), call
`confirm-draft` with `instructed: true`. Agreement with a summary, or an
instruction given before they saw the plan, is not enough. Report the files
written and the new version.

Then hand the result to the `build` skill: `confirm-draft` returns the
requirements and the subjects to verify.

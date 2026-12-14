---
name: bootstrap
description: Map an existing app into a Product Map Protocol definition, a product/ folder with a subject tree and one build's claims, so people and agents can see how the product works apart from its code. Use when a project has no product/ folder yet, or when parts of the app aren't described.
---

# Bootstrap a product

You can see what a build does; you can't tell what anyone wanted. So you
write **claims** (what this build does), and leave **intents** (what it
should do) to people. The process is
[RFC 0004](https://github.com/product-map-protocol/product-map-protocol/blob/main/rfcs/0004-bootstrapping.md).

## 1. Lay out the tree

Read the app the way its users meet it: the journeys, the things it sends,
the work it does on its own. Make a subject for each, as a tree of
kebab-case IDs (`checkout/pay`, `notifications/receipt-email`). Group by
what the product does, not by how the code is organised. One statement per
subject, at one level of detail; more detail goes in a child.

Write `product/product.spec.yaml` with the product's `id`, `name`,
`version: "0.1.0"`, `settled-within` (ask a person how recent a check must
be), and `files` for one spec file per top-level area. The subjects go in
those files with their IDs and no intents.

## 2. Write the claims

`product/builds/<build>.claims.yaml`: one entry per subject, saying what
this build does, quirks included, in product terms. `source` names the code
it comes from. Record every link: `leads-to` for the next step a person
takes, `triggers` for what it sets off on its own, `changes` for what it
updates. Claim only what you can back: if you haven't seen it or read it in
the code, leave it out.

Without the code, such as for a hosted product you don't run, claim only
what you can see the product do from outside, and say where in `source`: a
page, a public API, or the product's own documentation. Claims that rest on
documentation alone say so.

## 3. Check it

`validate`, and fix every error, including the lints for implementation
detail in statements. Then observe what you claimed (`observe` skill): a
claim tree backed by fresh observations is one you can trust.

## 4. Gather candidate intents

Look for where intent is already written down: docs, tickets, stories,
designs. Don't copy claims into intents. Put each candidate in a draft
(`drafts/<name>.draft.yaml`, see the `change` skill) with its sources in
`why`, and let a person go through it. Where a candidate and a claim agree,
the person can confirm it; where they differ, you've found a bug or a gap.

## 5. Leave the rest

Many subjects stay claim-only. That's fine: they show as `unconstrained`
until someone decides what they should do. `pmpviz view` shows the result,
and **What's missing** shows what isn't described yet.

## Re-running

Keep subject IDs and confirmed intents. Update claims, and point out claims
that no longer match what the build does.

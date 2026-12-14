---
name: explain
description: Answer questions about how a product works, or what a part of it affects, from its Product Map Protocol definition (a product/ folder with product.spec.yaml). Use when someone asks what happens when, where something lives, what a change would touch, or whether a part works as intended.
---

# Explain the product

A product's definition says how it should behave (intents), how each build
is believed to behave (claims), and what was seen (observations), with links
between the parts. Answer from it in product terms, never in code terms.

The tools below are on the `pmpviz mcp` server. Without MCP, the `pmpviz`
command has the same names (`pmpviz search`, `pmpviz describe`...), and
`validate` is `pmpviz check`.

## Steps

1. **Find it.** `search` with the person's own words. If nothing matches,
   try a broader word, then read the tree with `describe` on a top-level
   subject and its `children`.
2. **Read it.** `describe` gives the intent, each build's claim, the links
   in and out, and the state in each build.
3. **Follow it.** For "what does this affect" or "what happens next",
   `downstream` lists everything reachable, nearest first, with the path to
   each. Name the path in the answer: "publishing sends the ping, which…".
4. **Say how sure it is.** Use the state:
   - `settled`: seen working as intended recently.
   - `improvement`: the build doesn't do what's intended yet.
   - `stale-claim`: the build does what's intended; the claim is out of date.
   - `bug`: the build does something nobody described.
   - `mismatch`: intent and claim differ, and recent checks don't say which
     the build does.
   - `unverified`: not checked recently.
   - `wanted-not-built`, `unconstrained`: intent without a claim, or a claim
     nobody has intended.

## Rules

- Quote intents and claims as written. Don't paraphrase a time bound or a
  condition (`within`, `given`) away.
- When intent and claim differ, say both and what the state means. Never
  present a claim as what the product should do.
- Point out effects that reach people or anything outside the product
  (messages, payments, deletions, anything with `side-effects`).
- If the definition doesn't cover the question, say so. Don't fill the gap
  from the code without saying that's where it came from.

The model behind all this: [spec/v0.1/model.md](https://github.com/product-map-protocol/product-map-protocol/blob/main/spec/v0.1/model.md).

---
name: build
description: Change a product's code so a build matches its Product Map Protocol spec, and keep that build's claims current. Use after a change was confirmed or drafted, or for any code change in a project with a product/ folder, before it ships.
---

# Build a change

The spec says how the product should behave; a build's claims say how this
build is believed to behave. When you change the code, both sides must stay
true, and the change must be seen working before it counts.

Tools are on the `pmpviz mcp` server, or the `pmpviz` command.

## From a draft or a confirmed change

1. Get the requirements: `requirements` for a draft, or the document
   `confirm-draft` returned. Each requirement and acceptance check has an ID
   (`R-site/server-timer`). "Not affected" entries are requirements too:
   those parts must behave exactly as before.
2. Before you change anything, `downstream` from each step, so you know what
   the change can reach.
3. Change the code.
4. Update the build's claims set (`builds/<build>.claims.yaml`) for every
   subject you changed. A claim that now says the same as the intent becomes
   `same-as-intent: true`; otherwise write what the build does, quirks
   included. Keep `source` pointing at the code. Record every link the code
   now makes, including ones nobody asked for.
5. `validate`, and fix every error.
6. Hand to the `observe` skill, scoped to the subjects `confirm-draft`
   returned as `touched`. The change is done when they're all `settled`.

## A code change with no draft

1. Find what the change touches: `search`, then `describe` the subjects
   whose claims cite the files you changed.
2. Change the code, then update those claims as in step 4 above.
3. `pmpviz diff` (or `compare` with a copy of the product from before):
   it flags effects further on that the changed subjects don't link to,
   and links that went away. Link each effect the code really has. Never
   remove a link to make a flag go away.
4. If the claims now differ from the intents, say so: either the build has
   an improvement left to make, or the change needs a person to change the
   intent (the `change` skill). Don't change intents to match the code.
5. Hand to `observe` for the changed subjects.

## Rules

- Claims describe the product, not the code: no function names, routes or
  selectors in the statement. Those go in `source`.
- Never write or change an intent here.

The files: [spec/v0.1/files.md](https://github.com/product-map-protocol/product-map-protocol/blob/main/spec/v0.1/files.md).
What a flag means: [spec/v0.1/findings.md](https://github.com/product-map-protocol/product-map-protocol/blob/main/spec/v0.1/findings.md).

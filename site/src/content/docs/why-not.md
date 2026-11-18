---
title: Why not something else?
description: How this compares with the ways products are usually described.
---

Each of these describes part of a product well. None of them links a product
decision to the effects it has elsewhere and keeps that checkable as the code
changes, which is the gap this standard fills.

| Instead | What it covers | What it leaves out |
|---|---|---|
| **PRDs and tickets** | Why a change is wanted, for one change | They go stale once shipped, and nothing connects one to the next |
| **Gherkin and BDD** | Behaviour as executable scenarios | Scenarios sit side by side, with no links between them, so what one change sets off elsewhere isn't visible |
| **OpenAPI and JSON Schema** | The shape of an interface | What happens behind it: the email it sends, the count it changes |
| **Architecture decision records** | Why a technical choice was made | How the product behaves for the people using it |
| **Tests** | Whether the code does what a test says | Whether that's what the product should do, and what a test never covered |
| **Asking an AI about the code** | A quick answer about what the code does now | A record of what was intended, which the code can't tell you, and an answer that stays the same next time |

## How it fits with them

The format doesn't replace these. A ticket can point at the requirements a
draft produces, tests can name the IDs those requirements carry, and an agent
reading the code can write claims. What the standard adds is the one place
where intents, claims and observations meet, with the links between them.

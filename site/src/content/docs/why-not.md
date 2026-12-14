---
title: Why not something else?
description: How this compares with the usual ways of describing a product.
---

Each of these records something real about a product. None of them links one
part to what it triggers or changes elsewhere, or tells you when a build stops
doing what was decided.

| Instead | Good at | Doesn't cover |
|---|---|---|
| PRDs and tickets | Explaining why one change is wanted | What happens after it ships. Nothing connects one ticket to the next |
| Gherkin and BDD | Turning behaviour into tests you can run | How scenarios affect each other. Each one stands alone |
| OpenAPI and JSON Schema | Describing an API exactly | What happens behind the API, like the email it sends or the count it changes |
| Architecture decision records | Recording why a technical choice was made | How the product behaves for the people using it |
| Tests | Checking the code does what the test says | Whether that's what the product should do, and anything nobody wrote a test for |
| Asking an AI about the code | Quick answers about what the code does today | What was intended, which isn't in the code. You may also get a different answer next time |

## Using it alongside these

You don't have to give any of them up. A ticket can link to the requirements a
draft produces, tests can mention the requirement IDs, and an AI reading your
code can write claims for you to check. The format holds, for each part,
the intent, each build's claim and the observations, and the links between
parts.

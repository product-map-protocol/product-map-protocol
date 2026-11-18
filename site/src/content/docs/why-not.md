---
title: Why not something else?
description: How this compares with the usual ways of describing a product.
---

Teams already describe their products in lots of ways, and each of the ones
below is good at something. None of them connects a decision to what it
affects elsewhere in the product, or tells you when that stops being true.

| Instead | Good at | Doesn't cover |
|---|---|---|
| **PRDs and tickets** | Explaining why one change is wanted | What happens after it ships. Nothing connects one ticket to the next |
| **Gherkin and BDD** | Turning behaviour into tests you can run | How scenarios affect each other. Each one stands alone |
| **OpenAPI and JSON Schema** | Describing an API exactly | What happens behind the API, like the email it sends or the count it changes |
| **Architecture decision records** | Recording why a technical choice was made | How the product behaves for the people using it |
| **Tests** | Checking the code does what the test says | Whether that's what the product should do, and anything nobody wrote a test for |
| **Asking an AI about the code** | Quick answers about what the code does today | What was intended, which isn't in the code. You may also get a different answer next time |

## Using it alongside these

You don't have to give any of them up. A ticket can link to the requirements a
draft produces, tests can mention the requirement IDs, and an AI reading your
code can write claims for you to check. This standard is where what you
intended, what was built and what you've seen are kept together, with the
links between them.

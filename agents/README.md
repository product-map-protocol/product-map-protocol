# Reference skills

Non-normative skills that show how an agent works with the standard, from
mapping an app to verifying a change. They follow the RFCs and point to the
spec; they don't define anything.

| Skill | Does |
|---|---|
| [`bootstrap`](skills/bootstrap/SKILL.md) | Maps an existing app into a subject tree and one build's claims |
| [`explain`](skills/explain/SKILL.md) | Answers questions about the product in product terms |
| [`change`](skills/change/SKILL.md) | Turns a change a person describes into a draft, goes through what it affects with them, and writes it on their instruction |
| [`build`](skills/build/SKILL.md) | Changes the code to match, and keeps the build's claims current |
| [`observe`](skills/observe/SKILL.md) | Checks a build, or exactly what a change touched, and writes a report |
| [`reconcile`](skills/reconcile/SKILL.md) | Turns each difference between intent and build into the work it implies |

No skill decides an intent. A skill writes one only on a person's explicit
instruction ([RFC 0008](../rfcs/0008-confirming-on-instruction.md)).

## Installing

The skills use the [`pmp`](../tools/pmp/README.md) MCP server, which
each setup below starts with `npx -y @product-map-protocol/pmp mcp`.

- **Claude Code:** this folder is a plugin with the skills and the server.
  `/plugin marketplace add product-map-protocol/product-map-protocol`, then
  `/plugin install product-map@product-map`.
- **Any MCP client:** add the server (`npx -y @product-map-protocol/pmp mcp`). Each skill is also one
  of its prompts, of the same name.
- **Other agents that read skills:** copy or link `skills/` into the agent's
  skills folder, and add the server.

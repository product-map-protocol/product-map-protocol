# Reference skills

Non-normative skills that show how an agent works with the standard. They
follow the RFCs; they don't define anything.

| Skill | Does | Waits on |
|---|---|---|
| [`bootstrap/`](bootstrap/) | Builds a tree of claims from an existing build | [RFC 0004](../rfcs/0004-bootstrapping.md) |
| [`observe/`](observe/) | Checks a build and writes an observation report | [RFC 0003](../rfcs/0003-observations-and-verification.md) |
| [`reconcile/`](reconcile/) | Reads mismatches and proposes the work they imply | [RFC 0004](../rfcs/0004-bootstrapping.md) |

No skill decides an intent. A skill writes one only on a person's explicit
instruction ([RFC 0008](../rfcs/0008-confirming-on-instruction.md)).

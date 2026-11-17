# core

The reference implementation of the standard's rules. It does no file or
network I/O of its own: it reads through a `Source`, so the same code runs in
the browser, in Node and in a desktop app.

```ts
import { flags, load, states } from "core";
import { directorySource } from "core/node";

const snapshot = await load(directorySource("examples/timed-tickets"));
const now = Date.now();

states(snapshot, "legacy-web", now); // the state of every subject, row, invariant and link
flags(snapshot, "legacy-web", now); // link mismatches and unrecorded links (RFC 0006)
```

| Function | Returns |
|---|---|
| `load(source)` | A `Snapshot`: the merged spec, each build's claims and reports, and any file or schema errors |
| `lint(snapshot)` | Rules the schemas can't express, such as missing parents, dangling links and placeholder mismatches |
| `states(snapshot, build, asOf)` | States as named in RFC 0005 |
| `flags(snapshot, build, asOf)` | One-snapshot flags from RFC 0006 |
| `compareSnapshots(before, after, build?)` | Flags across a change to the spec and, given a build, its claims |
| `compareSpecs(before, after)` | Flags across a spec change |
| `compareClaims(spec, before, after)` | Flags across a claims set change |
| `downstream(links, id)` | Everything reachable from a subject, nearest first, with the path to each |
| `describe(snapshot, id, asOf, build?)` | One subject's place, records, links and states |
| `search(snapshot, words)` | Subjects whose ID or statements contain every word |

`queries` answers the seven queries of
[RFC 0007](../../rfcs/0007-queries.md) in the exact shapes it defines. The CLI
and the MCP server return these answers unchanged:

```ts
import { queries } from "core";

queries.downstream(snapshot, "bookings/cancel", { build: "legacy-web" });
```

The tests check every state and flag in
[`examples/timed-tickets/expected.yaml`](../../examples/timed-tickets/expected.yaml).

# cli

```sh
node tools/cli/src/main.ts <command> <product folder> [options]
```

| Command | Prints |
|---|---|
| `validate <folder>` | Schema errors and lints, one per line. Exits 1 on any error. `--json` prints them as JSON |
| `states <folder> --build <id>` | The state of every subject, row, invariant and link |
| `flags <folder> --build <id>` | Link mismatches and unrecorded links |
| `describe <folder> <subject>` | A subject's intent, claims, links and states |
| `search <folder> <words...>` | Subjects whose ID or statements contain every word |
| `downstream <folder> <subject>` | Everything reachable from a subject, nearest first, with paths |
| `compare <before> <after>` | Flags across a change to the spec, and to `--build`'s claims |

Every command but `validate` prints JSON, in the answer shapes of
[RFC 0007](../../rfcs/0007-queries.md). `--as-of <time>` (RFC 3339) sets
the moment states are worked out for; it defaults to now.

# mcp

An MCP server that lets agents ask questions about a product's definition.
It runs on `core`, so it gives the same answers as the CLI. Every tool is
read-only.

Start it over stdio with:

```sh
node tools/mcp/src/main.ts
```

In an MCP client's server configuration, that's `command: node` and
`args: ["<path to this repository>/tools/mcp/src/main.ts"]`.

| Tool | Answers |
|---|---|
| `search` | Where does something live? Subjects whose ID or statements contain every word |
| `describe` | What is this subject? Its place in the tree, intent, claims, links and states |
| `downstream` | What does this affect? Everything reachable by following links, nearest first |
| `states` | Where does a build stand? The state of every subject, row, invariant and link |
| `flags` | What needs looking at? Link mismatches and unrecorded links |
| `compare` | What did a change miss? Effects a new or changed subject doesn't account for, and removed links |
| `validate` | Are the files right? Schema errors and lints |

Each tool takes `folder`, the path to the folder holding `product.spec.yaml`,
and answers as [RFC 0007](../../rfcs/0007-queries.md) defines. `as-of` takes
an RFC 3339 timestamp.

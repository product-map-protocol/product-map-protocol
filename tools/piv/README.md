# product-intents-visualizer

The `piv` command. It shows a product's definition to the people who own it,
checks it, and answers questions about it for agents. Everything goes through
[`core`](../core/), so it applies the standard's rules exactly.

## Using it in a project

Build it once, then link it into the project that keeps a `product/` folder:

```sh
cd tools && pnpm install && pnpm --filter product-intents-visualizer build
cd path/to/your-project && pnpm add -D link:path/to/tools/piv
```

Then, from the project:

| Command | Does |
|---|---|
| `piv view` | Opens the visualizer at http://localhost:4747. The page reloads whenever a file in the product changes |
| `piv check` | Schema errors and lints. Exits 1 on any error. `--json` prints them as JSON |
| `piv diff [base]` | What a change to the product misses, against a git ref (default `origin/master`) |
| `piv states`, `piv flags` | Where a build stands, and what needs a look (JSON) |
| `piv describe <subject>` | One subject's intent, claims, links and states (JSON) |
| `piv search <words>` | Subjects whose ID or statements contain every word (JSON) |
| `piv downstream <subject>` | Everything reachable from a subject, nearest first (JSON) |
| `piv compare <folder>` | What changed between another copy of the product and this one (JSON) |
| `piv mcp` | The same questions as MCP tools, on stdio |

Every command reads `./product` unless `--product <folder>` says otherwise.
`--build` defaults to the product's only build, if it has one. JSON answers
follow [RFC 0007](../../rfcs/0007-queries.md).

## The visualizer

- **What it affects** puts the selected subject in the middle, and everything
  downstream of it on rings, one ring per step away.
- **Its flow** lays out the chain of steps the selected subject is part of,
  in the order they lead to each other, wherever they sit in the tree.
  Effects that land outside the chain get a column of their own.
- Colours show each subject's and link's state in the chosen build. A red
  dotted link was seen happening but nobody recorded it.
- The address bar keeps the subject, view and build, so a view can be shared.

Without a product folder, the page offers **Open a product folder** and
**Open the example**. Files never leave your machine.

## Working on it

```sh
cd tools
PRODUCT=../examples/timed-tickets pnpm visualise
```

That runs the app from source with live reload. `pnpm --filter
product-intents-visualizer build` writes `dist/piv.js` (the command, with
`core` bundled in) and `dist/app/` (the app it serves).

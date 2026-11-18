# product-intents-visualizer

The `pipviz` command. It shows a product's definition to the people who own it,
checks it, and answers questions about it for agents. Everything goes through
[`core`](../core/), so it applies the standard's rules exactly.

## Using it in a project

Build it once, then link it into the project that keeps a `product/` folder:

```sh
cd tools && pnpm install && pnpm --filter product-intents-visualizer build
cd path/to/your-project && pnpm add -D link:path/to/tools/pipviz
```

Then, from the project:

| Command | Does |
|---|---|
| `pipviz view` | Opens the visualizer at http://localhost:4747. The page reloads whenever a file in the product changes |
| `pipviz check` | Schema errors and lints. Exits 1 on any error. `--json` prints them as JSON |
| `pipviz diff [base]` | What a change to the product misses, against a git ref (default `origin/master`) |
| `pipviz requirements <draft>` | A draft as a requirements document for people and agents to build from |
| `pipviz states`, `pipviz flags` | Where a build stands, and what needs a look (JSON) |
| `pipviz describe <subject>` | One subject's intent, claims, links and states (JSON) |
| `pipviz search <words>` | Subjects whose ID or statements contain every word (JSON) |
| `pipviz downstream <subject>` | Everything reachable from a subject, nearest first (JSON) |
| `pipviz compare <folder>` | What changed between another copy of the product and this one (JSON) |
| `pipviz mcp` | The same questions as MCP tools, on stdio, plus `review-draft` and `confirm-draft` (below). The [reference skills](../../agents/) are its prompts |

Every command reads `./product` unless `--product <folder>` says otherwise.
`--build` defaults to the product's only build, if it has one. JSON answers
follow [RFC 0007](../../rfcs/0007-queries.md).

## The visualizer

- **What it affects** puts the selected subject in the middle, and everything
  downstream of it on rings, one ring per step away.
- **Its flow** lays out the chain of steps the selected subject is part of,
  in the order they lead to each other, wherever they sit in the tree.
  Effects that land outside the chain get a column of their own. A subject
  that isn't a step, such as an email, is shown in the journey that sets it
  off, with the links that reach it; one nothing reaches is shown in its area.
- Picking a subject from the list opens it in its flow.
- **Everything** shows every subject and link at once, one column per area,
  with areas that set things off on the left and those that receive on the
  right. Selecting a subject highlights its links.
- Selecting an area, such as one with steps under it but no links of its own,
  shows the whole area: its parts, the steps between them, and what they set
  off outside it.
- The map opens with blocks large enough to read, centred on the selected
  one; drag to pan. Zooming in grows the blocks to full size, then spreads
  them apart; zooming out goes back to the whole map.
- Picking a block glides the map to its new view, and a dot runs along each
  of the selected block's links in the direction they go. Neither moves with
  reduced motion set.
- Each journey has a colour, shown as a tint on its steps everywhere, a swatch
  in the journeys list, and on the journey strip. The dot and outline keep
  showing state.
- Colours show each subject's and link's state in the chosen build. A red
  dotted link was seen happening but nobody recorded it.
- The address bar keeps the subject, view and build, so a view can be shared.

## Drafts

With `pipviz view`, the visualizer can draft changes. A draft is a file in the
product's `drafts/` folder that adds steps, changes intents, and adds or
removes links. It's not part of the standard and nothing else reads it. Its
format is [`schema/draft.schema.json`](schema/draft.schema.json), so an agent
or an editor can write one directly.

- The quickest way in is on the map: select a step and use **+** to add the
  next step, or something it sets off. Name it, say what happens, choose how
  it connects and which area it belongs to. If no draft is open, the first
  block starts one.
- Choose **New draft** and name what you're trying out. Select a step, then
  **Add a step after this** (optionally slotting it in before the next step),
  **Link to another part**, or **Write its intent**. Links can be removed in
  the details panel.
- The draft bar shows what the change misses, live: every effect further on
  that a new or changed step doesn't link to. **Link it** adds the link if the
  step affects it.
- **Doesn't affect it** records that a flagged effect doesn't apply. That
  decision is kept in the draft and becomes part of its requirements.
- **Requirements** turns the draft into a document to hand to whoever builds
  it, person or agent: what and why, each requirement with an ID, given and
  within, what it won't affect, what's still open, acceptance checks, and the
  exact definition in the spec format. **Copy** or **Download** it, or get it
  with `pipviz requirements <draft>` or the MCP `requirements` tool.
- **Compare drafts** puts several drafts of the same idea side by side: what
  comes before and after the new steps, what reaches them, and how much they
  leave unaccounted for.
- **Confirm draft** writes the draft into the spec as intents, once every
  effect further on is linked or decided and the spec hasn't moved on since
  the draft was made. It says first what it will write, including any step whose claim it confirms as its intent
  (a step in the spec needs one), and any link only the code has, which the
  spec can't remove. The spec's version goes up: a minor version for
  additions, a major one for changes or removals. Comments and layout in the
  spec files are kept, and nothing is written if it would make the product
  invalid.
- Over MCP, `review-draft` gives an agent the same check: open effects,
  everything the draft newly reaches with its side effects, what confirming
  would write, and what stands in the way. `confirm-draft` does the confirming,
  only when told to by a person
  ([RFC 0008](../../rfcs/0008-confirming-on-instruction.md)), and returns the
  files it wrote and the subjects to verify.
- On a step the build claims but nobody has intended, **Confirm as intended**
  makes the claim its intent, optionally with its links.
- **What's missing** shows how complete the product's description is. With
  `--code <folder>`, it also lists the code no claim describes yet.

Without a product folder, the page offers **Open a product folder** and
**Open the example**. Files never leave your machine.

## Working on it

```sh
cd tools
PRODUCT=../examples/timed-tickets pnpm visualise
```

That runs the app from source with live reload. `pnpm --filter
product-intents-visualizer build` writes `dist/pipviz.js` (the command, with
`core` bundled in) and `dist/app/` (the app it serves).

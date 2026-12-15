# pmp

The `pmp` command. It shows a product's definition to the people who own it,
checks it, and answers questions about it for agents. Everything goes through
[`core`](../core/), so it applies the standard's rules exactly.

## Using it in a project

From the project that keeps a `product/` folder:

```sh
npx @product-map-protocol/pmp view
```

To keep it installed, run `npm i -g @product-map-protocol/pmp` and use `pmp view`
and the other commands directly. To pin a version in a project, run
`npm install --save-dev @product-map-protocol/pmp`. The package also installs
a `pmpviz` command, the tool's earlier name, as an alias for `pmp`.

The commands:

| Command | Does |
|---|---|
| `pmp view` | Opens the visualizer at http://localhost:4747. The page reloads whenever a file in the product changes |
| `pmp check` | Schema errors and lints. Exits 1 on any error. `--json` prints them as JSON |
| `pmp diff [base]` | What a change to the product misses, against a git ref (default `origin/master`) |
| `pmp requirements <draft>` | A draft as a requirements document for people and agents to build from |
| `pmp states`, `pmp flags` | Where a build stands, and what needs a look (JSON) |
| `pmp describe <subject>` | One subject's intent, claims, links and states (JSON) |
| `pmp search <words>` | Subjects whose ID or statements contain every word (JSON) |
| `pmp downstream <subject>` | Everything reachable from a subject, nearest first (JSON) |
| `pmp compare <folder>` | What changed between another copy of the product and this one (JSON) |
| `pmp mcp` | The same questions as MCP tools, on stdio, plus `review-draft` and `confirm-draft` (below). The [reference skills](../../agents/) are its prompts |
| `pmp conform -- <command>` | Runs the [conformance suite](../../conformance/v0.1/) against the MCP server `<command>` starts, whichever tool it is |

Every command reads `./product` unless `--product <folder>` says otherwise.
`--build` defaults to the product's only build, if it has one. `--as-of`
works the states out for another moment, and `--revision` for one revision of
the build, counting only what was observed on it. JSON answers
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
- **What these mean**, beside the legend, says what each state means and what
  to do next. The details panel says the same for the selected part, and
  names the [skill](../../agents/) an agent uses for that step.
- A part's [references](../../rfcs/0009-references.md) sit beside its intent:
  a link icon with a count opens the list. When a link belongs to a tool that
  supports [oEmbed](https://oembed.com), such as Figma, Miro or Loom, a second
  icon shows it on the map, in a card above the part. Embeds are off unless
  you start the viewer with `pmp view --embeds`. With them off the card shows
  the plain link and nothing is sent to the tool. With them on, the card asks
  the tool how to show the link when it opens, and shows the tool's own frame.
  The card follows the part as the map moves,
  and closes with Escape or when you pick another part.
- On a first visit, a card offers a tour of the screen in six short stops.
  **Show me around** starts it at any time. The card doesn't appear when the
  visualizer is embedded in another page.

## Network behaviour

The CLI and the MCP server make no network calls. `pmp view` serves the
visualizer on 127.0.0.1 only, and the page loads no third-party resources:
the fonts are the system's, and a Content-Security-Policy restricts the page
to files from the server itself. `--embeds` is the one exception. It lets the
page ask an oEmbed provider (Figma, Miro, Loom and similar) about a linked
design and show the provider's frame, so the policy then also allows https
requests and frames.

The server answers only requests whose `Host` is `localhost`, `127.0.0.1` or
`[::1]` on its own port, so a web page can't reach it through DNS rebinding.
Writes (saving or deleting a draft, confirming a change) also need an
`X-PMP-Request: 1` header, a same-origin `Origin` if one is sent, and for
confirming a JSON content type, so another site can't make your browser write
to your product files.

## Drafts

With `pmp view`, the visualizer can draft changes. A draft is a file in the
product's `drafts/` folder that adds steps, changes intents, and adds or
removes links. It's not part of the standard and nothing else reads it. Its
format is [`schema/draft.schema.json`](schema/draft.schema.json), so an agent
or an editor can write one directly.

- The draft bar takes a draft through three steps: **Make the change**,
  **Decide what it affects** and **Confirm it**. Each shows when it's done,
  and the bar opens on the step the draft is at. With no draft open, **New
  draft** starts one.
- **Make the change.** On the map, select a step and use **+** to add the
  next step, or something it sets off: name it, say what happens, and choose
  how it connects and which area it belongs to. If no draft is open, this
  starts one. The selected part's panel offers **Add a step after this**
  (optionally slotting it in before the next step), **Link to another part**
  and **Write its intent**, and links can be removed in the details panel.
- **Decide what it affects.** Every effect further on that a new or changed
  step doesn't link to, live. **Link it** adds the link if the step affects
  it. **Doesn't affect it** records that it doesn't, in the draft, and it
  becomes part of the requirements.
- **Confirm it** writes the draft into the spec as intents, once every
  effect further on is linked or decided and the spec hasn't moved on since
  the draft was made. It says first what it will write, including any step
  whose claim it confirms as its intent (a step in the spec needs one), and
  any link only the code has, which the spec can't remove. The spec's version
  goes up: a minor version for additions, a major one for changes or
  removals. Comments and layout in the spec files are kept, and nothing is
  written if it would make the product invalid.
- **Requirements** turns the draft into a document to hand to whoever builds
  it, person or agent: what and why, each requirement with an ID, given and
  within, what it won't affect, what's still open, acceptance checks, and the
  exact definition in the spec format. **Copy** or **Download** it, or get it
  with `pmp requirements <draft>` or the MCP `requirements` tool.
- **Compare drafts** puts several drafts of the same idea side by side: what
  comes before and after the new steps, what reaches them, and how much they
  leave unaccounted for.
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
@product-map-protocol/pmp build` writes `dist/pmp.js` (the command, with
`core` bundled in) and `dist/app/` (the app it serves).
`node scripts/oembed-providers.ts` refreshes the list of oEmbed providers
from oembed.com.

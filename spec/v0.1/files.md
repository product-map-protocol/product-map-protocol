# Files

Every file is YAML. The schemas in [`schema/v0.1/`](../../schema/v0.1/)
define each file's exact structure, and a file that fails its schema is
invalid.

## Writing values

- **Keys are kebab-case**: `applies-to`, `same-as-intent`.
- **Unknown keys are errors**, except keys starting with `x-`. Those are
  reserved for tools, and the standard ignores them. Nothing about
  presentation, such as positions or colours, belongs anywhere else.
- **IDs** are lowercase segments matching `[a-z0-9]+(-[a-z0-9]+)*`. A subject
  ID joins segments with `/`. An examples row is addressed as
  `subject-id#row-id`.
- **Versions are strings**: `"0.1"`, never `0.1`.
- **Durations are a whole number and a unit**, written in words: `5 minutes`,
  `14 days`, `1 minute`. The units are seconds, minutes, hours and days.
- **Timestamps** are RFC 3339 in UTC: `2026-11-16T09:20:45Z`.
- **Statements have a short form and a long form.** A plain string is the
  short form. The long form is a map with `text` and optionally `given`,
  `within` and `examples`. Two statements are the same when they're equal
  once both are in the long form.

## File kinds

| File | Extension | First key |
|---|---|---|
| Spec file | `.spec.yaml` | `spec: "0.1"` |
| Claims set | `.claims.yaml` | `claims: "0.1"` |
| Report | `.observations.yaml` | `observations: "0.1"` |

A tool identifies a file by its first key, which also gives the standard's
version. The extension must agree with the first key. Tools read `.yml` too,
and write `.yaml`.

## The spec

A spec is one or more spec files. Exactly one, the **root**, has a `product`
key. It's named `product.spec.yaml`.

```yaml
spec: "0.1"
product:
  id: timed-tickets
  name: Timed Tickets
version: "1.0.0"
settled-within: 14 days
files:
  - checkout.spec.yaml
```

| Key | In | Meaning |
|---|---|---|
| `product` | Root only, required | The product's `id` and display `name` |
| `version` | Root only, required | The spec's own semver |
| `settled-within` | Root only, required | How recent a `matches` must be to settle anything. There's no default |
| `files` | Root only | The other spec files, as paths relative to the root. Every other spec file must be listed here |
| `terms` | Any | Domain words and their plain definitions |
| `tags` | Any | Tag IDs and what each means |
| `link-kinds` | Any | Declared link kinds: a meaning, or a map with `meaning` and `effect` |
| `subjects` | Any | Subjects, below |
| `invariants` | Any | Invariants, below |

The files merge into one spec. A term, tag, link kind or ID declared twice
across them is an error. `files` is the only place the standard uses a file
path. Everything else refers to things by ID.

The spec's `version` follows semver. Removing a subject or changing an
intent's meaning is a major change. Adding subjects or intents is minor.
Rewording is a patch.

### Subjects

```yaml
- id: checkout/pay
  intent: The visitor pays the total for the chosen tickets.
  side-effects: [Charges the visitor's card.]
  links:
    - leads-to: checkout/confirmation
    - triggers: notifications/booking-email
      within: 5 minutes
```

| Key | Meaning |
|---|---|
| `id` | The subject's path. There's no `parent` key: the path already says it |
| `intent` | A statement. Required unless the subject is retired |
| `tags` | Declared tags only |
| `tolerances` | Things that may differ between builds, in plain words |
| `side-effects` | Effects outside the product that checking it causes, in plain words |
| `needs-isolation` | `true` if it can only be checked on a quiet system |
| `retired` | `true`, or `replaced-by` naming its successor |
| `references` | Absolute URLs of where the intent is also written down or shown, such as a design, a ticket or a page of documentation. Most useful first, none twice |
| `links` | Intended links leaving the subject. Each item has exactly one kind key, whose value is the target ID, and may have `within` |

Within one subject, a link identity may appear only once.

A reference never changes what the intent says. Where they differ, the intent
holds. No query reads what a reference points to, so references play no part
in states or flags.

### Invariants

| Key | Meaning |
|---|---|
| `id` | One ID segment. Invariant IDs and top-level subject IDs share one namespace |
| `applies-to` | Subtrees: subject IDs, each optionally ending in `/**` |
| `intent` | A statement without an examples table |
| `tags`, `retired`, `references` | As for subjects |

### Examples tables

Placeholders in `text` and `given` are written `{name}`. Each row has an `id`
and one value for each placeholder, and nothing else.

## The claims set

A build's claims set records what the build is believed to do, against one
version of the spec.

```yaml
claims: "0.1"
build: legacy-web
spec-version: "1.0.0"
subjects:
  - id: checkout/full-slot/feedback
    claim: When a slot is full, 'Buy' is hidden.
    source: observed on the legacy site
  - id: checkout/pay
    same-as-intent: true
    links:
      - leads-to: checkout/confirmation
```

| Key | Meaning |
|---|---|
| `build` | The build's ID, unique within the product. Each build has one claims set |
| `spec-version` | The spec version the claims were made against |
| `revision` | Optional: the revision of the build the claims were made against |
| `subjects`, `invariants` | Entries, below |

Each entry has an `id` and exactly one of:

- `claim`: the build's own statement;
- `same-as-intent: true`: the build does what the intent says. It resolves
  against `spec-version`, and is an error where the spec has no intent.
  `false` isn't allowed.

An entry may also have:

- `source`: where the claim came from. Provenance never goes in the statement
  itself.
- `links` (subjects only): the build's links from the subject. Leaving it out
  means they haven't been claimed. `[]` claims that there are none.

An entry's `id` may be new to the spec. That subject is unconstrained.

A tool that finds a claims set behind the spec's major version should flag
every `same-as-intent` in it for checking again.

A **revision** names one version of a build's code: a commit hash, a tag or
a release version, with no spaces. Revisions are compared exactly as written.
The standard never orders them or asks whether one contains another. Quote a
revision that YAML would read as a number.

## The report

A report holds the observations from one verification run.

```yaml
observations: "0.1"
build: legacy-web
spec-version: "1.0.0"
verifier:
  agent: example-observer 0.3
  model: example-model-2
  configuration: staging, read-write
selection: "**"
started: 2026-11-16T09:00:00Z
finished: 2026-11-16T09:40:00Z
results:
  - id: checkout/pay
    checked: both
    at: 2026-11-16T09:05:00Z
    result: matches
    evidence:
      - ref: https://ci.example.test/runs/301/steps/7
    negative-control:
      result: does-not-match
      evidence:
        - text: A declined card left the total unpaid.
skipped:
  - id: bookings/cancel
    reason: Not built yet.
```

| Key | Meaning |
|---|---|
| `revision` | Optional: the revision of the build the run observed |
| `verifier` | What produced the observations. `agent` is required, and `model` and `configuration` are recorded when they apply |
| `selection` | What the run covered, so a partial run is never mistaken for a full one |
| `started`, `finished` | When the run started and finished |
| `results` | One entry per observation |
| `skipped` | Each subject in the selection that wasn't checked, with a `reason` |

Each result has:

| Key | Meaning |
|---|---|
| `id` | A subject, an examples row (`id#row`) or an invariant |
| `checked` | `intent`, `claim`, or `both` when they're the same statement |
| `at` | When the check happened |
| `result` | `matches`, `does-not-match`, `inconclusive` or `unstable` |
| `evidence` | Items, each either `text` or a `ref` to evidence held elsewhere |
| `negative-control` | Required with `matches`. See [Verification](verification.md) |
| `evidence-kind` | Invariants only: `sampled`, `generated`, `proven` or `enforced` |
| `before`, `after` | Evidence of the state just before and just after the action |
| `links` | Links seen leaving the subject. Each has exactly one kind key and a `result`, and `evidence` and `negative-control` as for a result |

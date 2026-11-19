# Schema v0.1

JSON Schemas (draft 2020-12) for version 0.1, following
[RFC 0005](../../rfcs/0005-vocabulary.md). Versioned with
[`spec/v0.1/`](../../spec/v0.1/).

| Schema | Validates |
|---|---|
| [`spec.schema.json`](spec.schema.json) | `*.spec.yaml` |
| [`claims.schema.json`](claims.schema.json) | `*.claims.yaml` |
| [`observations.schema.json`](observations.schema.json) | `*.observations.yaml` |

`claims` and `observations` reuse definitions from `spec.schema.json` by
relative `$ref`, so keep the three files together.

## No `$id` yet

RFC 0005 fixes each schema's `$id` path (`/schema/v0.1/<name>.schema.json`)
but not the host, which waits on the project's domain. Until then the schemas
carry no `$id`, and tools and editors load them by file path.

## Using them in an editor

With the YAML extension for VS Code, add to `.vscode/settings.json`:

```json
{
  "yaml.schemas": {
    "./schema/v0.1/spec.schema.json": "*.spec.yaml",
    "./schema/v0.1/claims.schema.json": "*.claims.yaml",
    "./schema/v0.1/observations.schema.json": "*.observations.yaml"
  }
}
```

That gives autocomplete, field descriptions and inline errors.

## What the schemas don't check

These rules need more than one file, or more than structure, so the schemas
can't express them. [`tools/core`](../../tools/core/) checks them:

- every prefix of a subject ID is itself a subject;
- IDs, terms and tags are unique across all spec files, and only declared
  tags are used;
- an examples row gives every placeholder in `text` and `given`, and nothing
  else;
- `same-as-intent` only appears where the spec has an intent;
- `evidence-kind` only appears on invariant results;
- every link target is a subject, and every link kind is core or declared;
- a subject has at most one link per kind and target;
- an observed link in a report has exactly one kind key.

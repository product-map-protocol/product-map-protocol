# Versioning

- The standard uses [semver](https://semver.org/). Before 1.0, a minor version
  may break.
- `spec/` and `schema/` are versioned together. `spec/v0.1/` and
  `schema/v0.1/` describe the same version.
- Folder names and schema `$id`s carry the minor version only. Patch releases
  don't change them.
- A released version is immutable except for errata.
- Every spec or schema change has an entry in [CHANGELOG.md](CHANGELOG.md).
- Files declare the version they use as a string in their first key, for
  example `spec: "0.1"`.

A spec's own `version` (the version of one product's description) is separate
from the standard's version.

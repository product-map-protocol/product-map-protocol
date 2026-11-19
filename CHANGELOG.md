# Changelog

Changes to the spec and schema. Format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow
[VERSIONING.md](VERSIONING.md).

## Unreleased

### Added

- JSON Schemas for v0.1: `spec.schema.json`, `claims.schema.json` and
  `observations.schema.json`, following RFC 0005. Not yet published under an
  `$id`.
- Normative spec text in `spec/v0.1/`: the model, files, verification,
  findings, queries and conformance.
- Links between subjects (RFC 0006): `links` on spec subjects, claims set
  entries and report results, and `link-kinds` in spec files.
- A conformance suite in `conformance/v0.1/`: schema fixtures and one small
  product per finding, each with the findings it must raise.

### Changed

- An agent may write an intent on a person's explicit instruction, after
  showing exactly what will be written and every effect it leaves
  unaccounted for (RFC 0008). It still never decides one.

# Validator

```sh
pip install -r tools/validate/requirements.txt
python tools/validate/validate.py [path ...]
```

It finds `*.spec.yaml`, `*.claims.yaml` and `*.observations.yaml` (and `.yml`)
files, identifies each by its first key, and validates it against the matching
schema in `schema/v<version>/`. Timestamps are read as strings, as JSON
Schema expects.

## Tests

```sh
python -m unittest discover -s tools/validate
```

`fixtures/valid/` must pass. Each file in `fixtures/invalid/` must fail, with
the error named on its first line (`# expect: ...`). Add a fixture for every
rule a schema enforces. The repository scan skips `fixtures/`.


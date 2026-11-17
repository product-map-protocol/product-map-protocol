# Validator

```sh
pip install -r tools/validate/requirements.txt
python tools/validate/validate.py [path ...]
```

It finds `*.spec.yaml`, `*.claims.yaml` and `*.observations.yaml` (and `.yml`)
files, identifies each by its first key, and validates it against the matching
schema in `schema/v<version>/`. With no such files it passes, which is
expected until the schemas and examples land.

Still to come, once the schemas exist: canonical form, leakage lint
(technology terms in statements) and cross-level lint (statements compared
across levels of detail).

"""Validate spec files, claims sets and reports against the JSON Schemas.

Usage: python tools/validate/validate.py [path ...]

Paths default to the repository root. Files are found by extension and
identified by their first key (RFC 0005).
"""

import json
import sys
from pathlib import Path

import yaml
from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parents[2]
KINDS = ("spec", "claims", "observations")
SKIP = {".git", "node_modules", ".venv", ".remember"}


def find_files(paths):
    for base in paths:
        if base.is_file():
            yield base
            continue
        for path in sorted(base.rglob("*")):
            if SKIP.intersection(path.parts) or not path.is_file():
                continue
            if path.suffix in (".yaml", ".yml") and path.stem.rsplit(".", 1)[-1] in KINDS:
                yield path


def check(path):
    try:
        data = yaml.safe_load(path.read_text())
    except yaml.YAMLError as error:
        return [f"not valid YAML: {error}"]
    if not isinstance(data, dict) or not data:
        return ["must be a map whose first key names the file kind"]

    kind, version = next(iter(data.items()))
    if kind not in KINDS:
        return [f"first key must be one of {', '.join(KINDS)}, not {kind!r}"]
    if path.stem.rsplit(".", 1)[-1] != kind:
        return [f"first key {kind!r} doesn't match the file extension"]
    if not isinstance(version, str):
        return [f"{kind} version must be a string, like {kind}: \"0.1\""]

    schema_path = ROOT / "schema" / f"v{version}" / f"{kind}.schema.json"
    if not schema_path.exists():
        return [f"no schema for {kind} version {version!r} at {schema_path.relative_to(ROOT)}"]

    validator = Draft202012Validator(json.loads(schema_path.read_text()))
    return [
        f"{'/'.join(map(str, error.absolute_path)) or '(root)'}: {error.message}"
        for error in sorted(validator.iter_errors(data), key=lambda e: list(e.absolute_path))
    ]


def main(argv):
    paths = [Path(arg).resolve() for arg in argv] or [ROOT]
    files = list(find_files(paths))
    failed = 0
    for path in files:
        errors = check(path)
        name = path.relative_to(ROOT) if path.is_relative_to(ROOT) else path
        for error in errors:
            print(f"{name}: {error}")
        failed += bool(errors)
    print(f"{len(files)} file(s) checked, {failed} with errors")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

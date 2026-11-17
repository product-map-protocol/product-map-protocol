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
from referencing import Registry, Resource

ROOT = Path(__file__).resolve().parents[2]
KINDS = ("spec", "claims", "observations")
TIMESTAMP = "tag:yaml.org,2002:timestamp"


class Loader(yaml.SafeLoader):
    """Reads timestamps as strings, as JSON Schema sees them."""


Loader.yaml_implicit_resolvers = {
    first: [(tag, regex) for tag, regex in resolvers if tag != TIMESTAMP]
    for first, resolvers in yaml.SafeLoader.yaml_implicit_resolvers.items()
}

SKIP = {".git", "node_modules", ".venv", ".remember", "fixtures"}


def find_files(paths):
    for base in paths:
        if base.is_file():
            yield base
            continue
        for path in sorted(base.rglob("*")):
            if SKIP.intersection(path.relative_to(base).parts) or not path.is_file():
                continue
            if path.suffix in (".yaml", ".yml") and path.stem.rsplit(".", 1)[-1] in KINDS:
                yield path


def load_registry(schema_dir):
    return Registry().with_resources(
        (path.name, Resource.from_contents(json.loads(path.read_text())))
        for path in schema_dir.glob("*.schema.json")
    )


def check(path):
    try:
        data = yaml.load(path.read_text(), Loader=Loader)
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

    validator = Draft202012Validator(
        json.loads(schema_path.read_text()), registry=load_registry(schema_path.parent)
    )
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

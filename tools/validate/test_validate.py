"""Each valid fixture passes; each invalid fixture fails with the error named
in its `# expect:` line."""

import unittest
from pathlib import Path

from validate import check

FIXTURES = Path(__file__).parent / "fixtures"


class Fixtures(unittest.TestCase):
    def test_valid(self):
        for path in sorted((FIXTURES / "valid").iterdir()):
            with self.subTest(path.name):
                self.assertEqual(check(path), [])

    def test_invalid(self):
        for path in sorted((FIXTURES / "invalid").iterdir()):
            expected = path.read_text().splitlines()[0].removeprefix("# expect: ")
            with self.subTest(path.name):
                errors = check(path)
                self.assertTrue(
                    any(expected in error for error in errors),
                    f"expected {expected!r} in {errors}",
                )


if __name__ == "__main__":
    unittest.main()

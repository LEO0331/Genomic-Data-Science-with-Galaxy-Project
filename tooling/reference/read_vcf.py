"""Independent HTSlib-backed extraction for synthetic test fixtures only."""
import json
import re
import sys
from pathlib import Path

import pysam


def main():
    # Keep the installed reference implementation tied to the exact lock pin.
    requirements = Path(__file__).with_name("requirements.txt").read_text(encoding="utf-8")
    match = re.fullmatch(r"pysam==([0-9]+\.[0-9]+\.[0-9]+)\s*", requirements)
    if match is None:
        raise RuntimeError("Expected one exact pysam version pin")
    expected = match.group(1)
    if pysam.__version__ != expected:
        raise RuntimeError(f"Unexpected pysam version: expected {expected}, got {pysam.__version__}")
    with pysam.VariantFile(sys.argv[1]) as source:
        records = [
            {
                "chrom": record.chrom,
                "pos": record.pos,
                "id": record.id or ".",
                "ref": record.ref,
                "alt": ",".join(record.alts or ()) or ".",
            }
            for record in source
        ]
    print(json.dumps(records))


if __name__ == "__main__":
    main()

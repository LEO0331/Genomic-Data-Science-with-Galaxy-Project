"""Independent HTSlib-backed extraction for synthetic test fixtures only."""
import json
import sys

import pysam


def main():
    if pysam.__version__ != "0.23.3":
        raise RuntimeError("Unexpected pysam version")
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

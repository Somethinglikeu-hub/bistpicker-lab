"""Validate the exact packaged file and the minimum startup query without network I/O."""
import gzip
import hashlib
import json
import sqlite3
import tempfile
from pathlib import Path

manifest = json.loads(Path("manifest_v2.json").read_text())["snapshot"]
payload = Path(manifest["filename"]).read_bytes()
assert len(payload) == manifest["size_bytes"]
assert hashlib.sha256(payload).hexdigest() == manifest["sha256"]
with tempfile.TemporaryDirectory() as folder:
    database = Path(folder) / "lab.db"
    database.write_bytes(gzip.decompress(payload))
    db = sqlite3.connect(database.as_uri() + "?mode=ro", uri=True)
    try:
        assert db.execute("PRAGMA quick_check").fetchone() == ("ok",)
        db.execute("SELECT ticker FROM open_positions LIMIT 0")
    finally:
        db.close()

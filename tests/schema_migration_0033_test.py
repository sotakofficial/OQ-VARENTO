import sqlite3
from pathlib import Path

connection = sqlite3.connect(":memory:")
connection.execute("CREATE TABLE schema_migrations(version INTEGER PRIMARY KEY, name TEXT NOT NULL)")
migration = Path("migrations/0033_public_seo_pages.sql").read_text(encoding="utf-8")
connection.executescript(migration)

columns = {row[1] for row in connection.execute("PRAGMA table_info(public_seo_pages)")}
required = {"path", "title", "description", "publication_status", "visibility", "indexable", "modified_at", "created_at"}
assert required.issubset(columns), f"Missing columns: {required - columns}"

connection.execute(
    "INSERT INTO public_seo_pages(path,title,description,publication_status,visibility,indexable) VALUES(?,?,?,?,?,?)",
    ("/public/launch", "Launch", "Public launch page", "published", "public", 1),
)
row = connection.execute(
    "SELECT path,publication_status,visibility,indexable FROM public_seo_pages WHERE path=?",
    ("/public/launch",),
).fetchone()
assert row == ("/public/launch", "published", "public", 1)

for path in ("/admin", "/owner/secret", "/api/private", "/app/private"):
    try:
        connection.execute(
            "INSERT INTO public_seo_pages(path,title,description,publication_status,visibility,indexable) VALUES(?,?,?,?,?,?)",
            (path, "Private", "Private route", "published", "public", 1),
        )
    except sqlite3.IntegrityError:
        continue
    raise AssertionError(f"Private path unexpectedly accepted: {path}")

connection.execute("INSERT INTO public_seo_pages(path,title,description) VALUES(?,?,?)", ("/public/draft-defaults", "Draft", "Not public until approved"))
defaults = connection.execute("SELECT publication_status,visibility,indexable FROM public_seo_pages WHERE path='/public/draft-defaults'").fetchone()
assert defaults == ("draft", "private", 0), f"Unsafe public SEO defaults: {defaults}"

assert connection.execute("SELECT name FROM schema_migrations WHERE version=33").fetchone() == ("public_seo_pages",)
print("P2 public SEO migration and ledger checks passed.")

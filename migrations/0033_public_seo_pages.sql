CREATE TABLE IF NOT EXISTS public_seo_pages (
  path TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 70),
  description TEXT NOT NULL CHECK(length(description) BETWEEN 1 AND 300),
  publication_status TEXT NOT NULL DEFAULT 'draft' CHECK(publication_status IN ('draft', 'published')),
  visibility TEXT NOT NULL DEFAULT 'private' CHECK(visibility IN ('public', 'private')),
  indexable INTEGER NOT NULL DEFAULT 0 CHECK(indexable IN (0, 1)),
  modified_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK(path LIKE '/public/%' OR path IN ('/', '/plans')),
  CHECK(path NOT LIKE '/admin%' AND path NOT LIKE '/owner%' AND path NOT LIKE '/api%' AND path NOT LIKE '/app%')
);

CREATE INDEX IF NOT EXISTS idx_public_seo_pages_published
ON public_seo_pages(publication_status, visibility, indexable, path);

INSERT OR IGNORE INTO schema_migrations(version,name)
VALUES(33,'public_seo_pages');

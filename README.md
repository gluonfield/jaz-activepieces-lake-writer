# jaz-activepieces-lake-writer

Activepieces custom piece for Jaz. One reusable flow action, **Store to
Ingest**, writes an incoming item as a
markdown file with provenance frontmatter into Jaz ingest incoming (or the
jazmem inbox for explicit captures). Idempotent — file names derive from the
external id, so trigger replays are no-ops.

This repository is the source of truth. The Activepieces monorepo checkout used
by `build.sh` is a build environment only.

## Why a custom piece

Activepieces has no native local-disk storage: the built-in Storage piece is a
key-value store in its Postgres, and the file pieces target remote stores
(S3/Drive/SFTP). A custom piece is the supported way to reuse one action across
flows without copy-pasting code steps.

## Build and install

Jaz installs this piece by downloading the `.tgz` attached to this repository's
GitHub Release and uploading it to Activepieces with `POST /api/v1/pieces`.
End users should not build this repository locally.

```bash
./build.sh   # one-time, and after every src/ change (bump version first)
```

`build.sh` is dev/CI-only. It clones a shallow `activepieces` checkout to
`~/Projects/vendor/activepieces` (override with `AP_DIR`), using the
`ACTIVEPIECES_VERSION` environment variable, `.env`, or `.activepieces-version`.
It overlays `src/`, `package.json`, and TypeScript config into the Activepieces
build tree, runs `bun run build-piece lake-writer`, and copies the `.tgz` into
`./dist/`.

Community edition note: the pieces admin UI is enterprise-only, but
`POST /api/v1/pieces` with `packageType=ARCHIVE` works in CE. For hot-reload
development instead: run the monorepo with `AP_DEV_PIECES=lake-writer npm start`.

## Use in flows

Every flow becomes: **trigger → (filter) → Store to Ingest**, mapping trigger
fields to: `source`, `externalId`, `occurredAt`, `title`, `body`, optional
`url`/`people`, and `destination` (ingest by default; jazmem inbox only for
explicit "remember this" captures, e.g. the Chrome-extension webhook flow).

Output contract:

- Ingest file: `/jaz-ingest/incoming/<source>/YYYY/MM/YYYY-MM-DD-<slug>-<hash8>.md`
- Inbox file: `/memory-inbox/YYYY-MM-DD-<slug>-<hash8>.md` (jazmem reindexes within a minute)

The ingest folder is the queue. Jaz triage moves retained raw files from
`incoming/` to `processed/`, or to `failed/` when processing needs attention.

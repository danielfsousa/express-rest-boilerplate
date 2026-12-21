# Worker CSV exports and S3 storage

Worker CSV exports lets a merchant queue an asynchronous catalog export processed by `apps/worker` via `pg-boss`, uploaded to Floci S3, and downloaded directly from the dashboard.

## Sub-features

- `export-empty-state` renders an actionable empty state when no exports exist yet.
- `export-queue` enqueues an `export-store-books-csv` job via the API.
- `export-worker-complete` processes the job in `apps/worker`, uploads the CSV to Floci S3, and exposes `Download CSV`.

## How to get to it (user POV)

- Click `Exports` in `MerchantNav` (`/dashboard/<storeSlug>/exports`).

## Driving it with agent-browser

Preconditions:

- Authenticated merchant owns store `store-${RUN_ID}` with at least 1 book.
- `apps/worker` is running (`control-bp.sh doctor` passed).

- **Inspect empty state.** Open `${WEB_URL}/dashboard/store-${RUN_ID}/exports`. Heading `No exports yet` and button `Generate first CSV` appear.
- **Queue export.** Click `Export books CSV`. The job is enqueued in PostgreSQL `pgboss`.
- **Verify worker completion.** Wait up to 5 seconds and reload (`agent-browser --session "bp-${RUN_ID}" reload`). A `Download CSV` link appears.
- **Verify worker log side effect.** Confirm `/tmp/bp-verify-${RUN_ID}/worker.log` contains `Completed store books CSV export`.
- **Proof.** Capture `${ARTIFACT_DIR}/worker-csv-exports.aria.txt`, `${ARTIFACT_DIR}/worker-csv-exports.png`, and copy the matching worker log line into `${ARTIFACT_DIR}/worker-csv-exports.log`.

## Gotchas

- `S3_ENDPOINT` must point to Floci's published Docker port (`http://127.0.0.1:<port>`), which `pnpm bp env:exec` injects automatically. If `floci-init` did not create the `bookstore-media` bucket, `S3` uploads fail with `NoSuchBucket`.

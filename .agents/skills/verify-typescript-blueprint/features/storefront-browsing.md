# Storefront browsing, search, and theme persistence

Storefront browsing lets an unauthenticated customer discover published books in a store, filter by keyword, recover cleanly from empty search results, and keep their chosen theme across reloads.

## Sub-features

- `storefront-catalog` lists seeded published books on `/s/default` with price and stock.
- `storefront-search` filters books by title or author and updates the URL search query.
- `storefront-empty-search` shows an actionable empty state with a `Clear search` button.
- `theme-persist` switches between Light and Dark Starter Stone themes and persists across full page reloads.

## How to get to it (user POV)

- Click `Explore Live Demo` on `/` (navigates to `/s/default`).
- Navigate directly to `${WEB_URL}/s/default`.
- Click the header theme toggle or visit `${WEB_URL}/settings` and select `Light`, `Dark`, or `System`.

## Driving it with agent-browser

Preconditions:

- `control-bp.sh doctor` exits `0`.
- `WEB_URL` is resolved via `pnpm --silent run portless-cli get web`.

- **Open storefront.** Run `agent-browser --session "bp-${RUN_ID}" open "${WEB_URL}/s/default"` and `agent-browser --session "bp-${RUN_ID}" wait --load networkidle`. Heading `Default Bookstore` and 4 seeded books (`Type-Safe Full-Stack Architecture`, `Multi-Tenant PostgreSQL in Practice`, `Starter Stone Design Systems`, `Low-Mock Testing & Formal Verification`) appear.
- **Filter catalog.** Run `agent-browser --session "bp-${RUN_ID}" find label "Search books" fill "PostgreSQL"` and wait 500ms. Only `Multi-Tenant PostgreSQL in Practice` remains visible.
- **Empty search recovery.** Run `agent-browser --session "bp-${RUN_ID}" find label "Search books" fill "zzznomatch"` and wait 500ms. Heading `No books match your search` and button `Clear search` appear. Run `agent-browser --session "bp-${RUN_ID}" find role button click --name "Clear search"`. All 4 seeded books return.
- **Theme persistence.** Open `${WEB_URL}/settings`, run `agent-browser --session "bp-${RUN_ID}" find role button click --name "Light"`, then open `${WEB_URL}/s/default` (full reload). Verify `document.documentElement.dataset.theme === 'light'` and crisp obsidian primary buttons.
- **Proof.** Run `agent-browser --session "bp-${RUN_ID}" snapshot -i > "${ARTIFACT_DIR}/storefront-browsing.aria.txt"`, `agent-browser --session "bp-${RUN_ID}" screenshot "${ARTIFACT_DIR}/storefront-browsing.png"`, and `agent-browser --session "bp-${RUN_ID}" errors` (empty).

## Gotchas

- If `db:seed` was skipped, `/s/default` shows the `Store not found` empty state instead of 4 books; treat that as a launch precondition failure.
- Full page reloads (`open`) are required to prove `localStorage` theme persistence (in-app `<Link>` transitions keep React state in memory).

# k6 Load Tests

Performance and load tests powered by [Grafana k6](https://grafana.com/oss/k6/) (pinned in `mise.toml`).

## Scripts

| File                    | Profile                                                              | Thresholds                     | Command                    |
| ----------------------- | -------------------------------------------------------------------- | ------------------------------ | -------------------------- |
| `api-smoke.k6.js`       | 5 VUs · 15s smoke check (`/health/live`, `/health/ready`, catalog)   | `p(95) < 200ms`, errors `< 1%` | `pnpm run test:load:smoke` |
| `storefront-load.k6.js` | Staged ramp `0 → 15 → 40 → 0` VUs over 80s (catalog, detail, search) | `p(95) < 300ms`, errors `< 1%` | `pnpm run test:load`       |

## Environment Overrides

```bash
BASE_URL="$(pnpm --silent run portless-cli get api)" STORE_SLUG=default pnpm run test:load:smoke
BASE_URL=https://api.example.com STORE_SLUG=acme pnpm run test:load
```

## Validate Script Syntax Without Running Traffic

```bash
k6 inspect load-tests/api-smoke.k6.js
k6 inspect load-tests/storefront-load.k6.js
```

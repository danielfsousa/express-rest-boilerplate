# Authentication and store management

Authentication and store management lets a new merchant register with email and password, retain an authenticated session across reloads, create a store, and sign out cleanly.

## Sub-features

- `auth-sign-up` registers a merchant account via Better Auth and redirects to `/`.
- `auth-session-persist` retains the `better-auth.session_token` cookie across page reloads and shows the signed-in header.
- `store-create` creates a new store and redirects to `/dashboard/<slug>`.
- `auth-sign-out` clears the session and restores the unauthenticated header.

## How to get to it (user POV)

- Click `Get started` in the header or `Create an account` on `/`.
- Navigate directly to `${WEB_URL}/auth/sign-up` or `${WEB_URL}/auth/sign-in`.
- Submit the `Create a store` form on `/` once authenticated.

## Driving it with agent-browser

Preconditions:

- `control-bp.sh doctor` exits `0`.
- Use a unique email (e.g. `merchant-${RUN_ID}@example.com`) and store slug (e.g. `store-${RUN_ID}`).

- **Sign up.** Open `${WEB_URL}/auth/sign-up`, fill `Full name`, `Email`, and `Password` (`SecurePass123!`), and click `Create account`. The browser navigates to `${WEB_URL}/`.
- **Confirm session cookie & reload persistence.** Run `agent-browser --session "bp-${RUN_ID}" cookies` and confirm `better-auth.session_token` is present on the web origin. Run `agent-browser --session "bp-${RUN_ID}" reload`. Header shows the user's name and `Sign out`, and the `Create a store` form is visible.
- **Create store.** Fill `Store name` (`Verify Books`) and `Store slug` (`store-${RUN_ID}`), then click `Create store`. The browser navigates to `${WEB_URL}/dashboard/store-${RUN_ID}` with `MerchantNav` tabs visible.
- **Sign out.** Click `Sign out` in the header. The header reverts to `Sign in` and `Get started`.
- **Proof.** Capture `${ARTIFACT_DIR}/auth-and-stores.aria.txt`, `${ARTIFACT_DIR}/auth-and-stores.png`, and confirm zero `agent-browser errors`.

## Gotchas

- Browser requests must flow through Vite's same-origin `/api` proxy (never directly to `*.api.localhost`), otherwise `SameSite=Lax` cookies will not attach on reloads.
- Reusing an email from an earlier run returns a Better Auth conflict error; always include `${RUN_ID}` in test emails and slugs.

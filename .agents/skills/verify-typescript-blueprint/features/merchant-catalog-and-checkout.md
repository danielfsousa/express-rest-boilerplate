# Merchant catalog and customer checkout

Merchant catalog and customer checkout lets a store owner publish a book, a customer purchase copies from the public storefront, and the merchant inspect the created order in the dashboard.

## Sub-features

- `book-create` creates a published book and persists it in the merchant catalog table.
- `customer-checkout` places an order for a published book and reserves stock atomically.
- `merchant-orders` displays the new order with customer name, email, status, and total.

## How to get to it (user POV)

- Open `Manage Books` from any merchant dashboard route (`/dashboard/<storeSlug>/books`).
- Click `View Storefront` to browse `/s/<storeSlug>`, then `View book` to open `/s/<storeSlug>/books/<bookId>`.
- Open `Manage Orders` (`/dashboard/<storeSlug>/orders`) to track incoming orders.

## Driving it with agent-browser

Preconditions:

- Authenticated merchant owns store `store-${RUN_ID}` (from `auth-and-stores`).

- **Add book.** Open `${WEB_URL}/dashboard/store-${RUN_ID}/books`, fill `SKU` (`SKU-001`), `Title` (`Verified Guide`), `Author` (`Ada Lovelace`), `Price (USD)` (`24.99`), `Stock` (`8`), and click `Add book`. Heading updates from `Catalog (0)` to `Catalog (1)`.
- **Customer checkout.** Open `${WEB_URL}/s/store-${RUN_ID}`, click `View book`, fill `Your name` (`Grace Hopper`), `Email address` (`grace@example.com`), `Quantity` (`2`), and click `Place order`. Banner `Complete your payment` with `Proceed to Stripe Checkout` appears.
- **Verify order persistence.** Open `${WEB_URL}/dashboard/store-${RUN_ID}/orders`. Heading `Orders (1)` and row `Grace Hopper (grace@example.com)` with `Total: $49.98 · Items: 1` appear.
- **Verify stock decrement.** Open `${WEB_URL}/s/store-${RUN_ID}`. `Verified Guide` now shows `6 in stock` (decremented from `8`).
- **Proof.** Capture `${ARTIFACT_DIR}/checkout-and-orders.aria.txt`, `${ARTIFACT_DIR}/checkout-and-orders.png`, and confirm zero `agent-browser errors`.

## Gotchas

- In `PAYMENT_MODE=fake` (local default), newly placed orders start in `pending_payment` until the checkout webhook settles them; stock is still reserved atomically on order creation.

import { http, HttpResponse } from 'msw';
import { expect, test } from '../fixtures.ts';

test.describe('J1: Merchant Onboarding & Catalog CRUD', () => {
  test('signs up, creates store, adds book, and persists across reload', async ({ page }) => {
    await page.goto('/auth/sign-up', { waitUntil: 'networkidle' });
    await page.getByLabel('Full name').fill('Ada Lovelace');
    await page.getByLabel('Email').fill('ada@blueprint.test');
    await page.getByLabel('Password').fill('Password123!');
    await page.getByRole('button', { name: 'Create account' }).click();
    await page.waitForURL('/');

    await page.getByLabel('Store name').fill('Ada Press');
    await page.getByLabel('Store slug').fill('ada-press');
    await page.getByRole('button', { name: 'Create store' }).click();
    await page.waitForURL('/dashboard/ada-press');

    await page.getByRole('button', { name: 'Manage Books' }).click();
    await page.waitForURL('/dashboard/ada-press/books');

    await page.getByLabel('SKU').fill('ADA-001');
    await page.getByLabel('Title').fill('Analytical Engine Notes');
    await page.getByLabel('Author').fill('Ada Lovelace');
    await page.getByLabel('Price (USD)').fill('34.50');
    await page.getByLabel('Stock').fill('12');
    await page.getByRole('button', { name: 'Add book' }).click();

    await expect(page.getByText('Analytical Engine Notes')).toBeVisible();

    await page.reload();
    await expect(page.getByText('Analytical Engine Notes')).toBeVisible();
  });

  test('preserves store form input when slug returns 409 conflict', async ({
    page,
    network,
    mockState,
  }) => {
    mockState.currentUser = {
      id: 'user-merchant',
      name: 'Merchant',
      email: 'merchant@blueprint.test',
      role: 'user',
      banned: false,
      emailVerified: true,
      createdAt: new Date().toISOString(),
    };
    mockState.currentSession = {
      id: 'sess-merchant',
      userId: 'user-merchant',
      impersonatedBy: null,
    };

    network.use(
      http.post('*/api/v1/stores', () =>
        HttpResponse.json(
          {
            error: {
              type: 'invalid_request_error',
              code: 'CONFLICT',
              message: 'Store slug already exists',
            },
          },
          { status: 409 },
        ),
      ),
    );

    await page.goto('/', { waitUntil: 'networkidle' });
    await page.getByLabel('Store name').fill('Duplicate Store');
    await page.getByLabel('Store slug').fill('default');
    await page.getByRole('button', { name: 'Create store' }).click();

    await expect(page.getByText('Store slug already exists')).toBeVisible();
    await expect(page.getByLabel('Store name')).toHaveValue('Duplicate Store');
    await expect(page.getByLabel('Store slug')).toHaveValue('default');
  });
});

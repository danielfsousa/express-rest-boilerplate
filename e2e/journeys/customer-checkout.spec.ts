import { http, HttpResponse } from 'msw';
import { expect, test } from '../fixtures.ts';

test.describe('J2: Customer Storefront & Checkout', () => {
  test('browses storefront, switches locale, and completes order checkout', async ({ page }) => {
    await page.goto('/s/default', { waitUntil: 'networkidle' });
    await expect(page.getByText('Designing Reliable Systems')).toBeVisible();

    await page.getByRole('button', { name: 'pt-BR' }).click();
    await page.getByRole('button', { name: 'en' }).click();

    await page.getByRole('button', { name: 'View book' }).first().click();
    await page.waitForURL('/s/default/books/book-1');
    await expect(page.getByText('Designing Reliable Systems')).toBeVisible();

    await page.getByLabel('Your name').fill('Grace Hopper');
    await page.getByLabel('Email address').fill('grace@blueprint.test');
    await page.getByLabel('Quantity').fill('2');
    await page.getByRole('button', { name: 'Place order' }).click();

    await expect(page.getByText(/Order|Complete your payment/i).first()).toBeVisible();
  });

  test('preserves checkout input on 409 out-of-stock conflict', async ({ page, network }) => {
    network.use(
      http.post('*/api/v1/stores/default/orders', () =>
        HttpResponse.json(
          {
            error: {
              type: 'invalid_request_error',
              code: 'CONFLICT',
              message: 'Insufficient stock for Designing Reliable Systems',
            },
          },
          { status: 409 },
        ),
      ),
    );

    await page.goto('/s/default/books/book-1', { waitUntil: 'networkidle' });
    await page.getByLabel('Your name').fill('Grace Hopper');
    await page.getByLabel('Email address').fill('grace@blueprint.test');
    await page.getByLabel('Quantity').fill('99');
    await page.getByRole('button', { name: 'Place order' }).click();

    await expect(page.getByText('Insufficient stock for Designing Reliable Systems')).toBeVisible();
    await expect(page.getByLabel('Your name')).toHaveValue('Grace Hopper');
    await expect(page.getByLabel('Email address')).toHaveValue('grace@blueprint.test');
  });
});

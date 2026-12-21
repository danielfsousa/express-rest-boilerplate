import { http, HttpResponse } from 'msw';
import { expect, test } from '../fixtures.ts';

test.describe('J3: Merchant Orders, Fulfillment & CSV Exports', () => {
  test('triggers books CSV export and displays completed job', async ({ page, mockState }) => {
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

    await page.goto('/dashboard/default/exports', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Export books CSV' }).click();
    await expect(page.getByText(/completed/i).first()).toBeVisible();
  });

  test('displays error banner when export endpoint returns 500', async ({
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
      http.post('*/api/v1/stores/default/exports/books', () =>
        HttpResponse.json(
          {
            error: {
              type: 'api_error',
              code: 'SERVICE_UNAVAILABLE',
              message: 'Export queue unavailable',
            },
          },
          { status: 500 },
        ),
      ),
    );

    await page.goto('/dashboard/default/exports', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Export books CSV' }).click();
    await expect(page.getByText('Export queue unavailable')).toBeVisible();
  });
});

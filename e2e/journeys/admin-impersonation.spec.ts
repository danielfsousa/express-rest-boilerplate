import { expect, test } from '../fixtures.ts';

test.describe('J5: Admin & Impersonation', () => {
  test('renders admin overview and shows impersonation banner across navigation', async ({
    page,
    mockState,
  }) => {
    mockState.currentUser = {
      id: 'user-admin',
      name: 'Platform Admin',
      email: 'admin@blueprint.test',
      role: 'admin',
      banned: false,
      emailVerified: true,
      createdAt: new Date().toISOString(),
    };
    mockState.currentSession = {
      id: 'sess-admin',
      userId: 'user-admin',
      impersonatedBy: null,
    };
    mockState.users.push(mockState.currentUser);

    await page.goto('/admin');
    await expect(page.getByText('merchant@blueprint.test')).toBeVisible();

    await page.getByRole('button', { name: 'Impersonate' }).first().click();
    await expect(page.getByText('Impersonating merchant@blueprint.test')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Stop impersonating' })).toBeVisible();
  });
});

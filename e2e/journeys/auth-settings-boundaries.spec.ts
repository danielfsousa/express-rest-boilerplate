import { expect, test } from '../fixtures.ts';

test.describe('J4: Auth Recovery, Settings & Error Boundaries', () => {
  test('completes forgot password and reset password flow', async ({ page }) => {
    await page.goto('/auth/sign-in', { waitUntil: 'networkidle' });
    await page.getByRole('link', { name: 'Forgot password?' }).click();
    await page.waitForURL('/auth/forgot-password');

    await page.getByLabel('Email').fill('ada@blueprint.test');
    await page.getByRole('button', { name: 'Send reset link' }).click();
    await expect(page.getByText('Check your email')).toBeVisible();

    await page.goto('/auth/reset-password?token=valid-token', { waitUntil: 'networkidle' });
    await page.getByLabel('New password').fill('NewPassword123!');
    await page.getByLabel('Confirm password').fill('NewPassword123!');
    await page.getByRole('button', { name: 'Update password' }).click();
    await page.waitForURL('/auth/sign-in');
  });

  test('rejects invalid reset token cleanly', async ({ page }) => {
    await page.goto('/auth/reset-password?token=invalid', { waitUntil: 'networkidle' });
    await page.getByLabel('New password').fill('NewPassword123!');
    await page.getByLabel('Confirm password').fill('NewPassword123!');
    await page.getByRole('button', { name: 'Update password' }).click();
    await expect(page.getByText('Invalid or expired reset token')).toBeVisible();
  });

  test('renders settings page with theme controls and 404 boundary on unknown route', async ({
    page,
    mockState,
  }) => {
    mockState.currentUser = {
      id: 'user-merchant',
      name: 'Merchant User',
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

    await page.goto('/settings');
    await expect(page.getByText('merchant@blueprint.test')).toBeVisible();
    await page.getByRole('button', { name: 'Dark', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.getByRole('main').getByRole('button', { name: 'Sign out' }).click();
    await page.waitForURL('/');

    await page.goto('/this-route-does-not-exist');
    await expect(page.getByText('Page not found')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Return home' })).toBeVisible();
  });
});

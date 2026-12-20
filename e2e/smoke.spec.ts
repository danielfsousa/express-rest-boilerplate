import { expect, test } from '@playwright/test';

test.describe('@smoke Live stack verification', () => {
  test('sign-up, create store, and verify storefront against live backend @smoke', async ({
    page,
  }) => {
    const suffix = String(Date.now());
    const email = `smoke-${suffix}@example.com`;
    const slug = `smoke-store-${suffix}`;

    await page.goto('/auth/sign-up');
    await page.getByLabel('Full name').fill('Smoke Tester');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill('Password123!');
    await page.getByRole('button', { name: 'Create account' }).click();
    await page.waitForURL('/');

    await page.getByLabel('Store name').fill('Smoke Store');
    await page.getByLabel('Store slug').fill(slug);
    await page.getByRole('button', { name: 'Create store' }).click();
    await page.waitForURL(`/dashboard/${slug}`);

    await page.goto(`/s/${slug}`);
    await expect(page.getByText('Smoke Store')).toBeVisible();
  });
});

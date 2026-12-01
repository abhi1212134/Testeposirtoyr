import { expect, test } from '@playwright/test';
import { openOrgAsRunUser } from '../support/salesforce';

// TD-LEAD-001: a B2C lead's mobile is stored with the +91 prefix (and no extra 91).
// Needs a Salesforce session, so the @org tag keeps it out of npm test.
const MOBILE = '+919876510010';
const EMAIL = 'ravi.testlead10@example.com';
const LAST_NAME = 'TestLead10';

test('B2C lead mobile is stored starting with +91', { tag: '@org' }, async ({ page }) => {
    test.setTimeout(120_000);

    // 1. Open the App Launcher, search 'Leads' and open Leads.
    await openOrgAsRunUser(page, '/lightning/page/home');
    await page.getByRole('button', { name: 'App Launcher' }).click();
    await page.getByPlaceholder('Search apps and items...').fill('Leads');
    await page.getByRole('option', { name: 'Leads', exact: true }).or(page.getByRole('link', { name: 'Leads', exact: true })).first().click();
    await expect(page).toHaveURL(/\/lightning\/o\/Lead\//, { timeout: 30_000 });

    // 2. Click New, choose record type B2C and click Next.
    await page.getByRole('button', { name: 'New', exact: true }).or(page.getByRole('link', { name: 'New', exact: true })).first().click();
    const chooser = page.getByRole('dialog');
    await chooser.getByText('B2C', { exact: true }).click();
    await chooser.getByRole('button', { name: 'Next' }).click();

    // 3. Fill the lead.
    const form = page.getByRole('dialog');
    await expect(form.getByRole('heading', { name: /New Lead/ })).toBeVisible();
    await form.getByRole('textbox', { name: 'Last Name' }).fill(LAST_NAME);
    await form.getByRole('textbox', { name: 'Mobile', exact: true }).fill(MOBILE);
    await form.getByRole('textbox', { name: 'Email', exact: true }).fill(EMAIL);

    for (const [label, option] of [
        ['Area of Interest', 'Bachelors Program'],
        ['Program of Interest', 'Bachelors in Computer Applications']
    ]) {
        await form.getByRole('combobox', { name: label }).click();
        await page.getByRole('option', { name: option, exact: true }).click();
    }

    // 4. Save, then open the lead and check the stored mobile.
    await form.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText(/Lead .* was created/)).toBeVisible({ timeout: 30_000 });
    await expect(page).toHaveURL(/\/lightning\/r\/Lead\//, { timeout: 30_000 });

    // The record shows the mobile as a tel: link, so check the stored value from its href.
    const stored = page.locator('a[href^="tel:"]', { hasText: '9876510010' }).first();
    await expect(stored).toBeAttached({ timeout: 15_000 });
    const value = ((await stored.getAttribute('href')) ?? '').replace('tel:', '');
    expect(value.startsWith('+91')).toBe(true);
    expect(value).toBe(MOBILE); // exactly +91 once, no extra 91

    // Clean up: the lead has a unique key, so delete it to keep the test re-runnable.
    await page.getByRole('button', { name: 'Show more actions' }).first().click();
    await page.getByRole('menuitem', { name: 'Delete' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByText(/was deleted/)).toBeVisible({ timeout: 30_000 });
});

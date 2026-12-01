import { expect, test } from '@playwright/test';
import { openOrgAsRunUser } from '../support/salesforce';
import { query } from '../support/salesforce-api';

// A B2C lead can't be saved without an Email: the field is flagged as required and nothing is created.
const MOBILE = '9876510002';
const LAST_NAME = 'TestLeadNoEmail';

test('B2C lead cannot be saved without an Email', { tag: '@org' }, async ({ page }) => {
    test.setTimeout(120_000);

    // Set-up: no lead with this mobile (with or without the 91 prefix) may exist yet.
    const byMobile = `SELECT Id FROM Lead WHERE MobilePhone IN ('${MOBILE}', '91${MOBILE}', '+91${MOBILE}') OR LastName = '${LAST_NAME}'`;
    expect(await query(byMobile), 'a lead with this mobile already exists').toHaveLength(0);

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

    // 3. Fill the other fields, leave Email empty and use the mobile.
    const form = page.getByRole('dialog', { name: /New Lead/ });
    await expect(form.getByRole('heading', { name: /New Lead/ })).toBeVisible();
    await form.getByRole('textbox', { name: 'Last Name' }).fill(LAST_NAME);
    await form.getByRole('textbox', { name: 'Mobile', exact: true }).fill(MOBILE);
    for (const [label, option] of [
        ['Area of Interest', 'Bachelors Program'],
        ['Program of Interest', 'Bachelors in Computer Applications']
    ]) {
        await form.getByRole('combobox', { name: label }).click();
        await page.getByRole('option', { name: option, exact: true }).click();
    }

    // 4. Click Save.
    await form.getByRole('button', { name: 'Save', exact: true }).click();

    // Expected: the save is refused and Email is highlighted as required.
    await expect(form.getByText('Complete this field.').first()).toBeVisible({ timeout: 30_000 });
    await expect(form.getByRole('textbox', { name: 'Email', exact: true })).toHaveAttribute('aria-invalid', 'true');
    await expect(page).not.toHaveURL(/\/lightning\/r\/Lead\//);

    // Expected: no lead with this mobile exists.
    expect(await query(byMobile), 'the lead must not have been created').toHaveLength(0);
});

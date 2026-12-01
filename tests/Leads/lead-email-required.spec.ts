import { expect, test } from '@playwright/test';
import { openNewB2CLeadForm } from '../support/leads';
import { query } from '../support/salesforce-api';

// A B2C lead can't be saved without an Email: the field is flagged as required and nothing is created.
const MOBILE = '9876510002';
const LAST_NAME = 'TestLeadNoEmail';

test('B2C lead cannot be saved without an Email', { tag: '@org' }, async ({ page }) => {
    test.setTimeout(120_000);

    // Set-up: no lead with this mobile (with or without the 91 prefix) may exist yet.
    const byMobile = `SELECT Id FROM Lead WHERE MobilePhone IN ('${MOBILE}', '91${MOBILE}', '+91${MOBILE}') OR LastName = '${LAST_NAME}'`;
    expect(await query(byMobile), 'a lead with this mobile already exists').toHaveLength(0);

    // 1-2. Open Leads from the App Launcher, click New, choose B2C and click Next.
    await openNewB2CLeadForm(page);

    // 3. Fill the other fields, leave Email empty and use the mobile.
    await page.getByRole('textbox', { name: 'Last Name' }).fill(LAST_NAME);
    await page.getByRole('textbox', { name: 'Mobile', exact: true }).fill(MOBILE);
    for (const [label, option] of [
        ['Area of Interest', 'Bachelors Program'],
        ['Program of Interest', 'Bachelors in Computer Applications']
    ]) {
        await page.getByRole('combobox', { name: label }).click();
        await page.getByRole('option', { name: option, exact: true }).click();
    }

    // 4. Click Save.
    await page.getByRole('button', { name: 'Save', exact: true }).click();

    // Expected: the save is refused and Email is highlighted as required.
    await expect(page.getByText('Complete this field.').first()).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('textbox', { name: 'Email', exact: true })).toHaveAttribute('aria-invalid', 'true');
    await expect(page).not.toHaveURL(/\/lightning\/r\/Lead\//);

    // Expected: no lead with this mobile exists.
    expect(await query(byMobile), 'the lead must not have been created').toHaveLength(0);
});

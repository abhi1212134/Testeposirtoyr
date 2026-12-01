import { expect, test } from '@playwright/test';
import { leadsByEmail } from '../support/lead-api';
import { fillLeadForm, openNewB2CLeadForm, TD_LEAD_001 } from '../support/leads';

// LEAD_TC_007: Cancel on the New Lead form creates nothing.
const EMAIL = 'kavya.testlead05@example.com';

test('Cancel on the New Lead form creates nothing', { tag: '@org' }, async ({ page }) => {
    test.setTimeout(120_000);
    expect(await leadsByEmail(EMAIL), 'set-up: no lead with this email yet').toHaveLength(0);

    // 1-2. Open Leads from the App Launcher, click New, choose B2C and click Next.
    await openNewB2CLeadForm(page);

    // 3. Fill all required fields with the test data (TD-LEAD-001 values, email and mobile for this case).
    await fillLeadForm(page, { firstName: 'Kavya', lastName: 'Testlead05', email: EMAIL, mobile: '9876510005', ...TD_LEAD_001 });

    // 4. Click Cancel. Expected: the form closes and nothing is created.
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(page.getByRole('textbox', { name: 'Last Name' })).toBeHidden();
    await expect(page).not.toHaveURL(/\/lightning\/r\/Lead\//);
    expect(await leadsByEmail(EMAIL), 'Cancel must not create a lead').toHaveLength(0);
});

import { expect, test } from '@playwright/test';
import { deleteLeadsByEmail, leadsByEmail } from '../support/lead-api';
import { fillLeadForm, openNewB2CLeadForm, TD_LEAD_001 } from '../support/leads';

// LEAD_TC_008: a double click on Save must not create two leads.
const EMAIL = 'dev.testlead06@example.com';

test('double-clicking Save creates only one lead', { tag: '@org' }, async ({ page }) => {
    test.setTimeout(120_000);
    await deleteLeadsByEmail(EMAIL); // left over from an earlier run

    try {
        // 1-2. Open Leads from the App Launcher, click New, choose B2C and click Next.
        await openNewB2CLeadForm(page);

        // 3. Fill the form with the test data.
        await fillLeadForm(page, { firstName: 'Dev', lastName: 'Testlead06', email: EMAIL, mobile: '9876510006', ...TD_LEAD_001 });

        // 4. Double-click Save quickly.
        await page.getByRole('button', { name: 'Save', exact: true }).dblclick();
        await expect(page).toHaveURL(/\/lightning\/r\/Lead\//, { timeout: 30_000 });

        // Expected: exactly one lead. Give a second save time to land before counting.
        await page.waitForTimeout(10_000);
        expect(await leadsByEmail(EMAIL), 'leads created by the double click').toHaveLength(1);
    } finally {
        await deleteLeadsByEmail(EMAIL);
    }
});

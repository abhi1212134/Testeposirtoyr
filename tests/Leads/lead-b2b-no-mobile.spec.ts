import { expect, test } from '@playwright/test';
import { leadsByEmail } from '../support/lead-api';
import { fillLeadForm, openNewLeadForm } from '../support/leads';

// LEAD_TC_006 (TD-LEAD-031): the B2B layout has no Mobile field, so the email/mobile rule always fails.
const EMAIL = 'meera.testlead31@example.com';

test('B2B lead cannot be saved: no Mobile field, so the rule always fails', { tag: '@org' }, async ({ page }) => {
    test.setTimeout(120_000);
    expect(await leadsByEmail(EMAIL), 'set-up: no lead with this email yet').toHaveLength(0);

    // 1-2. Open Leads from the App Launcher, click New, choose B2B and click Next.
    await openNewLeadForm(page, 'B2B');

    // 3. Fill Last Name, Company, Email, Phone, Status, Area and Program.
    await fillLeadForm(page, {
        lastName: 'Testlead31',
        company: 'QA Test Company',
        email: EMAIL,
        phone: '9876510031',
        status: 'New',
        area: 'Masters Program',
        program: 'Masters in Business Administration'
    });

    // 4. Look for a Mobile field. Expected: the B2B layout has none.
    await expect(page.getByRole('textbox', { name: 'Mobile', exact: true })).toHaveCount(0);

    // 5. Click Save. Expected: the save is refused by the email/mobile rule.
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'We hit a snag.' }).first()).toContainText(/Email And MobilePhone/i, { timeout: 30_000 });
    await expect(page).not.toHaveURL(/\/lightning\/r\/Lead\//);
    expect(await leadsByEmail(EMAIL), 'the lead must not have been created').toHaveLength(0);
});

import { expect, test } from '@playwright/test';
import { EnquiryForm } from '../support/enquiry-form';
import { deleteLeadsByEmail, waitForLead } from '../support/lead-api';
import { openOrgAsRunUser } from '../support/salesforce';

// LEAD_TC_013: the form strips +91 and spaces from the mobile; Salesforce adds 91.
const EMAIL = 'tara.testlead19@example.com';

test('web enquiry strips +91 and spaces; Salesforce stores 91 + number', { tag: '@org' }, async ({ page }) => {
    test.setTimeout(240_000);
    await deleteLeadsByEmail(EMAIL); // left over from an earlier run

    try {
        // 1. Submit a valid enquiry with the test data: Mobile '+91 98765 10019'.
        const form = new EnquiryForm(page);
        await form.open();
        await form.fill({
            fullName: 'Tara Testlead19',
            email: EMAIL,
            mobile: '+91 98765 10019',
            programme: 'MCA+ - Master of Computer Applications',
            consent: true
        });
        await form.submit();
        await form.expectThankYou();

        // Expected: the form sent the plain 10 digits.
        expect(form.sentValues().get('mobile'), 'mobile sent to Salesforce').toBe('9876510019');

        // 2. Open the new lead. Expected: Salesforce added the 91 prefix.
        const lead = await waitForLead(EMAIL);
        await openOrgAsRunUser(page, `/lightning/r/Lead/${lead.Id}/view`);
        await expect(page.getByText('Tara Testlead19').first()).toBeVisible({ timeout: 30_000 });
        expect(lead.MobilePhone).toBe('919876510019');
    } finally {
        await deleteLeadsByEmail(EMAIL);
    }
});

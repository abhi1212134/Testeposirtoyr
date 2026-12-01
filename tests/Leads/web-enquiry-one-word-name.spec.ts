import { expect, test } from '@playwright/test';
import { EnquiryForm } from '../support/enquiry-form';
import { deleteLeadsByEmail, waitForLead } from '../support/lead-api';
import { openOrgAsRunUser } from '../support/salesforce';

// LEAD_TC_012 (TD-LEAD-014): a single-word name goes to Last Name.
const EMAIL = 'sneha.testlead14@example.com';

test('one-word name on the web enquiry goes to Last Name', { tag: '@org' }, async ({ page }) => {
    test.setTimeout(240_000);
    await deleteLeadsByEmail(EMAIL); // left over from an earlier run (it would be refused as a duplicate)

    try {
        // 1. Submit a valid enquiry with Full name 'Sneha'.
        const form = new EnquiryForm(page);
        await form.open();
        await form.fill({
            fullName: 'Sneha',
            email: EMAIL,
            mobile: '9876510014',
            programme: 'BBA+ - Bachelor of Business Administration',
            consent: true
        });
        await form.submit();
        await form.expectThankYou();
        expect(form.sentValues().get('first_name'), 'first name sent').toBe('');
        expect(form.sentValues().get('last_name'), 'last name sent').toBe('Sneha');

        // 2. Open the new lead in Salesforce. Expected: Last Name 'Sneha', no First Name.
        const lead = await waitForLead(EMAIL);
        await openOrgAsRunUser(page, `/lightning/r/Lead/${lead.Id}/view`);
        await expect(page.getByText('Sneha').first()).toBeVisible({ timeout: 30_000 });
        expect(lead.LastName).toBe('Sneha');
        expect(lead.FirstName ?? '').toBe('');
    } finally {
        await deleteLeadsByEmail(EMAIL);
    }
});

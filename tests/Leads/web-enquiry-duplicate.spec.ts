import { expect, test } from '@playwright/test';
import { EnquiryForm } from '../support/enquiry-form';
import { deleteLeadsByEmail, leadsByEmail, waitForLead } from '../support/lead-api';

// LEAD_TC_015 (TD-LEAD-012, same email, mobile and programme): a repeated identical enquiry does not create a second lead.
const EMAIL = 'rahul.testlead12@example.com';
const ENQUIRY = {
    fullName: 'Rahul Kumar Testlead12',
    email: EMAIL,
    mobile: '9876510012',
    programme: 'MBA+ - Master of Business Administration',
    qualification: 'Graduate',
    city: 'Bhubaneswar',
    channel: 'WhatsApp',
    message: 'Hostel available?',
    consent: true
};
const URL_QUERY = '?utm_campaign=qa_nov&utm_medium=google';

test('the same web enquiry submitted twice creates only one lead', { tag: '@org' }, async ({ page }) => {
    test.setTimeout(300_000);
    await deleteLeadsByEmail(EMAIL); // left over from an earlier run

    try {
        // Set-up (LEAD_TC_010): the first enquiry creates the lead.
        const first = new EnquiryForm(page);
        await first.open(URL_QUERY);
        await first.fill(ENQUIRY);
        await first.submit();
        await first.expectThankYou();
        await waitForLead(EMAIL);

        // 1. Reload the form (same URL) and submit exactly the same details.
        const second = new EnquiryForm(page);
        await second.open(URL_QUERY);
        await second.fill(ENQUIRY);
        await second.submit();
        await second.expectThankYou();
        expect(second.posts.length, 'the repeated enquiry is posted').toBeGreaterThan(0);

        // 2. Search Leads for the email. Expected: still one lead. Give the second post time to be processed.
        await page.waitForTimeout(45_000);
        expect(await leadsByEmail(EMAIL), 'leads for this email').toHaveLength(1);
    } finally {
        await deleteLeadsByEmail(EMAIL);
    }
});

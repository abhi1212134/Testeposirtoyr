import { expect, test } from '@playwright/test';
import { EnquiryForm } from '../support/enquiry-form';
import { leadsByEmail } from '../support/lead-api';

// LEAD_TC_014: a bot that fills the hidden 'website' field is dropped silently.
const EMAIL = 'bot.testlead20@example.com';

test('web enquiry drops a submission with the honeypot filled', { tag: '@org' }, async ({ page }) => {
    test.setTimeout(240_000);
    expect(await leadsByEmail(EMAIL), 'set-up: no lead with this email yet').toHaveLength(0);

    // 1. Fill a valid enquiry with the test email.
    const form = new EnquiryForm(page);
    await form.open();
    await form.fill({
        fullName: 'Bot Testlead20',
        email: EMAIL,
        mobile: '9876510020',
        programme: 'BBA+ - Bachelor of Business Administration',
        consent: true
    });

    // 2. In developer tools, type any text into the hidden field 'website'.
    await page.locator('#website').evaluate((input: HTMLInputElement) => {
        input.value = 'http://spam.example.com';
    });

    // 3. Click Submit Enquiry. Expected: the visitor sees the thank-you, but nothing is sent.
    await form.submit();
    await form.expectThankYou();
    expect(form.posts, 'nothing is posted to Salesforce').toHaveLength(0);

    // 4. Search Leads for the email after 2 minutes. Expected: no lead.
    await page.waitForTimeout(120_000);
    expect(await leadsByEmail(EMAIL), 'no lead is created').toHaveLength(0);
});

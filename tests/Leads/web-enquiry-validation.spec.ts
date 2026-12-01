import { expect, test } from '@playwright/test';
import { EnquiryForm } from '../support/enquiry-form';
import { leadsByEmail } from '../support/lead-api';

// LEAD_TC_011 (TD-LEAD-013): invalid inputs are stopped in the browser, and nothing reaches Salesforce.
const EMAIL = 'rahul.testlead13@example';

test('web enquiry validates its inputs in the browser', { tag: '@org' }, async ({ page }) => {
    test.setTimeout(120_000);
    const form = new EnquiryForm(page);
    await form.open();

    // 1. Leave Full name empty, enter an invalid Email and Mobile, leave Programme and consent alone.
    await form.fill({ fullName: '', email: EMAIL, mobile: '12345', consent: false });

    // 2. Click Submit Enquiry.
    await form.submit();

    // Expected: every field is flagged, and the form is not sent.
    await expect(form.errorFor('fullName')).toHaveText('Please enter your name.');
    await expect(form.errorFor('email')).toHaveText('Please enter a valid email address.');
    await expect(form.errorFor('mobile')).toHaveText('Please enter a valid 10-digit Indian mobile number.');
    await expect(form.errorFor('programme')).toHaveText('Please choose a programme.');
    await expect(form.errorFor('consent')).toHaveText('Please tick to let us contact you.');
    await expect(page.locator('#success')).toBeHidden();
    await page.waitForTimeout(3_000); // a post would start straight away; give it time to show up
    expect(form.posts, 'nothing is posted to Salesforce').toHaveLength(0);
    expect(await leadsByEmail(EMAIL), 'no lead is created').toHaveLength(0);
});

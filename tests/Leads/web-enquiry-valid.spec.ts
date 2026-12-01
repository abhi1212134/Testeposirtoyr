import { expect, test } from '@playwright/test';
import { EnquiryForm } from '../support/enquiry-form';
import { deleteLeadsByEmail, waitForLead } from '../support/lead-api';
import { openOrgAsRunUser } from '../support/salesforce';

// LEAD_TC_010 (TD-LEAD-012): a valid web enquiry creates a correctly mapped lead.
const EMAIL = 'rahul.testlead12@example.com';

test('valid web enquiry creates a correctly mapped lead', { tag: '@org' }, async ({ page }) => {
    test.setTimeout(240_000);
    await deleteLeadsByEmail(EMAIL); // left over from an earlier run

    try {
        // Open web/rcm-enquiry-form.html with '?utm_campaign=qa_nov&utm_medium=google' added to the URL.
        const form = new EnquiryForm(page);
        await form.open('?utm_campaign=qa_nov&utm_medium=google');

        // 1-3. Fill the form, tick the consent box and click Submit Enquiry.
        await form.fill({
            fullName: 'Rahul Kumar Testlead12',
            email: EMAIL,
            mobile: '9876510012',
            programme: 'MBA+ - Master of Business Administration',
            qualification: 'Graduate',
            city: 'Bhubaneswar',
            channel: 'WhatsApp',
            message: 'Hostel available?',
            consent: true
        });
        await form.submit();
        await form.expectThankYou();
        expect(form.posts, 'the form posts once to Salesforce').toHaveLength(1);

        // 4. Open the newest lead in Salesforce. Expected: it is mapped correctly.
        const lead = await waitForLead(EMAIL);
        await openOrgAsRunUser(page, `/lightning/r/Lead/${lead.Id}/view`);
        await expect(page.getByText('Rahul Kumar Testlead12').first()).toBeVisible({ timeout: 30_000 });

        expect(lead.FirstName).toBe('Rahul Kumar');
        expect(lead.LastName).toBe('Testlead12');
        expect(lead.MobilePhone).toBe('919876510012'); // the form sends 10 digits; Salesforce adds 91
        expect(lead.LeadSource).toBe('Website');
        expect(lead.RecordType?.Name).toBe('B2C');
        expect(lead.CYN_Area_of_Interest__c).toBe('Masters Program');
        expect(lead.CYN_Program_of_Interest__c).toBe('Masters in Business Administration');
        expect(lead.CYN_Current_Qualification__c).toBe('Graduate');
        expect(lead.City).toBe('Bhubaneswar');
        expect(lead.CYN_Preferred_Communication_Channel__c).toMatch(/^whatsapp$/i);
        expect(lead.Description).toContain('Hostel available?');
        expect(lead.Description).toContain('Consent to be contacted: Yes');
        expect(lead.CYN_Source_Campaign__c).toBe('qa_nov');
        expect(lead.CYN_Source_Medium__c).toBe('google');
        expect(lead.CYN_Page_URL__c).toContain('rcm-enquiry-form.html?utm_campaign=qa_nov&utm_medium=google');
    } finally {
        await deleteLeadsByEmail(EMAIL);
    }
});

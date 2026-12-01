import { expect, test } from '@playwright/test';
import { importLeadsWithWizard, writeCsv } from '../support/data-import';
import { deleteLeadsByEmail, waitForLead } from '../support/lead-api';
import { openOrgAsRunUser } from '../support/salesforce';

// LEAD_TC_009: the trigger only defaults Connection Result when it is blank, so a supplied value is kept.
const EMAIL = 'isha.testlead07@example.com';

test('Connection Result supplied on import is kept', { tag: '@org' }, async ({ page }) => {
    test.setTimeout(300_000);
    await deleteLeadsByEmail(EMAIL); // left over from an earlier run

    try {
        // 1. Import the row with the Data Import Wizard (Leads > Add new records).
        const csv = writeCsv('test-results/_data/lead-connection-result.csv', [
            {
                'First Name': 'Isha',
                'Last Name': 'Testlead07',
                Email: EMAIL,
                Mobile: '9876510007',
                'Program of Interest': 'Bachelors in Computer Applications',
                'Area of Interest': 'Bachelors Program',
                'Connection Result': 'No Answer'
            }
        ]);
        await importLeadsWithWizard(page, csv, { 'Connection Result': 'Connection Result' });

        // 2. Open the new lead. (The 'QA - Lead checks' list view is not in this org, so find it by email.)
        const lead = await waitForLead(EMAIL);
        await openOrgAsRunUser(page, `/lightning/r/Lead/${lead.Id}/view`);
        await expect(page.getByText('Isha Testlead07').first()).toBeVisible({ timeout: 30_000 });

        // Expected: 'No Answer' is kept, not replaced by the default 'New – Not Yet Contacted'.
        expect(lead.Connection_Result__c).toBe('No Answer');
    } finally {
        await deleteLeadsByEmail(EMAIL);
    }
});

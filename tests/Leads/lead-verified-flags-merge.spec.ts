import { expect, test } from '@playwright/test';
import { importLeadsWithWizard, writeCsv } from '../support/data-import';
import { openOrgAsRunUser } from '../support/salesforce';
import { deleteRecord, query, updateRecord } from '../support/salesforce-api';

// A duplicate lead imported with the Data Import Wizard is merged into the primary lead:
// the Email/Mobile Verified checkboxes only go false -> true on the primary, never back,
// and the new lead is saved as isPrimary = false (CYN_LeadTriggerHandler).
interface Lead {
    Id: string;
    Email: string;
    MobilePhone: string;
    CYN_Email_Verified__c: boolean;
    CYN_Mobile_Verified__c: boolean;
    CYN_isPrimary__c: boolean;
}

const FIELDS = 'Id, Email, MobilePhone, CYN_Email_Verified__c, CYN_Mobile_Verified__c, CYN_isPrimary__c';
const DUPLICATE_LAST_NAME = 'Testlead01Dup';

test('imported duplicate only turns the primary lead checkboxes on, never off', { tag: '@org' }, async ({ page }) => {
    test.setTimeout(300_000);

    // Set-up: Priya Testlead01 is the primary. Mobile Verified starts ticked, Email Verified starts clear.
    const [primary] = await query<Lead>(`SELECT ${FIELDS} FROM Lead WHERE FirstName = 'Priya' AND LastName = 'Testlead01'`);
    expect(primary, 'Priya Testlead01 must exist in the org').toBeTruthy();
    const original = { CYN_Email_Verified__c: primary.CYN_Email_Verified__c, CYN_Mobile_Verified__c: primary.CYN_Mobile_Verified__c };

    for (const old of await query<Lead>(`SELECT Id FROM Lead WHERE LastName = '${DUPLICATE_LAST_NAME}'`)) {
        await deleteRecord('Lead', old.Id); // left over from an earlier run
    }
    await updateRecord('Lead', primary.Id, { CYN_Email_Verified__c: false, CYN_Mobile_Verified__c: true, CYN_isPrimary__c: true });

    try {
        // 1. Import a row with the same email and mobile: Email Verified ticked, Mobile Verified NOT ticked.
        const csv = writeCsv('test-results/_data/duplicate-lead.csv', [
            {
                'First Name': 'Priya',
                'Last Name': DUPLICATE_LAST_NAME,
                Email: primary.Email,
                Mobile: primary.MobilePhone,
                'Program of Interest': 'Bachelors in Computer Applications',
                'Area of Interest': 'Bachelors Program',
                'Email Verified': '1',
                'Mobile Verified': '0'
            }
        ]);
        await importLeadsWithWizard(page, csv);

        // The import runs in the background, so wait for the new lead to appear.
        let duplicate: Lead | undefined;
        await expect
            .poll(async () => (duplicate = (await query<Lead>(`SELECT ${FIELDS} FROM Lead WHERE LastName = '${DUPLICATE_LAST_NAME}'`))[0]) !== undefined, {
                timeout: 120_000,
                intervals: [5_000]
            })
            .toBe(true);

        // 2. Open Priya Testlead01.
        await openOrgAsRunUser(page, `/lightning/r/Lead/${primary.Id}/view`);
        await expect(page.getByText('Priya Testlead01').first()).toBeVisible({ timeout: 30_000 });

        // Expected: Email Verified now ticked, Mobile Verified still ticked, the new lead is not primary.
        const [after] = await query<Lead>(`SELECT ${FIELDS} FROM Lead WHERE Id = '${primary.Id}'`);
        expect(after.CYN_Email_Verified__c, 'Email Verified turns on').toBe(true);
        expect(after.CYN_Mobile_Verified__c, 'Mobile Verified stays on').toBe(true);
        expect(after.CYN_isPrimary__c, 'Priya stays primary').toBe(true);
        expect(duplicate!.CYN_isPrimary__c, 'new lead is not primary').toBe(false);
    } finally {
        // Clean up: remove the imported lead and put the primary back as it was.
        for (const lead of await query<Lead>(`SELECT Id FROM Lead WHERE LastName = '${DUPLICATE_LAST_NAME}'`)) {
            await deleteRecord('Lead', lead.Id);
        }
        await updateRecord('Lead', primary.Id, original);
    }
});

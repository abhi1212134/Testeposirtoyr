import { expect, test } from '@playwright/test';
import { openOrgAsRunUser } from '../support/salesforce';
import { createRecord, deleteRecord, query, updateRecord } from '../support/salesforce-api';

// The CYN Lead Duplicate Rule blocks a lead whose Email, Mobile, Lead Source and
// Program of Interest all match another lead, on edit as well as on insert.
// Priya PGDM has the same email, mobile and source as Priya Testlead01 but a different program,
// so changing her program to Priya Testlead01's program must be blocked.
const PGDM = 'Post Graduate Diploma in Management';
const MBA = 'Masters in Business Administration';
// The matching rule needs a Lead Source on both leads (blank values never match).
const SOURCE = 'Website';

interface Lead {
    Id: string;
    Email: string;
    MobilePhone: string;
    LeadSource: string | null;
    CYN_Program_of_Interest__c: string;
}

test('editing a lead into a duplicate is blocked by the duplicate rule', { tag: '@org' }, async ({ page }) => {
    test.setTimeout(180_000);

    // Set-up: Priya PGDM, a lead that matches Priya Testlead01 except for the program.
    const [reference] = await query<Lead>(
        `SELECT Id, Email, MobilePhone, LeadSource, CYN_Program_of_Interest__c FROM Lead WHERE FirstName = 'Priya' AND LastName = 'Testlead01'`
    );
    expect(reference, 'Priya Testlead01 must exist in the org').toBeTruthy();
    expect(reference.CYN_Program_of_Interest__c).toBe(MBA);

    for (const old of await query<Lead>(`SELECT Id FROM Lead WHERE FirstName = 'Priya' AND LastName = 'PGDM'`)) {
        await deleteRecord('Lead', old.Id); // left over from an earlier run
    }
    const originalSource = reference.LeadSource;
    await updateRecord('Lead', reference.Id, { LeadSource: SOURCE });
    const pgdmId = await createRecord('Lead', {
        FirstName: 'Priya',
        LastName: 'PGDM',
        Email: reference.Email,
        MobilePhone: reference.MobilePhone,
        LeadSource: SOURCE,
        CYN_Area_of_Interest__c: 'Masters Program',
        CYN_Program_of_Interest__c: PGDM
    });

    try {
        // 1. Open lead 'Priya PGDM'.
        await openOrgAsRunUser(page, `/lightning/r/Lead/${pgdmId}/view`);
        await expect(page.getByText('Priya PGDM').first()).toBeVisible({ timeout: 30_000 });

        // 2. Edit Program of Interest to 'Masters in Business Administration' (Area: Masters Program) and Save.
        await page.getByRole('button', { name: 'Show more actions' }).first().click();
        await page.getByRole('menuitem', { name: 'Edit', exact: true }).click();
        const form = page.getByRole('dialog', { name: 'Edit Priya PGDM' });
        await form.getByRole('combobox', { name: 'Area of Interest' }).click();
        await page.getByRole('option', { name: 'Masters Program', exact: true }).click();
        await form.getByRole('combobox', { name: 'Program of Interest' }).click();
        await page.getByRole('option', { name: MBA, exact: true }).click();
        await form.getByRole('button', { name: 'Save', exact: true }).click();

        // Expected: the save is blocked by the duplicate rule and the form stays open.
        // The error popover, not the page's "no potential duplicates" panel.
        await expect(page.getByRole('dialog', { name: 'We hit a snag.' }).first()).toContainText(/because a duplicate record already exists/i, { timeout: 30_000 });

        // Expected: Program stays 'Post Graduate Diploma in Management'.
        const [after] = await query<Lead>(`SELECT Id, CYN_Program_of_Interest__c FROM Lead WHERE Id = '${pgdmId}'`);
        expect(after.CYN_Program_of_Interest__c).toBe(PGDM);
    } finally {
        await deleteRecord('Lead', pgdmId);
        await updateRecord('Lead', reference.Id, { LeadSource: originalSource });
    }
});

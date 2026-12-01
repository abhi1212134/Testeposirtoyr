import { expect, test } from '@playwright/test';
import { downloadImportResult, importLeadsWithWizard, openFinishedImportJob, writeCsv } from '../support/data-import';
import { deleteRecord, query } from '../support/salesforce-api';

// The Lead validation rule refuses an imported lead that has an Email but no Mobile.
const EMAIL = 'arun.testlead03@example.com';

test('import of a lead without Mobile is rejected by the validation rule', { tag: '@org' }, async ({ page }) => {
    test.setTimeout(300_000);

    const byEmail = `SELECT Id FROM Lead WHERE Email = '${EMAIL}'`;
    for (const old of await query<{ Id: string }>(byEmail)) await deleteRecord('Lead', old.Id); // left over from an earlier run

    // 1. Setup > Data Import Wizard > Launch Wizard > Leads > Add new records.
    // 2. Upload the CSV and map the columns. The row has an Email and no Mobile.
    const csv = writeCsv('test-results/_data/lead-without-mobile.csv', [
        {
            'First Name': 'Arun',
            'Last Name': 'Testlead03',
            Email: EMAIL,
            'Program of Interest': 'Bachelors in Computer Applications',
            'Area of Interest': 'Bachelors Program'
        }
    ]);
    // 3. Start the import and open the Bulk Data Load Job when it finishes.
    await importLeadsWithWizard(page, csv);
    const job = await openFinishedImportJob(page);

    // Expected: 0 records processed successfully (every processed row failed).
    expect(job.failed, 'the row must fail').toBe(1);
    expect(job.processed - job.failed, 'records processed successfully').toBe(0);

    // 4. Download the error file. Expected: it shows the validation rule's message.
    const result = await downloadImportResult(page);
    expect(result).toContain('Please Fill the Email And MobilePhone');

    // Expected: no lead for this email exists.
    expect(await query(byEmail)).toHaveLength(0);
});

import { expect, test } from '@playwright/test';
import { openNewB2CLeadForm } from '../support/leads';
import { query } from '../support/salesforce-api';

// GAP-LEAD-24: by configuration the Area of Interest list still offers '1' and 'test' (and 'PG'),
// and with '1' the Program of Interest list is empty, so the lead cannot be saved.
// This spec records that behaviour. If the business removes those values, it will fail and should be updated.
const EXPECTED_AREAS = ['Bachelors Program', 'Masters Program', 'To Be Decided', 'PG', '1', 'test'];

test('Area of Interest still offers 1 and test, which have no programme', { tag: '@org' }, async ({ page }) => {
    test.setTimeout(120_000);
    const leadsBefore = (await query<{ expr0: number }>('SELECT COUNT(Id) FROM Lead'))[0].expr0;

    // 1-2. Open Leads from the App Launcher, click New, choose B2C and click Next.
    await openNewB2CLeadForm(page);

    // 3. Open the Area of Interest list and note every value.
    const area = page.getByRole('combobox', { name: 'Area of Interest' });
    await area.click();
    const options = page.getByRole('listbox').getByRole('option');
    await expect(options.first()).toBeVisible();
    const offered = (await options.allInnerTexts()).map((o) => o.trim()).filter((o) => o && !o.startsWith('--'));
    console.log(`Area of Interest values: ${offered.join(', ')}`);

    // Expected: Bachelors Program, Masters Program, To Be Decided, PG, 1, test.
    expect(offered, "'1' is offered (GAP-LEAD-24)").toContain('1');
    expect(offered, "'test' is offered (GAP-LEAD-24)").toContain('test');
    expect([...offered].sort()).toEqual([...EXPECTED_AREAS].sort());

    // 4. Choose '1' and open Program of Interest. Expected: its list is empty.
    await page.getByRole('option', { name: '1', exact: true }).click();
    const program = page.getByRole('combobox', { name: 'Program of Interest' });
    if (await program.isEnabled()) {
        await program.click();
        const programs = (await page.getByRole('listbox').getByRole('option').allInnerTexts()).map((o) => o.trim()).filter((o) => o && !o.startsWith('--'));
        expect(programs, "Program of Interest for Area '1'").toEqual([]);
    } else {
        await expect(program).toBeDisabled(); // no programmes at all, so the field stays off
    }

    // 5. Click Cancel. Expected: nothing is saved.
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(page.getByRole('textbox', { name: 'Last Name' })).toBeHidden();
    expect((await query<{ expr0: number }>('SELECT COUNT(Id) FROM Lead'))[0].expr0).toBe(leadsBefore);
});

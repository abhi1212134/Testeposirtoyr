import { expect, test } from '@playwright/test';
import { openNewB2CLeadForm } from '../support/leads';
import { query } from '../support/salesforce-api';

// Program of Interest depends on Area of Interest: each area offers only its own programs.
const EXPECTED: Record<string, string[]> = {
    'Bachelors Program': ['Bachelors in Computer Applications', 'Bachelors in Business Administration', 'To Be Decided'],
    'Masters Program': [
        'Masters in Tourism Administration',
        'Masters in Financial Control',
        'Masters in Business Administration',
        'Post Graduate Diploma in Management',
        'Masters in Computer Applications',
        'To Be Decided'
    ],
    PG: ['Post Graduate Diploma in Management']
};

test('Program of Interest only offers values valid for the chosen Area', { tag: '@org' }, async ({ page }) => {
    test.setTimeout(120_000);
    const leadsBefore = (await query<{ expr0: number }>('SELECT COUNT(Id) FROM Lead'))[0].expr0;

    // 1-2. Open Leads from the App Launcher, click New, choose B2C and click Next.
    await openNewB2CLeadForm(page);

    // 3-5. Choose each Area in turn (Bachelors, Masters, PG) and read the Program list.
    for (const [area, programs] of Object.entries(EXPECTED)) {
        await page.getByRole('combobox', { name: 'Area of Interest' }).click();
        await page.getByRole('option', { name: area, exact: true }).click();

        const program = page.getByRole('combobox', { name: 'Program of Interest' });
        await program.click();
        const options = page.getByRole('listbox').getByRole('option');
        await expect(options.first()).toBeVisible();
        const offered = (await options.allInnerTexts()).map((o) => o.trim()).filter((o) => o && !o.startsWith('--'));

        // Expected: exactly the programs for this area.
        expect(offered.sort(), `Programs offered for ${area}`).toEqual([...programs].sort());
        await page.keyboard.press('Escape'); // close the list without choosing
    }

    // 6. Click Cancel. Expected: nothing is saved.
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(page.getByRole('textbox', { name: 'Last Name' })).toBeHidden();
    const leadsAfter = (await query<{ expr0: number }>('SELECT COUNT(Id) FROM Lead'))[0].expr0;
    expect(leadsAfter).toBe(leadsBefore);
});

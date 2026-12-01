import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openOrgAsRunUser } from './salesforce';

// Steps shared by the Lead specs: open the App Launcher, search 'Leads', open Leads, click New,
// choose record type B2C and click Next.
//
// The user's last-used app decides whether the New Lead form opens as a pop-up or as a page tab,
// so nothing here depends on a dialog. Callers find the form's fields on the page itself.
export async function openNewB2CLeadForm(page: Page): Promise<void> {
    await openOrgAsRunUser(page, '/lightning/page/home');
    await page.getByRole('button', { name: 'App Launcher' }).click();
    // The launcher can swallow text typed while it is still loading, so type again until Leads is listed.
    const leads = page.getByRole('option', { name: 'Leads', exact: true }).or(page.getByRole('link', { name: 'Leads', exact: true })).first();
    await expect(async () => {
        await page.getByPlaceholder('Search apps and items...').fill('Leads');
        await expect(leads).toBeVisible({ timeout: 4_000 });
    }).toPass({ timeout: 40_000 });
    await leads.click();
    await expect(page).toHaveURL(/\/lightning\/o\/Lead\//, { timeout: 30_000 });

    await page.getByRole('button', { name: 'New', exact: true }).or(page.getByRole('link', { name: 'New', exact: true })).first().click();
    await page.getByText('B2C', { exact: true }).click();
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(page.getByRole('textbox', { name: 'Last Name' })).toBeVisible({ timeout: 30_000 });
}

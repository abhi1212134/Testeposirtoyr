import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { openOrgAsRunUser } from './salesforce';

// Imports a CSV of new Leads with the Data Import Wizard (Setup > Data Import Wizard).
// The wizard runs in an iframe, so every step goes through that frame.
export async function importLeadsWithWizard(page: Page, csvPath: string, extraMappings: Record<string, string> = {}): Promise<void> {
    await page.setViewportSize({ width: 1280, height: 1000 }); // the mapping dialog's buttons sit below the default 720px viewport
    await openOrgAsRunUser(page, '/lightning/setup/DataManagementDataImporter/home');
    const landing = () => page.frames().find((f) => f.url().includes('/ui/setup/dataimporter/'));
    await expect.poll(() => landing() !== undefined, { timeout: 60_000 }).toBe(true);
    await landing()!.getByText(/Launch Wizard/i).first().click();

    const wizard = () => page.frames().find((f) => /dataimporter\.app/i.test(f.url()))!;
    await expect.poll(() => page.frames().some((f) => /dataimporter\.app/i.test(f.url())), { timeout: 60_000 }).toBe(true);

    // Choose data: Leads, add new records, CSV file.
    await wizard().getByText('Leads', { exact: true }).click();
    await wizard().getByRole('link', { name: 'Add new records' }).click();
    await wizard().getByText('CSV', { exact: true }).click();
    await wizard().locator('input[type=file]').first().setInputFiles(path.resolve(csvPath));
    await wizard().getByText('Next', { exact: true }).last().click();

    // Edit mapping: most headers match a field label, so the wizard maps them itself.
    // A header it can't match (for example 'Connection Result') is mapped by hand: { 'CSV header': 'Field label' }.
    await expect(wizard().getByText('Edit Field Mapping: Leads')).toBeVisible({ timeout: 60_000 });
    for (const [header, field] of Object.entries(extraMappings)) {
        await wizard().locator('tr', { hasText: header }).getByText('Map', { exact: true }).click();
        await wizard().getByPlaceholder('Find field').pressSequentially(field, { delay: 40 });
        const choice = wizard().locator('.fieldAutoCompleteContainer').getByText(field, { exact: true });
        await expect(choice, `the Data Import Wizard does not offer the field '${field}' for mapping`).toHaveCount(1, { timeout: 10_000 });
        await choice.click();
        await wizard().getByText('Map', { exact: true }).last().click(); // the dialog's green Map button, after the row's Map link
        await expect(wizard().locator('tr', { hasText: header }).getByText(field, { exact: true })).toBeVisible();
    }
    await wizard().getByText('Next', { exact: true }).last().click();

    // Start import.
    await wizard().getByText('Start Import', { exact: true }).last().click();
}

export function writeCsv(file: string, rows: Record<string, string>[]): string {
    const headers = Object.keys(rows[0]);
    const cell = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, [headers.join(','), ...rows.map((r) => headers.map((h) => cell(r[h])).join(','))].join('\n'));
    return file;
}

// After "Start Import": click OK to open the Bulk Data Load Job, and wait until its batch finishes.
// Returns the job's counts. "processed" includes the failed rows, as in Salesforce's own screen.
export async function openFinishedImportJob(page: Page): Promise<{ processed: number; failed: number }> {
    const wizard = page.frames().find((f) => /dataimporter\.app/i.test(f.url()))!;
    await wizard.getByText('OK', { exact: true }).click();

    const jobFrame = () => page.frames().find((f) => /\/750\w{15}/.test(f.url()));
    await expect.poll(() => jobFrame() !== undefined, { timeout: 60_000 }).toBe(true);

    let text = '';
    for (let attempt = 0; attempt < 30; attempt++) {
        await page.waitForTimeout(5_000);
        text = await jobFrame()!.locator('body').innerText();
        if (/Completed\s*$/.test(text.trim()) || /\bFailed\s*$/.test(text.trim())) break;
        await page.reload(); // the job page does not refresh by itself
        await expect.poll(() => jobFrame() !== undefined, { timeout: 30_000 }).toBe(true);
    }
    expect(text.trim(), 'the import job did not finish in time').toMatch(/(Completed|Failed)$/);
    return {
        processed: Number(text.match(/Records Processed\s+(\d+)/)?.[1]),
        failed: Number(text.match(/Records Failed\s+(\d+)/)?.[1])
    };
}

// On the Bulk Data Load Job page: "View Result" downloads the result file (it holds each failed row's error).
export async function downloadImportResult(page: Page): Promise<string> {
    const jobFrame = page.frames().find((f) => /\/750\w{15}/.test(f.url()))!;
    const [download] = await Promise.all([page.waitForEvent('download', { timeout: 30_000 }), jobFrame.getByRole('link', { name: 'View Result' }).click()]);
    const file = path.resolve('test-results/_data', `import-result-${Date.now()}.csv`);
    await download.saveAs(file);
    return fs.readFileSync(file, 'utf8');
}

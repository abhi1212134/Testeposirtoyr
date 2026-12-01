import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { openOrgAsRunUser } from './salesforce';

// Imports a CSV of new Leads with the Data Import Wizard (Setup > Data Import Wizard).
// The wizard runs in an iframe, so every step goes through that frame.
export async function importLeadsWithWizard(page: Page, csvPath: string): Promise<void> {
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

    // Edit mapping: the headers match the field labels, so the wizard maps them itself.
    await expect(wizard().getByText('Edit Field Mapping: Leads')).toBeVisible({ timeout: 60_000 });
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

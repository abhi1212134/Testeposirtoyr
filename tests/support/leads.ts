import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openOrgAsRunUser } from './salesforce';

// Steps shared by the Lead specs: open the App Launcher, search 'Leads', open Leads, click New,
// choose a record type and click Next.
//
// The user's last-used app decides whether the New Lead form opens as a pop-up or as a page tab,
// so nothing here depends on a dialog. Callers find the form's fields on the page itself.
export async function openNewLeadForm(page: Page, recordType: 'B2C' | 'B2B' = 'B2C'): Promise<void> {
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
    await page.getByText(recordType, { exact: true }).click();
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(page.getByRole('textbox', { name: 'Last Name' })).toBeVisible({ timeout: 30_000 });
}

export const openNewB2CLeadForm = (page: Page) => openNewLeadForm(page, 'B2C');

export interface LeadForm {
    firstName?: string;
    lastName: string;
    company?: string;
    email?: string;
    mobile?: string;
    phone?: string;
    status?: string;
    area?: string;
    program?: string;
}

async function pick(page: Page, label: string, option: string): Promise<void> {
    await page.getByRole('combobox', { name: label }).click();
    await page.getByRole('option', { name: option, exact: true }).click();
}

// Fills the New Lead form. Fields left out are left alone.
export async function fillLeadForm(page: Page, lead: LeadForm): Promise<void> {
    const text = async (label: string, value: string | undefined) => {
        if (value !== undefined) await page.getByRole('textbox', { name: label, exact: true }).fill(value);
    };
    await text('First Name', lead.firstName);
    await text('Last Name', lead.lastName);
    await text('Company', lead.company);
    await text('Email', lead.email);
    await text('Mobile', lead.mobile);
    await text('Phone', lead.phone);
    if (lead.status) await pick(page, 'Lead Status', lead.status);
    if (lead.area) await pick(page, 'Area of Interest', lead.area); // Program depends on Area, so Area goes first
    if (lead.program) await pick(page, 'Program of Interest', lead.program);
}

// The sheet's TD-LEAD-001 B2C lead: the area and program a test uses unless it names others.
export const TD_LEAD_001 = {
    area: 'Bachelors Program',
    program: 'Bachelors in Computer Applications'
};

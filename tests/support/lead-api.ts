import { expect } from '@playwright/test';
import { deleteRecord, query } from './salesforce-api';

// Lead look-ups used by the Lead specs for set-up, checks and clean-up.
export interface LeadRow {
    Id: string;
    FirstName: string | null;
    LastName: string;
    Email: string | null;
    MobilePhone: string | null;
    Phone: string | null;
    LeadSource: string | null;
    City: string | null;
    Description: string | null;
    Connection_Result__c: string | null;
    CYN_Area_of_Interest__c: string | null;
    CYN_Program_of_Interest__c: string | null;
    CYN_Current_Qualification__c: string | null;
    CYN_Preferred_Communication_Channel__c: string | null;
    CYN_Source_Campaign__c: string | null;
    CYN_Source_Medium__c: string | null;
    CYN_Page_URL__c: string | null;
    CYN_isPrimary__c: boolean;
    RecordType: { Name: string } | null;
}

const FIELDS = [
    'Id', 'FirstName', 'LastName', 'Email', 'MobilePhone', 'Phone', 'LeadSource', 'City', 'Description', 'Connection_Result__c',
    'CYN_Area_of_Interest__c', 'CYN_Program_of_Interest__c', 'CYN_Current_Qualification__c', 'CYN_Preferred_Communication_Channel__c',
    'CYN_Source_Campaign__c', 'CYN_Source_Medium__c', 'CYN_Page_URL__c', 'CYN_isPrimary__c', 'RecordType.Name'
].join(', ');

const quote = (value: string) => `'${value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

export function leadsByEmail(email: string): Promise<LeadRow[]> {
    return query<LeadRow>(`SELECT ${FIELDS} FROM Lead WHERE Email = ${quote(email)} ORDER BY CreatedDate DESC`);
}

// Removes leads left by an earlier run (or an earlier manual try) of the same test data. They go to the Recycle Bin.
export async function deleteLeadsByEmail(email: string): Promise<void> {
    for (const lead of await query<{ Id: string }>(`SELECT Id FROM Lead WHERE Email = ${quote(email)}`)) {
        await deleteRecord('Lead', lead.Id);
    }
}

// Web-to-Lead and imports finish in the background, so wait for the lead to show up.
export async function waitForLead(email: string, timeoutMs = 120_000): Promise<LeadRow> {
    let found: LeadRow | undefined;
    await expect
        .poll(async () => (found = (await leadsByEmail(email))[0]) !== undefined, {
            message: `a lead for ${email} should be created`,
            timeout: timeoutMs,
            intervals: [3_000]
        })
        .toBe(true);
    return found!;
}

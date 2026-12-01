import { expect } from '@playwright/test';
import type { Page, Request } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// Page object for web/rcm-enquiry-form.html (the Web-to-Lead enquiry form), opened from the repository.
const FORM_FILE = path.resolve('web/rcm-enquiry-form.html');

// The form posts real leads to the org named in its ENVIRONMENT setting. Refuse to run against production.
export function assertSandboxForm(): void {
    const html = fs.readFileSync(FORM_FILE, 'utf8');
    const environment = /var\s+ENVIRONMENT\s*=\s*'(\w+)'/.exec(html)?.[1];
    if (environment !== 'sandbox') {
        throw new Error(`web/rcm-enquiry-form.html has ENVIRONMENT = '${environment}'. Set it to 'sandbox' before running these tests.`);
    }
}

export interface Enquiry {
    fullName?: string;
    email?: string;
    mobile?: string;
    programme?: string; // the option text, e.g. 'MBA+ - Master of Business Administration'
    qualification?: string;
    city?: string;
    channel?: string; // 'Call' | 'WhatsApp' | 'SMS' | 'Email'
    message?: string;
    consent?: boolean;
}

export class EnquiryForm {
    // Every request the form sends to the Salesforce Web-to-Lead servlet.
    readonly posts: Request[] = [];

    constructor(readonly page: Page) {
        page.on('request', (request) => {
            if (/servlet\.WebToLead/.test(request.url())) this.posts.push(request);
        });
    }

    async open(queryString = ''): Promise<void> {
        assertSandboxForm();
        await this.page.goto(pathToFileURL(FORM_FILE).href + queryString);
        await expect(this.page.getByRole('button', { name: 'Submit Enquiry' })).toBeVisible();
    }

    async fill(enquiry: Enquiry): Promise<void> {
        const { page } = this;
        if (enquiry.fullName !== undefined) await page.locator('#fullName').fill(enquiry.fullName);
        if (enquiry.email !== undefined) await page.locator('#email').fill(enquiry.email);
        if (enquiry.mobile !== undefined) await page.locator('#mobile').fill(enquiry.mobile);
        if (enquiry.programme) await page.locator('#programme').selectOption({ label: enquiry.programme });
        if (enquiry.qualification) await page.locator('#qualification').selectOption({ label: enquiry.qualification });
        if (enquiry.city !== undefined) await page.locator('#city').fill(enquiry.city);
        if (enquiry.channel) await page.locator('#channel').selectOption({ label: enquiry.channel });
        if (enquiry.message !== undefined) await page.locator('#message').fill(enquiry.message);
        if (enquiry.consent !== undefined) await page.locator('#consent').setChecked(enquiry.consent);
    }

    async submit(): Promise<void> {
        await this.page.getByRole('button', { name: 'Submit Enquiry' }).click();
    }

    async expectThankYou(): Promise<void> {
        await expect(this.page.locator('#success')).toBeVisible({ timeout: 30_000 });
    }

    // The validation message under a form field, e.g. errorFor('email').
    errorFor(id: 'fullName' | 'email' | 'mobile' | 'programme' | 'consent') {
        return this.page.locator(`[data-for="${id}"]`);
    }

    // The values the form sent to Salesforce, as a name -> value map.
    sentValues(index = 0): URLSearchParams {
        return new URLSearchParams(this.posts[index]?.postData() ?? '');
    }
}

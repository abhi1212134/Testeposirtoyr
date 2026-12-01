import { spawnSync } from 'node:child_process';

// REST access for test set-up and clean-up, as the user who started the run.
// GitHub runs use the session the workflow created. Local runs read it from the Salesforce CLI.
interface Session {
    instanceUrl: string;
    token: string;
}

let cached: Session | undefined;

function session(): Session {
    if (cached) return cached;
    const instanceUrl = process.env.SF_TEST_INSTANCE_URL;
    const token = process.env.SF_TEST_ACCESS_TOKEN;
    if (instanceUrl && token) return (cached = { instanceUrl, token });

    const org = process.env.SF_TEST_ORG;
    if (!org || !/^[\w.@-]+$/.test(org)) throw new Error('No Salesforce session. Start this spec from the Playwright Runner tab.');
    const env = { ...process.env, NO_COLOR: '1' };
    delete env.FORCE_COLOR;
    const result = spawnSync(`sf org display --target-org ${org} --json`, { shell: true, env, encoding: 'utf8' });
    if (result.status !== 0) throw new Error('Could not read your Salesforce CLI login.');
    const { result: info } = JSON.parse(result.stdout.slice(result.stdout.indexOf('{')));
    return (cached = { instanceUrl: info.instanceUrl, token: info.accessToken });
}

async function call(path: string, init: RequestInit = {}): Promise<Response> {
    const { instanceUrl, token } = session();
    const response = await fetch(`${instanceUrl}/services/data/v62.0${path}`, {
        ...init,
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...init.headers }
    });
    if (!response.ok) throw new Error(`Salesforce API ${init.method ?? 'GET'} ${path.split('?')[0]} failed (${response.status}).`);
    return response;
}

export async function query<T = Record<string, unknown>>(soql: string): Promise<T[]> {
    const body = (await (await call(`/query?q=${encodeURIComponent(soql)}`)).json()) as { records: T[] };
    return body.records;
}

export async function updateRecord(sobject: string, id: string, fields: Record<string, unknown>): Promise<void> {
    await call(`/sobjects/${sobject}/${id}`, { method: 'PATCH', body: JSON.stringify(fields) });
}

export async function deleteRecord(sobject: string, id: string): Promise<void> {
    await call(`/sobjects/${sobject}/${id}`, { method: 'DELETE' });
}

export async function createRecord(sobject: string, fields: Record<string, unknown>): Promise<string> {
    const body = (await (await call(`/sobjects/${sobject}`, { method: 'POST', body: JSON.stringify(fields) })).json()) as { id: string };
    return body.id;
}

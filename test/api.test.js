const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { createApp } = require('../app');

async function withServer(run) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'bizvista-api-'));
  const stateFile = path.join(directory, 'state.json');
  const app = createApp({ stateFile });
  await app.locals.ready;
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  try {
    await run({ origin, stateFile });
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await fs.rm(directory, { recursive: true, force: true });
  }
}

async function jsonRequest(origin, route, options) {
  const response = await fetch(`${origin}${route}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    body: options?.body === undefined ? undefined : JSON.stringify(options.body),
  });
  return { response, body: await response.json() };
}

test('health endpoint responds and disallowed browser origins are rejected', async () => {
  await withServer(async ({ origin }) => {
    const { response, body } = await jsonRequest(origin, '/api/health');
    assert.equal(response.status, 200);
    assert.equal(body.data.message, 'BizVista API is working.');

    const blocked = await fetch(`${origin}/api/health`, { headers: { Origin: 'https://other.example' } });
    assert.equal(blocked.status, 403);
  });
});

test('creates validated businesses and rejects invalid profiles', async () => {
  await withServer(async ({ origin }) => {
    const invalid = await jsonRequest(origin, '/api/business', {
      method: 'POST',
      body: { companyName: 'X', founderName: 'A', industry: 'unknown', startingCapital: -1 },
    });
    assert.equal(invalid.response.status, 400);

    const created = await jsonRequest(origin, '/api/business', {
      method: 'POST',
      body: {
        companyName: 'Northstar Labs',
        founderName: 'Aarav',
        industry: 'technology',
        startingCapital: 500000,
        description: '',
      },
    });
    assert.equal(created.response.status, 201);
    assert.equal(created.body.data.business.companyName, 'Northstar Labs');
    assert.equal(created.body.data.cash, 500000);
    assert.equal(created.body.data.finance.costPerUnit, 450);
  });
});

test('persists profile, finance, and marketing edits with validation', async () => {
  await withServer(async ({ origin }) => {
    await jsonRequest(origin, '/api/business', {
      method: 'POST',
      body: {
        companyName: 'Northstar Labs',
        founderName: 'Aarav',
        industry: 'technology',
        startingCapital: 500000,
        description: '',
      },
    });

    const profile = await jsonRequest(origin, '/api/business', {
      method: 'PATCH',
      body: { companyName: 'Northstar Studio' },
    });
    const finance = await jsonRequest(origin, '/api/finance', {
      method: 'PATCH',
      body: { sellingPrice: 1800, monthlySalesVolume: 900 },
    });
    const marketing = await jsonRequest(origin, '/api/marketing', {
      method: 'PATCH',
      body: { social: 12000 },
    });
    const invalidFinance = await jsonRequest(origin, '/api/finance', {
      method: 'PATCH',
      body: { fixedExpenses: -1 },
    });

    assert.equal(profile.body.data.business.companyName, 'Northstar Studio');
    assert.equal(finance.body.data.finance.sellingPrice, 1800);
    assert.equal(finance.body.data.finance.monthlySalesVolume, 900);
    assert.equal(marketing.body.data.marketing.social, 12000);
    assert.equal(invalidFinance.response.status, 400);
  });
});

test('runs a month on the server and persists results across API restarts', async () => {
  await withServer(async ({ origin, stateFile }) => {
    await jsonRequest(origin, '/api/business', {
      method: 'POST',
      body: {
        companyName: 'Northstar Labs',
        founderName: 'Aarav',
        industry: 'technology',
        startingCapital: 500000,
        description: '',
      },
    });
    const run = await jsonRequest(origin, '/api/simulation/run', {
      method: 'POST',
      body: {
        sellingPrice: 1499,
        costPerUnit: 540,
        fixedExpenses: 85000,
        marketing: 60000,
        productionCapacity: 1500,
        qualityInvestment: 40000,
      },
    });

    assert.equal(run.response.status, 200);
    assert.equal(run.body.data.history.length, 1);
    assert.equal(run.body.data.history[0].month, 1);
    assert.equal(run.body.data.month, 2);
    assert.equal(typeof run.body.data.history[0].netProfit, 'number');

    const restartedApp = createApp({ stateFile });
    await restartedApp.locals.ready;
    assert.equal((await restartedApp.locals.store.read()).history.length, 1);
  });
});

test('reset deletes the saved state file', async () => {
  await withServer(async ({ origin, stateFile }) => {
    await jsonRequest(origin, '/api/business', {
      method: 'POST',
      body: {
        companyName: 'Northstar Labs',
        founderName: 'Aarav',
        industry: 'technology',
        startingCapital: 500000,
        description: '',
      },
    });
    const reset = await jsonRequest(origin, '/api/state', { method: 'DELETE' });
    assert.equal(reset.response.status, 200);
    assert.equal(reset.body.data.business, null);
    await assert.rejects(fs.access(stateFile), { code: 'ENOENT' });
  });
});

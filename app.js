const path = require('node:path');
const express = require('express');
const cors = require('cors');
const { createFileStore } = require('./src/store');
const {
  HttpError,
  INDUSTRIES,
  FINANCE_FIELDS,
  MARKETING_FIELDS,
  emptyState,
  validateBusinessInput,
  validateBusinessPatch,
  validateNumericPatch,
  validateSimulationInput,
  validateSavedState,
} = require('./src/state');
const { rollEvent, runSimulation, healthScore, buildSampleBusiness } = require('./src/simulation');

const MAX_JSON_BYTES = '1mb';

function responseData(res, data, status = 200) {
  return res.status(status).json({ success: true, data });
}

function createApp(options = {}) {
  const filePath = options.stateFile || path.join(__dirname, 'data', 'state.json');
  const store = options.store || createFileStore(filePath);
  const allowedOrigins = new Set(
    (options.allowedOrigins || process.env.CORS_ORIGIN || 'http://localhost:5173,http://127.0.0.1:5173')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  );
  const app = express();
  app.locals.ready = store.initialize();

  app.use(cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.has(origin)) return callback(null, true);
      const error = new HttpError(403, 'This origin is not allowed by the BizVista API.');
      return callback(error);
    },
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type'],
  }));
  app.use(express.json({ limit: MAX_JSON_BYTES }));
  app.use(async (_req, _res, next) => {
    try {
      await app.locals.ready;
      next();
    } catch (error) {
      next(error);
    }
  });

  app.get('/api/health', (_req, res) => responseData(res, { message: 'BizVista API is working.' }));
  app.get('/api/config', (_req, res) => responseData(res, { industries: INDUSTRIES }));
  app.get('/api/state', async (_req, res) => responseData(res, await store.read()));

  app.post('/api/state/import', async (req, res) => {
    const imported = validateSavedState(req.body);
    const state = await store.update(() => imported);
    responseData(res, state, 201);
  });

  app.post('/api/business', async (req, res) => {
    const business = validateBusinessInput(req.body);
    const industry = INDUSTRIES.find((item) => item.id === business.industry);
    const state = await store.update(() => ({
      ...emptyState(),
      business: { ...business, createdAt: Date.now() },
      finance: {
        sellingPrice: Math.round(industry.costProfile * 1000 * 1.6),
        costPerUnit: Math.round(industry.costProfile * 1000),
        fixedExpenses: 60000,
        marketing: 25000,
        monthlySalesVolume: Math.round(industry.baseDemand * 0.6),
      },
      marketing: { social: 10000, influencer: 5000, search: 8000, traditional: 2000 },
      cash: business.startingCapital,
      month: 1,
      healthScore: 50,
    }));
    responseData(res, state, 201);
  });

  app.patch('/api/business', async (req, res) => {
    const state = await store.update((current) => {
      const patch = validateBusinessPatch(req.body, current);
      return { ...current, business: { ...current.business, ...patch } };
    });
    responseData(res, state);
  });

  app.patch('/api/finance', async (req, res) => {
    const patch = validateNumericPatch(req.body, FINANCE_FIELDS, 'finance');
    const state = await store.update((current) => {
      if (!current?.business) throw new HttpError(409, 'Create a business before saving financial inputs.');
      return { ...current, finance: { ...current.finance, ...patch } };
    });
    responseData(res, state);
  });

  app.patch('/api/marketing', async (req, res) => {
    const patch = validateNumericPatch(req.body, MARKETING_FIELDS, 'marketing');
    const state = await store.update((current) => {
      if (!current?.business) throw new HttpError(409, 'Create a business before saving marketing budgets.');
      return { ...current, marketing: { ...current.marketing, ...patch } };
    });
    responseData(res, state);
  });

  app.post('/api/simulation/run', async (req, res) => {
    const inputs = validateSimulationInput(req.body);
    const state = await store.update((current) => {
      if (!current?.business) throw new HttpError(409, 'Create a business before running a simulation.');
      const industry = INDUSTRIES.find((item) => item.id === current.business.industry);
      const event = rollEvent(current.month);
      const entry = runSimulation(inputs, industry, current.cash, event);
      entry.month = current.month;
      const history = [...current.history, entry];
      return {
        ...current,
        history,
        cash: entry.cashAfter,
        month: current.month + 1,
        healthScore: healthScore(history, entry, entry.cashAfter),
        finance: {
          ...current.finance,
          sellingPrice: inputs.sellingPrice,
          costPerUnit: inputs.costPerUnit,
          fixedExpenses: inputs.fixedExpenses,
          marketing: inputs.marketing,
          monthlySalesVolume: entry.unitsSold,
        },
      };
    });
    responseData(res, state);
  });

  app.post('/api/sample/restore', async (_req, res) => {
    const state = await store.update(() => buildSampleBusiness());
    responseData(res, state);
  });

  app.delete('/api/state', async (_req, res) => {
    await store.clear();
    responseData(res, emptyState());
  });

  app.use((_req, _res, next) => next(new HttpError(404, 'API endpoint not found.')));
  app.use((error, _req, res, _next) => {
    const status = error.status || (error.type === 'entity.parse.failed' ? 400 : 500);
    if (status >= 500) console.error('BizVista API error:', error);
    const message = status >= 500 ? 'An unexpected server error occurred.' : error.message;
    res.status(status).json({ success: false, error: { message } });
  });

  app.locals.store = store;
  return app;
}

module.exports = { createApp };

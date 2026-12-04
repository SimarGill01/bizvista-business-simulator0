const { INDUSTRIES, MARKETING_CHANNELS } = require('./types');

const MAX_AMOUNT = 1_000_000_000_000;
const FINANCE_FIELDS = ['sellingPrice', 'costPerUnit', 'fixedExpenses', 'marketing', 'monthlySalesVolume'];
const MARKETING_FIELDS = MARKETING_CHANNELS.map((channel) => channel.id);

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validateString(value, name, { min = 1, max = 120 } = {}) {
  if (typeof value !== 'string') throw new HttpError(400, `${name} must be text.`);
  const text = value.trim();
  if (text.length < min || text.length > max) {
    throw new HttpError(400, `${name} must be between ${min} and ${max} characters.`);
  }
  return text;
}

function validateAmount(value, name, { min = 0 } = {}) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > MAX_AMOUNT) {
    throw new HttpError(400, `${name} must be a number between ${min} and ${MAX_AMOUNT}.`);
  }
  return value;
}

function emptyState() {
  return {
    business: null,
    finance: { sellingPrice: 0, costPerUnit: 0, fixedExpenses: 0, marketing: 0, monthlySalesVolume: 0 },
    marketing: { social: 0, influencer: 0, search: 0, traditional: 0 },
    history: [],
    cash: 0,
    month: 1,
    healthScore: 0,
    seeded: false,
  };
}

function validateBusinessInput(body) {
  if (!isRecord(body)) throw new HttpError(400, 'A business object is required.');
  const industry = INDUSTRIES.find((item) => item.id === body.industry);
  if (!industry) throw new HttpError(400, 'Choose a supported industry.');
  return {
    companyName: validateString(body.companyName, 'Company name', { min: 2, max: 100 }),
    founderName: validateString(body.founderName, 'Founder name', { min: 1, max: 100 }),
    industry: industry.id,
    startingCapital: validateAmount(body.startingCapital, 'Starting capital', { min: 1 }),
    description: body.description === undefined ? '' : validateString(body.description, 'Description', { min: 0, max: 300 }),
  };
}

function validateBusinessPatch(body, current) {
  if (!isRecord(body) || !current?.business) throw new HttpError(409, 'Create a business before editing its profile.');
  const allowed = ['companyName', 'founderName', 'industry', 'description'];
  if (Object.keys(body).length === 0 || Object.keys(body).some((key) => !allowed.includes(key))) {
    throw new HttpError(400, 'Provide one or more valid business profile fields.');
  }
  const patch = {};
  if ('companyName' in body) patch.companyName = validateString(body.companyName, 'Company name', { min: 2, max: 100 });
  if ('founderName' in body) patch.founderName = validateString(body.founderName, 'Founder name', { min: 1, max: 100 });
  if ('industry' in body) {
    if (!INDUSTRIES.some((item) => item.id === body.industry)) throw new HttpError(400, 'Choose a supported industry.');
    patch.industry = body.industry;
  }
  if ('description' in body) patch.description = validateString(body.description, 'Description', { min: 0, max: 300 });
  return patch;
}

function validateNumericPatch(body, fields, label) {
  if (!isRecord(body) || Object.keys(body).length === 0 || Object.keys(body).some((key) => !fields.includes(key))) {
    throw new HttpError(400, `Provide one or more valid ${label} fields.`);
  }
  return Object.fromEntries(Object.entries(body).map(([key, value]) => [key, validateAmount(value, key)]));
}

function validateSimulationInput(body) {
  const fields = ['sellingPrice', 'costPerUnit', 'fixedExpenses', 'marketing', 'productionCapacity', 'qualityInvestment'];
  if (!isRecord(body) || fields.some((field) => !(field in body))) {
    throw new HttpError(400, 'All simulation inputs are required.');
  }
  return Object.fromEntries(fields.map((field) => [field, validateAmount(body[field], field)]));
}

function validateSavedState(value) {
  if (!isRecord(value) || !isRecord(value.finance) || !isRecord(value.marketing) || !Array.isArray(value.history)) {
    throw new HttpError(400, 'Saved state has an invalid structure.');
  }
  if (value.business !== null) {
    const business = validateBusinessInput(value.business);
    if (typeof value.business.createdAt !== 'number' || !Number.isFinite(value.business.createdAt)) {
      throw new HttpError(400, 'Saved business creation date is invalid.');
    }
    business.createdAt = value.business.createdAt;
  }
  for (const field of FINANCE_FIELDS) validateAmount(value.finance[field], `finance.${field}`);
  for (const field of MARKETING_FIELDS) validateAmount(value.marketing[field], `marketing.${field}`);
  if (typeof value.cash !== 'number' || !Number.isFinite(value.cash) || Math.abs(value.cash) > MAX_AMOUNT) {
    throw new HttpError(400, `Saved cash must be a number between -${MAX_AMOUNT} and ${MAX_AMOUNT}.`);
  }
  if (!Number.isInteger(value.month) || value.month < 1) throw new HttpError(400, 'Saved month must be a positive integer.');
  if (typeof value.healthScore !== 'number' || !Number.isFinite(value.healthScore) || value.healthScore < 0 || value.healthScore > 100) {
    throw new HttpError(400, 'Saved health score must be between 0 and 100.');
  }
  for (const entry of value.history) {
    if (!isRecord(entry) || !Number.isInteger(entry.month) || entry.month < 1) {
      throw new HttpError(400, 'Saved history contains an invalid month.');
    }
    for (const field of ['revenue', 'expenses', 'netProfit', 'grossProfit', 'unitsSold', 'demand', 'cashAfter', 'profitMargin']) {
      if (typeof entry[field] !== 'number' || !Number.isFinite(entry[field])) {
        throw new HttpError(400, `Saved history contains an invalid ${field}.`);
      }
    }
  }
  return JSON.parse(JSON.stringify(value));
}

module.exports = {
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
};

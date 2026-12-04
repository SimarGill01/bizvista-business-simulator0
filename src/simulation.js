const { INDUSTRIES, BUSINESS_EVENT_TYPES } = require('./types');

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function rollEvent(month) {
  const seed = (month * 1103515245 + 12345) & 0x7fffffff;
  if ((seed % 1000) / 10 < 55) return null;
  return BUSINESS_EVENT_TYPES[seed % BUSINESS_EVENT_TYPES.length];
}

function estimateDemand(input, industry, event) {
  const cost = Number(input.costPerUnit) || 1;
  const ratio = (Number(input.sellingPrice) || 0) / (cost * 2.2);
  const priceFactor = clamp(1.4 - 0.55 * clamp(ratio, 0, 2), 0.3, 1.6);
  const qualityFactor = clamp(0.7 + 0.000006 * (Number(input.qualityInvestment) || 0), 0.7, 1.6);
  const marketing = Number(input.marketing) || 0;
  const marketingFactor = marketing <= 0 ? 0.85 : clamp(1 + Math.sqrt(marketing / 4000), 1, 1.6);
  let demand = industry.baseDemand * priceFactor * qualityFactor * marketingFactor;

  if (event?.id === 'competitor_price_cut') demand *= 0.82;
  else if (event?.id === 'demand_surge') demand *= 1.28;
  else if (event?.id === 'marketing_success') demand *= 1.18;
  else if (event?.id === 'supply_disruption') demand *= 0.9;
  else if (event?.id === 'economic_boom') demand *= 1.12;

  return Math.max(0, Math.round(demand));
}

function runSimulation(input, industry, previousCash, event) {
  const sellingPrice = Number(input.sellingPrice) || 0;
  const costPerUnit = Number(input.costPerUnit) || 0;
  const marketing = Number(input.marketing) || 0;
  const demand = estimateDemand(input, industry, event);
  const unitsSold = Math.min(demand, Number(input.productionCapacity) || 0);
  const lostSales = Math.max(0, demand - unitsSold);
  const revenue = sellingPrice * unitsSold;
  const variableCost = costPerUnit * unitsSold * (event?.id === 'supply_disruption' ? 1.12 : 1);
  const fixedExpenses = (Number(input.fixedExpenses) || 0) * (event?.id === 'cost_increase' ? 1.18 : 1);
  const grossProfit = revenue - variableCost;
  const netProfit = grossProfit - fixedExpenses - marketing;

  return {
    month: null,
    revenue: Math.round(revenue),
    expenses: Math.round(variableCost + fixedExpenses + marketing),
    variableCost: Math.round(variableCost),
    fixedExpenses: Math.round(fixedExpenses),
    marketing: Math.round(marketing),
    netProfit: Math.round(netProfit),
    grossProfit: Math.round(grossProfit),
    unitsSold,
    demand,
    lostSales,
    cashAfter: Math.round(previousCash + netProfit),
    profitMargin: Number((revenue > 0 ? (netProfit / revenue) * 100 : 0).toFixed(2)),
    event: event ? { id: event.id, label: event.label } : null,
  };
}

function healthScore(history, latest, cash) {
  if (!latest) return 50;
  const cashPart = clamp(cash / 500000, 0, 1) * 30;
  const marginPart = clamp((latest.profitMargin + 10) / 30, 0, 1) * 35;
  const profitPart = latest.netProfit > 0 ? 25 : latest.netProfit === 0 ? 12 : 0;
  const recent = history.slice(-3);
  const growthPart = recent.length >= 2
    ? clamp(
      ((recent[recent.length - 1].netProfit - recent[0].netProfit) /
        Math.max(1, Math.abs(recent[0].netProfit))) * 100,
      0,
      1,
    ) * 10
    : 0;
  return clamp(Math.round(cashPart + marginPart + profitPart + growthPart), 2, 99);
}

function buildSampleBusiness() {
  const industry = INDUSTRIES.find((item) => item.id === 'technology');
  const business = {
    companyName: 'NovaTech Solutions',
    founderName: 'Aarav Mehta',
    industry: industry.id,
    startingCapital: 1000000,
    description: 'NovaTech Solutions builds affordable productivity software for small Indian businesses — invoicing, inventory and lightweight analytics in one clean suite.',
    createdAt: Date.now(),
  };
  const finance = {
    sellingPrice: 1499,
    costPerUnit: 540,
    fixedExpenses: 85000,
    marketing: 60000,
    monthlySalesVolume: 1180,
  };
  const inputs = {
    sellingPrice: finance.sellingPrice,
    costPerUnit: finance.costPerUnit,
    fixedExpenses: finance.fixedExpenses,
    marketing: finance.marketing,
    productionCapacity: 1500,
    qualityInvestment: 40000,
  };
  const history = [];
  let cash = business.startingCapital;

  for (let month = 1; month <= 8; month += 1) {
    const result = runSimulation({
      ...inputs,
      productionCapacity: 1200 + month * 60,
      marketing: inputs.marketing + (month > 4 ? 15000 : 0),
      qualityInvestment: inputs.qualityInvestment + month * 3000,
    }, industry, cash, rollEvent(month));
    result.month = month;
    cash = result.cashAfter;
    history.push(result);
  }

  const marketing = { social: 25000, influencer: 15000, search: 12000, traditional: 8000 };
  return {
    business,
    finance,
    marketing,
    history,
    cash,
    month: history.length + 1,
    healthScore: healthScore(history, history[history.length - 1], cash),
    seeded: true,
  };
}

module.exports = { INDUSTRIES, rollEvent, runSimulation, healthScore, buildSampleBusiness };

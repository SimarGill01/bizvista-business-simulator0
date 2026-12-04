const INDUSTRIES = [
  { id: 'technology', label: 'Technology', baseDemand: 980, competition: 1.05, costProfile: 0.45 },
  { id: 'fashion', label: 'Fashion', baseDemand: 820, competition: 1.15, costProfile: 0.5 },
  { id: 'food', label: 'Food & Beverage', baseDemand: 1120, competition: 1, costProfile: 0.55 },
  { id: 'retail', label: 'Retail', baseDemand: 900, competition: 1.1, costProfile: 0.6 },
  { id: 'education', label: 'Education', baseDemand: 700, competition: 0.95, costProfile: 0.35 },
  { id: 'healthcare', label: 'Healthcare', baseDemand: 760, competition: 1, costProfile: 0.4 },
];

const MARKETING_CHANNELS = [
  { id: 'social', reachPerRupee: 0.18, conversionRate: 0.022 },
  { id: 'influencer', reachPerRupee: 0.12, conversionRate: 0.038 },
  { id: 'search', reachPerRupee: 0.09, conversionRate: 0.05 },
  { id: 'traditional', reachPerRupee: 0.07, conversionRate: 0.012 },
];

const BUSINESS_EVENT_TYPES = [
  { id: 'competitor_price_cut', label: 'Competitor price reduction' },
  { id: 'demand_surge', label: 'Increased market demand' },
  { id: 'cost_increase', label: 'Higher operating costs' },
  { id: 'marketing_success', label: 'Successful marketing campaign' },
  { id: 'supply_disruption', label: 'Supply chain disruption' },
  { id: 'economic_boom', label: 'Economic boom' },
];

module.exports = { INDUSTRIES, MARKETING_CHANNELS, BUSINESS_EVENT_TYPES };

const API_BASE = import.meta.env.VITE_API_URL || '/api';

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });
  } catch {
    throw new Error('Cannot reach the BizVista API. Start the backend and try again.');
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error('The BizVista API returned an invalid response.');
  }

  if (!response.ok || payload.success !== true) {
    throw new Error(payload.error?.message || `BizVista API request failed (${response.status}).`);
  }
  return payload.data;
}

const json = (method, body) => ({ method, body: JSON.stringify(body) });

export const getState = () => request('/state');
export const importState = (state) => request('/state/import', json('POST', state));
export const createBusiness = (business) => request('/business', json('POST', business));
export const updateBusiness = (patch) => request('/business', json('PATCH', patch));
export const updateFinance = (patch) => request('/finance', json('PATCH', patch));
export const updateMarketing = (patch) => request('/marketing', json('PATCH', patch));
export const runSimulation = (inputs) => request('/simulation/run', json('POST', inputs));
export const restoreSample = () => request('/sample/restore', { method: 'POST' });
export const resetState = () => request('/state', { method: 'DELETE' });

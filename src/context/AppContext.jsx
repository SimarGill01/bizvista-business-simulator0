import { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { loadState, saveState, clearState } from '@/utils/storage';
import { emptyState } from '@/utils/sampleData';
import * as api from '@/utils/api';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const cachedState = useRef(loadState());
  const [state, setState] = useState(() => cachedState.current || emptyState());
  const [route, setRoute] = useState(() => (cachedState.current?.business ? 'dashboard' : 'landing'));
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const mutationQueue = useRef(Promise.resolve());

  const notify = useCallback((message, tone = 'info') => {
    setToast({ message, tone, id: Date.now() });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3600);
  }, []);

  useEffect(() => {
    let active = true;
    const hydrate = async () => {
      try {
        let serverState = await api.getState();
        if (!serverState && cachedState.current?.business) {
          serverState = await api.importState(cachedState.current);
        }
        if (!active) return;
        if (serverState) {
          setState(serverState);
          setRoute(serverState.business ? 'dashboard' : 'landing');
          saveState(serverState);
        } else {
          setState(emptyState());
          setRoute('landing');
          clearState();
        }
      } catch (error) {
        if (active) {
          notify(`Backend is unavailable. Showing saved browser data; changes will not be saved until it reconnects. ${error.message}`, 'warning');
        }
      } finally {
        if (active) setReady(true);
      }
    };
    hydrate();
    return () => { active = false; };
  }, [notify]);

  const navigate = useCallback((r) => {
    setRoute(r);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const persist = useCallback((operation, clearCache = false) => {
    const pending = mutationQueue.current.then(async () => {
      const nextState = await operation();
      if (clearCache) clearState();
      else saveState(nextState);
      setState(nextState);
      return nextState;
    });
    mutationQueue.current = pending.catch(() => {});
    return pending.catch((error) => {
      notify(error.message, 'error');
      return null;
    });
  }, [notify]);

  const createBusiness = useCallback(async (data) => {
    const nextState = await persist(() => api.createBusiness(data));
    if (nextState) setRoute('dashboard');
    return nextState;
  }, [persist]);

  const updateBusiness = useCallback((patch) => persist(() => api.updateBusiness(patch)), [persist]);
  const updateFinance = useCallback((patch) => persist(() => api.updateFinance(patch)), [persist]);
  const updateMarketing = useCallback((patch) => persist(() => api.updateMarketing(patch)), [persist]);
  const runMonth = useCallback((inputs) => persist(() => api.runSimulation(inputs)), [persist]);

  const resetSimulation = useCallback(async () => {
    const nextState = await persist(api.resetState, true);
    if (nextState) setRoute('landing');
    return nextState;
  }, [persist]);

  const restoreSample = useCallback(async () => {
    const nextState = await persist(api.restoreSample);
    if (nextState) setRoute('dashboard');
    return nextState;
  }, [persist]);

  const value = useMemo(
    () => ({
      state,
      route,
      ready,
      navigate,
      notify,
      createBusiness,
      updateBusiness,
      updateFinance,
      updateMarketing,
      runMonth,
      resetSimulation,
      restoreSample,
      hasBusiness: Boolean(state.business),
    }),
    [state, route, ready, navigate, notify, createBusiness, updateBusiness, updateFinance, updateMarketing, runMonth, resetSimulation, restoreSample]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}

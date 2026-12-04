import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { checkHealth, getWorkspaceData, performRemediationAction } from '../services/api';

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [incidents, setIncidents] = useState([]);
  const [services, setServices] = useState([]);
  const [activity, setActivity] = useState([]);
  const [findings, setFindings] = useState([]);
  const [evidence, setEvidence] = useState([]);
  const [remediation, setRemediation] = useState(null);
  const [timeline, setTimeline] = useState([]);
  const [selectedIncidentId, setSelectedIncidentId] = useState(null);
  const [selectedEvidence, setSelectedEvidence] = useState(null);
  const [backendStatus, setBackendStatus] = useState({ status: 'checking', mode: 'unknown' });
  const [isLoading, setIsLoading] = useState(true);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  const refreshBackendStatus = useCallback(async () => {
    const status = await checkHealth();
    setBackendStatus(status);
    return status;
  }, []);

  const refreshWorkspace = useCallback(async (silent) => {
    if (silent !== true) setIsLoading(true);
    const status = await refreshBackendStatus();
    if (status.status === 'ok') {
      try {
        const data = await getWorkspaceData();
        const nextIncidents = data?.incidents || [];
        setIncidents(nextIncidents);
        setServices(data?.services || []);
        setActivity(data?.activity || []);
        setFindings(data?.findings || []);
        setEvidence(data?.evidence || []);
        setRemediation(data?.remediation || null);
        setTimeline(data?.timeline || []);
        setSelectedIncidentId((current) => nextIncidents.some((item) => item.id === current) ? current : nextIncidents[0]?.id || null);
      } catch (error) {
        setBackendStatus({ status: 'error', mode: 'live', message: error.message });
      }
    }
    setLastSyncedAt(new Date());
    setIsLoading(false);
  }, [refreshBackendStatus]);

  useEffect(() => {
    refreshWorkspace();
  }, [refreshWorkspace]);

  const selectedIncident = incidents.find((i) => i.id === selectedIncidentId) || null;

  const runRemediationAction = async (action) => {
    if (!selectedIncidentId) return;
    try {
      const result = await performRemediationAction(selectedIncidentId, action);
      if (result?.remediation) setRemediation(result.remediation);
      if (result?.activity) setActivity((items) => [result.activity, ...items]);
    } catch (error) {
      setBackendStatus((status) => ({ ...status, message: error.message }));
    }
  };

  const value = {
    // Incident domain
    incidents,
    setIncidents,
    services,
    activity,
    findings,
    evidence,
    remediation,
    setRemediation,
    timeline,
    selectedIncidentId,
    setSelectedIncidentId,
    selectedIncident,
    selectedEvidence,
    setSelectedEvidence,
    approveRemediation: () => runRemediationAction('approve'),
    rollbackRemediation: () => runRemediationAction('rollback'),
    rejectRemediation: () => runRemediationAction('reject'),

    // Shared
    backendStatus,
    refreshBackendStatus,
    refreshWorkspace,
    isLoading,
    lastSyncedAt,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}

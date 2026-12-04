import { useState } from 'react';
import { Info, Server, RefreshCw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getApiBaseUrl } from '../services/api';
import Button from '../components/common/Button';

export default function Settings() {
  const { backendStatus, refreshWorkspace } = useApp();
  const [checking, setChecking] = useState(false);

  const handleRefresh = async () => {
    setChecking(true);
    await refreshWorkspace();
    setChecking(false);
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        <div className="cinematic-page-head">
          <h2 className="text-lg font-semibold text-text-primary">Settings</h2>
          <p className="text-sm text-text-muted mt-0.5">
            Profile and connection preferences
          </p>
        </div>

        <section className="rounded-lg border border-border bg-surface-1 overflow-hidden">
          <div className="flex items-center gap-2.5 px-4 py-2.5 border-b border-border">
            <Server className="w-3.5 h-3.5 text-text-muted" />
            <h3 className="text-sm font-medium text-text-primary">Backend Connection</h3>
          </div>
          <div className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-text-primary">Status</p>
                <p className="text-xs text-text-muted mt-0.5">
                  {backendStatus.status === 'ok'
                    ? 'Connected to backend'
                    : backendStatus.message || 'Unavailable'}
                </p>
              </div>
              <div
                className={`w-2 h-2 rounded-full ${
                  backendStatus.status === 'ok' ? 'bg-accent' : 'bg-danger'
                }`}
              />
            </div>
            <div>
              <p className="text-xs text-text-muted mb-1">API Base URL</p>
              <code className="text-xs text-text-secondary bg-surface-2 px-2 py-1 rounded border border-border">
                {getApiBaseUrl()}
              </code>
            </div>
            <Button
              variant="secondary"
              size="sm"
              icon={RefreshCw}
              onClick={handleRefresh}
              loading={checking}
            >
              Refresh connection & data
            </Button>
          </div>
        </section>

        <section className="rounded-lg border border-border bg-surface-1 overflow-hidden">
          <div className="flex items-center gap-2.5 px-4 py-2.5 border-b border-border">
            <Info className="w-3.5 h-3.5 text-text-muted" />
            <h3 className="text-sm font-medium text-text-primary">Application</h3>
          </div>
          <div className="p-4 space-y-2.5 text-sm">
            <div className="flex justify-between">
              <span className="text-text-muted">Product</span>
              <span className="text-text-primary">NEXORA</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-muted">Focus</span>
              <span className="text-text-primary">Incident Intelligence</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-muted">Version</span>
              <span className="text-text-primary">1.1.0</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

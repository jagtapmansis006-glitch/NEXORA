import { Link } from 'react-router-dom';
import { AlertTriangle, Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import StatusBadge from '../components/common/StatusBadge';
import Button from '../components/common/Button';
import EmptyState from '../components/common/EmptyState';

function formatRelative(iso) {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export default function Incidents() {
  const { incidents, setSelectedIncidentId } = useApp();

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        <div className="cinematic-page-head cinematic-page-head-wide flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-text-primary">Incidents</h2>
            <p className="text-sm text-text-muted mt-0.5">
              All declared incidents across services
            </p>
          </div>
          <Link className="incidents-hero-action" to="/workspace">
            <Button variant="primary" size="sm" icon={Search}>
              Investigate
            </Button>
          </Link>
        </div>

        <div className="rounded-lg border border-border bg-surface-1 overflow-hidden">
          {incidents.length === 0 ? (
            <EmptyState
              icon={AlertTriangle}
              title="No incidents"
              description="Declared incidents will appear in this list."
            />
          ) : (
            <ul className="divide-y divide-border">
              {incidents.map((inc) => (
                <li key={inc.id}>
                  <Link
                    to="/workspace"
                    onClick={() => setSelectedIncidentId(inc.id)}
                    className="flex items-start gap-3 px-4 py-3.5 hover:bg-surface-2/50 transition-colors group"
                  >
                    <div
                      className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${
                        inc.severity === 'critical'
                          ? 'bg-danger'
                          : inc.severity === 'high'
                          ? 'bg-orange'
                          : inc.severity === 'medium'
                          ? 'bg-warning'
                          : 'bg-info'
                      }`}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium text-text-primary group-hover:text-accent">
                          {inc.title}
                        </span>
                        <StatusBadge severity={inc.severity} size="xs" />
                        <StatusBadge status={inc.status} size="xs" />
                      </div>
                      <p className="text-xs text-text-muted mt-1">
                        {inc.id} · {inc.service} · {inc.affectedServices.length} services ·{' '}
                        {formatRelative(inc.startedAt)}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

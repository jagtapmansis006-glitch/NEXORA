import { Shield, CheckCircle2, XCircle, Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import EmptyState from '../components/common/EmptyState';

export default function Audit() {
  const { activity } = useApp();

  const auditEvents = [
    ...activity.map((a) => ({
      id: a.id,
      action: a.title,
      actor: a.actor || (a.type === 'ai' || a.type === 'investigation' ? 'NEXORA AI' : 'System'),
      actorId: a.actorId,
      detail: a.detail || a.incidentId,
      timestamp: a.timestamp,
      type: a.type,
    })),
  ].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        <div className="cinematic-page-head">
          <h2 className="text-lg font-semibold text-text-primary">Audit Trail</h2>
          <p className="text-sm text-text-muted mt-0.5">
            Approvals, rejections and key investigation actions
          </p>
        </div>

        <div className="rounded-lg border border-border bg-surface-1 overflow-hidden">
          {auditEvents.length === 0 ? (
            <EmptyState
              icon={Shield}
              title="No audit events yet"
              description="Approvals and significant actions will be recorded here."
            />
          ) : (
            <ul className="divide-y divide-border">
              {auditEvents.map((ev) => (
                <li key={ev.id} className="flex items-start gap-3 px-4 py-3.5">
                  <div className="mt-0.5">
                    {ev.type === 'approve' ? (
                      <CheckCircle2 className="w-4 h-4 text-accent" />
                    ) : ev.type === 'reject' ? (
                      <XCircle className="w-4 h-4 text-danger" />
                    ) : (
                      <Search className="w-4 h-4 text-text-muted" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-text-primary">{ev.action}</p>
                    <p className="text-xs text-text-muted mt-0.5">
                      {ev.actor}{ev.actorId ? ` (${ev.actorId})` : ''} · {ev.detail}
                    </p>
                    <p className="text-[11px] text-text-muted mt-1">
                      {new Date(ev.timestamp).toLocaleString()}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

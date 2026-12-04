import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, ArrowRight, FileDown, Copy, X, Check } from 'lucide-react';
import { useApp } from '../context/AppContext';
import StatusBadge from '../components/common/StatusBadge';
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

function buildPostMortem(incident, activity, findings) {
  const events = activity.filter((item) => item.incidentId === incident.id).sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
  const approvals = events.filter((item) => item.type === 'approval');
  const incidentFindings = findings.filter((item) => item.incidentId === incident.id);
  const timeline = [
    `- ${new Date(incident.startedAt).toLocaleString()}: Incident opened · ${incident.severity} · ${incident.service}`,
    ...events.map((item) => `- ${new Date(item.timestamp).toLocaleString()}: ${item.title}${item.actor ? ` — ${item.actor}` : ''}`),
    `- ${new Date(incident.lastUpdated).toLocaleString()}: Final status · ${incident.status}`,
  ];
  return [
    `# Post-mortem: ${incident.title}`,
    '',
    `- **Incident:** ${incident.id}`,
    `- **Severity:** ${incident.severity}`,
    `- **Status:** ${incident.status}`,
    `- **Primary service:** ${incident.service}`,
    `- **Affected services:** ${incident.affectedServices.join(', ')}`,
    '',
    '## Summary', incident.description, '',
    '## Timeline', ...timeline, '',
    '## Approved actions',
    ...(approvals.length ? approvals.map((item) => `- ${item.title} · ${new Date(item.timestamp).toLocaleString()} · operator ${item.actorId || 'not recorded'}`) : ['- No approved actions recorded for this incident.']),
    '',
    '## AI findings',
    ...(incidentFindings.length ? incidentFindings.map((item) => `- **${item.title}** (${Math.round(item.confidence * 100)}% confidence): ${item.summary}`) : ['- No AI findings recorded for this incident.']),
    '',
    '_Generated from the incident record. Verify details before sharing externally._',
  ].join('\n');
}

export default function ChatHistory() {
  const { incidents, setSelectedIncidentId, activity, findings } = useApp();
  const [postMortem, setPostMortem] = useState(null);
  const [copied, setCopied] = useState(false);
  const resolved = incidents.filter((i) => i.status === 'resolved' || i.status === 'mitigated');

  const copyReport = async () => {
    try {
      await navigator.clipboard.writeText(postMortem);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        <div className="cinematic-page-head">
          <h2 className="text-lg font-semibold text-text-primary">Incident Memory</h2>
          <p className="text-sm text-text-muted mt-0.5">
            Past investigations and resolved incidents
          </p>
        </div>

        {resolved.length === 0 ? (
          <EmptyState icon={BookOpen} title="No past incidents" description="Resolved investigations will be stored here for institutional memory." />
        ) : (
          <ul className="rounded-lg border border-border bg-surface-1 divide-y divide-border overflow-hidden">
            {resolved.map((inc) => (
              <li key={inc.id} className="postmortem-list-row">
                <Link to="/workspace" onClick={() => setSelectedIncidentId(inc.id)} className="postmortem-incident-link group">
                  <div className="w-8 h-8 rounded-md bg-surface-2 border border-border flex items-center justify-center shrink-0 mt-0.5">
                    <BookOpen className="w-3.5 h-3.5 text-text-muted" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-medium text-text-primary group-hover:text-accent transition-colors">{inc.title}</p>
                      <StatusBadge severity={inc.severity} size="xs" />
                      <StatusBadge status={inc.status} size="xs" />
                    </div>
                    <p className="text-xs text-text-muted mt-1">{inc.id} · {inc.service} · {formatRelative(inc.lastUpdated)}</p>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-text-muted group-hover:text-accent shrink-0 mt-1" />
                </Link>
                {inc.status === 'resolved' && (
                  <button type="button" className="postmortem-export-button" onClick={() => { setPostMortem(buildPostMortem(inc, activity, findings)); setCopied(false); }}>
                    <FileDown className="w-3.5 h-3.5" /> Export post-mortem
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      {postMortem && (
        <div className="postmortem-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setPostMortem(null); }}>
          <section className="postmortem-dialog" role="dialog" aria-modal="true" aria-labelledby="postmortem-title">
            <div className="postmortem-dialog-header">
              <div><span>INCIDENT RECORD / MARKDOWN</span><h2 id="postmortem-title">Post-mortem export</h2></div>
              <button type="button" aria-label="Close post-mortem" onClick={() => setPostMortem(null)}><X size={17} /></button>
            </div>
            <textarea aria-label="Post-mortem Markdown" readOnly value={postMortem} onFocus={(event) => event.target.select()} />
            <div className="postmortem-dialog-actions">
              <span>Timeline · actions · AI findings</span>
              <button type="button" onClick={copyReport}>{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? 'Copied' : 'Copy Markdown'}</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

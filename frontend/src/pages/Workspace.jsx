import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  AlertTriangle,
  Server,
  Clock,
  ChevronRight,
  FileText,
  X,
  CheckCircle2,
  XCircle,
  Shield,
  Activity,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Loader2,
  Zap,
  BookOpen,
  RotateCcw,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import Button from '../components/common/Button';
import StatusBadge from '../components/common/StatusBadge';
import AgentConsole from '../components/AgentConsole';
import IncidentReplay from '../components/IncidentReplay';
import CursorReactiveCard from '../components/CursorReactiveCard';

function buildInvestigationContext({ timeline = [], findings = [], evidence = [] }) {
  const timelineLines = timeline.slice(0, 12).map((item) => `- ${item.time || 'time unknown'}: ${item.event}`);
  const findingLines = findings.slice(0, 8).map((item) => `- ${item.title}: ${item.summary}${item.factors?.length ? ` Factors: ${item.factors.join('; ')}` : ''}`);
  const evidenceLines = evidence.slice(0, 8).map((item) => `- ${item.source} (${item.service}, ${item.severity}): ${String(item.excerpt || '').slice(0, 500)}`);
  return [
    timelineLines.length ? `Incident timeline:\n${timelineLines.join('\n')}` : '',
    findingLines.length ? `Existing findings:\n${findingLines.join('\n')}` : '',
    evidenceLines.length ? `Linked evidence excerpts:\n${evidenceLines.join('\n')}` : '',
  ].filter(Boolean).join('\n\n');
}

function EvidenceInspector({ evidence, onClose }) {
  if (!evidence) return null;
  return (
    <div className="h-full flex flex-col bg-surface-1 border-l border-border">
      <div className="h-11 flex items-center justify-between px-3 border-b border-border shrink-0">
        <span className="text-xs font-medium text-text-primary">Evidence Trail</span>
        <button
          onClick={onClose}
          className="p-1 rounded text-text-muted hover:text-text-primary hover:bg-surface-2"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        <div>
          <p className="text-[10px] font-medium text-text-muted uppercase tracking-wider mb-1">
            Source
          </p>
          <p className="text-sm font-medium text-text-primary break-all">{evidence.source}</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-[10px] font-medium text-text-muted uppercase tracking-wider mb-1">
              Service
            </p>
            <p className="text-sm text-text-primary">{evidence.service}</p>
          </div>
          <div>
            <p className="text-[10px] font-medium text-text-muted uppercase tracking-wider mb-1">
              Severity
            </p>
            <StatusBadge severity={evidence.severity} size="xs" />
          </div>
        </div>
        <div>
          <p className="text-[10px] font-medium text-text-muted uppercase tracking-wider mb-1">
            Timestamp
          </p>
          <p className="text-sm text-text-primary font-mono">
            {new Date(evidence.timestamp).toLocaleString()}
          </p>
        </div>
        <div>
          <p className="text-[10px] font-medium text-text-muted uppercase tracking-wider mb-2">
            Supporting Excerpt
          </p>
          <blockquote className="border-l-2 border-accent pl-3 py-1.5 bg-surface-2/50 rounded-r">
            <p className="text-xs text-text-secondary font-mono leading-relaxed">
              {evidence.excerpt}
            </p>
          </blockquote>
        </div>
        <div>
          <p className="text-[10px] font-medium text-text-muted uppercase tracking-wider mb-2">
            Context
          </p>
          <div className="rounded-md border border-border bg-surface-2 p-3 text-xs text-text-muted">
            Linked to AI finding. Use this excerpt to verify the root-cause hypothesis.
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Workspace() {
  const location = useLocation();
  const {
    selectedIncident,
    incidents,
    services,
    setSelectedIncidentId,
    findings,
    evidence,
    remediation,
    timeline,
    selectedEvidence,
    setSelectedEvidence,
    approveRemediation,
    rollbackRemediation,
    rejectRemediation,
    backendStatus,
  } = useApp();

  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [activeInvestigationTab, setActiveInvestigationTab] = useState('findings');

  useEffect(() => {
    if (location.state?.evidenceId) {
      const linkedEvidence = evidence.find((item) => item.id === location.state.evidenceId);
      if (linkedEvidence) {
        setSelectedEvidence(location.state.evidenceExcerpt
          ? { ...linkedEvidence, excerpt: location.state.evidenceExcerpt }
          : linkedEvidence);
        setRightOpen(true);
      }
    }
    if (location.state?.prompt || location.state?.evidenceId) window.history.replaceState({}, document.title);
  }, [location.key, evidence, setSelectedEvidence]);
  const incident = selectedIncident || incidents[0];

  if (!incident) {
    return (
      <div className="workspace-no-incident">
        <div className="workspace-no-incident-card">
          <Server size={18} />
          <p className="workspace-no-incident-kicker">INVESTIGATION</p>
          <h2>No incident data</h2>
          <p>{backendStatus.status === 'ok' ? 'The connected backend returned no incidents.' : backendStatus.message || 'Connect the incident API to open an investigation.'}</p>
          <Link to="/settings">Check backend connection <ChevronRight size={14} /></Link>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex overflow-hidden">
      {/* LEFT: Incident details */}
      <div
        className={`
          incident-details-panel shrink-0 border-r border-border bg-surface-1 flex flex-col transition-all duration-200
          ${leftOpen ? 'w-64' : 'w-0 overflow-hidden'}
          hidden md:flex
        `}
      >
        <div className="h-11 flex items-center justify-between px-3 border-b border-border shrink-0">
          <span className="text-xs font-medium text-text-primary">Incident</span>
          <button
            onClick={() => setLeftOpen(false)}
            className="p-1 rounded text-text-muted hover:text-text-primary hover:bg-surface-2"
          >
            <PanelLeftClose className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-4">
          {/* Selector */}
          <div>
            <label className="text-[10px] font-medium text-text-muted uppercase tracking-wider">
              Active Incident
            </label>
            <select
              value={incident.id}
              onChange={(e) => setSelectedIncidentId(e.target.value)}
              className="mt-1 w-full bg-surface-2 border border-border rounded-md text-xs text-text-primary px-2 py-1.5 focus:outline-none focus:border-accent/40"
            >
              {incidents.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.id} · {i.severity}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center gap-2 mb-1">
              <StatusBadge severity={incident.severity} size="xs" />
              <StatusBadge status={incident.status} size="xs" />
            </div>
            <h3 className="incident-detail-title text-sm font-medium text-text-primary leading-snug">
              {incident.title}
            </h3>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-start gap-2">
              <Server className="w-3.5 h-3.5 text-text-muted mt-0.5 shrink-0" />
              <div>
                <p className="text-text-muted">Primary service</p>
                <p className="text-text-primary font-medium">{incident.service}</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-3.5 h-3.5 text-text-muted mt-0.5 shrink-0" />
              <div>
                <p className="text-text-muted">Affected</p>
                <p className="text-text-primary">
                  {incident.affectedServices.join(', ')}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Clock className="w-3.5 h-3.5 text-text-muted mt-0.5 shrink-0" />
              <div>
                <p className="text-text-muted">Started</p>
                <p className="text-text-primary">
                  {new Date(incident.startedAt).toLocaleString()}
                </p>
              </div>
            </div>
          </div>

          <div>
            <p className="text-[10px] font-medium text-text-muted uppercase tracking-wider mb-1">
              Description
            </p>
            <p className="text-xs text-text-secondary leading-relaxed">
              {incident.description}
            </p>
          </div>

          <div>
            <p className="text-[10px] font-medium text-text-muted uppercase tracking-wider mb-2">
              Investigation Stage
            </p>
            <div className="flex items-center gap-1.5">
              {['detected', 'investigating', 'root_cause', 'remediation', 'closed'].map(
                (stage, idx) => {
                  const stages = ['detected', 'investigating', 'root_cause', 'remediation', 'closed'];
                  const currentIdx = stages.indexOf(incident.investigationStage);
                  const active = idx <= currentIdx;
                  return (
                    <div
                      key={stage}
                      className={`h-1 flex-1 rounded-full ${
                        active ? 'bg-accent' : 'bg-surface-3'
                      }`}
                      title={stage}
                    />
                  );
                }
              )}
            </div>
            <p className="text-[11px] text-text-muted mt-1.5 capitalize">
              {incident.investigationStage.replace('_', ' ')}
            </p>
          </div>

          {(() => {
            const similarIncidents = incidents.filter((past) =>
              past.id !== incident.id &&
              (incident.similarIncidentIds?.includes(past.id) ||
                ((past.status === 'resolved' || past.status === 'mitigated') &&
                  (past.service === incident.service || past.affectedServices.some((service) => incident.affectedServices.includes(service)))))
            ).slice(0, 3);
            return similarIncidents.length > 0 ? (
              <div className="similar-incidents-panel">
                <p className="text-[10px] font-medium text-text-muted uppercase tracking-wider mb-2">Similar past incidents</p>
                <div className="space-y-1.5">
                  {similarIncidents.map((past) => (
                    <button key={past.id} type="button" onClick={() => setSelectedIncidentId(past.id)} className="similar-incident-link">
                      <BookOpen className="w-3 h-3 shrink-0" />
                      <span>{past.title}</span>
                      <ChevronRight className="w-3 h-3 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            ) : null;
          })()}
        </div>
      </div>

      {/* CENTER: Timeline + Findings + Remediation */}
      <div className="flex-1 flex flex-col min-w-0 bg-surface-0">
        {/* Toolbar */}
        <div className="workspace-command-strip h-11 flex items-center gap-2 px-3 border-b border-border bg-surface-1 shrink-0">
          {!leftOpen && (
            <button
              onClick={() => setLeftOpen(true)}
              className="p-1.5 rounded text-text-muted hover:text-text-primary hover:bg-surface-2"
            >
              <PanelLeftOpen className="w-3.5 h-3.5" />
            </button>
          )}
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-text-primary truncate">
              {incident.id} · {incident.title}
            </p>
          </div>
          {!rightOpen && (
            <button
              onClick={() => setRightOpen(true)}
              className="p-1.5 rounded text-text-muted hover:text-text-primary hover:bg-surface-2"
            >
              <PanelRightOpen className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto">
          <div className="workspace-investigation-content max-w-3xl mx-auto px-4 py-5 space-y-6">
            <AgentConsole
              key={incident.id}
              incident={incident}
              incidentContext={buildInvestigationContext({ timeline, findings, evidence })}
              timeline={timeline}
              findings={findings}
              evidence={evidence}
              initialPrompt={location.state?.prompt}
            />
            <div className="investigation-view-switcher" role="group" aria-label="Investigation details">
              <CursorReactiveCard as="button" type="button" aria-pressed={activeInvestigationTab === 'findings'} className={activeInvestigationTab === 'findings' ? 'active' : ''} onClick={() => setActiveInvestigationTab('findings')}>
                <span className="investigation-tab-card-title"><Zap className="w-3.5 h-3.5" /> Findings <b className="investigation-tab-count">{findings.length}</b></span>
                <small>Evidence-backed causes</small>
              </CursorReactiveCard>
              <CursorReactiveCard as="button" type="button" aria-pressed={activeInvestigationTab === 'replay'} className={activeInvestigationTab === 'replay' ? 'active' : ''} onClick={() => setActiveInvestigationTab('replay')}>
                <span className="investigation-tab-card-title"><Activity className="w-3.5 h-3.5" /> Replay</span>
                <small>Step through the signal</small>
              </CursorReactiveCard>
              {remediation && (
                <CursorReactiveCard as="button" type="button" aria-pressed={activeInvestigationTab === 'remediation'} className={activeInvestigationTab === 'remediation' ? 'active' : ''} onClick={() => setActiveInvestigationTab('remediation')}>
                  <span className="investigation-tab-card-title"><Shield className="w-3.5 h-3.5" /> Proposed fix {remediation.status === 'pending_approval' && <i className="investigation-tab-pending" aria-label="Approval pending" />}</span>
                  <small>{remediation.status === 'pending_approval' ? 'Approval needed' : 'Dry-run details'}</small>
                </CursorReactiveCard>
              )}
            </div>

            {/* AI Findings */}
            {activeInvestigationTab === 'replay' && <IncidentReplay incident={incident} timeline={timeline} services={services} />}
            {activeInvestigationTab === 'findings' && <section className="investigation-detail-panel">
              <div className="space-y-3">
                {findings.map((f) => (
                  <CursorReactiveCard
                    as="article"
                    key={f.id}
                    className="rounded-lg border border-border bg-surface-1 p-4"
                  >
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div className="flex items-center gap-2">
                        <Zap className="w-3.5 h-3.5 text-accent shrink-0" />
                        <span className="text-sm font-medium text-text-primary">
                          {f.title}
                        </span>
                      </div>
                      <span className="text-[11px] text-text-muted tabular-nums shrink-0">
                        {Math.round(f.confidence * 100)}% conf.
                      </span>
                    </div>
                    <p className="text-xs text-text-secondary leading-relaxed mb-3">
                      {f.summary}
                    </p>
                    {f.factors?.length > 0 && (
                      <ul className="space-y-1 mb-3">
                        {f.factors.map((factor, i) => (
                          <li
                            key={i}
                            className="text-xs text-text-muted flex items-start gap-1.5"
                          >
                            <span className="text-accent mt-0.5">·</span>
                            {factor}
                          </li>
                        ))}
                      </ul>
                    )}
                    {/* Evidence links */}
                    <div className="flex flex-wrap gap-1.5">
                      {f.evidenceIds?.map((eid) => {
                        const ev = evidence.find((e) => e.id === eid);
                        if (!ev) return null;
                        return (
                          <button
                            key={eid}
                            onClick={() => {
                              setSelectedEvidence(ev);
                              setRightOpen(true);
                            }}
                            className="inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded border border-border bg-surface-2 hover:border-accent/40 hover:text-accent text-text-secondary transition-colors"
                          >
                            <FileText className="w-3 h-3" />
                            {ev.source.split('/').pop()}
                            <ChevronRight className="w-3 h-3" />
                          </button>
                        );
                      })}
                    </div>
                  </CursorReactiveCard>
                ))}
              </div>
            </section>}

            {/* Remediation */}
            {activeInvestigationTab === 'remediation' && remediation && (
              <section className="investigation-detail-panel">
                <CursorReactiveCard as="article" className="rounded-lg border border-border bg-surface-1 p-4 space-y-3">
                  <div>
                    <p className="text-[10px] font-medium text-text-muted uppercase tracking-wider mb-1">
                      Proposed Fix
                    </p>
                    <p className="text-sm text-text-primary leading-relaxed">
                      {remediation.proposedFix}
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <p className="text-[10px] font-medium text-text-muted uppercase tracking-wider mb-1">
                        Reason
                      </p>
                      <p className="text-xs text-text-secondary">{remediation.reason}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-medium text-text-muted uppercase tracking-wider mb-1">
                        Expected Outcome
                      </p>
                      <p className="text-xs text-text-secondary">
                        {remediation.expectedOutcome}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div>
                      <p className="text-[10px] font-medium text-text-muted uppercase tracking-wider mb-1">
                        Risk
                      </p>
                      <StatusBadge
                        status={remediation.riskLevel}
                        size="xs"
                      />
                    </div>
                    <div className="flex-1">
                      <p className="text-[10px] font-medium text-text-muted uppercase tracking-wider mb-1">
                        Rollback
                      </p>
                      <p className="text-xs text-text-secondary">
                        {remediation.rollbackPlan}
                      </p>
                    </div>
                  </div>

                  {remediation.status === 'pending_approval' && (
                    <div className="blast-radius-preview">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-[10px] font-medium uppercase tracking-wider">Dry-run blast radius</p>
                        <span>{remediation.blastRadius?.length || incident.affectedServices.length} services</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        {(remediation.blastRadius || incident.affectedServices).map((service) => <span key={service}>{service}</span>)}
                      </div>
                    </div>
                  )}
                  {remediation.status === 'pending_approval' && (
                    <div className="flex items-center gap-2 pt-2 border-t border-border">
                      <Button
                        variant="primary"
                        size="sm"
                        icon={CheckCircle2}
                        onClick={approveRemediation}
                      >
                        Approve
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        icon={XCircle}
                        onClick={rejectRemediation}
                      >
                        Reject
                      </Button>
                      <span className="text-[11px] text-text-muted ml-2">
                        Explicit approval required · no auto-execution
                      </span>
                    </div>
                  )}
                  {(remediation.status === 'simulated' || remediation.status === 'rolled_back') && (
                    <div className="simulation-result">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-accent text-xs font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {remediation.status === 'rolled_back' ? 'Simulated rollback complete' : 'Dry run complete · no production changes'}
                        </div>
                        {(remediation.approvedBy || remediation.approvedById) && <span className="text-[10px] text-text-muted">Approved by {[remediation.approvedBy, remediation.approvedById].filter(Boolean).join(' · ')}</span>}
                      </div>
                      {remediation.dryRunDiff && (
                        <div className="simulation-block">
                          <p>CHANGE PREVIEW</p>
                          <pre>{remediation.dryRunDiff}</pre>
                        </div>
                      )}
                      <div className="simulation-block">
                        <p>SIMULATED TERMINAL</p>
                        <pre>{(remediation.simulationOutput || []).join('\n')}</pre>
                      </div>
                      {remediation.status === 'simulated' && (
                        <Button variant="secondary" size="sm" icon={RotateCcw} onClick={rollbackRemediation}>Simulate rollback</Button>
                      )}
                      {remediation.status === 'rolled_back' && <p className="text-[11px] text-text-muted">Rollback logged at {new Date(remediation.rollbackAt).toLocaleString()} · simulation only</p>}
                    </div>
                  )}
                  {remediation.status === 'rejected' && (
                    <div className="flex items-center gap-2 pt-2 border-t border-border text-danger text-xs">
                      <XCircle className="w-3.5 h-3.5" />
                      Rejected by operator
                    </div>
                  )}
                </CursorReactiveCard>
              </section>
            )}
          </div>
        </div>
      </div>

      {/* RIGHT: Evidence inspector */}
      <div
        className={`
          shrink-0 transition-all duration-200
          ${rightOpen && selectedEvidence ? 'w-80' : 'w-0 overflow-hidden'}
          hidden lg:block
        `}
      >
        {selectedEvidence && (
          <EvidenceInspector
            evidence={selectedEvidence}
            onClose={() => setSelectedEvidence(null)}
          />
        )}
      </div>

      {/* Mobile evidence drawer */}
      {selectedEvidence && rightOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="flex-1 bg-black/50"
            onClick={() => setSelectedEvidence(null)}
          />
          <div className="w-full max-w-sm bg-surface-1">
            <EvidenceInspector
              evidence={selectedEvidence}
              onClose={() => setSelectedEvidence(null)}
            />
          </div>
        </div>
      )}
    </div>
  );
}

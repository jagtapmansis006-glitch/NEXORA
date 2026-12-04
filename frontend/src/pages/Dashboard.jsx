import { Link, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Send,
  Search,
  RefreshCw,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import StatusBadge from '../components/common/StatusBadge';
import EmptyState from '../components/common/EmptyState';
import IncidentModel from '../components/IncidentModel';
import CursorReactiveCard from '../components/CursorReactiveCard';
import OverviewInsights from '../components/OverviewInsights';

function CountUp({ value }) {
  const target = Number(value) || 0;
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setCount(target);
      return undefined;
    }
    const startedAt = performance.now();
    let frame;
    const tick = (now) => {
      const progress = Math.min((now - startedAt) / 850, 1);
      setCount(Math.round(target * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [target]);

  return <>{count}</>;
}

function formatRelative(iso) {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function formatTime(iso) {
  return new Date(iso).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function Dashboard() {
  const { incidents, services, isLoading, backendStatus, refreshWorkspace, lastSyncedAt } = useApp();
  const navigate = useNavigate();
  const [agentPrompt, setAgentPrompt] = useState('');
  const [live, setLive] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sev, setSev] = useState('all');
  const [svc, setSvc] = useState(null);

  // Auto-refresh every 30s without flashing the loading state
  useEffect(() => {
    if (!live || backendStatus.status !== 'ok') return undefined;
    const id = setInterval(() => refreshWorkspace(true), 30000);
    return () => clearInterval(id);
  }, [live, backendStatus.status, refreshWorkspace]);

  const syncNow = async () => {
    setRefreshing(true);
    try { await refreshWorkspace(true); } finally { setRefreshing(false); }
  };

  const active = incidents.filter((i) => !['resolved', 'mitigated', 'closed'].includes(i.status));
  const critical = active.filter((i) => i.severity === 'critical');
  const degradedServices = services.filter((s) => s.health !== 'healthy');
  const shownActive = active.filter((i) => {
    if (svc && i.service !== svc) return false;
    if (sev === 'critical') return i.severity === 'critical';
    if (sev === 'high') return i.severity === 'high';
    if (sev === 'other') return i.severity !== 'critical' && i.severity !== 'high';
    return true;
  });
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const firstName = backendStatus.data?.user?.name?.split(' ')[0] || 'Team';
  const featuredIncident = active[0];
  const featuredService = services.find((service) => service.name === featuredIncident?.service);
  const connectionLabel = backendStatus.status === 'checking' ? 'CONNECTING' : backendStatus.status === 'ok' ? 'CONNECTED' : 'OFFLINE';

  return (
    <div className="h-full overflow-y-auto">
      <div className="dashboard-content max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        <div className="ov-bar">
          <div>
            <div className="ov-hello">{greeting}, <em>{firstName}</em></div>
            <p>Here&rsquo;s how incident response looks right now</p>
          </div>
          <div className="ov-controls">
            <span className="ov-updated">{lastSyncedAt ? `Updated ${lastSyncedAt.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}` : 'Not synced yet'}</span>
            <button type="button" className={`ov-live ${live ? 'on' : ''}`} aria-pressed={live} onClick={() => setLive((v) => !v)}><i /> Live</button>
            <button type="button" className="ov-refresh" onClick={syncNow} disabled={refreshing} aria-label="Refresh now"><RefreshCw size={14} className={refreshing ? 'spin' : ''} /></button>
          </div>
        </div>

        <section className="command-hero" aria-label="Platform health overview">
          <div className="command-hero-copy">
            <span className="hero-eyebrow"><span className={`live-dot ${backendStatus.status !== 'ok' ? 'status-offline' : ''}`} /> NEXORA / INCIDENT RESPONSE <span className="hero-connection-label">{connectionLabel}</span></span>
            <h2>{active.length ? <>Trace what changed.<br /><em>Restore with certainty.</em></> : <>Find the signal.<br /><em>See what changed.</em></>}</h2>
            <p>{backendStatus.status !== 'ok' ? 'Live incident data is not connected. Link an API to see current signals and investigate.' : active.length ? `${active.length} active incident${active.length === 1 ? '' : 's'} across your services. Start with the highest-priority signal.` : 'No open incidents are being reported by your services.'}</p>
            <form className="agent-prompt" onSubmit={(event) => { event.preventDefault(); if (agentPrompt.trim()) navigate('/workspace', { state: { prompt: agentPrompt.trim() } }); }}>
              <Search size={16} className="agent-prompt-sparkle" />
              <input aria-label="Ask the Nexora AI agent" value={agentPrompt} onChange={(event) => setAgentPrompt(event.target.value)} placeholder={featuredIncident ? 'Ask about an active incident…' : 'Investigation is available when incident data arrives'} disabled={!featuredIncident} />
              <button type="submit" aria-label="Send to AI agent" disabled={!agentPrompt.trim() || !featuredIncident}><Send size={15} /></button>
            </form>
            {backendStatus.status !== 'ok' && <Link to="/settings" className="hero-connection-link">Connect an incident feed <ArrowRight size={13} /></Link>}
          </div>
          <IncidentModel incident={featuredIncident} />
          {featuredIncident && (
            <div className="hero-floating-windows" aria-hidden="true">
              <div className="hero-window-float hero-window-float-signal">
                <CursorReactiveCard className="hero-window-card">
                  <div className="hero-window-heading"><span><i /> ERROR RATE</span><span>{backendStatus.status === 'ok' ? 'CURRENT' : 'STALE'}</span></div>
                  <div className="hero-window-reading"><b>{featuredService ? `${Number(featuredService.errorRate).toFixed(1)}%` : '—'}</b><span>{featuredIncident.service}</span></div>
                  {featuredService?.errorRateHistory?.length > 1 && <svg viewBox="0 0 180 24" preserveAspectRatio="none"><polyline points={featuredService.errorRateHistory.map((value, index, values) => `${index * (180 / (values.length - 1))},${24 - Number(value)}`).join(' ')} /></svg>}
                </CursorReactiveCard>
              </div>
              <div className="hero-window-float hero-window-float-trace">
                <CursorReactiveCard className="hero-window-card hero-window-card-trace">
                  <span className="hero-window-kicker">INCIDENT</span>
                  <b>{featuredIncident.id}</b>
                  <span className="hero-window-trace-state"><i /> {featuredIncident.affectedServices?.length || 0} affected services</span>
                </CursorReactiveCard>
              </div>
            </div>
          )}
        </section>

        {/* Only the two counts that help prioritize an on-call response */}
        {(backendStatus.status === 'ok' || incidents.length > 0 || services.length > 0) && <div className="grid grid-cols-2 gap-3 dashboard-priority-strip">
          <CursorReactiveCard className="metric-card rounded-lg border border-border bg-surface-1 p-3.5">
            <div className="flex items-center gap-2 mb-1.5">
              <span className="priority-indicator priority-critical" />
              <span className="text-[11px] text-text-muted uppercase tracking-wide">Critical incidents</span>
            </div>
            <p className="text-2xl font-semibold tabular-nums text-text-primary">
              {isLoading ? '—' : <CountUp value={critical.length} />}
            </p>
          </CursorReactiveCard>
          <CursorReactiveCard className="metric-card rounded-lg border border-border bg-surface-1 p-3.5">
            <div className="flex items-center gap-2 mb-1.5">
              <span className="priority-indicator priority-degraded" />
              <span className="text-[11px] text-text-muted uppercase tracking-wide">Degraded services</span>
            </div>
            <p className="text-2xl font-semibold tabular-nums text-text-primary">
              {isLoading ? '—' : <CountUp value={degradedServices.length} />}
            </p>
          </CursorReactiveCard>
        </div>}

        <OverviewInsights selectedService={svc} onSelectService={(name) => setSvc((cur) => (cur === name ? null : name))} />

        <div className="dashboard-lower-grid grid grid-cols-1 xl:grid-cols-3 gap-5">
          {/* Active incidents */}
          <section className="xl:col-span-2 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-medium text-text-muted uppercase tracking-wider">
                Active Incidents
              </h3>
              <Link
                to="/incidents"
                className="text-xs text-accent hover:text-accent-dim flex items-center gap-1"
              >
                View all <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            <div className="ov-filters" role="toolbar" aria-label="Filter active incidents">
              {[['all', 'All'], ['critical', 'Critical'], ['high', 'High'], ['other', 'Medium & low']].map(([id, label]) => (
                <button key={id} type="button" className={sev === id ? 'on' : ''} onClick={() => setSev(id)}>{label}</button>
              ))}
              {svc && <button type="button" className="on svc" onClick={() => setSvc(null)}>{svc} ✕</button>}
            </div>

            <div className="rounded-lg border border-border bg-surface-1 overflow-hidden">
              {shownActive.length === 0 ? (
                <EmptyState
                  icon={CheckCircle2}
                  title={active.length ? 'No matching incidents' : 'No active incidents'}
                  description={active.length ? 'Nothing matches the current filters.' : backendStatus.status === 'ok' ? 'The backend has not reported any active incidents.' : 'Connect the incident data API to load live incidents.'}
                />
              ) : (
                <ul className="dashboard-active-list divide-y divide-border">
                  {shownActive.map((inc) => (
                    <li key={inc.id}>
                      <Link
                        to="/workspace"
                        className="flex items-start gap-3 px-4 py-3.5 hover:bg-surface-2/50 transition-colors group"
                      >
                        <div
                          className={`mt-1 w-1.5 h-1.5 rounded-full shrink-0 ${
                            inc.severity === 'critical'
                              ? 'bg-danger'
                              : inc.severity === 'high'
                              ? 'bg-orange'
                              : 'bg-warning'
                          }`}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-medium text-text-primary group-hover:text-accent transition-colors">
                              {inc.title}
                            </span>
                            <StatusBadge severity={inc.severity} size="xs" />
                            <StatusBadge status={inc.status} size="xs" />
                          </div>
                          <p className="text-xs text-text-muted mt-1 line-clamp-1">
                            {inc.service} · {inc.affectedServices.length} services · started{' '}
                            {formatRelative(inc.startedAt)}
                          </p>
                        </div>
                        <span className="text-[11px] text-text-muted tabular-nums shrink-0">
                          {formatTime(inc.lastUpdated)}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          {/* System health */}
          <section className="space-y-3">
            <h3 className="text-xs font-medium text-text-muted uppercase tracking-wider">
              System Health
            </h3>
            <div className="rounded-lg border border-border bg-surface-1 overflow-hidden">
              <ul className="divide-y divide-border">
                {degradedServices.map((svc) => (
                  <li
                    key={svc.name}
                    className="flex items-center gap-3 px-4 py-2.5"
                  >
                    <div
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        svc.health === 'healthy' ? 'bg-accent' : 'bg-danger'
                      }`}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-text-primary truncate">{svc.name}</p>
                      <p className="text-[11px] text-text-muted">
                        err {svc.errorRate}% · p99 {svc.latencyP99}ms
                      </p>
                    </div>
                    <span
                      className={`text-[10px] font-medium ${
                        svc.health === 'healthy' ? 'text-accent' : 'text-danger'
                      }`}
                    >
                      {svc.health}
                    </span>
                  </li>
                ))}
                <li className="healthy-services-summary">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {services.length === 0
                    ? 'No service data received'
                    : degradedServices.length === 0
                    ? `All ${services.length} services healthy`
                    : `${services.length - degradedServices.length} other services healthy`}
                </li>
              </ul>
            </div>
          </section>
        </div>



      </div>
    </div>
  );
}

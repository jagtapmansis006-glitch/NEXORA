import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BarChart3,
  ChevronRight,
  FileSearch,
  Hexagon,
  Search,
  Server,
  Shield,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import StatusBadge from '../components/common/StatusBadge';
import CursorReactiveCard from '../components/CursorReactiveCard';
import { Donut, WeeklyBars, ServiceBars } from './AnalyticsCharts';
import './analytics.css';

const CLOSED = ['resolved', 'mitigated', 'closed'];
const DAY = 86400000;

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'critical', label: 'Critical' },
  { id: 'high', label: 'High' },
  { id: 'other', label: 'Medium & low' },
];

function formatTime(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}

/** Incidents opened per day for the last 7 days (real data, no filler). */
function buildWeek(incidents, n = 7) {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const days = Array.from({ length: n }, (_, i) => {
    const start = startOfToday.getTime() - (n - 1 - i) * DAY;
    const dt = new Date(start);
    return {
      start,
      label: n <= 7 ? dt.toLocaleDateString('en-US', { weekday: 'short' }) : `${dt.getDate()}/${dt.getMonth() + 1}`,
      total: 0,
      severe: 0,
    };
  });
  incidents.forEach((inc) => {
    const t = new Date(inc.startedAt).getTime();
    if (Number.isNaN(t)) return;
    const day = days.find((d) => t >= d.start && t < d.start + DAY);
    if (!day) return;
    day.total += 1;
    if (inc.severity === 'critical' || inc.severity === 'high') day.severe += 1;
  });
  return days;
}

function Sparkline({ values }) {
  if (!values || values.length < 2) return <div className="an-spark an-spark-empty" />;
  const nums = values.map(Number);
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const span = max - min || 1;
  const pts = nums.map((v, i) => `${(i / (nums.length - 1)) * 100},${26 - ((v - min) / span) * 22}`);
  return (
    <svg className="an-spark" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true">
      <polygon points={`0,28 ${pts.join(' ')} 100,28`} className="an-spark-fill" />
      <polyline points={pts.join(' ')} className="an-spark-line" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function TrendChart({ days }) {
  const W = 640;
  const H = 230;
  const pad = { l: 34, r: 14, t: 16, b: 30 };
  const innerW = W - pad.l - pad.r;
  const innerH = H - pad.t - pad.b;
  const ghost = days.every((d) => d.total === 0);
  const ghostVals = [2, 3, 1.5, 3.5, 2, 3, 2.5];
  const rawMax = Math.max(...days.map((d) => d.total), 0);
  const yMax = Math.max(4, Math.ceil(rawMax / 2) * 2);
  const slot = innerW / days.length;
  const barW = Math.min(30, slot * 0.46);
  const step = days.length > 14 ? 5 : days.length > 7 ? 2 : 1;
  const x = (i) => pad.l + slot * i + slot / 2;
  const y = (v) => pad.t + innerH - (v / yMax) * innerH;
  const ticks = [0, 1, 2, 3, 4].map((i) => Math.round((yMax / 4) * i * 10) / 10);
  const linePts = days.map((d, i) => `${x(i)},${y(d.severe)}`);
  const area = `${x(0)},${y(0)} ${linePts.join(' ')} ${x(days.length - 1)},${y(0)}`;

  return (
    <svg className="an-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Incidents opened per day, last 7 days">
      <defs>
        <filter id="anBlur"><feGaussianBlur stdDeviation="3" /></filter>
        <linearGradient id="anBar" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" style={{ stopColor: 'var(--color-accent-dim)', stopOpacity: 0.85 }} />
          <stop offset="100%" style={{ stopColor: 'var(--color-accent-dim)', stopOpacity: 0.12 }} />
        </linearGradient>
        <linearGradient id="anArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" style={{ stopColor: 'var(--color-danger)', stopOpacity: 0.22 }} />
          <stop offset="100%" style={{ stopColor: 'var(--color-danger)', stopOpacity: 0 }} />
        </linearGradient>
      </defs>

      {ticks.map((t) => (
        <g key={t}>
          <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} className="an-grid" />
          <text x={pad.l - 8} y={y(t) + 3.5} textAnchor="end" className="an-axis">{t}</text>
        </g>
      ))}

      {days.map((d, i) => {
        const v = ghost ? ghostVals[i] : d.total;
        const top = y(v);
        const base = y(0);
        const bx = x(i) - barW / 2;
        const dx = Math.min(9, barW * 0.4);
        const dy = dx * 0.55;
        return (
          <g key={d.start} className={ghost ? 'an-ghost' : ''}>
            {v > 0 && <ellipse cx={bx + barW / 2 + dx / 2} cy={base + 2} rx={barW * 0.8} ry="4" className="an-bar-shadow" filter="url(#anBlur)" />}
            {v > 0 && <rect x={bx} y={top} width={barW} height={Math.max(0, base - top)} rx="2" fill="url(#anBar)" />}
            {v > 0 && <polygon points={`${bx + barW},${top} ${bx + barW + dx},${top - dy} ${bx + barW + dx},${base - dy} ${bx + barW},${base}`} className="an-bar-side" />}
            {v > 0 && <polygon points={`${bx},${top} ${bx + dx},${top - dy} ${bx + barW + dx},${top - dy} ${bx + barW},${top}`} className="an-bar-top" />}
            {i % step === 0 && <text x={x(i)} y={H - 9} textAnchor="middle" className="an-axis">{d.label}</text>}
          </g>
        );
      })}

      {!ghost && <polygon points={area} fill="url(#anArea)" />}
      {!ghost && <polyline points={linePts.join(' ')} className="an-line" />}
      {!ghost && days.map((d, i) => (
        <circle key={d.start} cx={x(i)} cy={y(d.severe)} r="4.5" className="an-dot" />
      ))}
    </svg>
  );
}

export default function Analytics() {
  const { incidents, services, isLoading, backendStatus, setSelectedIncidentId } = useApp();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [activeOnly, setActiveOnly] = useState(false);
  const [range, setRange] = useState(7);

  const active = useMemo(() => incidents.filter((i) => !CLOSED.includes(i.status)), [incidents]);
  const criticalActive = active.filter((i) => i.severity === 'critical').length;
  const closedCount = incidents.length - active.length;
  const degraded = services.filter((s) => s.health !== 'healthy');
  const days = useMemo(() => buildWeek(incidents, range), [incidents, range]);
  const weekCount = useMemo(() => buildWeek(incidents, 7).reduce((n, d) => n + d.total, 0), [incidents]);
  const weekTotal = days.reduce((n, d) => n + d.total, 0);
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : null);
  const resolvedPct = pct(closedCount, incidents.length);
  const healthyPct = pct(services.length - degraded.length, services.length);
  const critSharePct = pct(criticalActive, active.length);
  const peak = days.reduce((best, d) => (d.total > best.total ? d : best), days[0]);

  const topServices = useMemo(
    () =>
      [...services]
        .sort((a, b) => (a.health === 'healthy') - (b.health === 'healthy') || Number(b.errorRate) - Number(a.errorRate))
        .slice(0, 3),
    [services],
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...incidents]
      .filter((i) => (activeOnly ? !CLOSED.includes(i.status) : true))
      .filter((i) => {
        if (filter === 'critical') return i.severity === 'critical';
        if (filter === 'high') return i.severity === 'high';
        if (filter === 'other') return i.severity !== 'critical' && i.severity !== 'high';
        return true;
      })
      .filter((i) => !q || `${i.title} ${i.service} ${i.id}`.toLowerCase().includes(q))
      .sort((a, b) => new Date(b.lastUpdated) - new Date(a.lastUpdated))
      .slice(0, 6);
  }, [incidents, query, filter, activeOnly]);

  const sev = [
    { k: 'critical', label: 'Critical', n: incidents.filter((i) => i.severity === 'critical').length },
    { k: 'high', label: 'High', n: incidents.filter((i) => i.severity === 'high').length },
    { k: 'medium', label: 'Medium', n: incidents.filter((i) => i.severity === 'medium').length },
    { k: 'low', label: 'Low', n: incidents.filter((i) => !['critical', 'high', 'medium'].includes(i.severity)).length },
  ];
  const featured = active[0];
  const dash = (v) => (isLoading ? '—' : v);

  const openIncident = (id) => setSelectedIncidentId?.(id);

  return (
    <div className="h-full overflow-y-auto">
      <div className="an max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        {/* Header + filters */}
        <header className="an-head">
          <div className="an-title">
            <span className="an-mark"><Hexagon size={16} strokeWidth={2.25} /></span>
            <div>
              <h2>Analytics</h2>
              <p>{backendStatus.status === 'ok' ? 'Incident and service trends' : 'Waiting for a live incident feed'}</p>
            </div>
          </div>
          <label className="an-search">
            <Search size={15} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Find incident or service…"
              aria-label="Find incident or service"
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} aria-label="Clear search"><X size={14} /></button>
            )}
          </label>
        </header>

        <div className="an-chips" role="toolbar" aria-label="Quick filters">
          <span className="an-chip an-chip-label"><SlidersHorizontal size={13} /> Quick filters</span>
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`an-chip ${filter === f.id ? 'is-on' : ''}`}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
          <button
            type="button"
            className={`an-chip an-chip-end ${activeOnly ? 'is-on' : ''}`}
            onClick={() => setActiveOnly((v) => !v)}
          >
            Active only
          </button>
        </div>

        {/* KPI strip */}
        <section className="an-card an-kpis" aria-label="Summary">
          <div className="an-kpi">
            <span className="an-kpi-label">Total incidents</span>
            <b>{dash(incidents.length)}</b>
            <small>{weekCount} opened this week</small>
          </div>
          <div className="an-kpi">
            <span className="an-kpi-label">Active now</span>
            <b>{dash(active.length)}</b>
            <small>{closedCount} resolved or mitigated</small>
          </div>
          <div className="an-kpi">
            <span className="an-kpi-label">Degraded services</span>
            <b>{dash(degraded.length)}</b>
            <small>of {services.length} monitored</small>
          </div>
          <div className="an-kpi an-kpi-alert">
            <span className="an-kpi-label">Critical open</span>
            <div className="an-alert-row">
              <b>{dash(criticalActive)}</b>
              <span className={`an-badge ${criticalActive ? 'is-hot' : ''}`}>{criticalActive}</span>
            </div>
            <small>need attention first</small>
          </div>
        </section>

        {/* Service cards */}
        <section className="an-services" aria-label="Services">
          {topServices.length === 0 ? (
            <div className="an-card an-empty an-services-empty">
              <Server size={18} />
              <div>
                <b>No service data received</b>
                <p>Connect an incident feed to see service health here.</p>
              </div>
              <Link to="/settings" className="an-link">Open settings <ArrowRight size={13} /></Link>
            </div>
          ) : (
            topServices.map((svc) => {
              const ok = svc.health === 'healthy';
              const linked = incidents.filter(
                (i) => !CLOSED.includes(i.status) && (i.service === svc.name || i.affectedServices?.includes(svc.name)),
              ).length;
              return (
                <CursorReactiveCard key={svc.name} className={`an-card an-svc ${ok ? '' : 'is-bad'}`}>
                  <div className="an-svc-top">
                    <span className="an-svc-name"><Server size={14} /> {svc.name}</span>
                    <span className={`an-pill ${ok ? 'is-ok' : 'is-bad'}`}>{ok ? 'Healthy' : 'Degraded'}</span>
                  </div>
                  <div className="an-svc-reading">
                    <b>{Number(svc.errorRate).toFixed(1)}%</b>
                    <span>error rate</span>
                  </div>
                  <Sparkline values={svc.errorRateHistory} />
                  <div className="an-svc-foot">
                    <span>p99 {svc.latencyP99}ms</span>
                    <span>{linked} open incident{linked === 1 ? '' : 's'}</span>
                  </div>
                </CursorReactiveCard>
              );
            })
          )}
        </section>

        {/* Gauges */}
        <section className="an-card an-gauges" aria-label="Health gauges">
          <Donut id="res" pct={resolvedPct} tone="accent" label="Resolved rate" sub={`${closedCount} of ${incidents.length} incidents`} />
          <Donut id="hlt" pct={healthyPct} tone="info" label="Healthy services" sub={`${services.length - degraded.length} of ${services.length} services`} />
          <Donut id="crt" pct={critSharePct} tone="danger" label="Critical share" sub={`${criticalActive} of ${active.length} active`} />
        </section>

        <div className="an-two">
          <WeeklyBars incidents={incidents} />
          <ServiceBars services={services} />
        </div>

        {/* Main grid */}
        <div className="an-main">
          <CursorReactiveCard as="section" className="an-card an-chart-card">
            <div className="an-card-head">
              <h3>Incident volume</h3>
              <div className="an-head-right">
                {weekTotal > 0 && peak.total > 0 && (
                  <span className="an-tag"><i /> Peak {peak.label} · {peak.total}</span>
                )}
                <div className="an-tabs">
                  {[7, 14, 30].map((n) => (
                    <button key={n} type="button" className={range === n ? 'on' : ''} onClick={() => setRange(n)}>{n}D</button>
                  ))}
                </div>
              </div>
            </div>
            <div className="an-legend">
              <span><i className="bar" /> Opened per day</span>
              <span><i className="line" /> Critical &amp; high</span>
            </div>
            <div className="an-chart-wrap">
              <TrendChart days={days} />
              {weekTotal === 0 && (
                <div className="an-chart-empty">
                  {backendStatus.status === 'ok' ? 'No incidents opened in this range' : 'No incident data yet'}
                </div>
              )}
            </div>
          </CursorReactiveCard>

          <aside className="an-card an-actions">
            <div className="an-card-head"><h3>Severity mix</h3></div>
            <div className="an-mix">
              {sev.map((r) => (
                <div className="an-mix-row" key={r.k}>
                  <span>{r.label}</span>
                  <div className="an-mix-track"><i className={`is-${r.k}`} style={{ width: incidents.length && r.n ? `${Math.max(10, (r.n / incidents.length) * 100)}%` : '0%' }} /></div>
                  <b>{r.n}</b>
                </div>
              ))}
            </div>
            <div className="an-card-head an-actions-head"><h3>Actions</h3></div>
            <Link to="/settings" className="an-action">
              <span className="an-ico is-danger"><SlidersHorizontal size={15} /></span>
              <span>Set alert thresholds</span>
              <ChevronRight size={15} />
            </Link>
            <Link to="/knowledge" className="an-action">
              <span className="an-ico is-muted"><FileSearch size={15} /></span>
              <span>Review evidence</span>
              <ChevronRight size={15} />
            </Link>
            <Link to="/audit" className="an-action">
              <span className="an-ico is-ok"><Shield size={15} /></span>
              <span>View audit trail</span>
              <ChevronRight size={15} />
            </Link>
          </aside>

          <section className="an-card an-table-card">
            <div className="an-card-head">
              <h3>Recent incidents</h3>
              <Link to="/incidents" className="an-link">View all <ArrowRight size={13} /></Link>
            </div>
            {rows.length === 0 ? (
              <div className="an-empty an-table-empty">
                <BarChart3 size={18} />
                <p>{incidents.length === 0 ? 'No incidents reported yet.' : 'Nothing matches these filters.'}</p>
              </div>
            ) : (
              <div className="an-table-scroll">
                <table className="an-table">
                  <thead>
                    <tr><th>Incident</th><th>Service</th><th>Severity</th><th className="r">Updated</th></tr>
                  </thead>
                  <tbody>
                    {rows.map((inc) => (
                      <tr key={inc.id}>
                        <td>
                          <Link to="/workspace" onClick={() => openIncident(inc.id)} className="an-row-link">
                            <span className={`an-dot-s ${inc.severity === 'critical' ? 'is-critical' : inc.severity === 'high' ? 'is-high' : 'is-mid'}`} />
                            <span className="an-row-title">{inc.title}</span>
                          </Link>
                        </td>
                        <td className="muted">{inc.service}</td>
                        <td><StatusBadge severity={inc.severity} size="xs" /></td>
                        <td className="r muted tnum">{formatTime(inc.lastUpdated)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <aside className="an-cta">
            <span className="an-cta-icon"><Sparkles size={15} /></span>
            <h3>Investigate with AI</h3>
            <p>
              {featured
                ? `Trace the root cause of ${featured.id} and get a recommended fix.`
                : 'Investigation unlocks when an incident is reported.'}
            </p>
            <div className="an-cta-actions">
              <button
                type="button"
                className="an-btn is-primary"
                disabled={!featured}
                onClick={() => {
                  openIncident(featured.id);
                  navigate('/workspace', { state: { prompt: `Investigate ${featured.title}` } });
                }}
              >
                Start <Activity size={13} />
              </button>
              <Link to="/history" className="an-btn">Memory</Link>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

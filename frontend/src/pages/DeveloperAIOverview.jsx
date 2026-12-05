import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity, AlertTriangle, ArrowRight, ArrowUpRight, BarChart3, ChevronDown,
  Command, Cpu, Database, FileSearch, Gauge, HeartPulse, LayoutDashboard,
  Network, Pencil, RefreshCw, Search, ShieldCheck, Sparkles, Workflow, X,
} from 'lucide-react';
import { checkHealth, getApiBaseUrl, saveApiBaseUrl } from '../services/api';
import './developer-observability.css';

const MOCK_KEY = 'nexora.ai-monitor.mock-mode';
const intents = [
  { label: 'Concept Explanation', pct: 42, count: 622, color: '#8B5CF6' },
  { label: 'Practice Quiz', pct: 28, count: 415, color: '#A855F7' },
  { label: 'Document Q&A', pct: 18, count: 267, color: '#6366F1' },
  { label: 'Revision Summary', pct: 12, count: 178, color: '#38BDF8' },
];
const modelRows = [
  { model: 'llama-3.1-8b', route: 'Guidance', requests: 684, latency: 890, success: 98.7, color: '#8B5CF6' },
  { model: 'bge-large-en', route: 'Embeddings', requests: 429, latency: 140, success: 99.6, color: '#A855F7' },
  { model: 'gpt-4o-mini', route: 'Fallback', requests: 196, latency: 720, success: 97.4, color: '#6366F1' },
  { model: 'reranker-v2', route: 'Context', requests: 128, latency: 92, success: 99.2, color: '#C084FC' },
  { model: 'whisper-v3', route: 'Voice note', requests: 45, latency: 1160, success: 96.8, color: '#38BDF8' },
];
const tokenBuckets = [
  { label: '09:00', prompt: 38, completion: 26 }, { label: '10:00', prompt: 53, completion: 34 },
  { label: '11:00', prompt: 45, completion: 29 }, { label: '12:00', prompt: 67, completion: 41 },
  { label: '13:00', prompt: 57, completion: 38 }, { label: '14:00', prompt: 78, completion: 49 },
  { label: '15:00', prompt: 65, completion: 43 }, { label: '16:00', prompt: 88, completion: 56 },
];
const quality = [
  { label: 'Faithfulness', value: 91, delta: '+3.2%', tone: 'purple' },
  { label: 'Context recall', value: 84, delta: '+1.8%', tone: 'violet' },
  { label: 'Cache hit', value: 62, delta: '−1.4%', tone: 'indigo' },
];
const topicRows = [
  { topic: 'Cellular respiration', document: 'Biology · Ch. 4', count: 182, similarity: .91, tokens: 284 },
  { topic: 'Quadratic equations', document: 'Algebra · Unit 6', count: 143, similarity: .88, tokens: 316 },
  { topic: 'Photosynthesis', document: 'Biology · Ch. 6', count: 126, similarity: .86, tokens: 241 },
  { topic: 'Newton’s laws', document: 'Physics · Ch. 2', count: 98, similarity: .82, tokens: 208 },
];
const promptRows = [
  { id: 'tr_8f2a', time: '16:42:08', intent: 'Concept explanation', model: 'llama-3.1-8b', prompt: 'Explain the role of ATP in cellular respiration.', latency: '1.04 s', status: '200 OK' },
  { id: 'tr_8f29', time: '16:40:51', intent: 'Practice quiz', model: 'llama-3.1-8b', prompt: 'Create a five-question quiz on quadratic equations.', latency: '1.21 s', status: '200 OK' },
  { id: 'tr_8f28', time: '16:38:19', intent: 'Document Q&A', model: 'gpt-4o-mini', prompt: 'Summarize the key arguments in my uploaded notes.', latency: '0.86 s', status: '200 OK' },
];
const latencySeries = {
  retrieval: [118, 126, 121, 148, 137, 143, 132, 140, 136, 153, 145, 140],
  generation: [812, 856, 830, 910, 874, 920, 898, 890, 941, 916, 878, 890],
  uptime: [97, 98, 97, 99, 99, 98, 100, 99, 98, 99, 100, 99],
};
const errorSegments = [
  { label: 'Timeout', count: 11, pct: 45, color: '#8B5CF6' },
  { label: 'Low retrieval score', count: 7, pct: 30, color: '#A855F7' },
  { label: 'Rate limit', count: 6, pct: 25, color: '#6366F1' },
];
const stages = [
  { label: '01', name: 'Learner question', ms: 18, color: '#38BDF8' },
  { label: '02', name: 'Retrieve context', ms: 140, color: '#A855F7' },
  { label: '03', name: 'Generate guidance', ms: 890, color: '#8B5CF6' },
];
const dashboardTabs = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'models', label: 'Model Performance', icon: Cpu },
  { id: 'pipeline', label: 'Request Pipeline', icon: Workflow },
  { id: 'usage', label: 'Token & Usage', icon: BarChart3 },
  { id: 'health', label: 'Health & Logs', icon: HeartPulse },
];
const pipelinePreviews = [
  { title: 'Learner question', input: 'Explain how photosynthesis converts light into chemical energy.', output: 'Question classified as a concept explanation request.', chunks: [] },
  { title: 'Retrieve context', input: 'Search the learner’s selected study materials for photosynthesis.', output: '3 relevant passages selected for grounding.', chunks: [{ name: 'Biology · Chapter 6', text: 'Chlorophyll absorbs light energy in the thylakoid membranes.', score: '0.91' }, { name: 'Class notes · Plant nutrition', text: 'Light-dependent reactions produce ATP and NADPH.', score: '0.87' }, { name: 'NCERT · Section 6.1', text: 'Carbon dioxide is fixed into glucose during the Calvin cycle.', score: '0.84' }] },
  { title: 'Generate guidance', input: 'Use the question and retrieved passages to form a grounded explanation.', output: 'Guidance is composed with supporting source references attached.', chunks: [] },
];
const historyMocks = [38, 42, 36, 45, 40, 39];

function mockHealthData() {
  const now = Date.now();
  return historyMocks.slice(0, 4).map((latency, index) => ({
    id: `mock-${now}-${index}`, status: 'ok', statusCode: 200, mode: 'mock', latency,
    time: new Date(now - index * 52_000), endpoint: '/health',
  }));
}

function Ring({ label, value, delta, tone }) {
  return <div className="obs-ring-wrap"><div className={`obs-ring ${tone}`} style={{ '--ring-value': `${value}%` }}><span>{value}<small>%</small></span></div><b>{label}</b><small className={delta.startsWith('−') || delta.startsWith('-') ? 'negative' : 'positive'}>{delta} <i>vs. prev.</i></small></div>;
}

function LineChart({ values, secondValues, primary = '#8B5CF6', secondary = '#6366F1', label = 'Response stability trend' }) {
  const toPath = (series, low, high) => series.map((value, index) => {
    const x = 12 + index * (276 / Math.max(series.length - 1, 1));
    const y = 90 - ((value - low) / (high - low || 1)) * 72;
    return `${index ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join(' ');
  const all = [...values, ...(secondValues || [])];
  const min = Math.min(...all) - 8;
  const max = Math.max(...all) + 8;
  const firstPath = toPath(values, min, max);
  const secondPath = secondValues ? toPath(secondValues, min, max) : '';
  return <svg className="obs-line-chart" viewBox="0 0 300 112" role="img" aria-label={label}>
    <defs><linearGradient id="obs-area-primary" x1="0" y1="0" x2="0" y2="1"><stop stopColor={primary} stopOpacity=".24"/><stop offset="1" stopColor={primary} stopOpacity="0"/></linearGradient></defs>
    {[18, 42, 66, 90].map((y) => <line key={y} x1="12" y1={y} x2="288" y2={y} stroke="#1E1B2E" strokeWidth="1"/>)}
    {[12, 81, 150, 219, 288].map((x) => <line key={x} x1={x} y1="12" x2={x} y2="90" stroke="#1E1B2E" strokeWidth="1"/>)}
    <path d={`${firstPath} L288 90 L12 90 Z`} fill="url(#obs-area-primary)"/>
    {secondValues && <path d={secondPath} fill="none" stroke={secondary} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>}
    <path d={firstPath} fill="none" stroke={primary} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
    {[0, 3, 6, 9, 11].map((index, key) => <text key={index} x={12 + index * 276 / 11} y="107" textAnchor={key === 0 ? 'start' : key === 4 ? 'end' : 'middle'}>{['09:00','11:00','13:00','15:00','17:00'][key]}</text>)}
  </svg>;
}

function Donut({ segments, centerTop, centerBottom, id }) {
  let cursor = 0;
  const stops = segments.map((segment) => {
    const start = cursor; cursor += segment.pct;
    return `${segment.color} ${start}% ${cursor}%`;
  }).join(', ');
  return <div className="obs-donut" style={{ background: `conic-gradient(${stops})` }} role="img" aria-label={`${centerTop} ${centerBottom}`}>
    <div><b>{centerTop}</b><small>{centerBottom}</small></div>
    <i className="obs-donut-hole" />
    {id && <span className="sr-only">{id}</span>}
  </div>;
}

function ChartCard({ className = '', title, icon: Icon, action, children, eyebrow }) {
  const onCardKeyDown = (event) => {
    if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    event.currentTarget.click();
  };
  return <article className={`obs-card ${className}`} tabIndex={0} aria-label={`${title}. Click to view details.`} onClick={(event) => {
    if (event.target.closest('button, a, input, label')) return;
    event.currentTarget.dispatchEvent(new CustomEvent('obs-card-open', { bubbles: true, detail: { title } }));
  }} onKeyDown={onCardKeyDown}><header className="obs-card-head"><div><span className="obs-card-icon"><Icon size={15}/></span><div>{eyebrow && <small>{eyebrow}</small>}<h2>{title}</h2></div></div>{action || <span className="obs-card-open-hint">View details <ArrowUpRight size={11}/></span>}</header>{children}</article>;
}

export default function DeveloperAIOverview() {
  const [activeTab, setActiveTab] = useState('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [pipelineStep, setPipelineStep] = useState(0);
  const [healthFilter, setHealthFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [mockMode, setMockMode] = useState(() => {
    try {
      const saved = window.localStorage.getItem(MOCK_KEY);
      return saved === null ? import.meta.env.VITE_USE_MOCK === 'true' : saved === 'true';
    } catch {
      return import.meta.env.VITE_USE_MOCK === 'true';
    }
  });
  const [health, setHealth] = useState({ status: 'checking', mode: 'unknown' });
  const [checking, setChecking] = useState(false);
  const [checkedAt, setCheckedAt] = useState(null);
  const [history, setHistory] = useState([]);
  const [apiBaseUrl, setApiBaseUrl] = useState(getApiBaseUrl);
  const [editingEndpoint, setEditingEndpoint] = useState(false);
  const [endpointDraft, setEndpointDraft] = useState(apiBaseUrl);
  const [endpointError, setEndpointError] = useState('');
  const [selectedCard, setSelectedCard] = useState(null);
  const searchRef = useRef(null);

  const refresh = useCallback(async () => {
    setChecking(true);
    const started = performance.now();
    const result = await checkHealth(apiBaseUrl);
    const duration = Math.max(1, Math.round(performance.now() - started));
    const now = new Date();
    setHealth(result);
    setCheckedAt(now);
    if (result.status === 'ok') {
      setHistory((items) => [{ id: `live-${now.getTime()}`, endpoint: '/health', status: 'ok', statusCode: result.statusCode || 200, mode: 'live', latency: duration, time: now }, ...items].slice(0, 30));
    } else if (mockMode) {
      setHistory((items) => {
        if (!items.some((item) => item.mode === 'mock')) return mockHealthData();
        const index = items.filter((item) => item.mode === 'mock').length % historyMocks.length;
        return [{ id: `mock-${now.getTime()}`, endpoint: '/health', status: 'ok', statusCode: 200, mode: 'mock', latency: historyMocks[index], time: now }, ...items].slice(0, 30);
      });
    } else {
      setHistory((items) => [{ id: `offline-${now.getTime()}`, endpoint: '/health', status: 'error', mode: 'live', latency: duration, time: now }, ...items].slice(0, 30));
    }
    setChecking(false);
  }, [apiBaseUrl, mockMode]);

  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => { const timer = window.setInterval(refresh, 15_000); return () => window.clearInterval(timer); }, [refresh]);
  useEffect(() => { document.querySelector('.obs-scroll')?.scrollTo({ top: 0, behavior: 'smooth' }); }, [activeTab]);
  useEffect(() => {
    const keyHandler = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); searchRef.current?.focus(); }
      if (event.key === 'Escape') { setEditingEndpoint(false); searchRef.current?.blur(); }
    };
    window.addEventListener('keydown', keyHandler);
    return () => window.removeEventListener('keydown', keyHandler);
  }, []);

  const liveTelemetry = health.data?.observability || health.data?.telemetry || health.data?.metrics || null;
  const hasMockData = mockMode || !liveTelemetry;
  const statusOnline = health.status === 'ok';
  const modelRowsShown = useMemo(() => modelRows.filter((row) => !search || `${row.model} ${row.route}`.toLowerCase().includes(search.toLowerCase())), [search]);
  const topicsShown = useMemo(() => topicRows.filter((row) => !search || `${row.topic} ${row.document}`.toLowerCase().includes(search.toLowerCase())), [search]);
  const promptsShown = useMemo(() => promptRows.filter((row) => !search || `${row.id} ${row.intent} ${row.model} ${row.prompt}`.toLowerCase().includes(search.toLowerCase())), [search]);
  const healthRows = useMemo(() => history.filter((row) => healthFilter === 'all' || (healthFilter === 'ok' ? row.status === 'ok' : row.status !== 'ok')), [history, healthFilter]);
  const activeTitle = dashboardTabs.find((tab) => tab.id === activeTab)?.label || 'Overview';
  const cardDetails = {
    'Model & endpoint breakdown': { intro: 'Requests, latency, and success rates by model route.', rows: modelRows.map((row) => [row.model, `${row.requests} requests · ${row.latency} ms · ${row.success}% success`]) },
    'Request intent distribution': { intro: 'How requests are distributed across learning workflows.', rows: intents.map((row) => [row.label, `${row.count} requests · ${row.pct}%`]) },
    'Quality & retrieval': { intro: 'Demo answer quality signals and context retrieval timing.', rows: [...quality.map((row) => [row.label, `${row.value}% · ${row.delta}`]), ['Retrieval', '140 ms average'], ['Generation', '890 ms average'], ['Retrieved context', 'Top-K 3 · similarity 0.84']] },
    'Token usage': { intro: 'Hourly prompt and completion token volume.', rows: tokenBuckets.map((row) => [row.label, `${row.prompt * 10} prompt · ${row.completion * 10} completion tokens`]) },
    'System uptime & health': { intro: 'Current service reachability and configured health endpoint.', rows: [['Health status', statusOnline ? 'Online' : 'Offline'], ['Endpoint', `${apiBaseUrl}/health`], ['Last checked', checkedAt ? checkedAt.toLocaleTimeString() : 'Checking']] },
    'Error & fallback breakdown': { intro: 'Illustrative categories for failed or slow requests.', rows: errorSegments.map((row) => [row.label, `${row.count} events · ${row.pct}%`]) },
    'Pipeline stage latency': { intro: 'Average time spent at each step in a learner request.', rows: stages.map((row) => [`${row.label} · ${row.name}`, `${row.ms} ms`]) },
    'Recent health checks': { intro: 'Recent polling results for the configured health endpoint.', rows: history.slice(0, 8).map((row) => [row.time.toLocaleTimeString(), `${row.endpoint} · ${row.latency} ms · ${row.mode === 'mock' ? '200 mock' : row.status === 'ok' ? `${row.statusCode} OK` : 'Offline'}`]) },
    'Top retrieved topics': { intro: 'Frequently retrieved topics and their source material.', rows: topicRows.map((row) => [row.topic, `${row.document} · ${row.count} queries · ${row.similarity.toFixed(2)} similarity · ${row.tokens} tokens`]) },
    'Recent prompt logs': { intro: 'Illustrative trace previews. Live prompt details require an observability endpoint.', rows: promptRows.map((row) => [`${row.id} · ${row.time}`, `${row.intent} · ${row.model} · ${row.latency} · ${row.prompt}`]) },
  };

  useEffect(() => {
    const handleCardOpen = (event) => setSelectedCard(event.detail?.title || null);
    document.addEventListener('obs-card-open', handleCardOpen);
    return () => document.removeEventListener('obs-card-open', handleCardOpen);
  }, []);

  const toggleMock = (event) => {
    const enabled = event.target.checked;
    setMockMode(enabled);
    try { window.localStorage.setItem(MOCK_KEY, String(enabled)); } catch { /* Keep the toggle functional in private browsing. */ }
  };

  const saveEndpoint = (event) => {
    event.preventDefault(); setEndpointError('');
    try {
      const saved = saveApiBaseUrl(endpointDraft);
      setApiBaseUrl(saved); setEndpointDraft(saved); setEditingEndpoint(false);
    } catch (error) { setEndpointError(error.message || 'Enter a valid HTTP or HTTPS URL.'); }
  };

  return <main className={`obs-app ${sidebarCollapsed ? 'obs-app-collapsed' : ''}`} id="obs-overview">
    <aside className={`obs-sidebar ${sidebarCollapsed ? 'collapsed' : ''} ${mobileNavOpen ? 'mobile-open' : ''}`} aria-label="Developer dashboard navigation"><div className="obs-sidebar-brand"><Link to="/" className="obs-logo" aria-label="NEXORA home">N<span/></Link><div><b>NEXORA</b><small>Developer Console</small></div><button type="button" className="obs-sidebar-collapse" onClick={() => setSidebarCollapsed((value) => !value)} aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}><ChevronDown size={15}/></button></div><nav>{dashboardTabs.map(({ id, label, icon: Icon }) => <button key={id} type="button" className={activeTab === id ? 'active' : ''} onClick={() => { setActiveTab(id); setMobileNavOpen(false); }} title={sidebarCollapsed ? label : undefined}><Icon size={17}/><span>{label}</span></button>)}</nav><div className="obs-sidebar-foot"><span className={`obs-rail-health ${statusOnline ? 'online' : ''}`}/><span>{statusOnline ? 'Service online' : health.status === 'checking' ? 'Checking service' : 'Service offline'}</span></div></aside>
    {mobileNavOpen && <button type="button" className="obs-mobile-shade" aria-label="Close navigation" onClick={() => setMobileNavOpen(false)}/>}
    <section className="obs-main">
      <header className="obs-topbar"><div className="obs-heading"><button type="button" className="obs-mobile-menu" onClick={() => setMobileNavOpen(true)} aria-label="Open navigation"><LayoutDashboard size={18}/></button><div className="obs-heading-copy"><h1>{activeTitle}</h1><div className="obs-heading-meta"><Link to="/ask">← Back to Learner App</Link><span className="obs-heading-dot">·</span><span>AI learning &amp; model service monitor</span></div></div></div>
        <label className="obs-search"><Search size={15}/><input ref={searchRef} value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search traces, models, or endpoints..."/><kbd><Command size={10}/>K</kbd></label>
        <div className="obs-top-actions"><span className={`obs-service-status ${statusOnline ? 'online' : 'offline'}`} title={`Live check: ${new URL('health', `${apiBaseUrl.replace(/\/+$/, '')}/`).toString()}`}><i/>{health.status === 'checking' ? 'Checking' : statusOnline ? 'Online' : 'Offline'}</span><label className="obs-mock-toggle" title="Show illustrative analytics when live telemetry is unavailable"><input type="checkbox" checked={mockMode} onChange={toggleMock}/><span><i/></span><b>Mock Online Mode</b></label><button type="button" className="obs-refresh" onClick={refresh} disabled={checking} title="Refresh service health"><RefreshCw size={15} className={checking ? 'obs-spinning' : ''}/><span>Refresh</span></button></div>
      </header>

      <div className="obs-scroll">
        <div key={activeTab} className={`obs-content obs-view-${activeTab}`}>
          <div className="obs-page-context"><div><span className="obs-overline"><i/> OBSERVABILITY / LEARNING SERVICE</span><h2>{activeTab === 'overview' ? 'Model performance at a glance' : activeTitle}</h2><p>{activeTab === 'overview' ? 'A high-signal view of NEXORA service health and request flow.' : `Explore ${activeTitle.toLowerCase()} across NEXORA’s learning pipeline.`}</p></div><div className={`obs-data-source ${hasMockData ? 'demo' : 'live'}`}><i/>{mockMode ? 'MOCK MODE' : liveTelemetry ? 'LIVE TELEMETRY' : 'NO LIVE METRICS'}<small>{mockMode ? 'Illustrative analytics' : 'Health endpoint only'}</small></div></div>

          {!statusOnline && <div className="obs-offline-note" role="status"><AlertTriangle size={14}/><span>Health endpoint is offline at <code>{new URL('health', `${apiBaseUrl.replace(/\/+$/, '')}/`).host}/health</code>. {mockMode ? 'Charts are showing demo telemetry.' : 'Turn on Mock Mode to preview the analytics dashboard.'}</span><button type="button" onClick={() => { setEndpointDraft(apiBaseUrl); setEditingEndpoint(true); }}><Pencil size={12}/> Configure</button></div>}

          {activeTab === 'overview' && <>
            <section className="obs-kpi-strip" aria-label="Service summary metrics">
              <article className="obs-kpi-card"><small>AI SERVICE STATUS</small><b className={statusOnline ? 'online' : 'offline'}><i/>{statusOnline ? 'Online' : 'Offline'}</b><span>{new URL('health', `${apiBaseUrl.replace(/\/+$/, '')}/`).host}</span></article>
              <article className="obs-kpi-card"><small>ACTIVE MODEL</small><b><Cpu size={15}/> llama-3.1-8b-instruct</b><span>Guidance generation route</span></article>
              <article className="obs-kpi-card"><small>AVG RESPONSE LATENCY</small><b>1.03s <em>↓ 12%</em></b><span>Retrieval + generation</span></article>
              <article className="obs-kpi-card"><small>SYSTEM UPTIME</small><b>99.4%</b><span>Last 30 days</span></article>
            </section>
            <section className="obs-overview-grid">
              <ChartCard title="System health & latency" icon={HeartPulse} eyebrow="RECENT SERVICE CHECKS" className="obs-overview-health" action={<button type="button" className="obs-header-link" onClick={() => setActiveTab('health')}>View all logs <ArrowRight size={13}/></button>}><LineChart values={latencySeries.uptime} primary="#A855F7" label="Recent response stability trend"/><div className="obs-overview-checks">{(history.length ? history.slice(0, 3) : mockHealthData().slice(0, 3)).map((row) => <div key={row.id}><span><i className={row.status === 'ok' ? 'online' : ''}/>{row.time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span><code>/health</code><b>{row.latency} ms</b></div>)}</div></ChartCard>
            </section>
          </>}
          {!mockMode ? <div className="obs-no-metrics"><Activity size={23}/><b>{statusOnline ? 'Live service health is connected.' : 'Waiting for live service health.'}</b><p>The health endpoint is polled every 15 seconds. Detailed model, retrieval, and request metrics will appear here when the backend exposes the observability payload. Enable Mock Online Mode to preview the analytics views.</p><button type="button" onClick={() => { setMockMode(true); try { window.localStorage.setItem(MOCK_KEY, 'true'); } catch { /* no-op */ } }}>Enable Mock Online Mode</button></div> : <>
            {(activeTab === 'models' || activeTab === 'pipeline') && <section className="obs-grid obs-top-grid" id="obs-models" aria-label="Model and request overview">
              {activeTab === 'models' && <ChartCard title="Model & endpoint breakdown" icon={Cpu} eyebrow="RANKED BY REQUEST VOLUME" className="obs-card-models"><div className="obs-table-wrap"><table className="obs-table obs-model-table"><thead><tr><th>Model / Route</th><th>Requests</th><th>Avg latency</th><th>Success</th></tr></thead><tbody>{modelRowsShown.map((row) => <tr key={row.model}><td><span className="obs-model-name"><i style={{ background: row.color }}/><span><b>{row.model}</b><small>{row.route}</small></span></span></td><td className="obs-num">{row.requests.toLocaleString()}</td><td><span className="obs-latency-value">{row.latency}<small> ms</small></span><span className="obs-inline-bar"><i style={{ width: `${Math.max(12, Math.min(100, row.latency / 12))}%`, background: `linear-gradient(90deg,${row.color},#A855F7)` }}/></span></td><td><span className="obs-success">{row.success.toFixed(1)}%</span></td></tr>)}</tbody></table>{modelRowsShown.length === 0 && <p className="obs-table-empty">No model matches “{search}”.</p>}</div></ChartCard>}

              {activeTab === 'pipeline' && <ChartCard title="Request intent distribution" icon={Network} eyebrow="1,482 REQUESTS · LAST 24H" className="obs-card-intents"><div className="obs-donut-layout"><Donut segments={intents} centerTop="1,482" centerBottom="requests"/><div className="obs-legend">{intents.map((item) => <div key={item.label}><span><i style={{ background: item.color }}/>{item.label}</span><b>{item.pct}%</b></div>)}</div></div><div className="obs-intent-foot"><span><Activity size={12}/> Processed learning requests</span><b>+12.8%</b></div></ChartCard>}

              {activeTab === 'models' && <ChartCard title="Quality & retrieval" icon={Gauge} eyebrow="ANSWER GROUNDING SIGNALS" className="obs-card-quality"><div className="obs-rings-row">{quality.map((item) => <Ring key={item.label} {...item}/>)}</div><div className="obs-chart-separator"><span>Retrieval vs. generation</span><small>LATENCY · MS</small></div><LineChart values={latencySeries.retrieval} secondValues={latencySeries.generation} primary="#C084FC" secondary="#6366F1" label="Retrieval and LLM generation latency over time"/><div className="obs-chart-legend"><span><i style={{ background: '#C084FC' }}/>Retrieval</span><span><i style={{ background: '#6366F1' }}/>LLM generation</span><b>140 <small>/</small> 890 ms</b></div></ChartCard>}
            </section>}

            {(activeTab === 'usage' || activeTab === 'health' || activeTab === 'pipeline') && <section className="obs-grid obs-middle-grid" id="obs-health" aria-label="Health and latency analytics">
              {activeTab === 'usage' && <ChartCard title="Token usage" icon={BarChart3} eyebrow="PROMPT VS. COMPLETION" className="obs-card-tokens"><div className="obs-legend obs-token-legend"><span><i style={{ background: '#8B5CF6' }}/>Prompt tokens</span><span><i style={{ background: '#38BDF8' }}/>Completion tokens</span><b>Avg <strong>420</strong> / <strong>185</strong></b></div><div className="obs-bars" role="img" aria-label="Grouped bar chart of prompt and completion tokens by hour">{tokenBuckets.map((bucket) => <div className="obs-bar-group" key={bucket.label} title={`${bucket.label}: ${bucket.prompt * 10} prompt tokens, ${bucket.completion * 10} completion tokens`}><div className="obs-bar-pair"><i className="prompt" style={{ height: `${bucket.prompt}%` }}/><i className="completion" style={{ height: `${bucket.completion}%` }}/></div><small>{bucket.label.slice(0, 2)}</small></div>)}</div><div className="obs-axis-note"><span>09:00</span><span>12:00</span><span>16:00</span></div></ChartCard>}

              {activeTab === 'health' && <ChartCard title="System uptime & health" icon={HeartPulse} eyebrow="SERVICE AVAILABILITY" className="obs-card-uptime"><div className="obs-uptime-head"><div><strong>{mockMode ? '99.4%' : liveTelemetry?.uptime ?? '—'}<small>%</small></strong><span className="obs-positive"><ArrowUpRight size={12}/> +0.6%</span></div><button type="button" className="obs-health-pill" onClick={() => { setEndpointDraft(apiBaseUrl); setEditingEndpoint(true); }}><i className={statusOnline ? 'online' : ''}/><span>Health endpoint<small>{new URL('health', `${apiBaseUrl.replace(/\/+$/, '')}/`).host} · {statusOnline ? '200 OK' : 'offline'}</small></span><Pencil size={12}/></button></div><LineChart values={latencySeries.uptime} primary="#A855F7" label="Service uptime trend over the last twelve hours"/><div className="obs-chart-legend"><span><i style={{ background: '#A855F7' }}/>API response stability</span><small>LAST 12 HOURS</small></div></ChartCard>}

              {activeTab === 'pipeline' && <ChartCard title="Error & fallback breakdown" icon={AlertTriangle} eyebrow="24 REQUESTS · 1.6% OF TOTAL" className="obs-card-errors"><div className="obs-error-layout"><Donut segments={errorSegments} centerTop={mockMode ? '24' : (liveTelemetry?.failed ?? '—')} centerBottom="failed / slow"/><div className="obs-legend">{errorSegments.map((item) => <div key={item.label}><span><i style={{ background: item.color }}/>{item.label}</span><b>{item.pct}%</b></div>)}</div></div><div className="obs-error-note"><span><i/>Within expected bounds</span><small>Fallbacks handled gracefully</small></div></ChartCard>}
            </section>}

            {(activeTab === 'pipeline' || activeTab === 'health' || activeTab === 'usage') && <section className="obs-grid obs-bottom-grid" id="obs-pipeline" aria-label="Pipeline and retrieved knowledge details">
              {activeTab === 'pipeline' && <ChartCard title="Pipeline stage latency" icon={Workflow} eyebrow="END-TO-END REQUEST FLOW" className="obs-card-pipeline"><div className="obs-stage-total"><span>Avg total response</span><b>1,030 <small>ms</small></b></div><div className="obs-stage-list">{stages.map((stage) => <div className="obs-stage" key={stage.label}><span className="obs-stage-id">{stage.label}</span><div><b>{stage.name}</b><span className="obs-stage-track"><i style={{ width: `${Math.max(5, stage.ms / 10.3)}%`, background: `linear-gradient(90deg,${stage.color},#8B5CF6)` }}/></span></div><strong>{stage.ms}<small> ms</small></strong></div>)}</div></ChartCard>}

              {activeTab === 'health' && <ChartCard title="Recent health checks" icon={ShieldCheck} eyebrow="ENDPOINT STATUS" className="obs-card-health"><div className="obs-health-filters">{[['all','All'],['ok','200 OK'],['failed','Failed']].map(([id,label]) => <button key={id} type="button" className={healthFilter === id ? 'active' : ''} onClick={() => setHealthFilter(id)}>{label}</button>)}</div><div className="obs-table-wrap"><table className="obs-table"><thead><tr><th>Time</th><th>Endpoint</th><th>Latency</th><th>Status</th></tr></thead><tbody>{healthRows.map((item) => <tr key={item.id}><td className="obs-muted-cell">{item.time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</td><td><code>/health</code></td><td className="obs-num">{item.latency} ms</td><td><span className={`obs-status-cell ${item.status === 'ok' ? 'ok' : 'bad'}`}><i/>{item.mode === 'mock' ? '200 mock' : item.status === 'ok' ? `${item.statusCode} OK` : 'Offline'}</span></td></tr>)}</tbody></table>{healthRows.length === 0 && <div className="obs-table-empty">No checks match this filter.</div>}</div><div className="obs-card-footer"><span><i className={statusOnline ? 'online' : ''}/>{statusOnline ? 'Endpoint responding' : 'Endpoint unavailable'}</span><span>Auto-check · 15 sec</span></div></ChartCard>}

              {activeTab === 'usage' && <ChartCard title="Top retrieved topics" icon={Database} eyebrow="KNOWLEDGE BASE ACTIVITY" className="obs-card-topics"><div className="obs-table-wrap"><table className="obs-table obs-topic-table"><thead><tr><th>Topic / Document</th><th>Queries</th><th>Similarity</th><th>Tokens</th></tr></thead><tbody>{topicsShown.map((row) => <tr key={row.topic}><td><span className="obs-topic-name"><b>{row.topic}</b><small>{row.document}</small></span></td><td className="obs-num">{row.count}</td><td><span className="obs-similarity"><i><b style={{ width: `${row.similarity * 100}%` }}/></i>{row.similarity.toFixed(2)}</span></td><td className="obs-num">{row.tokens}</td></tr>)}</tbody></table>{topicsShown.length === 0 && <p className="obs-table-empty">No topic matches “{search}”.</p>}</div></ChartCard>}
            </section>}

            {activeTab === 'health' && <section className="obs-card obs-prompt-logs" id="obs-logs" tabIndex={0} onClick={(event) => { if (!event.target.closest('button, a, input, label')) setSelectedCard('Recent prompt logs'); }} onKeyDown={(event) => { if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) { event.preventDefault(); setSelectedCard('Recent prompt logs'); } }}><header className="obs-card-head"><div><span className="obs-card-icon"><FileSearch size={15}/></span><div><small>TRACE ACTIVITY</small><h2>Recent prompt logs</h2></div></div><span className="obs-card-open-hint">View details <ArrowUpRight size={11}/></span><span className="obs-log-count">{promptsShown.length} traces shown</span></header><div className="obs-table-wrap"><table className="obs-table obs-logs-table"><thead><tr><th>Trace / Time</th><th>Intent</th><th>Prompt preview</th><th>Model</th><th>Latency</th><th>Status</th></tr></thead><tbody>{promptsShown.map((row) => <tr key={row.id}><td><b className="obs-trace-id">{row.id}</b><small className="obs-time-sub">{row.time}</small></td><td><span className="obs-intent-tag">{row.intent}</span></td><td className="obs-prompt-preview">{row.prompt}</td><td>{row.model}</td><td className="obs-num">{row.latency}</td><td><span className="obs-status-cell ok"><i/>{row.status}</span></td></tr>)}</tbody></table>{promptsShown.length === 0 && <div className="obs-table-empty">No prompt logs match “{search}”.</div>}</div><p className="obs-privacy-note"><ShieldCheck size={12}/> Illustrative trace previews only. Live prompt logs require an observability endpoint.</p></section>}
          </>}
          <footer className="obs-footer"><span>NEXORA MODEL OBSERVABILITY</span><span>Last health check {checkedAt ? checkedAt.toLocaleTimeString() : '—'} <i/> {checking ? 'Refreshing' : statusOnline ? 'Live health' : 'Health offline'}</span></footer>
        </div>
      </div>

      {selectedCard && <div className="obs-drawer-shade" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedCard(null); }}><aside className="obs-detail-drawer" role="dialog" aria-modal="true" aria-labelledby="obs-detail-title"><header><div><small>OBSERVABILITY DETAIL</small><h2 id="obs-detail-title">{selectedCard}</h2></div><button type="button" onClick={() => setSelectedCard(null)} aria-label="Close details"><X size={16}/></button></header><p>{cardDetails[selectedCard]?.intro}</p><div className="obs-detail-source"><i/>{mockMode ? 'DEMO TELEMETRY' : statusOnline ? 'LIVE SERVICE HEALTH' : 'SERVICE OFFLINE'}<span>{selectedCard === 'System uptime & health' || selectedCard === 'Recent health checks' ? 'Health endpoint' : 'NEXORA learning service'}</span></div><div className="obs-detail-rows">{(cardDetails[selectedCard]?.rows || []).map(([label, value]) => <div key={`${label}-${value}`}><b>{label}</b><span>{value}</span></div>)}</div><footer>Mock Mode metrics are illustrative and are not live learner data.</footer></aside></div>}
      {editingEndpoint && <div className="obs-modal-shade" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditingEndpoint(false); }}><section className="obs-modal" role="dialog" aria-modal="true" aria-labelledby="obs-url-title"><header><div><small>CONNECTION SETTINGS</small><h2 id="obs-url-title">Health endpoint</h2></div><button type="button" onClick={() => setEditingEndpoint(false)} aria-label="Close"><X size={16}/></button></header><p>Set the API base URL for live health checks and service requests. This setting is saved in this browser.</p><form onSubmit={saveEndpoint}><label>API base URL<input autoFocus value={endpointDraft} onChange={(event) => setEndpointDraft(event.target.value)} placeholder="http://localhost:3001"/></label><small className="obs-url-hint">Examples: http://localhost:3001 · https://api.example.com</small>{endpointError && <span className="obs-url-error" role="alert">{endpointError}</span>}<div><button type="button" onClick={() => setEditingEndpoint(false)}>Cancel</button><button type="submit">Save &amp; refresh</button></div></form></section></div>}
    </section>
  </main>;
}

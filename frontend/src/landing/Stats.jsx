import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Activity, Clock, FileCheck2, Link2, LayoutGrid, AlertTriangle, FileSearch, History, Plus, Search } from 'lucide-react';

const views = {
  triage: {
    label: 'Live triage',
    stats: [
      { label: 'Open incidents', value: 14, suffix: '', icon: Activity, tone: 'p' },
      { label: 'Avg. time to triage', value: 3, suffix: ' min', icon: Clock, tone: 'b' },
      { label: 'Auto-triaged', value: 91, suffix: '%', icon: FileCheck2, tone: 'g' },
      { label: 'Services watched', value: 63, suffix: '', icon: Link2, tone: 'o' },
    ],
    weekly: [30, 24, 36, 28, 40, 34, 46, 38, 50, 44, 58, 52],
    sources: [{ name: 'Alerts', v: 88 }, { name: 'Metrics', v: 74 }, { name: 'Traces', v: 61 }, { name: 'Deploys', v: 45 }],
  },
  evidence: {
    label: 'Evidence trail',
    stats: [
      { label: 'Evidence items', value: 42, suffix: 'k', icon: Link2, tone: 'o' },
      { label: 'Avg. time to evidence', value: 2, suffix: ' min', icon: Clock, tone: 'b' },
      { label: 'Answers with evidence', value: 97, suffix: '%', icon: FileCheck2, tone: 'g' },
      { label: 'Incidents linked', value: 1284, suffix: '', icon: Activity, tone: 'p' },
    ],
    weekly: [12, 20, 26, 24, 38, 42, 40, 55, 52, 66, 70, 80],
    sources: [{ name: 'Runbooks', v: 82 }, { name: 'Logs', v: 67 }, { name: 'Past incidents', v: 54 }, { name: 'Tickets', v: 38 }],
  },
  audit: {
    label: 'Audit ready',
    stats: [
      { label: 'Actions logged', value: 9, suffix: 'k', icon: Activity, tone: 'p' },
      { label: 'Avg. approval time', value: 5, suffix: ' min', icon: Clock, tone: 'b' },
      { label: 'Actions approved', value: 99, suffix: '%', icon: FileCheck2, tone: 'g' },
      { label: 'Rollbacks available', value: 100, suffix: '%', icon: Link2, tone: 'o' },
    ],
    weekly: [20, 22, 28, 26, 32, 36, 34, 42, 46, 44, 52, 58],
    sources: [{ name: 'Approvals', v: 96 }, { name: 'Rollbacks', v: 71 }, { name: 'Rejections', v: 22 }, { name: 'Escalations', v: 15 }],
  },
  sample: {
    label: 'Sample data',
    stats: [
      { label: 'Incidents analysed', value: 1284, suffix: '', icon: Activity, tone: 'p' },
      { label: 'Avg. time to root cause', value: 8, suffix: ' min', icon: Clock, tone: 'b' },
      { label: 'Answers with evidence', value: 97, suffix: '%', icon: FileCheck2, tone: 'g' },
      { label: 'Sources linked', value: 42, suffix: 'k', icon: Link2, tone: 'o' },
    ],
    weekly: [18, 26, 22, 34, 30, 44, 38, 52, 47, 61, 56, 72],
    sources: [{ name: 'Runbooks', v: 82 }, { name: 'Logs', v: 67 }, { name: 'Past incidents', v: 54 }, { name: 'Tickets', v: 38 }],
  },
};

const nav = [
  { label: 'Overview', icon: LayoutGrid, to: '/overview', on: true },
  { label: 'Incidents', icon: AlertTriangle, to: '/incidents' },
  { label: 'Evidence', icon: FileSearch, to: '/knowledge' },
  { label: 'History', icon: History, to: '/history' },
];

const recent = [
  { t: 'Payment API latency spike', m: '2 min ago' },
  { t: 'Checkout 5xx errors', m: '1 hour ago' },
  { t: 'Queue backlog in workers', m: '3 hours ago' },
];

function useInView(ref) {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setSeen(true), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  return seen;
}

function Counter({ to, suffix, run }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!run) return undefined;
    let raf;
    const start = performance.now();
    const tick = (t) => {
      const p = Math.min((t - start) / 1600, 1);
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [run, to]);
  return <span>{n.toLocaleString('en-IN')}{suffix}</span>;
}

export default function Stats() {
  const ref = useRef(null);
  const seen = useInView(ref);
  const navigate = useNavigate();
  const [view, setView] = useState('sample');
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const { stats, weekly, sources } = views[view];
  const shown = useMemo(() => recent.filter((r) => r.t.toLowerCase().includes(query.trim().toLowerCase())), [query]);

  const share = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/#analytics`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      window.prompt('Copy this link', `${window.location.origin}/#analytics`);
    }
  };

  const exportCsv = () => {
    const rows = [
      ['Section', 'Name', 'Value'],
      ...stats.map((x) => ['Stat', x.label, `${x.value}${x.suffix}`]),
      ...weekly.map((v, i) => ['Weekly', `Week ${i + 1}`, v]),
      ...sources.map((x) => ['Source', x.name, `${x.v}%`]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexora-${view}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const max = Math.max(...weekly);
  const pts = weekly.map((v, i) => [(i / (weekly.length - 1)) * 600, 170 - (v / max) * 150]);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
  const area = `${line} L600 180 L0 180 Z`;

  return (
    <section id="analytics" className="lp-an" ref={ref}>
      <div className="lp-an-blob lp-an-blob-1" />
      <div className="lp-an-blob lp-an-blob-2" />

      <div className="lp-an-head">
        <p>ANALYTICS</p>
        <h3>NEXORA in numbers</h3>
        <div className="lp-an-chips">
          {Object.entries(views).map(([id, v]) => (
            <button key={id} type="button" aria-pressed={view === id} className={view === id ? 'on' : ''} onClick={() => setView(id)}>{v.label}</button>
          ))}
        </div>
      </div>

      <div className={`lp-win ${seen ? 'run' : ''}`}>
        <div className="lp-win-bar"><i /><i /><i /></div>
        <div className="lp-win-body">
          <aside className="lp-win-side">
            <div className="lp-win-brand"><b>NX</b><span>NEXORA<small>Incident Intelligence</small></span></div>
            <button type="button" className="lp-win-new" onClick={() => navigate('/workspace')}><Plus size={14} /> New investigation</button>
            <label className="lp-win-search">
              <Search size={13} />
              <input value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && navigate('/incidents')} placeholder="Search incidents…" aria-label="Search incidents" />
            </label>
            <nav>
              {nav.map(({ label, icon: Icon, on, to }) => (
                <Link key={label} to={to} className={on ? 'on' : ''}><Icon size={15} />{label}</Link>
              ))}
            </nav>
            <div className="lp-win-recent">
              <small>Recent incidents</small>
              {shown.map((r) => (
                <Link key={r.t} to="/incidents"><span>{r.t}</span><em>{r.m}</em></Link>
              ))}
              {shown.length === 0 && <p className="lp-win-none">No matching incidents</p>}
            </div>
          </aside>

          <div className="lp-win-main">
            <div className="lp-win-top">
              <Link to="/overview" className="lp-win-pill"><i />NEXORA</Link>
              <div><button type="button" className="lp-btn" onClick={share}>{copied ? 'Link copied' : 'Share'}</button><button type="button" className="lp-btn" onClick={exportCsv}>Export</button></div>
            </div>
            <h4>Hello, <em>Team</em></h4>
            <p className="lp-win-sub">Here&rsquo;s how incident response looks today</p>

            <div className="lp-win-stats" key={`s-${view}`}>
              {stats.map(({ label, value, suffix, icon: Icon, tone }) => (
                <div key={label} className="lp-win-stat">
                  <span className={`ico ${tone}`}><Icon size={18} /></span>
                  <div>
                    <b><Counter to={value} suffix={suffix} run={seen} /></b>
                    <small>{label}</small>
                  </div>
                </div>
              ))}
            </div>

            <div className="lp-win-grid" key={`g-${view}`}>
              <div className="lp-win-card">
                <div className="lp-win-card-t">Incidents resolved per week</div>
                <svg viewBox="0 0 600 190" preserveAspectRatio="none">
                  <defs>
                    <linearGradient id="lpAreaL" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stopColor="#7c5cff" stopOpacity=".35" />
                      <stop offset="1" stopColor="#7c5cff" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  {[40, 90, 140].map((y) => <line key={y} x1="0" x2="600" y1={y} y2={y} stroke="rgba(80,60,160,.12)" />)}
                  <path d={area} fill="url(#lpAreaL)" className="lp-area" />
                  <path d={line} fill="none" stroke="#7c5cff" strokeWidth="2.5" pathLength="1" className="lp-line" />
                </svg>
                <div className="lp-win-x"><span>Week 1</span><span>Week 12</span></div>
              </div>
              <div className="lp-win-card">
                <div className="lp-win-card-t">Evidence sources used</div>
                <div className="lp-bars">
                  {sources.map((s) => (
                    <div key={s.name}>
                      <span>{s.name}<em>{s.v}%</em></span>
                      <i><u style={{ '--w': `${s.v}%` }} /></i>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
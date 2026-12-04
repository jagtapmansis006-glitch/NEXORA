import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, Clock, FileCheck2, Server } from 'lucide-react';
import { useApp } from '../context/AppContext';
import './overview.css';

const CLOSED = ['resolved', 'mitigated', 'closed'];
const WEEK = 7 * 86400000;

function useCount(target, run = true) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!run) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setN(target); return undefined; }
    let raf;
    const t0 = performance.now();
    const tick = (t) => {
      const p = Math.min((t - t0) / 900, 1);
      setN(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, run]);
  return n;
}

function duration(ms) {
  const m = Math.round(ms / 60000);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ${m % 60}m`;
  return `${Math.floor(h / 24)}d ${h % 24}h`;
}

function Stat({ to, icon: Icon, tone, label, value, text }) {
  const n = useCount(value ?? 0, text == null);
  return (
    <Link to={to} className="ov-stat">
      <span className={`ico ${tone}`}><Icon size={18} /></span>
      <div><b>{text ?? n.toLocaleString('en-IN')}</b><small>{label}</small></div>
    </Link>
  );
}

export default function OverviewInsights({ selectedService, onSelectService }) {
  const { incidents, services, evidence } = useApp();
  const [weeks, setWeeks] = useState(8);
  const [hi, setHi] = useState(null);
  const [grown, setGrown] = useState(false);
  useEffect(() => { const t = setTimeout(() => setGrown(true), 80); return () => clearTimeout(t); }, []);

  const closed = useMemo(() => incidents.filter((i) => CLOSED.includes(i.status)), [incidents]);
  const avgResolve = useMemo(() => {
    const spans = closed.map((i) => new Date(i.lastUpdated) - new Date(i.startedAt)).filter((v) => v > 0);
    return spans.length ? duration(spans.reduce((a, b) => a + b, 0) / spans.length) : '—';
  }, [closed]);

  const series = useMemo(() => {
    const now = Date.now();
    return Array.from({ length: weeks }, (_, i) => {
      const start = now - (weeks - i) * WEEK;
      const inWeek = (iso) => { const t = new Date(iso).getTime(); return t >= start && t < start + WEEK; };
      return {
        label: i === weeks - 1 ? 'This week' : `${weeks - 1 - i}w ago`,
        opened: incidents.filter((x) => inWeek(x.startedAt)).length,
        resolved: closed.filter((x) => inWeek(x.lastUpdated)).length,
      };
    });
  }, [incidents, closed, weeks]);

  const byService = useMemo(() => {
    const map = {};
    incidents.forEach((i) => { if (i.service) map[i.service] = (map[i.service] || 0) + 1; });
    return Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [incidents]);

  const W = 600, H = 200, pad = { l: 28, r: 10, t: 14, b: 26 };
  const yMax = Math.max(3, Math.ceil(Math.max(...series.flatMap((s) => [s.opened, s.resolved])) / 3) * 3);
  const x = (i) => pad.l + (i / Math.max(1, weeks - 1)) * (W - pad.l - pad.r);
  const y = (v) => pad.t + (H - pad.t - pad.b) * (1 - v / yMax);
  const path = (k) => series.map((s, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(s[k]).toFixed(1)}`).join(' ');
  const area = `${path('opened')} L${x(weeks - 1)} ${y(0)} L${x(0)} ${y(0)} Z`;
  const empty = series.every((s) => s.opened === 0 && s.resolved === 0);

  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    setHi(Math.max(0, Math.min(weeks - 1, Math.round(((px - pad.l) / (W - pad.l - pad.r)) * (weeks - 1)))));
  };

  return (
    <section className="ov-wrap" aria-label="Overview in numbers">
      <div className="ov-stats">
        <Stat to="/incidents" icon={Activity} tone="p" label="Incidents analysed" value={incidents.length} />
        <Stat to="/history" icon={Clock} tone="b" label="Avg. time to resolution" text={avgResolve} />
        <Stat to="/knowledge" icon={FileCheck2} tone="g" label="Evidence items" value={evidence?.length || 0} />
        <Stat to="/incidents" icon={Server} tone="o" label="Services monitored" value={services.length} />
      </div>

      <div className="ov-grid">
        <div className="ov-card">
          <div className="ov-card-head">
            <h4>Incidents per week</h4>
            <div className="ov-tabs">
              {[4, 8, 12].map((n) => (
                <button key={n} type="button" className={weeks === n ? 'on' : ''} onClick={() => { setWeeks(n); setHi(null); }}>{n}W</button>
              ))}
            </div>
          </div>
          <div className="ov-legend"><span><i className="a" /> Opened</span><span><i className="b" /> Resolved</span></div>
          <div className="ov-chart-wrap">
            <svg viewBox={`0 0 ${W} ${H}`} className="ov-chart" onMouseMove={onMove} onMouseLeave={() => setHi(null)} role="img" aria-label="Incidents opened and resolved per week">
              <defs>
                <linearGradient id="ovArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" style={{ stopColor: 'var(--color-accent)', stopOpacity: 0.3 }} />
                  <stop offset="100%" style={{ stopColor: 'var(--color-accent)', stopOpacity: 0 }} />
                </linearGradient>
              </defs>
              {[0, 1, 2, 3].map((t) => {
                const v = Math.round((yMax / 3) * t);
                return <g key={t}><line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} className="ov-grid-l" /><text x={pad.l - 6} y={y(v) + 3.5} textAnchor="end" className="ov-axis">{v}</text></g>;
              })}
              <path d={area} fill="url(#ovArea)" />
              <path d={path('opened')} className="ov-line a" />
              <path d={path('resolved')} className="ov-line b" />
              {series.map((s, i) => ((i % Math.ceil(weeks / 6) === 0 && i <= weeks - 3) || i === weeks - 1) && <text key={s.label} x={x(i)} y={H - 7} textAnchor={i === 0 ? 'start' : i === weeks - 1 ? 'end' : 'middle'} className="ov-axis">{s.label}</text>)}
              {hi != null && (
                <g>
                  <line x1={x(hi)} x2={x(hi)} y1={pad.t} y2={y(0)} className="ov-guide" />
                  <circle cx={x(hi)} cy={y(series[hi].opened)} r="5" className="ov-dot a" />
                  <circle cx={x(hi)} cy={y(series[hi].resolved)} r="5" className="ov-dot b" />
                  <g transform={`translate(${Math.min(Math.max(x(hi) - 62, pad.l), W - pad.r - 124)},${pad.t})`}>
                    <rect width="124" height="44" rx="8" className="ov-tip" />
                    <text x="10" y="17" className="ov-tip-t">{series[hi].label}</text>
                    <text x="10" y="34" className="ov-tip-s">{series[hi].opened} opened · {series[hi].resolved} resolved</text>
                  </g>
                </g>
              )}
            </svg>
            {empty && <div className="ov-empty">No incidents in this period</div>}
          </div>
        </div>

        <div className="ov-card">
          <div className="ov-card-head"><h4>Incidents by service</h4><small>Click to filter</small></div>
          {byService.length === 0 ? (
            <div className="ov-empty-static">No incident data yet</div>
          ) : (
            <div className="ov-bars">
              {byService.map(([name, n]) => {
                const pct = Math.round((n / incidents.length) * 100);
                return (
                  <button key={name} type="button" className={`ov-bar-row ${selectedService === name ? 'on' : ''}`} onClick={() => onSelectService?.(name)}>
                    <span>{name}<em>{n} · {pct}%</em></span>
                    <i><u style={{ width: grown ? `${Math.max(6, pct)}%` : '0%' }} /></i>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

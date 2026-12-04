import { useEffect, useMemo, useState } from 'react';
import CursorReactiveCard from '../components/CursorReactiveCard';

const DAY = 86400000;

/** Animated ring gauge. pct = null renders an empty ring with a dash. */
export function Donut({ id, pct, label, sub, tone = 'accent' }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setV(pct ?? 0), 80);
    return () => clearTimeout(t);
  }, [pct]);
  const r = 44;
  const c = 2 * Math.PI * r;
  return (
    <div className="an-gauge">
      <svg viewBox="0 0 120 120" className="an-donut" role="img" aria-label={`${label}: ${pct == null ? 'no data' : `${pct}%`}`}>
        <defs>
          <linearGradient id={`gd-${id}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" style={{ stopColor: `var(--color-${tone})` }} />
            <stop offset="100%" style={{ stopColor: `var(--color-${tone}-dim)` }} />
          </linearGradient>
        </defs>
        <circle cx="60" cy="60" r={r} className="an-donut-track" />
        <circle cx="60" cy="60" r={r} className="an-donut-bar" stroke={`url(#gd-${id})`} strokeDasharray={c} strokeDashoffset={c * (1 - v / 100)} transform="rotate(-90 60 60)" />
        <text x="60" y="67" textAnchor="middle" className="an-donut-val">{pct == null ? '—' : `${pct}%`}</text>
      </svg>
      <b>{label}</b>
      <small>{sub}</small>
    </div>
  );
}

/** Grouped bars per day (critical / high / other) with clickable day tabs. */
export function WeeklyBars({ incidents }) {
  const days = useMemo(() => {
    const t0 = new Date();
    t0.setHours(0, 0, 0, 0);
    const arr = Array.from({ length: 7 }, (_, i) => {
      const start = t0.getTime() - (6 - i) * DAY;
      return { start, label: new Date(start).toLocaleDateString('en-US', { weekday: 'short' }), c: 0, h: 0, o: 0 };
    });
    incidents.forEach((inc) => {
      const t = new Date(inc.startedAt).getTime();
      const d = arr.find((x) => t >= x.start && t < x.start + DAY);
      if (!d) return;
      if (inc.severity === 'critical') d.c += 1;
      else if (inc.severity === 'high') d.h += 1;
      else d.o += 1;
    });
    return arr;
  }, [incidents]);

  const totals = days.map((d) => d.c + d.h + d.o);
  const week = days.reduce((a, d) => ({ c: a.c + d.c, h: a.h + d.h, o: a.o + d.o }), { c: 0, h: 0, o: 0 });
  const empty = totals.every((t) => t === 0);
  const [sel, setSel] = useState(null);
  const active = sel ?? (empty ? 6 : totals.indexOf(Math.max(...totals)));
  const ghostVals = [[2, 3, 1], [3, 1, 2], [1, 2, 2], [3, 2, 1], [2, 3, 2], [1, 1, 2], [2, 2, 1]];

  const W = 640, H = 220, pad = { l: 8, r: 8, t: 30, b: 8 };
  const innerW = W - pad.l - pad.r;
  const innerH = H - pad.t - pad.b;
  const slot = innerW / 7;
  const bw = Math.min(18, slot * 0.22);
  const gap = 4;
  const yMax = Math.max(4, ...days.flatMap((d) => [d.c, d.h, d.o]));
  const y = (v) => pad.t + innerH - (v / yMax) * innerH;
  const keys = ['c', 'h', 'o'];

  return (
    <CursorReactiveCard as="section" className="an-card an-chart-card an-pad">
      <div className="an-card-head">
        <h3>Weekly incidents by severity</h3>
        <span className="an-tag"><i /> {days[active].label} · {totals[active]}</span>
      </div>
      <div className="an-legend">
        <span><i className="sq c" /> Critical <b>{week.c}</b></span>
        <span><i className="sq h" /> High <b>{week.h}</b></span>
        <span><i className="sq o" /> Other <b>{week.o}</b></span>
        <span className="an-legend-total">Total <b>{week.c + week.h + week.o}</b></span>
      </div>
      <div className="an-chart-wrap">
        <svg className="an-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Incidents per day by severity">
          <defs>
            {[['c', 'danger'], ['h', 'orange'], ['o', 'accent']].map(([k, t]) => (
              <linearGradient key={k} id={`wb-${k}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" style={{ stopColor: `var(--color-${t})` }} />
                <stop offset="100%" style={{ stopColor: `var(--color-${t}-dim)`, stopOpacity: 0.55 }} />
              </linearGradient>
            ))}
          </defs>
          {days.map((d, i) => {
            const cx = pad.l + slot * i + slot / 2;
            const gw = bw * 3 + gap * 2;
            const vals = empty ? ghostVals[i] : [d.c, d.h, d.o];
            const on = i === active;
            const top = Math.min(...vals.map(y));
            return (
              <g key={d.start} className={empty ? 'an-ghost' : ''} onClick={() => setSel(i)} style={{ cursor: 'pointer' }}>
                <rect x={pad.l + slot * i + 4} y={pad.t - 6} width={slot - 8} height={innerH + 6} rx="10" className={on ? 'an-col on' : 'an-col'} />
                {vals.map((v, j) => (
                  <rect
                    key={keys[j]}
                    x={cx - gw / 2 + j * (bw + gap)}
                    y={y(v)}
                    width={bw}
                    height={Math.max(v ? 3 : 0, y(0) - y(v))}
                    rx="5"
                    fill={`url(#wb-${keys[j]})`}
                    opacity={on ? 1 : 0.5}
                    className="an-gbar"
                  />
                ))}
                {on && !empty && (
                  <g>
                    <rect x={cx - 17} y={top - 24} width="34" height="18" rx="9" className="an-bubble" />
                    <text x={cx} y={top - 11.5} textAnchor="middle" className="an-bubble-t">{totals[i]}</text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>
        {empty && <div className="an-chart-empty">No incidents in the last 7 days</div>}
      </div>
      <div className="an-daytabs" role="tablist">
        {days.map((d, i) => (
          <button key={d.start} type="button" role="tab" aria-selected={i === active} className={i === active ? 'on' : ''} onClick={() => setSel(i)}>{d.label}</button>
        ))}
      </div>
    </CursorReactiveCard>
  );
}

/** Vertical bars per service with an Error rate / p99 toggle. */
export function ServiceBars({ services }) {
  const [metric, setMetric] = useState('errorRate');
  const [on, setOn] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setOn(true), 80);
    return () => clearTimeout(t);
  }, []);
  const list = useMemo(() => [...services].sort((a, b) => Number(b[metric]) - Number(a[metric])).slice(0, 7), [services, metric]);
  const max = Math.max(...list.map((s) => Number(s[metric]) || 0), 0.0001);
  const fmt = (v) => (metric === 'errorRate' ? `${Number(v).toFixed(1)}%` : `${Math.round(v)}ms`);

  return (
    <CursorReactiveCard as="section" className="an-card an-chart-card an-pad">
      <div className="an-card-head">
        <h3>Services compared</h3>
        <div className="an-tabs">
          <button type="button" className={metric === 'errorRate' ? 'on' : ''} onClick={() => setMetric('errorRate')}>Error rate</button>
          <button type="button" className={metric === 'latencyP99' ? 'on' : ''} onClick={() => setMetric('latencyP99')}>p99</button>
        </div>
      </div>
      {list.length === 0 ? (
        <div className="an-vbars-empty">No service data received</div>
      ) : (
        <div className="an-vbars">
          {list.map((s) => {
            const v = Number(s[metric]) || 0;
            return (
              <div className="an-vbar" key={s.name} title={`${s.name}: ${fmt(v)}`}>
                <span className="val">{fmt(v)}</span>
                <div className="col"><i className={s.health === 'healthy' ? '' : 'bad'} style={{ height: on ? `${Math.max(6, (v / max) * 100)}%` : '0%' }} /></div>
                <em>{s.name}</em>
              </div>
            );
          })}
        </div>
      )}
    </CursorReactiveCard>
  );
}

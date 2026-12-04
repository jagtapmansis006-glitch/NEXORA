import { useEffect, useState } from 'react';
import { Activity, Pause, Play, RotateCcw, SkipBack, SkipForward } from 'lucide-react';

function buildPath(values, width = 360, height = 74, inset = 5) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  return values.map((value, index) => {
    const x = inset + (index / Math.max(values.length - 1, 1)) * (width - inset * 2);
    const y = height - inset - ((value - min) / span) * (height - inset * 2);
    return `${index === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join(' ');
}

export default function IncidentReplay({ incident, timeline = [], services = [] }) {
  const [expanded, setExpanded] = useState(false);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const service = services.find((item) => item.name === incident.service || item.id === incident.service);
  const steps = timeline;
  const errorHistory = (service?.errorRateHistory || []).map((item) => Number(item?.value ?? item)).filter(Number.isFinite);
  const latencyHistory = (service?.latencyHistory || []).map((item) => Number(item?.value ?? item)).filter(Number.isFinite);

  useEffect(() => setStep((current) => Math.min(current, Math.max(steps.length - 1, 0))), [steps.length]);

  useEffect(() => {
    if (!playing) return undefined;
    if (!steps.length || step >= steps.length - 1) {
      setPlaying(false);
      return undefined;
    }
    const timer = window.setTimeout(() => setStep((current) => Math.min(current + 1, steps.length - 1)), 1500);
    return () => window.clearTimeout(timer);
  }, [playing, step, steps.length]);

  const goTo = (nextStep) => {
    setStep(Math.max(0, Math.min(nextStep, steps.length - 1)));
    setPlaying(false);
  };

  return (
    <section className={`incident-replay ${expanded ? 'is-open' : ''}`}>
      <div className="incident-replay-header">
        <div className="incident-replay-title">
          <span className="incident-replay-icon"><Activity size={15} /></span>
          <div>
            <h3>Incident replay</h3>
            <p>Step through the signal as it unfolded</p>
          </div>
        </div>
        <button className="incident-replay-toggle" type="button" onClick={() => { setExpanded((open) => !open); setPlaying(false); }}>
          {expanded ? 'Close replay' : 'Play back'}
        </button>
      </div>

      {expanded && (
        <div className="incident-replay-body">
          {errorHistory.length > 1 || latencyHistory.length > 1 ? <div className="incident-replay-metrics">
            {errorHistory.length > 1 && <div className="incident-replay-chart">
              <div className="incident-replay-chart-label"><span>Error rate</span><b>{service?.errorRate == null ? '—' : `${service.errorRate}%`}</b></div>
              <svg viewBox="0 0 360 74" preserveAspectRatio="none" role="img" aria-label="Error rate history">
                <path className="replay-gridline" d="M 0 18 H 360 M 0 38 H 360 M 0 58 H 360" />
                <path className="replay-area" d={`${buildPath(errorHistory)} L 355 69 L 5 69 Z`} />
                <path className="replay-line replay-line-error" pathLength="1" d={buildPath(errorHistory)} />
              </svg>
            </div>}
            {latencyHistory.length > 1 && <div className="incident-replay-chart">
              <div className="incident-replay-chart-label"><span>p99 latency</span><b>{service?.latencyP99 ?? service?.p99Latency ?? '—'} ms</b></div>
              <svg viewBox="0 0 360 74" preserveAspectRatio="none" role="img" aria-label="Latency history">
                <path className="replay-gridline" d="M 0 18 H 360 M 0 38 H 360 M 0 58 H 360" />
                <path className="replay-area replay-area-latency" d={`${buildPath(latencyHistory)} L 355 69 L 5 69 Z`} />
                <path className="replay-line replay-line-latency" pathLength="1" d={buildPath(latencyHistory)} />
              </svg>
            </div>}
          </div> : <p className="incident-replay-no-data">No metric history was returned for this service.</p>}
          {steps.length ? <div className="incident-replay-event">
            <div className="incident-replay-event-marker">{String(step + 1).padStart(2, '0')}</div>
            <div className="incident-replay-event-copy">
              <span>{steps[step]?.time || 'Now'} · {steps[step]?.type || 'event'}</span>
              <strong>{steps[step]?.event || 'Incident detected'}</strong>
            </div>
            <span className="incident-replay-count">{step + 1} / {steps.length}</span>
          </div> : <p className="incident-replay-no-data">No timeline events were returned for this incident.</p>}
          {steps.length > 1 && <div className="incident-replay-controls">
            <button type="button" aria-label="Reset replay" title="Reset" onClick={() => goTo(0)}><RotateCcw size={14} /></button>
            <button type="button" aria-label="Previous event" title="Previous event" onClick={() => goTo(step - 1)} disabled={step === 0}><SkipBack size={15} /></button>
            <button className="incident-replay-play" type="button" aria-label={playing ? 'Pause replay' : 'Play replay'} onClick={() => { if (step >= steps.length - 1) setStep(0); setPlaying((value) => !value); }}>
              {playing ? <Pause size={15} /> : <Play size={15} fill="currentColor" />}
              <span>{playing ? 'Pause' : 'Play timeline'}</span>
            </button>
            <button type="button" aria-label="Next event" title="Next event" onClick={() => goTo(step + 1)} disabled={step >= steps.length - 1}><SkipForward size={15} /></button>
            <input aria-label="Replay timeline position" type="range" min="0" max={steps.length - 1} value={step} onChange={(event) => goTo(Number(event.target.value))} />
          </div>}
          <div className="incident-replay-footnote"><span /> Data supplied by connected telemetry</div>
        </div>
      )}
    </section>
  );
}

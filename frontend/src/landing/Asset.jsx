import { useState } from 'react';

function Fallback({ kind }) {
  if (kind === 'star') {
    const pts = [];
    for (let i = 0; i < 16; i++) {
      const r = i % 2 === 0 ? 100 : 22;
      const a = (Math.PI * i) / 8 - Math.PI / 2;
      pts.push(`${100 + r * Math.cos(a)},${100 + r * Math.sin(a)}`);
    }
    return (
      <svg viewBox="0 0 200 200" className="lp-fb">
        <defs>
          <linearGradient id="fbStar" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f4f1ff" />
            <stop offset="0.45" stopColor="#8f6bff" />
            <stop offset="1" stopColor="#1a1030" />
          </linearGradient>
        </defs>
        <polygon points={pts.join(' ')} fill="url(#fbStar)" stroke="#d9ccff" strokeWidth="1" />
      </svg>
    );
  }
  if (kind === 'ring') {
    return (
      <svg viewBox="0 0 300 300" className="lp-fb">
        <defs>
          <linearGradient id="fbRing" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="0.5" stopColor="#8f6bff" />
            <stop offset="1" stopColor="#120a24" />
          </linearGradient>
        </defs>
        <ellipse cx="150" cy="150" rx="120" ry="95" fill="none" stroke="url(#fbRing)" strokeWidth="38" transform="rotate(-25 150 150)" />
      </svg>
    );
  }
  if (kind === 'swirl') {
    return (
      <svg viewBox="0 0 300 200" className="lp-fb">
        <defs>
          <linearGradient id="fbSwirl" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="1" stopColor="#6d4dff" />
          </linearGradient>
        </defs>
        <path d="M0 40 C 90 10, 140 120, 220 80 S 290 20, 300 60" fill="none" stroke="url(#fbSwirl)" strokeWidth="10" strokeLinecap="round" />
      </svg>
    );
  }
  if (kind === 'head') {
    return <div className="lp-fb lp-fb-head" />;
  }
  if (kind === 'flower') {
    return <div className="lp-fb lp-fb-flower" />;
  }
  return <div className="lp-fb lp-fb-thumb" />;
}

export default function Asset({ src, kind, alt = '', className = '' }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className={`lp-asset ${className}`}>
      {failed ? (
        <Fallback kind={kind} />
      ) : (
        <img src={src} alt={alt} draggable="false" onError={() => setFailed(true)} />
      )}
    </div>
  );
}

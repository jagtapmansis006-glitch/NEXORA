import { useRef } from 'react';

/** A custom prismatic signal sculpture for the incident hero. */
export default function IncidentModel({ incident }) {
  const stageRef = useRef(null);
  const handlePointerMove = (event) => {
    if (event.pointerType === 'touch') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const bounds = stageRef.current?.getBoundingClientRect();
    if (!bounds) return;
    const x = ((event.clientX - bounds.left) / bounds.width - 0.5) * 2;
    const y = ((event.clientY - bounds.top) / bounds.height - 0.5) * 2;
    const stage = stageRef.current;
    stage.style.setProperty('--tilt-x', `${(-y * 4).toFixed(2)}deg`);
    stage.style.setProperty('--tilt-y', `${(x * 7).toFixed(2)}deg`);
    stage.style.setProperty('--shift-x', `${(x * 7).toFixed(1)}px`);
    stage.style.setProperty('--shift-y', `${(y * 5).toFixed(1)}px`);
    stage.style.setProperty('--glow-x', `${((x + 1) * 50).toFixed(1)}%`);
    stage.style.setProperty('--glow-y', `${((y + 1) * 50).toFixed(1)}%`);
  };
  const resetPointer = () => {
    const stage = stageRef.current;
    if (!stage) return;
    stage.style.setProperty('--tilt-x', '0deg');
    stage.style.setProperty('--tilt-y', '0deg');
    stage.style.setProperty('--shift-x', '0px');
    stage.style.setProperty('--shift-y', '0px');
    stage.style.setProperty('--glow-x', '50%');
    stage.style.setProperty('--glow-y', '50%');
  };
  const id = incident?.id || 'NO OPEN INCIDENT';
  const service = incident?.service || 'Awaiting telemetry';
  const severity = incident?.severity || 'clear';
  const stage = incident ? (incident.investigationStage || 'detected').replaceAll('_', ' ') : 'signal idle';

  return (
    <div ref={stageRef} className={`incident-stage${incident ? ' has-incident' : ''}`} onPointerMove={handlePointerMove} onPointerLeave={resetPointer} aria-label={`3D signal model for ${id}`}>
      <div className="incident-stage-kicker"><span>NEXORA / SIGNAL MAP</span><span>{incident ? 'SERVICE RELATIONSHIPS' : 'TELEMETRY STANDBY'}</span></div>
      <svg className="signal-sculpture" viewBox="0 0 520 430" role="img" aria-label="Abstract iridescent signal sculpture">
        <defs>
          <linearGradient id="glassMain" x1=".12" y1=".08" x2=".9" y2=".92">
            <stop offset="0" stopColor="#e4d9f8" />
            <stop offset=".18" stopColor="#ac89e8" />
            <stop offset=".38" stopColor="#7c50c8" />
            <stop offset=".58" stopColor="#8d4bff" />
            <stop offset=".78" stopColor="#553193" />
            <stop offset="1" stopColor="#d7c7f3" />
          </linearGradient>
          <linearGradient id="glassSide" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#e2d8f3" />
            <stop offset=".3" stopColor="#7a55ba" />
            <stop offset=".65" stopColor="#7f35ff" />
            <stop offset="1" stopColor="#402c63" />
          </linearGradient>
          <linearGradient id="glassEdge" x1="0" y1="0" x2="1" y2="0">
            <stop stopColor="#f0e9fb" />
            <stop offset=".48" stopColor="#b79be7" />
            <stop offset="1" stopColor="#aa79ff" />
          </linearGradient>
          <radialGradient id="portalLight" cx=".48" cy=".45" r=".62">
            <stop stopColor="#1d162a" />
            <stop offset=".74" stopColor="#0a0911" />
            <stop offset="1" stopColor="#050509" />
          </radialGradient>
          <filter id="softShadow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="14" />
          </filter>
        </defs>
        <g className="signal-form">
        <ellipse cx="283" cy="224" rx="184" ry="173" fill="url(#portalLight)" />
        <ellipse cx="289" cy="381" rx="117" ry="17" fill="#080711" opacity=".5" filter="url(#softShadow)" />
        <ellipse className="sculpture-orbit orbit-front" cx="274" cy="224" rx="215" ry="94" fill="none" stroke="#a27edf" strokeOpacity=".55" strokeWidth="1.2" transform="rotate(-24 274 224)" />
        <ellipse className="sculpture-orbit orbit-back" cx="274" cy="224" rx="197" ry="77" fill="none" stroke="#8d6cc5" strokeOpacity=".3" strokeWidth=".8" transform="rotate(42 274 224)" />
        <path d="M266 24 C354 39 394 111 352 183 C317 245 230 277 225 347 C221 395 274 405 306 375 C352 331 355 277 388 244 C424 208 468 206 495 224 C457 230 441 256 429 292 C408 354 358 409 291 411 C216 413 168 368 181 303 C194 239 262 202 291 155 C316 114 312 79 266 24Z" fill="url(#glassMain)" stroke="url(#glassEdge)" strokeWidth="2" />
        <path d="M267 28 C315 72 306 111 281 151 C253 195 196 227 182 282 C163 353 219 395 282 395 C224 377 205 341 218 293 C231 242 293 209 326 158 C357 111 338 61 267 28Z" fill="#f0e9fb" fillOpacity=".16" />
        <path d="M352 183 C317 245 230 277 225 347 C221 395 274 405 306 375 C273 384 244 363 253 331 C267 282 339 253 365 203 C383 168 376 127 350 102 C370 133 369 155 352 183Z" fill="url(#glassSide)" fillOpacity=".88" stroke="#b79be7" strokeOpacity=".72" strokeWidth="1.2" />
        <path d="M266 24 L313 67 L289 139 L328 160 L282 206 L239 173 L269 125 L235 89Z" fill="#cfbded" fillOpacity=".56" />
        <path d="M235 173 L282 206 L239 263 L218 293 L198 264Z" fill="#8459cd" fillOpacity=".68" />
        <path d="M282 206 L326 158 L365 203 L339 253 L293 278 L239 263Z" fill="#714ab5" fillOpacity=".56" />
        <path d="M326 158 L313 67 L362 105 L380 165 L365 203Z" fill="#f0e9fb" fillOpacity=".35" />
        <path d="M253 331 L293 278 L339 253 L306 329 L282 395 L254 367Z" fill="#a580e6" fillOpacity=".58" />
        <path d="M266 24 C316 64 322 110 290 159 C256 210 202 239 190 293 C178 346 213 384 264 395" fill="none" stroke="#f0e9fb" strokeOpacity=".9" strokeWidth="2.2" />
        <path d="M388 244 C424 208 468 206 495 224 C457 230 441 256 429 292" fill="none" stroke="#bfa7e8" strokeOpacity=".92" strokeWidth="2" />
        <path d="M239 173 L282 206 L326 158 M239 263 L293 278 L339 253 M313 67 L362 105 L380 165" fill="none" stroke="#f0e9fb" strokeOpacity=".44" strokeWidth="1" />
        <circle className="signal-node node-one" cx="362" cy="105" r="3" fill="#f0e9fb" />
        <circle className="signal-node node-two" cx="190" cy="293" r="2.5" fill="#a47de8" />
        <circle className="signal-node node-three" cx="429" cy="292" r="2" fill="#a47de8" />
        </g>
      </svg>
      <div className="incident-stage-label label-left"><span>INCIDENT</span><b>{id}</b></div>
      <div className="incident-stage-label label-right"><span>PRIMARY SERVICE</span><b>{service}</b></div>
      <div className="incident-stage-label label-bottom"><span>{severity.toUpperCase()}</span><i /> <span>{stage.toUpperCase()}</span></div>
      {incident && <div className="incident-stage-caption"><span>AFFECTED SERVICES</span><span>{incident.affectedServices?.length ?? '—'}</span></div>}
    </div>
  );
}

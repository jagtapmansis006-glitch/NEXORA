import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import Asset from './Asset';
import './landing.css';

const capabilities = [
  { title: 'Learn from your materials', text: 'Bring PDFs, textbooks, slides, typed notes, or handwritten pages together in one study space.' },
  { title: 'Ask questions and understand', text: 'Get clear explanations grounded in your study materials, with the context behind each answer.' },
  { title: 'Practice and find gaps', text: 'Take interactive quizzes that surface weak concepts and missing prerequisites.' },
  { title: 'Follow an adaptive study path', text: 'Use progress and mistakes to shape revision recommendations and adjust what to learn next.' },
];

export default function Landing() {
  const root = useRef(null);
  const [slide, setSlide] = useState(1);

  useEffect(() => {
    const el = root.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const move = (e) => {
      const x = (e.clientX / window.innerWidth - 0.5) * 2;
      const y = (e.clientY / window.innerHeight - 0.5) * 2;
      el.style.setProperty('--mx', x.toFixed(3));
      el.style.setProperty('--my', y.toFixed(3));
    };
    window.addEventListener('mousemove', move);
    return () => window.removeEventListener('mousemove', move);
  }, []);

  useEffect(() => {
    const items = root.current?.querySelectorAll('.lp-reveal');
    if (!items) return undefined;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((en) => en.isIntersecting && en.target.classList.add('is-in')),
      { threshold: 0.15 }
    );
    items.forEach((i) => io.observe(i));
    return () => io.disconnect();
  }, []);

  return (
    <div className="lp" ref={root}>
      <section id="hero" className="lp-hero">
        <div className="lp-frame" />
        <div className="lp-beam" />
        <div className="lp-grid" />

        <header className="lp-top">
          <a href="#hero" className="lp-logo">NEXORA<sup>®</sup></a>
          <Link to="/ask" className="lp-top-try">Try Nexora <ArrowUpRight size={15} /></Link>
        </header>

        <div className="lp-orbit" />
        <div className="lp-orbit-sys">
          <div className="lp-slot lp-slot-1"><Asset src="/assets/chrome-star.png" kind="star" className="lp-star" /></div>
          <div className="lp-slot lp-slot-2"><Asset src="/assets/chrome-swirl.png" kind="swirl" className="lp-swirl" /></div>
          <div className="lp-slot lp-slot-3"><Asset src="/assets/chrome-ring.png" kind="ring" className="lp-ring" /></div>
        </div>
        <div className="lp-dots">
          {[1, 2, 3, 4].map((n) => <i key={n} className={n === 2 ? 'on' : ''} />)}
        </div>

        <div className="lp-hero-copy">
          <p className="lp-eyebrow">LEARN WITH CLARITY. GROW WITH CONFIDENCE.</p>
          <h1>
            <span className="l1">LEARN</span>
            <span className="l2">BEYOND</span>
            <span className="l3">MEMORIZING</span>
          </h1>
          <p className="lp-blurb">
            Turn your notes, textbooks, and slides into explanations, practice, and a learning path shaped around you.
          </p>
        </div>

      </section>

      <section id="platform" className="lp-split-wrap">
        <div className="lp-split lp-reveal">
          <div className="lp-split-left">
            <p className="lp-spark"><span className="lp-proof-pulse" /> PERSONALIZED LEARNING, BUILT AROUND YOU</p>
            <h2>Understand more. Practice what matters.</h2>
            <p className="lp-proof-copy">Learn from your own materials, strengthen difficult concepts, and keep moving at your pace.</p>
            <div className="lp-proof-path" aria-label="Upload, understand, practice">
              <div><i>01</i><span>Upload</span></div><b /><div><i>02</i><span>Understand</span></div><b /><div><i>03</i><span>Practice</span></div>
            </div>
          </div>
          <div className="lp-split-right">
            <div className="lp-circle">
              <Asset src="/assets/holo-head.png" kind="head" className="lp-head" />
            </div>
            <div className="lp-slides">
              {[1, 2, 3].map((n) => (
                <button key={n} className={slide === n ? 'on' : ''} onClick={() => setSlide(n)}>0{n}</button>
              ))}
            </div>
          </div>
        </div>
      </section>
      <section id="features" className="lp-features">
        <p className="lp-capabilities-eyebrow lp-reveal">ONE AGENT, MANY WAYS TO WORK</p>
        <h3 className="lp-reveal">What can Nexora help you do?</h3>
        <div className="lp-capabilities">
          {capabilities.map(({ title, text }, index) => (
            <article key={title} className="lp-capability lp-reveal">
              <span className="lp-capability-number">0{index + 1}</span>
              <div><h4>{title}</h4><p>{text}</p></div>
            </article>
          ))}
        </div>
      </section>

      <section id="contact" className="lp-contact">
        <h3 className="lp-reveal">Make every study session count.</h3>
        <div className="lp-footer-visual" aria-hidden="true">
          <span className="lp-footer-orbit orbit-a" />
          <span className="lp-footer-orbit orbit-b" />
          <span className="lp-footer-core"><i /></span>
          <span className="lp-footer-node node-a" />
          <span className="lp-footer-node node-b" />
          <span className="lp-footer-node node-c" />
        </div>
        <span className="lp-footer-caption">YOUR MATERIALS <i /> YOUR PACE <i /> YOUR PROGRESS</span>
        <p>© 2026 NEXORA</p>
      </section>
    </div>
  );
}

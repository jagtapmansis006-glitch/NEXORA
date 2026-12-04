import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Brain, MessageCircle, Sparkles } from 'lucide-react';
import { getDocuments } from '../services/api';
import { getLearningProgress } from '../services/learningProgress';
import './learning.css';

function unwrapDocuments(result) {
  return Array.isArray(result) ? result : result?.documents || result?.items || [];
}

export default function LearningProgress() {
  const [progress, setProgress] = useState(getLearningProgress);
  const [materialsCount, setMaterialsCount] = useState(null);

  const sync = useCallback(() => setProgress(getLearningProgress()), []);
  useEffect(() => {
    window.addEventListener('nexora-learning-progress', sync);
    window.addEventListener('storage', sync);
    getDocuments().then((result) => setMaterialsCount(unwrapDocuments(result).length)).catch(() => setMaterialsCount(null));
    return () => {
      window.removeEventListener('nexora-learning-progress', sync);
      window.removeEventListener('storage', sync);
    };
  }, [sync]);

  const stats = [
    { label: 'Study materials', value: materialsCount === null ? '—' : materialsCount, icon: BookOpen },
    { label: 'Questions explored', value: progress.answeredQuestions, icon: MessageCircle },
    { label: 'Practice sessions', value: progress.practiceSessions, icon: Brain },
  ];

  return (
    <div className="h-full overflow-y-auto">
      <div className="progress-page max-w-5xl mx-auto px-4 sm:px-7 py-6 sm:py-9 space-y-6">
        <section>
          <span className="practice-icon"><Sparkles size={19} /></span>
          <p className="text-[10px] font-semibold tracking-[.18em] text-accent mt-4">YOUR LEARNING JOURNEY</p>
          <h2 className="text-2xl sm:text-3xl font-semibold text-text-primary mt-2">Small steps add up.</h2>
          <p className="text-sm text-text-muted mt-2">A snapshot of your study activity so far.</p>
        </section>

        <section className="progress-stats" aria-label="Learning activity">
          {stats.map(({ label, value, icon: Icon }) => (
            <article key={label} className="progress-stat">
              <span><Icon size={16} /></span>
              <p>{label}</p>
              <b>{value}</b>
            </article>
          ))}
        </section>

        <section className="progress-guidance rounded-2xl border border-border bg-surface-1 p-5 sm:p-7">
          <span className="learning-action-icon"><Brain size={18} /></span>
          <h3 className="mt-4 text-base font-semibold text-text-primary">Build a clearer picture of what you know</h3>
          <p className="mt-2 max-w-xl text-xs leading-6 text-text-muted">Practice a topic, review each answer, and ask Nexora to explain mistakes or suggest concepts to revisit.</p>
          <Link to="/practice" className="practice-start mt-5">Start a practice session <ArrowRight size={14} /></Link>
        </section>

        <Link to="/materials" className="progress-library-link"><BookOpen size={15} /> Add or review study materials <ArrowRight size={14} /></Link>
      </div>
    </div>
  );
}

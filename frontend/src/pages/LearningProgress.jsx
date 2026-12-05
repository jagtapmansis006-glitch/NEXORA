import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, Brain, LoaderCircle, MessageCircle, Sparkles, Target } from 'lucide-react';
import { getDashboard, getDocuments } from '../services/api';
import { getLearningProgress } from '../services/learningProgress';
import './learning.css';

function unwrapDocuments(result) {
  return Array.isArray(result) ? result : result?.documents || result?.items || [];
}

export default function LearningProgress() {
  const [progress, setProgress] = useState(getLearningProgress);
  const [materialsCount, setMaterialsCount] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const sync = useCallback(() => setProgress(getLearningProgress()), []);

  const loadBackend = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [docsResult, dashResult] = await Promise.allSettled([getDocuments(), getDashboard()]);
      if (docsResult.status === 'fulfilled') {
        setMaterialsCount(unwrapDocuments(docsResult.value).length);
      } else {
        setMaterialsCount(null);
      }
      if (dashResult.status === 'fulfilled') {
        setDashboard(dashResult.value || { mastery: [], weak_concepts: [], revision_plan: '' });
      } else {
        setError(dashResult.reason?.message || 'Could not load mastery progress from the backend.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    window.addEventListener('nexora-learning-progress', sync);
    window.addEventListener('storage', sync);
    loadBackend();
    return () => {
      window.removeEventListener('nexora-learning-progress', sync);
      window.removeEventListener('storage', sync);
    };
  }, [sync, loadBackend]);

  const mastery = Array.isArray(dashboard?.mastery) ? dashboard.mastery : [];
  const weakConcepts = Array.isArray(dashboard?.weak_concepts) ? dashboard.weak_concepts : [];
  const revisionPlan = typeof dashboard?.revision_plan === 'string' ? dashboard.revision_plan : '';

  const stats = [
    { label: 'Study materials', value: materialsCount === null ? '—' : materialsCount, icon: BookOpen },
    { label: 'Concepts tracked', value: dashboard ? mastery.length : '—', icon: Target },
    { label: 'Questions explored', value: progress.answeredQuestions, icon: MessageCircle },
    { label: 'Practice sessions', value: progress.practiceSessions, icon: Brain },
  ];

  return (
    <div className="h-full overflow-y-auto">
      <div className="progress-page max-w-5xl mx-auto px-4 sm:px-7 py-6 sm:py-9 space-y-6">
        <section>
          <Link to="/workspace" className="inline-flex items-center gap-2 text-sm text-text-secondary hover:text-text-primary mb-4">
            <ArrowLeft size={15} /> Back to AI tutor
          </Link>
          <div className="block">
            <span className="practice-icon"><Sparkles size={19} /></span>
          </div>
          <p className="text-[11px] font-semibold tracking-[.18em] text-accent mt-4">YOUR LEARNING JOURNEY</p>
          <h2 className="text-2xl sm:text-3xl font-semibold text-text-primary mt-2">Small steps add up.</h2>
          <p className="text-sm text-text-muted mt-2">Live mastery, weak concepts, and revision guidance from your account.</p>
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

        {loading && (
          <div className="rounded-2xl border border-border bg-surface-1 p-5 flex items-center gap-3 text-sm text-text-muted">
            <LoaderCircle size={16} className="animate-spin" /> Loading your mastery and revision plan…
          </div>
        )}

        {error && (
          <div className="rounded-2xl border border-danger/30 bg-danger/10 p-4 flex items-center justify-between gap-4 text-sm text-text-primary" role="alert">
            <span>{error}</span>
            <button type="button" onClick={loadBackend} className="px-3 py-1.5 rounded-lg border border-border bg-surface-2 text-xs font-medium">
              Retry
            </button>
          </div>
        )}

        {!loading && !error && (
          <>
            <section className="rounded-2xl border border-border bg-surface-1 p-5 sm:p-6 space-y-4">
              <h3 className="text-base font-semibold text-text-primary">Concept mastery</h3>
              {mastery.length ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {mastery.map((item) => (
                    <div key={item.concept} className="rounded-xl border border-border bg-surface-2 p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <b className="text-sm text-text-primary">{item.concept}</b>
                        <span className="text-xs font-semibold text-accent">{item.score ?? 0}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-surface-0 overflow-hidden">
                        <div className="h-full bg-accent rounded-full" style={{ width: `${Math.max(0, Math.min(100, Number(item.score) || 0))}%` }} />
                      </div>
                      <p className="text-xs text-text-muted">
                        {item.attempts_count || 0} attempts · {item.difficulty || 'medium'} difficulty
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-text-muted">No quiz mastery recorded yet. Complete a practice quiz to see concept scores here.</p>
              )}
            </section>

            {weakConcepts.length > 0 && (
              <section className="rounded-2xl border border-border bg-surface-1 p-5 sm:p-6 space-y-3">
                <h3 className="text-base font-semibold text-text-primary">Concepts to strengthen</h3>
                <ul className="space-y-2">
                  {weakConcepts.map((item) => (
                    <li key={item.concept} className="rounded-xl border border-border bg-surface-2 p-3 text-sm">
                      <b className="text-text-primary">{item.concept}</b>{' '}
                      <span className="text-text-muted">({item.score}%)</span>
                      {item.weak_prerequisites?.length > 0 && (
                        <p className="text-xs text-text-muted mt-1">Weak prerequisites: {item.weak_prerequisites.join(', ')}</p>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="rounded-2xl border border-border bg-surface-1 p-5 sm:p-6 space-y-2">
              <h3 className="text-base font-semibold text-text-primary">AI revision plan</h3>
              <p className="text-sm text-text-secondary whitespace-pre-wrap leading-relaxed">
                {revisionPlan || 'No revision plan yet. Upload notes and complete a quiz to generate personalized revision steps.'}
              </p>
            </section>
          </>
        )}

        <section className="progress-guidance rounded-2xl border border-border bg-surface-1 p-5 sm:p-7">
          <span className="learning-action-icon"><Brain size={18} /></span>
          <h3 className="mt-4 text-base font-semibold text-text-primary">Build a clearer picture of what you know</h3>
          <p className="mt-2 max-w-xl text-sm leading-6 text-text-muted">Practice a topic, review each answer, and ask Nexora to explain mistakes or suggest concepts to revisit.</p>
          <Link to="/practice" className="practice-start mt-5">Start a practice session <ArrowRight size={14} /></Link>
        </section>

        <Link to="/materials" className="progress-library-link"><BookOpen size={15} /> Add or review study materials <ArrowRight size={14} /></Link>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Brain, CheckCircle2, MessageCircle, Sparkles, TrendingUp, CircleHelp } from 'lucide-react';
import './learning.css';

const quizStyles = [
  { title: 'Quick check', detail: '5 questions · about 5 minutes', count: 5 },
  { title: 'Deep practice', detail: '10 questions · build confidence', count: 10 },
  { title: 'Find my gaps', detail: 'Focus on tricky concepts', count: 7 },
  { title: 'Smart next quiz', detail: 'Ask for an adaptive one-question-at-a-time quiz', count: 5 },
];

export default function Practice() {
  const navigate = useNavigate();
  const [topic, setTopic] = useState('');
  const [style, setStyle] = useState('Quick check');

  const startPractice = (event) => {
    event.preventDefault();
    const selected = quizStyles.find((item) => item.title === style);
    const focus = topic.trim() || 'the materials I have studied';
    const prompt = style === 'Smart next quiz'
      ? `Use my available learning history and connected study materials to choose a useful next topic for me. Create an adaptive ${selected.count}-question quiz, one question at a time. Wait for each answer, explain why it is correct or incorrect, track which concepts need review, and adjust the next question's difficulty. If there is no learning history available, ask me which topic I want to practice.`
      : style === 'Find my gaps'
      ? `Help me find gaps in my understanding of ${focus}. Ask one question at a time, wait for my answer, explain mistakes kindly, and identify concepts or prerequisites I should review.`
      : `Create a ${selected.count}-question ${style.toLowerCase()} quiz about ${focus}. Ask one question at a time and wait for my answer. Explain each answer, notice any weak concepts, and adapt the next question to my understanding.`;
    navigate('/workspace', { state: { initialPrompt: prompt, recordPractice: true } });
  };

  return (
    <main className="practice-public">
      <header className="practice-public-header">
        <Link to="/" className="practice-brand"><span>N</span> NEXORA</Link>
        <Link to="/ask" className="practice-ask-link"><MessageCircle size={14} /> Ask Nexora</Link>
      </header>
      <div className="practice-page max-w-4xl mx-auto px-4 sm:px-7 py-6 sm:py-9 space-y-6">
        <section className="practice-heading">
          <span className="practice-icon"><Brain size={20} /></span>
          <p className="text-[10px] font-semibold tracking-[.18em] text-accent mt-4">PRACTICE AT YOUR PACE</p>
          <h2 className="text-2xl sm:text-3xl font-semibold text-text-primary mt-2">Let&rsquo;s see what you know.</h2>
          <p className="text-sm text-text-muted mt-2 max-w-xl">Choose a topic and Nexora will guide you through questions, explanations, and what to review next.</p>
        </section>

        <form className="practice-builder rounded-2xl border border-border bg-surface-1 p-5 sm:p-7 space-y-6" onSubmit={startPractice}>
          <label className="block">
            <span className="text-xs font-medium text-text-secondary">What would you like to practice?</span>
            <input value={topic} onChange={(event) => setTopic(event.target.value)} className="practice-topic mt-2 w-full rounded-xl border border-border bg-surface-2 px-4 py-3 text-sm text-text-primary outline-none focus:border-accent" placeholder="e.g. cell biology, quadratic equations, photosynthesis" />
          </label>

          <fieldset>
            <legend className="text-xs font-medium text-text-secondary mb-3">Choose your session</legend>
            <div className="grid gap-3 sm:grid-cols-3">
              {quizStyles.map((item) => (
                <label key={item.title} className={`practice-option ${style === item.title ? 'selected' : ''}`}>
                  <input type="radio" name="practice-style" value={item.title} checked={style === item.title} onChange={() => setStyle(item.title)} />
                  <span className="practice-option-check"><CheckCircle2 size={15} /></span>
                  {item.title === 'Smart next quiz' ? <TrendingUp size={15} className="practice-smart-icon" /> : item.title === 'Find my gaps' ? <CircleHelp size={15} className="practice-smart-icon" /> : null}
                  <b>{item.title}</b><small>{item.detail}</small>
                </label>
              ))}
            </div>
          </fieldset>

          <button type="submit" className="practice-start" disabled={!['Find my gaps', 'Smart next quiz'].includes(style) && !topic.trim()}><Sparkles size={15} /> {style === 'Smart next quiz' ? 'Build my next quiz' : 'Start practice'} <ArrowRight size={15} /></button>
        </form>
        <Link to="/mistake-coach" className="practice-coach-link"><CircleHelp size={16}/><span><b>Got an answer wrong?</b><small>Open the mistake coach to understand the reasoning.</small></span><ArrowRight size={14}/></Link>
      </div>
    </main>
  );
}

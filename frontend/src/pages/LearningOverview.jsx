import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, Brain, MessageCircle, Sparkles } from 'lucide-react';
import StudyMaterials from './StudyMaterials';
import './learning.css';

export default function LearningOverview() {
  const navigate = useNavigate();
  const [question, setQuestion] = useState('');

  const ask = (prompt = question) => {
    const text = prompt.trim();
    if (text) navigate('/ask', { state: { initialPrompt: text } });
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className="learning-overview max-w-6xl mx-auto px-4 sm:px-7 py-6 sm:py-9 space-y-6">
        <section className="learning-welcome relative overflow-hidden rounded-3xl p-6 sm:p-9">
          <div className="learning-welcome-glow" aria-hidden="true" />
          <span className="learning-eyebrow"><Sparkles size={13} /> YOUR AI LEARNING ASSISTANT</span>
          <h2>Make learning<br /><em>click.</em></h2>
          <p>Bring your study materials. Ask anything. Practice until it makes sense.</p>
          <form className="learning-ask-form" onSubmit={(event) => { event.preventDefault(); ask(); }}>
            <MessageCircle size={16} />
            <input value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="What are you learning today?" aria-label="Ask a learning question" />
            <button type="submit" disabled={!question.trim()} aria-label="Ask Nexora"><ArrowRight size={16} /></button>
          </form>
          <div className="learning-welcome-art" aria-hidden="true"><span /><i /><b /></div>
        </section>

        <section className="learning-actions" aria-label="Learning tools">
          <Link to="/materials" className="learning-action">
            <span className="learning-action-icon"><BookOpen size={18} /></span>
            <span><b>Study materials</b><small>PDFs, notes, slides &amp; more</small></span>
            <ArrowRight size={15} />
          </Link>
          <Link to="/practice" className="learning-action">
            <span className="learning-action-icon"><Brain size={18} /></span>
            <span><b>Practice &amp; quizzes</b><small>Check concepts and find gaps</small></span>
            <ArrowRight size={15} />
          </Link>
        </section>

        <StudyMaterials compact />

        <div className="learning-next-step">
          <span className="learning-next-icon"><Sparkles size={15} /></span>
          <p><b>Your study path adapts as you learn.</b><br />Start with a resource or a question, then use practice to discover what to focus on next.</p>
        </div>
      </div>
    </div>
  );
}

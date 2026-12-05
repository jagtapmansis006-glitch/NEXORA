import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, CircleHelp, FileText, LoaderCircle, RotateCcw, Send, Sparkles } from 'lucide-react';
import { getDocuments, getMistakes, sendChatMessage } from '../services/api';
import { RequireWorkspaceSession } from './LearningWorkspace';
import './mistake-coach.css';

export default function MistakeCoach() {
  return <RequireWorkspaceSession><Coach /></RequireWorkspaceSession>;
}

function Coach() {
  const [materials, setMaterials] = useState([]);
  const [selectedMaterials, setSelectedMaterials] = useState([]);
  const [topic, setTopic] = useState('');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [reference, setReference] = useState('');
  const [followUp, setFollowUp] = useState('');
  const [result, setResult] = useState('');
  const [sources, setSources] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const conversationId = useRef(`mistake-coach-${Date.now()}`);

  useEffect(() => {
    getDocuments().then((result) => {
      const list = Array.isArray(result) ? result : result?.documents || result?.items || [];
      setMaterials(list);
      setSelectedMaterials(list.map((item) => item.id || item._id).filter(Boolean));
    }).catch(() => setMaterials([]));
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    if (!topic.trim() || !question.trim() || !answer.trim() || busy) return;
    const prompt = [
      `Act as a patient study coach. Help me understand a mistake about ${topic.trim()}.`,
      `Question: ${question.trim()}`,
      `My answer: ${answer.trim()}`,
      reference.trim() ? `Reference answer or teacher feedback: ${reference.trim()}` : '',
      'Use my connected study materials when relevant and cite them if available. Explain what reasoning might have caused the mistake, clarify the concept, then ask one short check-for-understanding question. Do not assume an answer or score that is not supported by the information provided.',
    ].filter(Boolean).join('\n\n');
    await send(prompt, true);
  };

  const send = async (message, replaceResult = false) => {
    setBusy(true); setError('');
    if (!replaceResult) setFollowUp('');
    try {
      const response = await sendChatMessage({ message, conversationId: conversationId.current, documentIds: selectedMaterials });
      const text = typeof response?.answer === 'string' ? response.answer.trim() : typeof response?.message === 'string' ? response.message.trim() : '';
      if (!text || response?.error) throw new Error('No response was returned.');
      setResult((current) => replaceResult || !current ? text : `${current}\n\nYou asked: ${message}\n\n${text}`);
      const refs = Array.isArray(response?.sources) ? response.sources : Array.isArray(response?.citations) ? response.citations : [];
      if (refs.length) setSources((current) => [...current, ...refs]);
    } catch (err) {
      setError(err?.message || 'The learning service could not review this answer right now. Please try again when it is available.');
    } finally { setBusy(false); }
  };

  const analyzeQuizMistakes = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const response = await getMistakes();
      const text = typeof response?.coaching === 'string' ? response.coaching.trim() : '';
      if (!text) throw new Error('No mistake coaching response was returned.');
      setResult(text);
      setSources([]);
    } catch (err) {
      setError(err?.message || 'Could not analyze past quiz mistakes right now.');
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setTopic(''); setQuestion(''); setAnswer(''); setReference(''); setFollowUp(''); setResult(''); setSources([]); setError('');
    conversationId.current = `mistake-coach-${Date.now()}`;
  };

  return <main className="mc-page">
    <header className="mc-top"><Link to="/workspace"><ArrowLeft size={15}/> Back to AI tutor</Link><span><CircleHelp size={14}/> MISTAKE COACH</span><Link to="/practice" className="mc-next">Practice & quizzes <ArrowRight size={14}/></Link></header>
    <div className="mc-content">
      <section className="mc-intro"><span className="mc-orb"><Sparkles size={19}/></span><p>LEARN FROM THE MOMENT IT DIDN’T CLICK</p><h1>Let’s untangle<br/><em>that mistake.</em></h1><div>Share the question and your answer. Nexora can help explain the reasoning and guide a next step using the connected learning service.</div></section>
      <div className="mc-layout">
        <form className="mc-form" onSubmit={submit}>
          <div className="mc-form-heading"><span>01</span><div><b>What were you working on?</b><small>Tell the coach enough to understand the context.</small></div></div>
          <label>Topic or subject<input value={topic} onChange={(event) => setTopic(event.target.value)} placeholder="e.g. photosynthesis, algebra, recursion" required /></label>
          <label>The question<textarea value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Paste the question you got stuck on…" required rows={3}/></label>
          <label>Your answer<textarea value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder="What did you write or think?" required rows={3}/></label>
          <label>Teacher feedback or reference answer <span className="mc-optional">OPTIONAL</span><textarea value={reference} onChange={(event) => setReference(event.target.value)} placeholder="Add feedback or the expected answer, if you have it…" rows={2}/></label>
          {materials.length > 0 && <fieldset className="mc-materials"><legend>Use study materials as context</legend>{materials.map((item) => { const id = item.id || item._id; const name = item.name || item.filename || item.original_filename || item.title || 'Study material'; return id ? <label key={id}><input type="checkbox" checked={selectedMaterials.includes(id)} onChange={() => setSelectedMaterials((current) => current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id])}/><span>{name}</span></label> : null; })}</fieldset>}
          {error && <p className="mc-error" role="alert">{error}</p>}
          <button className="mc-submit" type="submit" disabled={busy || !topic.trim() || !question.trim() || !answer.trim()}>{busy ? <><LoaderCircle size={15} className="mc-spin"/> Reviewing with the learning service…</> : <><Sparkles size={15}/> Coach me through it <ArrowRight size={15}/></>}</button>
          <button className="mc-submit" type="button" disabled={busy} onClick={analyzeQuizMistakes} style={{ marginTop: 8, opacity: 0.9 }}><CircleHelp size={15}/> Analyze my recent quiz mistakes <ArrowRight size={15}/></button>
          <p className="mc-disclosure"><BookOpen size={13}/> Any explanation comes from the connected service; no local score or diagnosis is generated.</p>
        </form>
        <section className="mc-response">
          <div className="mc-response-heading"><span className="mc-response-icon"><Sparkles size={15}/></span><div><b>Your coaching session</b><small>{result ? 'Response from the learning service' : 'Your explanation will appear here'}</small></div>{result && <button type="button" onClick={reset} title="Start over"><RotateCcw size={14}/></button>}</div>
          {result ? <><div className="mc-answer" aria-live="polite">{result}</div>{sources.length > 0 && <div className="mc-sources"><b><FileText size={14}/> Sources returned</b>{sources.map((source,index) => <span key={index}>{typeof source === 'string' ? source : source.title || source.name || source.filename || `Reference ${index+1}`}</span>)}</div>}<form className="mc-followup" onSubmit={(event) => { event.preventDefault(); if (followUp.trim()) send(followUp.trim()); }}><input value={followUp} onChange={(event) => setFollowUp(event.target.value)} placeholder="Ask a follow-up about this explanation…" disabled={busy}/><button aria-label="Send follow-up" disabled={busy || !followUp.trim()}>{busy ? <LoaderCircle size={15} className="mc-spin"/> : <Send size={15}/>}</button></form></> : <div className="mc-empty"><span><BookOpen size={19}/></span><b>Understanding the “why” matters.</b><p>Once you send your question and answer, the service response will appear here. You can then ask a follow-up.</p><div><i/><i/><i/></div></div>}
        </section>
      </div>
    </div>
  </main>;
}

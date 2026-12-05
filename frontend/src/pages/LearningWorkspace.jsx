import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity, ArrowRight, ArrowUp, BookOpen, Brain,
  ChevronLeft, ChevronRight, CircleHelp, FileText, GitBranch, GraduationCap,
  LogOut, Menu, MessageSquare, Network, Paperclip, Plus, Settings,
  Sparkles, UploadCloud, Zap,
} from 'lucide-react';
import { clearAuthSession, getAuthSession, getDocuments, sendChatMessage, uploadDocument } from '../services/api';
import { recordAnsweredQuestion, recordPracticeSession } from '../services/learningProgress';
import './learning-workspace.css';

const prompts = [
  { icon: Brain, title: 'Explain a difficult concept', detail: 'Break it into clear, manageable steps', prompt: 'Explain a difficult concept from my current subject in simple steps.' },
  { icon: FileText, title: 'Summarize my notes', detail: 'Find the key ideas in a topic', prompt: 'Summarize the key ideas from my study materials.' },
  { icon: CircleHelp, title: 'Create practice questions', detail: 'Check what you understand so far', prompt: 'Create practice questions about the topic I am learning.' },
  { icon: GitBranch, title: 'Plan what to revise next', detail: 'Organize a focused review session', prompt: 'Help me plan what to revise next based on this topic.' },
];
const unwrap = (value) => Array.isArray(value) ? value : value?.documents || value?.items || [];
const docId = (doc) => doc.id || doc._id;
const docName = (doc) => doc.name || doc.filename || doc.original_filename || doc.title || 'Study material';
const citationsOf = (result) => Array.isArray(result?.sources) ? result.sources : Array.isArray(result?.citations) ? result.citations : [];

export function RequireWorkspaceSession({ children }) {
  const location = useLocation();
  return getAuthSession()?.token ? children : <Navigate to="/auth" replace state={{ mode: 'login', from: { pathname: location.pathname }, pendingQuestion: location.state?.initialPrompt, recordPractice: location.state?.recordPractice }} />;
}

export default function LearningWorkspace() {
  return <RequireWorkspaceSession><Workspace /></RequireWorkspaceSession>;
}

function Workspace() {
  const location = useLocation();
  const navigate = useNavigate();
  const session = getAuthSession();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [selectedDocuments, setSelectedDocuments] = useState([]);
  const [docsLoaded, setDocsLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const picker = useRef(null);
  const conversationId = useRef(`workspace-${Date.now()}`);
  const initialHandled = useRef(false);
  const learnerName = session?.user?.name || session?.user?.full_name || session?.user?.email?.split('@')[0] || 'Learner';

  useEffect(() => {
    let active = true;
    getDocuments().then((result) => {
      if (!active) return;
      const list = unwrap(result);
      setDocuments(list);
      setSelectedDocuments(list.map(docId).filter(Boolean));
    }).catch(() => { if (active) setNotice('Your library could not be reached. You can still ask a general question.'); })
      .finally(() => { if (active) setDocsLoaded(true); });
    return () => { active = false; };
  }, []);

  const ask = async (raw, countAsPractice = false) => {
    const question = raw.trim();
    if (!question || busy || uploading) return;
    setInput(''); setError(''); setNotice('');
    setMessages((items) => [...items, { role: 'user', text: question }]);
    setBusy(true);
    try {
      const result = await sendChatMessage({ message: question, conversationId: conversationId.current, documentIds: selectedDocuments });
      const answer = typeof result?.answer === 'string' ? result.answer.trim() : typeof result?.message === 'string' ? result.message.trim() : '';
      if (!answer || result?.error) throw new Error('No answer was returned.');
      recordAnsweredQuestion();
      if (countAsPractice) recordPracticeSession();
      setMessages((items) => [...items, { role: 'assistant', text: answer, sources: citationsOf(result) }]);
    } catch {
      setError('Nexora could not answer just now. Your question is still here; try again in a moment.');
    } finally { setBusy(false); }
  };

  const retry = () => {
    const lastQuestion = [...messages].reverse().find((message) => message.role === 'user')?.text;
    if (lastQuestion) {
      setMessages((items) => items.slice(0, -1));
      setError('');
      ask(lastQuestion);
    }
  };

  const startNewChat = () => {
    if (busy || uploading) return;
    setMessages([]); setInput(''); setError(''); setNotice('');
    conversationId.current = `workspace-${Date.now()}`;
  };

  const addFiles = async (event) => {
    const files = Array.from(event.target.files || []); event.target.value = '';
    if (!files.length) return;
    setUploading(true); setNotice('Adding your study materials…'); setError('');
    try {
      for (const file of files) await uploadDocument(file);
      const list = unwrap(await getDocuments());
      setDocuments(list); setSelectedDocuments(list.map(docId).filter(Boolean));
      setNotice(`${files.length} ${files.length === 1 ? 'file is' : 'files are'} ready to use.`);
    } catch { setNotice('A file could not be added. Please check your connection and try again.'); }
    finally { setUploading(false); }
  };

  useEffect(() => {
    const initial = location.state?.initialPrompt;
    if (!initial || !docsLoaded || initialHandled.current) return;
    initialHandled.current = true;
    window.history.replaceState({}, document.title);
    ask(initial, Boolean(location.state?.recordPractice));
  }, [location.key, docsLoaded]);

  const navItems = [
    { label: 'AI tutor', to: '/workspace', icon: MessageSquare, active: true },
    { label: 'Study materials', to: '/materials', icon: BookOpen },
    { label: 'Knowledge map', to: '/mindmap', icon: Network },
    { label: 'Practice & quizzes', to: '/practice', icon: GraduationCap },
    { label: 'Mistake coach', to: '/mistake-coach', icon: CircleHelp },
    { label: 'Learning progress', to: '/progress', icon: Activity },
  ];

  return (
    <main className={`lw-app ${collapsed ? 'lw-collapsed' : ''} ${mobileOpen ? 'lw-mobile-open' : ''}`}>
      <button type="button" className="lw-mobile-menu" aria-label="Open navigation" onClick={() => setMobileOpen(true)}><Menu size={19} /></button>
      {mobileOpen && <button type="button" className="lw-scrim" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
      <aside className="lw-sidebar">
        <div className="lw-brand-row"><Link to="/" className="lw-brand"><span className="lw-brand-mark">N</span><span className="lw-brand-name"><b>NEXORA</b><small>LEARNING SPACE</small></span></Link><button className="lw-collapse" type="button" title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setCollapsed(!collapsed)}>{collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}</button></div>
        <button type="button" className="lw-new-chat" onClick={startNewChat} disabled={busy || uploading}><Plus size={16} /><span>New chat</span></button>
        <div className="lw-nav-label">YOUR LEARNING</div>
        <nav className="lw-nav" aria-label="Learning workspace">
          {navItems.map(({ label, to, icon: Icon, active }) => <Link key={label} to={to} className={active ? 'active' : ''} onClick={() => setMobileOpen(false)} title={label}><Icon size={16} /><span>{label}</span></Link>)}
          <a href="/mindmap#gaps" title="Knowledge gaps"><GitBranch size={16} /><span>Knowledge gaps</span></a>
          <a href="/mindmap#path" title="Revision planner"><Zap size={16} /><span>Revision planner</span></a>
        </nav>
        <div className="lw-recent">
          <div className="lw-nav-label">THIS SESSION</div>
          {messages.filter((item) => item.role === 'user').slice(-5).reverse().map((item, index) => <button key={`${index}-${item.text}`} type="button" onClick={() => { setInput(item.text); document.querySelector('.lw-input')?.focus(); }} title={item.text}><MessageSquare size={13} /><span>{item.text}</span></button>)}
          {!messages.some((item) => item.role === 'user') && <p>Your recent questions will appear here.</p>}
        </div>
        <div className="lw-sidebar-bottom">
          <div className="lw-user"><span className="lw-avatar">{learnerName.slice(0, 1).toUpperCase()}</span><span className="lw-user-meta"><b>{learnerName}</b><small>Learning workspace</small></span><button type="button" title="Sign out" onClick={() => { clearAuthSession(); navigate('/ask', { replace: true }); }}><LogOut size={15} /></button></div>
          <button className="lw-settings" type="button" onClick={() => setNotice('Account settings are managed by your signed-in account service.')}><Settings size={15} /><span>Settings</span></button>
        </div>
      </aside>

      <section className="lw-center">
        <header className="lw-topbar"><div className="lw-crumb"><span>Learning space</span><b>/</b><strong>AI tutor</strong></div><div className="lw-top-actions"><Link to="/practice" className="lw-quiz-link"><GraduationCap size={15} /> Practice</Link><button type="button" className="lw-account" title={`Signed in as ${learnerName}`}>{learnerName.slice(0, 1).toUpperCase()}</button></div></header>
        <div className="lw-chat-scroll">
          {messages.length === 0 ? (
            <div className="lw-empty-state"><div className="lw-orbit"><span><Sparkles size={21} /></span><i /><b /></div><p className="lw-kicker">YOUR PERSONAL LEARNING ASSISTANT</p><h1>Your learning journey<br /><em>starts here.</em></h1><p className="lw-intro">Ask about a topic, explore your notes, or find a clearer way to understand something you’re learning.</p>
              <div className="lw-prompt-grid">{prompts.map(({ icon: Icon, title, detail, prompt }) => <button key={title} type="button" onClick={() => setInput(prompt)}><span><Icon size={16} /></span><b>{title}</b><small>{detail}</small><ArrowRight size={14} className="lw-prompt-arrow" /></button>)}</div>
              <span className="lw-demo-note"><i /> Responses come from the connected learning service.</span>
            </div>
          ) : (
            <div className="lw-thread" aria-live="polite">{messages.map((message, index) => <article className={`lw-message ${message.role}`} key={`${conversationId.current}-${index}`}>
              {message.role === 'assistant' && <span className="lw-message-icon"><Sparkles size={14} /></span>}
              <div className="lw-bubble"><p>{message.text}</p>{message.role === 'assistant' && message.sources?.length > 0 && <div className="lw-sources"><div className="lw-sources-head"><span><BookOpen size={14} /> Sources</span><small>{message.sources.length} references</small></div><div className="lw-source-list">{message.sources.map((source, sourceIndex) => { const label = typeof source === 'string' ? source : source.title || source.name || source.filename || source.document_name || `Reference ${sourceIndex + 1}`; const location = typeof source === 'object' ? [source.page && `Page ${source.page}`, source.section, source.chunk_id].filter(Boolean).join(' · ') : ''; return <div className="lw-source" key={`${label}-${sourceIndex}`}><FileText size={14} /><span><b>{label}</b>{location && <small>{location}</small>}</span></div>; })}</div></div>}</div>
            </article>)}
              {busy && <div className="lw-thinking"><span className="lw-thinking-dots"><i /><i /><i /></span><span>Preparing your response…</span></div>}
              {error && <div className="lw-error" role="alert"><span>{error}</span><button type="button" onClick={retry}><ArrowRight size={13} /> Retry</button></div>}
              <div ref={(node) => node?.scrollIntoView({ block: 'end', behavior: 'smooth' })} />
            </div>
          )}
        </div>
        <div className="lw-compose-wrap">
          <div className="lw-compose-meta"><span>{documents.length ? `${selectedDocuments.length} of ${documents.length} materials selected` : 'Add notes or files to ground your questions in your study materials'}</span><button type="button" onClick={() => picker.current?.click()} disabled={busy || uploading}><UploadCloud size={13} /> Add materials</button></div>
          {documents.length > 0 && <div className="lw-selected-docs">{documents.map((doc) => { const id = docId(doc); return id ? <label key={id} title={docName(doc)}><input type="checkbox" checked={selectedDocuments.includes(id)} onChange={() => setSelectedDocuments((items) => items.includes(id) ? items.filter((value) => value !== id) : [...items, id])} /><span>{docName(doc)}</span></label> : null; })}</div>}
          <input ref={picker} type="file" multiple hidden accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.md,.png,.jpg,.jpeg,.webp" onChange={addFiles} />
          <form className="lw-composer" onSubmit={(event) => { event.preventDefault(); ask(input); }}><button type="button" className="lw-attach" onClick={() => picker.current?.click()} disabled={busy || uploading} aria-label="Attach learning materials">{uploading ? <span className="lw-spinner" /> : <Paperclip size={17} />}</button><textarea className="lw-input" aria-label="Ask Nexora" value={input} rows={1} placeholder="Ask about a topic, concept, or your notes…" onChange={(event) => setInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); ask(input); } }} disabled={busy || uploading} /><button className="lw-send" type="submit" aria-label="Send question" disabled={!input.trim() || busy || uploading}>{busy || uploading ? <span className="lw-spinner" /> : <ArrowUp size={18} />}</button></form>
          <div className="lw-compose-foot"><span>Enter to send <i>·</i> Shift + Enter for a new line</span>{notice && <span className="lw-notice" role="status">{notice}</span>}</div>
        </div>
      </section>
    </main>
  );
}

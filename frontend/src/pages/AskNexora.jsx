import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUp,
  BarChart3,
  BookOpen,
  Brain,
  CircleHelp,
  FileText,
  GitBranch,
  GraduationCap,
  Lightbulb,
  LoaderCircle,
  LogIn,
  MessageSquareText,
  Network,
  Paperclip,
  Plus,
  RotateCcw,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { getAuthSession, getDocuments, sendChatMessage, uploadDocument } from '../services/api';
import { recordAnsweredQuestion } from '../services/learningProgress';
import './ask-nexora.css';

const suggestions = [
  { icon: Lightbulb, title: 'Explain a concept', text: 'Explain a difficult concept in simple terms', color: 'violet' },
  { icon: FileText, title: 'Study my notes', text: 'Summarize my study materials into key points', color: 'blue' },
  { icon: BarChart3, title: 'Plan my revision', text: 'Help me plan what to revise next', color: 'peach' },
  { icon: Brain, title: 'Practice questions', text: 'Create a short quiz to test my understanding', color: 'mint' },
];

const unwrapDocuments = (result) => (Array.isArray(result) ? result : result?.documents || result?.items || []);
const getDocumentId = (document) => document.id || document._id;
const getDocumentName = (document) =>
  document.name || document.filename || document.original_filename || document.title || 'Study material';

export default function AskNexora() {
  const location = useLocation();
  const navigate = useNavigate();
  const fileInput = useRef(null);
  const textarea = useRef(null);
  const [input, setInput] = useState('');
  const [isLoggedIn] = useState(() => Boolean(getAuthSession()?.token));
  const [messages, setMessages] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [selectedDocumentIds, setSelectedDocumentIds] = useState([]);
  const [documentsReady, setDocumentsReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState('');
  const [error, setError] = useState('');
  const [showMaterials, setShowMaterials] = useState(false);
  const conversationId = useRef(`ask-${Date.now()}`);
  const initialPromptHandled = useRef(false);

  useEffect(() => {
    let active = true;
    if (!getAuthSession()?.token) {
      setDocumentsReady(true);
      return undefined;
    }
    getDocuments()
      .then((result) => {
        if (!active) return;
        const items = unwrapDocuments(result);
        setDocuments(items);
        setSelectedDocumentIds(items.map(getDocumentId).filter(Boolean));
      })
      .catch(() => {})
      .finally(() => {
        if (active) setDocumentsReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const ask = async (question = input) => {
    const prompt = String(question || '').trim();
    if (!prompt || busy || uploading) return;
    const session = getAuthSession();
    if (!session?.token) {
      navigate('/auth', { state: { mode: 'login', from: { pathname: '/ask' }, pendingQuestion: prompt } });
      return;
    }
    setInput('');
    setError('');
    setMessages((current) => [...current, { role: 'user', content: prompt }]);
    setBusy(true);
    try {
      const history = messages.map((item) => ({ role: item.role, content: item.content }));
      const result = await sendChatMessage({
        message: prompt,
        conversationId: conversationId.current,
        documentIds: selectedDocumentIds,
        ...(history.length ? { history } : {}),
      });
      const answer = result?.answer || result?.message || result?.response || result?.content;
      if (typeof answer !== 'string' || !answer.trim()) {
        throw new Error('Nexora did not return an answer. Please try again.');
      }
      recordAnsweredQuestion();
      setMessages((current) => [...current, { role: 'assistant', content: answer }]);
    } catch (err) {
      setError(err?.message || 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
      textarea.current?.focus();
    }
  };

  const handleUpload = async (event) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;
    setUploading(true);
    setUploadMessage('');
    setError('');
    try {
      for (const file of files) await uploadDocument(file);
      const items = unwrapDocuments(await getDocuments());
      setDocuments(items);
      setSelectedDocumentIds(items.map(getDocumentId).filter(Boolean));
      setUploadMessage(`${files.length} file${files.length === 1 ? '' : 's'} added to your study materials.`);
    } catch (err) {
      setError(err?.message || 'Could not upload the file. Please try again.');
    } finally {
      setUploading(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const startNewChat = () => {
    if (busy || uploading) return;
    setMessages([]);
    setInput('');
    setError('');
    setUploadMessage('');
    conversationId.current = `ask-${Date.now()}`;
  };

  useEffect(() => {
    const prompt = location.state?.initialPrompt;
    if (!prompt || initialPromptHandled.current || !documentsReady) return;
    initialPromptHandled.current = true;
    navigate(location.pathname, { replace: true, state: {} });
    ask(prompt);
  }, [location.pathname, location.state, documentsReady]);

  const toggleDocument = (id) =>
    setSelectedDocumentIds((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));

  const recentQuestions = messages
    .filter((message) => message.role === 'user')
    .slice(-3)
    .reverse();

  return (
    <main className="ask-page">
      <aside className="ask-sidebar">
        <Link to="/" className="ask-sidebrand" aria-label="Nexora home">
          <span className="ask-brand-mark">N</span>
          <span>
            <b>NEXORA</b>
            <small>LEARN WITH CLARITY</small>
          </span>
        </Link>

        {isLoggedIn && (
          <>
            <button type="button" className="ask-new-chat" onClick={startNewChat} disabled={busy || uploading}>
              <Plus size={17} /> New chat
            </button>
            <p className="ask-nav-label">YOUR LEARNING</p>
            <nav className="ask-nav">
              <Link to="/ask" className="active"><MessageSquareText size={17} /> AI tutor</Link>
              <Link to="/materials"><BookOpen size={17} /> Study materials</Link>
              <Link to="/mindmap"><Network size={17} /> Knowledge map</Link>
              <Link to="/practice"><GraduationCap size={17} /> Practice &amp; quizzes</Link>
              <Link to="/mistake-coach"><CircleHelp size={17} /> Mistake coach</Link>
              <Link to="/progress"><BarChart3 size={17} /> Learning progress</Link>
              <Link to="/mindmap#gaps"><GitBranch size={17} /> Knowledge gaps</Link>
              <Link to="/mindmap#path"><Zap size={17} /> Revision planner</Link>
            </nav>
            <div className="ask-session-links">
              <p className="ask-nav-label">THIS SESSION</p>
              {recentQuestions.length ? (
                recentQuestions.map((message, index) => (
                  <button
                    type="button"
                    key={`${index}-${message.content}`}
                    onClick={() => {
                      setInput(message.content);
                      textarea.current?.focus();
                    }}
                  >
                    {message.content}
                  </button>
                ))
              ) : (
                <small>Your recent questions will appear here.</small>
              )}
            </div>
          </>
        )}

        <div className="ask-sidebar-bottom">
          <div className="ask-side-note">
            <Sparkles size={17} />
            <span>Your AI study partner, ready whenever you are.</span>
          </div>
          <Link to="/auth" state={{ mode: 'login', from: { pathname: '/ask' } }} className="ask-login-link">
            <LogIn size={16} /> Log in
          </Link>
        </div>
      </aside>

      <section className="ask-main">
        <header className="ask-topbar">
          <div className="ask-mobile-brand">
            <span className="ask-brand-mark">N</span>
            <b>NEXORA</b>
          </div>
          <div className="ask-topbar-spacer" />
          {isLoggedIn && (
            <Link to="/practice" className="ask-top-link">
              <Brain size={16} /> Practice
            </Link>
          )}
          <Link to="/auth" state={{ mode: 'login', from: { pathname: '/ask' } }} className="ask-top-login">
            Log in
          </Link>
          <Link to="/auth" state={{ mode: 'register', from: { pathname: '/ask' } }} className="ask-signup">
            Get started <ArrowRight size={15} />
          </Link>
        </header>

        <div className={`ask-content ${messages.length ? 'has-messages' : ''}`}>
          {messages.length === 0 ? (
            <section className="ask-welcome">
              <div className="ask-orb-wrap">
                <div className="ask-orb"><span /></div>
                <i className="ask-orb-spark ask-spark-one">✦</i>
                <i className="ask-orb-spark ask-spark-two">✧</i>
              </div>
              <div className="ask-kicker">
                <Sparkles size={14} /> YOUR PERSONAL AI TUTOR
              </div>
              <h1>
                What are we <span>learning</span> today?
              </h1>
              <p className="ask-subtitle">Ask a question, explore an idea, or get help with your study materials.</p>
              <div className="ask-capabilities">
                <span><MessageSquareText size={14} /> Smart answers</span>
                <span><BookOpen size={14} /> Study your notes</span>
                <span><Brain size={14} /> Practice together</span>
              </div>
            </section>
          ) : (
            <section className="ask-thread" aria-live="polite">
              <div className="ask-thread-heading">
                <span className="ask-thread-avatar"><Sparkles size={16} /></span>
                <div>
                  <b>Your study session</b>
                  <small>Ask follow-up questions any time</small>
                </div>
                <button type="button" onClick={startNewChat} className="ask-reset" title="Start a new chat">
                  <RotateCcw size={16} />
                </button>
              </div>
              {messages.map((message, index) => (
                <article className={`ask-message ${message.role}`} key={`${index}-${message.role}`}>
                  <div className="ask-message-avatar">
                    {message.role === 'assistant' ? <Sparkles size={16} /> : 'You'}
                  </div>
                  <div className="ask-message-body">
                    <span>{message.role === 'assistant' ? 'Nexora' : 'You'}</span>
                    <p>{message.content}</p>
                  </div>
                </article>
              ))}
              {busy && (
                <div className="ask-message assistant">
                  <div className="ask-message-avatar"><Sparkles size={16} /></div>
                  <div className="ask-message-body">
                    <span>Nexora</span>
                    <p className="ask-thinking">
                      <LoaderCircle size={16} className="ask-spin" /> Thinking through it…
                    </p>
                  </div>
                </div>
              )}
              {error && (
                <div className="ask-error" role="alert">
                  {error}
                </div>
              )}
            </section>
          )}

          <section className="ask-composer-card">
            <label htmlFor="ask-input" className="ask-composer-label">
              Message Nexora
            </label>
            <textarea
              id="ask-input"
              ref={textarea}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  ask();
                }
              }}
              placeholder="Ask me anything about what you're learning…"
              rows={2}
              disabled={busy}
            />
            <div className="ask-composer-tools">
              <div className="ask-tool-left">
                <button
                  type="button"
                  className="ask-icon-button"
                  onClick={() => fileInput.current?.click()}
                  aria-label="Upload study material"
                  title="Upload study material"
                  disabled={uploading || busy}
                >
                  {uploading ? <LoaderCircle size={17} className="ask-spin" /> : <Paperclip size={17} />}
                </button>
                <input
                  ref={fileInput}
                  type="file"
                  multiple
                  hidden
                  accept=".pdf,.doc,.docx,.txt,.md,.csv,.ppt,.pptx"
                  onChange={handleUpload}
                />
                <button
                  type="button"
                  className={`ask-material-button ${selectedDocumentIds.length ? 'selected' : ''}`}
                  onClick={() => setShowMaterials((value) => !value)}
                >
                  <BookOpen size={15} />
                  {selectedDocumentIds.length ? `${selectedDocumentIds.length} materials` : 'Add materials'}
                  <span className="ask-material-chevron">⌄</span>
                </button>
              </div>
              <span className="ask-enter-hint">↵ to send · shift + ↵ for a new line</span>
              <button
                type="button"
                className="ask-send"
                onClick={() => ask()}
                disabled={!input.trim() || busy || uploading}
                aria-label="Send message"
              >
                {busy ? <LoaderCircle size={18} className="ask-spin" /> : <ArrowUp size={19} />}
              </button>
            </div>

            {showMaterials && (
              <div className="ask-materials-panel">
                <div className="ask-materials-head">
                  <b>Study materials</b>
                  <button type="button" onClick={() => setShowMaterials(false)} aria-label="Close materials">
                    <X size={16} />
                  </button>
                </div>
                {documents.length ? (
                  documents.map((document, index) => {
                    const id = getDocumentId(document);
                    return (
                      <label className="ask-material-row" key={id || index}>
                        <input
                          type="checkbox"
                          checked={selectedDocumentIds.includes(id)}
                          onChange={() => id && toggleDocument(id)}
                          disabled={!id}
                        />
                        <span className="ask-file-icon"><FileText size={15} /></span>
                        <span>{getDocumentName(document)}</span>
                      </label>
                    );
                  })
                ) : (
                  <div className="ask-material-empty">
                    {documentsReady
                      ? 'No study materials yet. Upload a file to get started.'
                      : 'Loading your materials…'}
                  </div>
                )}
                <button type="button" className="ask-upload-inline" onClick={() => fileInput.current?.click()}>
                  <Plus size={15} /> Upload a file
                </button>
              </div>
            )}

            {uploadMessage && <p className="ask-upload-status">{uploadMessage}</p>}
            {error && messages.length === 0 && (
              <p className="ask-error ask-composer-error" role="alert">
                {error}
              </p>
            )}
          </section>

          {messages.length === 0 && (
            <section className="ask-ideas">
              <div className="ask-ideas-heading">
                <div>
                  <h2>Choose a place to start</h2>
                  <p>A little direction can lead to a big breakthrough.</p>
                </div>
              </div>
              <div className="ask-idea-grid">
                {suggestions.map(({ icon: Icon, title, text, color }) => (
                  <button
                    type="button"
                    className="ask-idea-card"
                    key={title}
                    onClick={() => {
                      setInput(text);
                      textarea.current?.focus();
                    }}
                  >
                    <span className={`ask-idea-icon ${color}`}><Icon size={19} /></span>
                    <span className="ask-idea-copy">
                      <b>{title}</b>
                      <small>{text}</small>
                    </span>
                    <ArrowRight size={17} className="ask-idea-arrow" />
                  </button>
                ))}
              </div>
            </section>
          )}

          <footer className="ask-footer">
            Nexora can make mistakes. Check important information with your learning materials.
          </footer>
        </div>
      </section>
    </main>
  );
}

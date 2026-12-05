import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity, ArrowRight, ArrowUp, BookOpen, Brain,
  ChevronLeft, ChevronRight, CircleHelp, FileText, GitBranch, GraduationCap,
  LogOut, Menu, MessageSquare, Network, Paperclip, Plus, RotateCcw, Settings,
  Sparkles, UploadCloud, X, Zap,
} from 'lucide-react';
import { clearAuthSession, evaluateAnswer, getAuthSession, getCurrentUser, getDocuments, sendChatMessage, uploadDocument } from '../services/api';
import { recordAnsweredQuestion, recordPracticeSession } from '../services/learningProgress';
import './learning-workspace.css';

const prompts = [
  { icon: Brain, title: 'Explain a difficult concept', detail: 'Break it into clear, manageable steps', prompt: 'Explain a difficult concept from my current subject in simple steps.' },
  { icon: FileText, title: 'Summarize my notes', detail: 'Find the key ideas in a topic', prompt: 'Summarize the key ideas from my study materials.' },
  { icon: CircleHelp, title: 'Create practice questions', detail: 'Check what you understand so far', prompt: 'Create practice questions about the topic I am learning.' },
  { icon: GitBranch, title: 'Plan what to revise next', detail: 'Organize a focused review session', prompt: 'Help me plan what to revise next based on this topic.' },
];

const unwrap = (value) => (Array.isArray(value) ? value : value?.documents || value?.items || []);
const docId = (doc) => doc.id || doc._id;
const docName = (doc) => doc.name || doc.filename || doc.original_filename || doc.title || 'Study material';
const citationsOf = (result) => (Array.isArray(result?.sources) ? result.sources : Array.isArray(result?.citations) ? result.citations : []);

export function RequireWorkspaceSession({ children }) {
  const location = useLocation();
  return getAuthSession()?.token
    ? children
    : <Navigate to="/auth" replace state={{ mode: 'login', from: { pathname: location.pathname }, pendingQuestion: location.state?.initialPrompt, recordPractice: location.state?.recordPractice }} />;
}

export default function LearningWorkspace() {
  return (
    <RequireWorkspaceSession>
      <Workspace />
    </RequireWorkspaceSession>
  );
}

function Workspace() {
  const location = useLocation();
  const navigate = useNavigate();
  const session = getAuthSession();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [materialsOpen, setMaterialsOpen] = useState(false);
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
  const inputRef = useRef(null);
  const threadEndRef = useRef(null);
  const materialsPopoverRef = useRef(null);
  const conversationId = useRef(`workspace-${Date.now()}`);
  const initialHandled = useRef(false);
  const learnerName = session?.user?.name || session?.user?.full_name || session?.user?.email?.split('@')[0] || 'Learner';

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, [messages, busy, error]);

  useEffect(() => {
    if (!materialsOpen) return undefined;
    const onPointerDown = (event) => {
      if (!materialsPopoverRef.current?.contains(event.target)) {
        setMaterialsOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [materialsOpen]);

  useEffect(() => {
    let active = true;
    getCurrentUser().catch(() => {
      if (active && !getAuthSession()?.token) {
        navigate('/auth', { replace: true, state: { mode: 'login', from: { pathname: location.pathname } } });
      }
    });
    getDocuments()
      .then((result) => {
        if (!active) return;
        const list = unwrap(result);
        setDocuments(list);
        setSelectedDocuments(list.map(docId).filter(Boolean));
      })
      .catch((err) => {
        if (active) setNotice(err?.message || 'Your library could not be reached. You can still ask a general question.');
      })
      .finally(() => {
        if (active) setDocsLoaded(true);
      });
    return () => { active = false; };
  }, [location.pathname, navigate]);

  const ask = async (raw, countAsPractice = false) => {
    const question = raw.trim();
    if (!question || busy || uploading) return;
    setInput('');
    setError('');
    setNotice('');
    setMaterialsOpen(false);
    const history = messages
      .filter((item) => item.role === 'user' || item.role === 'assistant')
      .map((item) => ({ role: item.role, content: item.text }));
    setMessages((items) => [...items, { role: 'user', text: question }]);
    setBusy(true);
    try {
      const result = await sendChatMessage({
        message: question,
        conversationId: conversationId.current,
        documentIds: selectedDocuments,
        ...(history.length ? { history } : {}),
      });
      const answer = typeof result?.answer === 'string'
        ? result.answer.trim()
        : typeof result?.message === 'string'
          ? result.message.trim()
          : '';
      const questions = Array.isArray(result?.questions) ? result.questions : [];
      if ((!answer && !questions.length) || result?.error) throw new Error('No answer was returned.');
      recordAnsweredQuestion();
      if (countAsPractice || result?.type === 'quiz') recordPracticeSession();
      setMessages((items) => [
        ...items,
        {
          role: 'assistant',
          text: answer || `Here are ${questions.length} practice questions.`,
          sources: citationsOf(result),
          questions,
          evaluations: {},
        },
      ]);
    } catch (err) {
      setError(err?.message || 'Nexora could not respond right now. Check your connection and try again.');
    } finally {
      setBusy(false);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  };

  const answerQuizQuestion = async (messageIndex, questionId, selectedLetter) => {
    if (!questionId) return;
    setMessages((items) =>
      items.map((msg, idx) =>
        idx === messageIndex
          ? { ...msg, evaluations: { ...(msg.evaluations || {}), [questionId]: { loading: true, selected: selectedLetter } } }
          : msg,
      ),
    );
    try {
      const res = await evaluateAnswer({ questionId, selectedAnswer: selectedLetter });
      setMessages((items) =>
        items.map((msg, idx) =>
          idx === messageIndex
            ? { ...msg, evaluations: { ...(msg.evaluations || {}), [questionId]: { ...res, selected: selectedLetter } } }
            : msg,
        ),
      );
    } catch (err) {
      setMessages((items) =>
        items.map((msg, idx) =>
          idx === messageIndex
            ? { ...msg, evaluations: { ...(msg.evaluations || {}), [questionId]: { error: err?.message || 'Could not grade answer.' } } }
            : msg,
        ),
      );
    }
  };

  const retry = () => {
    const lastQuestion = [...messages].reverse().find((message) => message.role === 'user')?.text;
    if (lastQuestion) {
      setMessages((items) => {
        const idx = items.map((m) => m.role).lastIndexOf('user');
        return idx >= 0 ? items.slice(0, idx) : items;
      });
      setError('');
      ask(lastQuestion);
    }
  };

  const startNewChat = () => {
    if (busy || uploading) return;
    setMessages([]);
    setInput('');
    setError('');
    setNotice('');
    setMobileOpen(false);
    conversationId.current = `workspace-${Date.now()}`;
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const addFiles = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length) return;
    setUploading(true);
    setNotice('Uploading study materials…');
    setError('');
    try {
      for (const file of files) await uploadDocument(file);
      const list = unwrap(await getDocuments());
      setDocuments(list);
      setSelectedDocuments(list.map(docId).filter(Boolean));
      setNotice(`${files.length} ${files.length === 1 ? 'material is' : 'materials are'} ready to use.`);
    } catch (err) {
      setNotice(err?.message || 'Could not upload that file. Check the file type and try again.');
    } finally {
      setUploading(false);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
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
    { label: 'Knowledge map', icon: Network, soon: true },
    { label: 'Practice & quizzes', to: '/practice', icon: GraduationCap },
    { label: 'Mistake coach', to: '/mistake-coach', icon: CircleHelp },
    { label: 'Learning progress', to: '/progress', icon: Activity },
    { label: 'Knowledge gaps', icon: GitBranch, soon: true },
    { label: 'Revision planner', icon: Zap, soon: true },
  ];

  const selectedDocObjects = documents.filter((doc) => selectedDocuments.includes(docId(doc)));
  const toggleDoc = (id) => {
    setSelectedDocuments((items) => (items.includes(id) ? items.filter((value) => value !== id) : [...items, id]));
  };

  return (
    <main className={`lw-app ${collapsed ? 'lw-collapsed' : ''} ${mobileOpen ? 'lw-mobile-open' : ''}`}>
      {mobileOpen && (
        <button type="button" className="lw-scrim" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />
      )}

      <aside className="lw-sidebar" aria-label="Primary navigation">
        <div className="lw-brand-row">
          <Link to="/" className="lw-brand">
            <span className="lw-brand-mark">N</span>
            <span className="lw-brand-name">
              <b>NEXORA</b>
              <small>LEARNING SPACE</small>
            </span>
          </Link>
          <button
            className="lw-collapse"
            type="button"
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => setCollapsed(!collapsed)}
          >
            {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
        </div>

        <button type="button" className="lw-new-chat" onClick={startNewChat} disabled={busy || uploading}>
          <Plus size={18} />
          <span>New chat</span>
        </button>

        <div className="lw-nav-label">YOUR LEARNING</div>
        <nav className="lw-nav" aria-label="Learning workspace">
          {navItems.map(({ label, to, icon: Icon, active, soon }) =>
            soon ? (
              <span
                key={label}
                className="lw-nav-soon"
                aria-disabled="true"
                title={`${label} — Coming soon`}
              >
                <Icon size={18} />
                <span className="lw-nav-text">{label}</span>
                <small className="lw-soon-badge">Coming soon</small>
              </span>
            ) : (
              <Link
                key={label}
                to={to}
                className={active ? 'active' : ''}
                onClick={() => setMobileOpen(false)}
                title={label}
              >
                <Icon size={18} />
                <span className="lw-nav-text">{label}</span>
              </Link>
            ),
          )}
        </nav>

        <div className="lw-recent">
          <div className="lw-nav-label">THIS SESSION</div>
          {messages
            .filter((item) => item.role === 'user')
            .slice(-5)
            .reverse()
            .map((item, index) => (
              <button
                key={`${index}-${item.text}`}
                type="button"
                onClick={() => {
                  setInput(item.text);
                  setMobileOpen(false);
                  inputRef.current?.focus();
                }}
                title={item.text}
              >
                <MessageSquare size={15} />
                <span>{item.text}</span>
              </button>
            ))}
          {!messages.some((item) => item.role === 'user') && <p>Your recent questions will appear here.</p>}
        </div>

        <div className="lw-sidebar-bottom">
          <div className="lw-user">
            <span className="lw-avatar">{learnerName.slice(0, 1).toUpperCase()}</span>
            <span className="lw-user-meta">
              <b>{learnerName}</b>
              <small>Learning workspace</small>
            </span>
            <button
              type="button"
              title="Sign out"
              aria-label="Sign out"
              onClick={() => {
                clearAuthSession();
                navigate('/ask', { replace: true });
              }}
            >
              <LogOut size={17} />
            </button>
          </div>
          <button
            className="lw-settings"
            type="button"
            onClick={() => setNotice('Account settings are managed by your signed-in account.')}
          >
            <Settings size={17} />
            <span>Settings</span>
          </button>
        </div>
      </aside>

      <section className="lw-center">
        <header className="lw-topbar">
          <div className="lw-top-left">
            <button
              type="button"
              className="lw-mobile-menu"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={20} />
            </button>
            <div className="lw-crumb">
              <span>Learning space</span>
              <b>/</b>
              <strong>AI tutor</strong>
            </div>
          </div>
          <div className="lw-top-actions">
            <Link to="/practice" className="lw-quiz-link">
              <GraduationCap size={17} />
              <span>Practice</span>
            </Link>
            <span className="lw-account" title={`Signed in as ${learnerName}`}>
              {learnerName.slice(0, 1).toUpperCase()}
            </span>
          </div>
        </header>

        <div className="lw-chat-scroll">
          {messages.length === 0 ? (
            <div className="lw-empty-state">
              <div className="lw-orbit">
                <span><Sparkles size={24} /></span>
                <i />
                <b />
              </div>
              <p className="lw-kicker">YOUR PERSONAL LEARNING ASSISTANT</p>
              <h1>
                What would you like to <em>master today?</em>
              </h1>
              <p className="lw-intro">
                Ask a question, explore your uploaded notes, or generate practice checks tailored to your pace.
              </p>
              <div className="lw-prompt-grid">
                {prompts.map(({ icon: Icon, title, detail, prompt }) => (
                  <button
                    key={title}
                    type="button"
                    onClick={() => {
                      setInput(prompt);
                      inputRef.current?.focus();
                    }}
                  >
                    <span className="lw-prompt-icon"><Icon size={18} /></span>
                    <span className="lw-prompt-copy">
                      <b>{title}</b>
                      <small>{detail}</small>
                    </span>
                    <ArrowRight size={16} className="lw-prompt-arrow" />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="lw-thread" aria-live="polite">
              {messages.map((message, index) => (
                <article className={`lw-message ${message.role}`} key={`${conversationId.current}-${index}`}>
                  {message.role === 'assistant' && (
                    <span className="lw-message-icon"><Sparkles size={16} /></span>
                  )}
                  <div className="lw-bubble">
                    <p>{message.text}</p>
                    {message.role === 'assistant' && message.questions?.length > 0 && (
                      <div className="lw-quiz-list">
                        {message.questions.map((q, qIdx) => {
                          const ev = message.evaluations?.[q.id];
                          return (
                            <div className="lw-quiz-card" key={q.id || qIdx}>
                              <div className="lw-quiz-q">
                                <b>Q{qIdx + 1}. {q.question}</b>
                                {q.concept && <small>{q.concept}{q.difficulty ? ` · ${q.difficulty}` : ''}</small>}
                              </div>
                              <div className="lw-quiz-options">
                                {(q.options || []).map((opt, optIdx) => {
                                  const letter = String(opt).trim().charAt(0).toUpperCase() || ['A', 'B', 'C', 'D'][optIdx];
                                  const chosen = ev?.selected === letter;
                                  const stateClass = ev && !ev.loading && !ev.error
                                    ? (letter === ev.correct_answer ? 'is-correct' : chosen ? 'is-wrong' : '')
                                    : chosen ? 'is-selected' : '';
                                  return (
                                    <button
                                      type="button"
                                      key={letter}
                                      className={`lw-quiz-opt ${stateClass}`}
                                      disabled={Boolean(ev?.loading || (ev && !ev.error && typeof ev.is_correct === 'boolean'))}
                                      onClick={() => answerQuizQuestion(index, q.id, letter)}
                                    >
                                      {opt}
                                    </button>
                                  );
                                })}
                              </div>
                              {ev?.loading && <p className="lw-quiz-feedback">Checking answer…</p>}
                              {ev?.error && <p className="lw-quiz-feedback is-wrong">{ev.error}</p>}
                              {ev && typeof ev.is_correct === 'boolean' && (
                                <p className={`lw-quiz-feedback ${ev.is_correct ? 'is-correct' : 'is-wrong'}`}>
                                  <b>{ev.is_correct ? 'Correct!' : `Incorrect (Answer: ${ev.correct_answer})`}</b>
                                  {ev.explanation ? ` — ${ev.explanation}` : ''}
                                  {typeof ev.mastery_score === 'number' ? ` · Mastery: ${ev.mastery_score}%` : ''}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                    {message.role === 'assistant' && message.sources?.length > 0 && (
                      <div className="lw-sources">
                        <div className="lw-sources-head">
                          <span><BookOpen size={14} /> Sources</span>
                          <small>{message.sources.length} {message.sources.length === 1 ? 'reference' : 'references'}</small>
                        </div>
                        <div className="lw-source-list">
                          {message.sources.map((source, sourceIndex) => {
                            const label = typeof source === 'string'
                              ? source
                              : source.concept || source.title || source.name || source.filename || source.document_name || `Reference ${sourceIndex + 1}`;
                            const loc = typeof source === 'object'
                              ? [source.page && `Part ${source.page}`, source.section, source.chunk_id].filter(Boolean).join(' · ')
                              : '';
                            return (
                              <div className="lw-source" key={`${label}-${sourceIndex}`}>
                                <FileText size={14} />
                                <span>
                                  <b>{label}</b>
                                  {loc && <small>{loc}</small>}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </article>
              ))}

              {busy && (
                <div className="lw-thinking" role="status">
                  <span className="lw-thinking-dots"><i /><i /><i /></span>
                  <span>Nexora is thinking…</span>
                </div>
              )}

              {error && (
                <div className="lw-error" role="alert">
                  <span>{error}</span>
                  <button type="button" onClick={retry}>
                    <RotateCcw size={15} /> Retry
                  </button>
                </div>
              )}

              <div ref={threadEndRef} />
            </div>
          )}
        </div>

        <div className="lw-compose-wrap">
          {selectedDocObjects.length > 0 && (
            <div className="lw-chips" aria-label="Selected study materials">
              {selectedDocObjects.map((doc) => {
                const id = docId(doc);
                if (!id) return null;
                return (
                  <span className="lw-chip" key={id} title={docName(doc)}>
                    <FileText size={13} />
                    <span>{docName(doc)}</span>
                    <button
                      type="button"
                      aria-label={`Remove ${docName(doc)} from context`}
                      onClick={() => toggleDoc(id)}
                    >
                      <X size={13} />
                    </button>
                  </span>
                );
              })}
            </div>
          )}

          <input
            ref={picker}
            type="file"
            multiple
            hidden
            accept=".pdf,.txt,.md,.png,.jpg,.jpeg,.webp"
            onChange={addFiles}
          />

          <form
            className="lw-composer"
            onSubmit={(event) => {
              event.preventDefault();
              ask(input);
            }}
          >
            <div className="lw-attach-wrap" ref={materialsPopoverRef}>
              <button
                type="button"
                className="lw-attach"
                onClick={() => setMaterialsOpen((open) => !open)}
                disabled={busy || uploading}
                aria-label="Study materials and attachments"
                aria-expanded={materialsOpen}
                title="Attach or choose study materials"
              >
                {uploading ? <span className="lw-spinner" /> : <Paperclip size={18} />}
              </button>

              {materialsOpen && (
                <div className="lw-materials-popover" role="dialog" aria-label="Study materials">
                  <div className="lw-popover-head">
                    <b>Study materials</b>
                    <button type="button" onClick={() => setMaterialsOpen(false)} aria-label="Close">
                      <X size={16} />
                    </button>
                  </div>
                  <div className="lw-popover-list">
                    {!docsLoaded ? (
                      <p className="lw-popover-empty">Loading materials…</p>
                    ) : documents.length ? (
                      documents.map((doc) => {
                        const id = docId(doc);
                        if (!id) return null;
                        return (
                          <label key={id} className="lw-popover-item">
                            <input
                              type="checkbox"
                              checked={selectedDocuments.includes(id)}
                              onChange={() => toggleDoc(id)}
                            />
                            <span>{docName(doc)}</span>
                          </label>
                        );
                      })
                    ) : (
                      <p className="lw-popover-empty">No study materials uploaded yet.</p>
                    )}
                  </div>
                  <button
                    type="button"
                    className="lw-popover-upload"
                    onClick={() => {
                      setMaterialsOpen(false);
                      picker.current?.click();
                    }}
                  >
                    <UploadCloud size={16} /> Upload PDF, notes, or image
                  </button>
                </div>
              )}
            </div>

            <textarea
              ref={inputRef}
              className="lw-input"
              aria-label="Ask Nexora"
              value={input}
              rows={1}
              placeholder="Ask about a topic, concept, or your study materials…"
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  ask(input);
                }
              }}
              disabled={busy || uploading}
            />

            <button
              className="lw-send"
              type="submit"
              aria-label="Send question"
              disabled={!input.trim() || busy || uploading}
            >
              {busy || uploading ? <span className="lw-spinner" /> : <ArrowUp size={19} />}
            </button>
          </form>

          <div className="lw-compose-foot">
            <span>Enter to send · Shift + Enter for a new line</span>
            {notice && <span className="lw-notice" role="status">{notice}</span>}
          </div>
        </div>
      </section>
    </main>
  );
}

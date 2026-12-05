import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, Eye, EyeOff, LoaderCircle, Sparkles } from 'lucide-react';
import { loginUser, registerUser, saveAuthSession } from '../services/api';
import './auth.css';

export default function AuthPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [mode, setMode] = useState(['register', 'signup'].includes(location.state?.mode) ? 'register' : 'login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const isRegister = mode === 'register';

  const changeMode = (nextMode) => {
    setMode(nextMode);
    setNotice('');
    setError('');
  };

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    if (isRegister && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const result = isRegister
        ? await registerUser({ name: name.trim(), email: email.trim(), password })
        : await loginUser({ email: email.trim(), password });
      const session = saveAuthSession(result);
      if (session) {
        const requestedPath = location.state?.from?.pathname;
        const destination = requestedPath && requestedPath !== '/ask' ? requestedPath : '/workspace';
        navigate(destination, {
          replace: true,
          state: location.state?.pendingQuestion ? { initialPrompt: location.state.pendingQuestion, recordPractice: location.state?.recordPractice } : undefined,
        });
      } else if (isRegister) {
        setNotice('Your account is ready. Sign in to continue.');
        setMode('login');
        setPassword('');
        setConfirmPassword('');
      } else {
        throw new Error('The service did not return a sign-in token. Please try again.');
      }
    } catch (requestError) {
      setError(requestError.message === 'Failed to fetch'
        ? 'Could not connect to Nexora right now. Please try again later.'
        : requestError.message || 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="auth-page">
      <div className="auth-glow auth-glow-one" />
      <div className="auth-glow auth-glow-two" />
      <Link to="/ask" className="auth-back"><ArrowLeft size={16} /> Back to Nexora</Link>
      <section className="auth-card" aria-labelledby="auth-title">
        <Link to="/" className="auth-brand"><span><BookOpen size={18} /></span><b>NEXORA</b></Link>
        <div className="auth-intro">
          <div className="auth-spark"><Sparkles size={17} /></div>
          <p className="auth-eyebrow">YOUR LEARNING SPACE</p>
          <h1 id="auth-title">{isRegister ? 'Start learning with Nexora.' : 'Welcome back.'}</h1>
          <p>{isRegister ? 'Create your account and make your study materials work for you.' : 'Sign in to continue learning at your pace.'}</p>
        </div>

        <div className="auth-tabs" role="tablist" aria-label="Account access">
          <button type="button" role="tab" aria-selected={!isRegister} className={!isRegister ? 'selected' : ''} onClick={() => changeMode('login')}>Sign in</button>
          <button type="button" role="tab" aria-selected={isRegister} className={isRegister ? 'selected' : ''} onClick={() => changeMode('register')}>Create account</button>
        </div>

        <form className="auth-form" onSubmit={submit}>
          {isRegister && <label>Full name<input autoComplete="name" required value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" /></label>}
          <label>Email address<input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label>
          <label>Password
            <span className="auth-password"><input type={showPassword ? 'text' : 'password'} autoComplete={isRegister ? 'new-password' : 'current-password'} minLength={isRegister ? 8 : 6} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder={isRegister ? 'At least 8 characters' : 'Your password'} /><button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((current) => !current)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></span>
          </label>
          {isRegister && <label>Confirm password<input type="password" autoComplete="new-password" minLength={8} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Enter password again" /></label>}
          {notice && <p className="auth-notice" role="status">{notice}</p>}
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="auth-submit" type="submit" disabled={busy}>{busy ? <><LoaderCircle size={17} className="auth-spin" /> Please wait…</> : <>{isRegister ? 'Create account' : 'Sign in'} <ArrowRight size={17} /></>}</button>
        </form>
        <p className="auth-footnote">Your study library and progress are saved to your account.</p>
      </section>
      <p className="auth-copyright">© 2026 NEXORA · LEARN WITH CLARITY</p>
    </main>
  );
}

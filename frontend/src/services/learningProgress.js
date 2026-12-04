const STORAGE_KEY = 'nexora-learning-progress-v1';

export function getLearningProgress() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return {
      answeredQuestions: Number(value.answeredQuestions) || 0,
      practiceSessions: Number(value.practiceSessions) || 0,
    };
  } catch {
    return { answeredQuestions: 0, practiceSessions: 0 };
  }
}

function updateProgress(change) {
  const current = getLearningProgress();
  const next = { ...current, ...change };
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* Keep the session usable without local storage. */ }
  window.dispatchEvent(new Event('nexora-learning-progress'));
  return next;
}

export const recordAnsweredQuestion = () => {
  const current = getLearningProgress();
  return updateProgress({ answeredQuestions: current.answeredQuestions + 1 });
};

export const recordPracticeSession = () => {
  const current = getLearningProgress();
  return updateProgress({ practiceSessions: current.practiceSessions + 1 });
};

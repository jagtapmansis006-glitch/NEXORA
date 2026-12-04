import { getApiBaseUrl, getAuthSession } from './api';
import { conceptEdges, conceptNodes, gapRootIds, learningPath, progressSeries } from './mindmapMockData';

// Switch to true after the backend implements the proposed MindMap endpoints.
const USE_LIVE_API = import.meta.env.VITE_MINDMAP_API_ENABLED === 'true';
const BASE = '/mindmap';

async function getJson(path) {
  const token = getAuthSession()?.token;
  const response = await fetch(new URL(`${BASE}${path}`.replace(/^\/+/, ''), `${getApiBaseUrl().replace(/\/+$/, '')}/`), {
    headers: { Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  if (!response.ok) throw new Error(`MindMap request failed (${response.status}).`);
  return response.json();
}

const demo = async (data) => {
  await new Promise((resolve) => window.setTimeout(resolve, 220));
  return structuredClone(data);
};

export async function fetchKnowledgeGraph() {
  if (USE_LIVE_API) return { ...(await getJson('/graph')), isDemo: false };
  return demo({ nodes: conceptNodes, edges: conceptEdges, isDemo: true });
}

export async function fetchConceptDetails(conceptId) {
  if (USE_LIVE_API) return getJson(`/concepts/${encodeURIComponent(conceptId)}`);
  const concept = conceptNodes.find((node) => node.id === conceptId);
  if (!concept) throw new Error('Concept not found in the demo graph.');
  return demo(concept);
}

export async function fetchKnowledgeGapAnalysis() {
  if (USE_LIVE_API) return { ...(await getJson('/gaps')), isDemo: false };
  return demo({ rootConceptIds: gapRootIds, isDemo: true });
}

export async function generateLearningPath() {
  if (USE_LIVE_API) return { ...(await getJson('/learning-path')), isDemo: false };
  return demo({ steps: learningPath, isDemo: true });
}

export async function fetchStudentProgress() {
  if (USE_LIVE_API) return { ...(await getJson('/progress')), isDemo: false };
  return demo({ weeklyProgress: progressSeries, isDemo: true });
}

// UI-only actions until the AI action endpoints are available. These return
// an explicit integration-needed result, never generated or fabricated answers.
export async function requestConceptAction(action, conceptId) {
  if (USE_LIVE_API) {
    const token = getAuthSession()?.token;
    const response = await fetch(new URL(`${BASE}/concepts/${encodeURIComponent(conceptId)}/${action}`.replace(/^\/+/, ''), `${getApiBaseUrl().replace(/\/+$/, '')}/`), {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify({ concept_id: conceptId }),
    });
    if (!response.ok) throw new Error(`Action request failed (${response.status}).`);
    return response.json();
  }
  await new Promise((resolve) => window.setTimeout(resolve, 250));
  return { mode: 'demo', accepted: true, action, message: 'This control is ready for backend integration. No AI response was generated.' };
}

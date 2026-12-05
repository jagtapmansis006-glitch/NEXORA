import { getApiBaseUrl, getAuthSession } from './api';
import { conceptEdges, conceptNodes, gapRootIds, learningPath, progressSeries } from './mindmapMockData';

const USE_LIVE_API = import.meta.env.VITE_MINDMAP_API_ENABLED === 'true';
const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true';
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
  if (USE_LIVE_API) return { ...(await getJson('/graph')), isDemo: false, unavailable: false };
  if (USE_MOCK) return demo({ nodes: conceptNodes, edges: conceptEdges, isDemo: true, unavailable: false });
  return { nodes: [], edges: [], isDemo: false, unavailable: true };
}

export async function fetchConceptDetails(conceptId) {
  if (USE_LIVE_API) return getJson(`/concepts/${encodeURIComponent(conceptId)}`);
  if (USE_MOCK) {
    const concept = conceptNodes.find((node) => node.id === conceptId);
    if (!concept) throw new Error('Concept not found in the demo graph.');
    return demo(concept);
  }
  return null;
}

export async function fetchKnowledgeGapAnalysis() {
  if (USE_LIVE_API) return { ...(await getJson('/gaps')), isDemo: false };
  if (USE_MOCK) return demo({ rootConceptIds: gapRootIds, isDemo: true });
  return { rootConceptIds: [], isDemo: false };
}

export async function generateLearningPath() {
  if (USE_LIVE_API) return { ...(await getJson('/learning-path')), isDemo: false };
  if (USE_MOCK) return demo({ steps: learningPath, isDemo: true });
  return { steps: [], isDemo: false };
}

export async function fetchStudentProgress() {
  if (USE_LIVE_API) return { ...(await getJson('/progress')), isDemo: false };
  if (USE_MOCK) return demo({ weeklyProgress: progressSeries, isDemo: true });
  return { weeklyProgress: [], isDemo: false };
}

export async function requestConceptAction(action, conceptId) {
  if (USE_LIVE_API) {
    const token = getAuthSession()?.token;
    const response = await fetch(new URL(`${BASE}/concepts/${encodeURIComponent(conceptId)}/${action}`.replace(/^\/+/, ''), `${getApiBaseUrl().replace(/\/+$/, '')}/`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify({ concept_id: conceptId }),
    });
    if (!response.ok) throw new Error(`Action request failed (${response.status}).`);
    return response.json();
  }
  return {
    mode: 'unavailable',
    accepted: false,
    action,
    message: 'Knowledge map endpoints are not available on the backend yet.',
  };
}

const fs = require('fs');
const os = require('os');
const path = require('path');

const BASE = (process.env.NEXORA_BASE || 'http://localhost:3001').replace(/\/$/, '');
const EMAIL = process.env.NEXORA_EMAIL || '';
const PASSWORD = process.env.NEXORA_PASSWORD || '';
const EMAIL2 = process.env.NEXORA_EMAIL2 || '';
const PASSWORD2 = process.env.NEXORA_PASSWORD2 || '';
const PUBLIC_ONLY = process.argv.includes('--public-only');

let failed = false;

function report(ok, name, reason) {
  if (!ok) failed = true;
  console.log((ok ? 'PASS' : 'FAIL') + ' ' + name + ': ' + reason);
}

async function req(urlPath, { method = 'GET', token, json, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = 'Bearer ' + token;
  let body;
  if (json !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(json);
  } else if (form !== undefined) {
    body = form;
  }
  const r = await fetch(BASE + urlPath, { method, headers, body });
  const text = await r.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { status: r.status, data };
}

async function runTest(name, fn) {
  try {
    const reason = await fn();
    report(true, name, reason);
  } catch (err) {
    report(false, name, err && err.message ? err.message : String(err));
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const SAMPLE_STUDY_TEXT = [
  'Topic 1: Photosynthesis in Plants. Photosynthesis is the biochemical process by which green plants, algae, and cyanobacteria convert solar light energy into chemical energy stored in glucose. Inside chloroplasts, chlorophyll pigments absorb red and blue wavelengths of light while reflecting green light. The light-dependent reactions occur across the thylakoid membranes, splitting water molecules into oxygen gas, protons, and high-energy electrons used to produce ATP and NADPH. Next, the Calvin cycle takes place in the stroma, fixing atmospheric carbon dioxide via the enzyme RuBisCO to assemble three-carbon sugars that plants convert into glucose, starch, and cellulose for growth and cellular respiration.',
  'Topic 2: The French Revolution. Beginning in 1789, the French Revolution dismantled centuries of absolute monarchy and feudal privilege across France. Driven by severe fiscal debt from foreign wars, poor harvests, high bread prices, and resentment toward the First and Second Estates, representatives of the Third Estate formed the National Assembly and swore the Tennis Court Oath. On July 14, 1789, crowds stormed the Bastille fortress, symbolizing resistance against royal tyranny. The Assembly adopted the Declaration of the Rights of Man and of the Citizen, establishing principles of legal equality and popular sovereignty, before later radical phases under the Jacobins and Maximilien Robespierre led to the Reign of Terror and eventually the rise of Napoleon Bonaparte.',
  'Topic 3: Binary Search Algorithm. Binary search is an efficient divide-and-conquer algorithm for locating a target value inside a sorted array or list. Starting with two index pointers, low at the beginning and high at the end, the algorithm inspects the middle element and compares it against the target. If the middle value equals the target, its index is returned immediately. If the target is smaller, the search narrows to the left half by moving high to mid minus one; if larger, low moves to mid plus one. Because every comparison halves the remaining search space, binary search achieves O(log n) worst-case time complexity and O(1) auxiliary space when implemented iteratively, making it vastly faster than linear scan on large sorted datasets.'
].join('\n\n');

async function main() {
  // Public tests
  await runTest('GET /health', async () => {
    const r = await req('/health');
    assert(r.status === 200, 'expected 200, got ' + r.status);
    assert(r.data && r.data.status === 'ok', 'expected status ok');
    assert(r.data.model === 'gemini-3.5-flash-lite', 'expected model gemini-3.5-flash-lite, got ' + r.data.model);
    return 'status ok, model ' + r.data.model;
  });

  await runTest('GET /documents without token', async () => {
    const r = await req('/documents');
    assert(r.status === 401, 'expected 401, got ' + r.status);
    return 'returned 401';
  });

  await runTest('GET /nothing', async () => {
    const r = await req('/nothing');
    assert(r.status === 404, 'expected 404, got ' + r.status);
    const code = r.data && r.data.error && r.data.error.code;
    assert(code === 'not_found', 'expected error.code not_found, got ' + code);
    return 'returned 404 not_found';
  });

  await runTest('POST /auth/login invalid email', async () => {
    const r = await req('/auth/login', { method: 'POST', json: { email: 'not-an-email', password: 'password123' } });
    assert(r.status === 400, 'expected 400, got ' + r.status);
    return 'returned 400';
  });

  if (PUBLIC_ONLY) {
    process.exit(failed ? 1 : 0);
  }

  let token = '';
  let uploadedId = '';
  let firstQuestionId = '';

  // 1. Login and GET /me
  await runTest('1. login and GET /me', async () => {
    assert(EMAIL && PASSWORD, 'NEXORA_EMAIL and NEXORA_PASSWORD must be set');
    const login = await req('/auth/login', { method: 'POST', json: { email: EMAIL, password: PASSWORD } });
    assert(login.status === 200 && login.data && login.data.access_token, 'login failed with status ' + login.status);
    token = login.data.access_token;
    const me = await req('/me', { token });
    assert(me.status === 200 && me.data && me.data.user && me.data.user.id, 'GET /me failed with status ' + me.status);
    return 'logged in and fetched /me';
  });

  if (!token) {
    process.exit(1);
  }

  // 2. Upload temporary .txt file
  await runTest('2. POST /upload valid .txt', async () => {
    const tmpPath = path.join(os.tmpdir(), 'nexora-smoke-' + Date.now() + '.txt');
    fs.writeFileSync(tmpPath, SAMPLE_STUDY_TEXT, 'utf8');
    try {
      const buf = fs.readFileSync(tmpPath);
      const form = new FormData();
      form.append('file', new Blob([buf], { type: 'text/plain' }), 'smoke-notes.txt');
      const r = await req('/upload', { method: 'POST', token, form });
      assert(r.status === 201, 'expected 201, got ' + r.status);
      assert(r.data && r.data.document && r.data.document.id, 'missing document.id');
      uploadedId = r.data.document.id;
      assert(Number(r.data.chunks) >= 2, 'expected chunks >= 2, got ' + r.data.chunks);
      const conceptsCount = r.data.concepts;
      assert(Number(conceptsCount) !== 1, 'concepts count is 1 (expected > 1)');
      assert(Number(conceptsCount) >= 2, 'expected concepts >= 2, got ' + conceptsCount);
      return '201, id=' + uploadedId + ', chunks=' + r.data.chunks + ', concepts=' + conceptsCount;
    } finally {
      try { fs.unlinkSync(tmpPath); } catch {}
    }
  });

  // 3. Upload bad.exe
  await runTest('3. POST /upload bad.exe', async () => {
    const form = new FormData();
    form.append('file', new Blob(['MZ_BAD_FILE'], { type: 'application/octet-stream' }), 'bad.exe');
    const r = await req('/upload', { method: 'POST', token, form });
    assert(r.status === 415, 'expected 415, got ' + r.status);
    return 'returned 415';
  });

  // 4. POST /chat normal question
  await runTest('4. POST /chat answer', async () => {
    assert(uploadedId, 'no uploaded document id');
    const r = await req('/chat', {
      method: 'POST',
      token,
      json: { message: 'How does photosynthesis convert light energy into glucose?', document_ids: [uploadedId] }
    });
    assert(r.status === 200, 'expected 200, got ' + r.status);
    assert(r.data && r.data.type === 'answer', 'expected type answer, got ' + (r.data && r.data.type));
    assert(typeof r.data.answer === 'string' && r.data.answer.trim().length > 0, 'empty answer');
    return 'type answer, length ' + r.data.answer.length;
  });

  // 5. POST /chat quiz intent
  await runTest('5. POST /chat quiz intent', async () => {
    assert(uploadedId, 'no uploaded document id');
    const r = await req('/chat', {
      method: 'POST',
      token,
      json: { message: 'make me a 3 question quiz', document_ids: [uploadedId] }
    });
    assert(r.status === 200, 'expected 200, got ' + r.status);
    assert(r.data && r.data.type === 'quiz', 'expected type quiz, got ' + (r.data && r.data.type));
    const qs = r.data.questions;
    assert(Array.isArray(qs) && qs.length === 3, 'expected 3 questions, got ' + (Array.isArray(qs) ? qs.length : 'non-array'));
    if (qs[0] && qs[0].id) firstQuestionId = qs[0].id;
    return 'type quiz, 3 questions';
  });

  // 6. POST /quiz with count: 3 and num_questions: 2
  await runTest('6. POST /quiz count and num_questions', async () => {
    assert(uploadedId, 'no uploaded document id');
    const r1 = await req('/quiz', { method: 'POST', token, json: { count: 3, document_ids: [uploadedId] } });
    assert(r1.status === 200, 'count=3 expected 200, got ' + r1.status);
    assert(Array.isArray(r1.data && r1.data.questions) && r1.data.questions.length === 3, 'expected 3 questions for count=3');
    if (!firstQuestionId && r1.data.questions[0] && r1.data.questions[0].id) {
      firstQuestionId = r1.data.questions[0].id;
    }
    const r2 = await req('/quiz', { method: 'POST', token, json: { num_questions: 2, document_ids: [uploadedId] } });
    assert(r2.status === 200, 'num_questions=2 expected 200, got ' + r2.status);
    assert(Array.isArray(r2.data && r2.data.questions) && r2.data.questions.length === 2, 'expected 2 questions for num_questions=2');
    return 'returned 3 and 2 questions';
  });

  // 7. POST /evaluate
  await runTest('7. POST /evaluate', async () => {
    assert(firstQuestionId, 'no question id from earlier quiz steps');
    const r = await req('/evaluate', { method: 'POST', token, json: { question_id: firstQuestionId, selected_answer: 'A' } });
    assert(r.status === 200, 'expected 200, got ' + r.status);
    assert(r.data && typeof r.data.is_correct === 'boolean', 'expected boolean is_correct');
    return 'is_correct=' + r.data.is_correct;
  });

  // 8. GET /dashboard
  await runTest('8. GET /dashboard', async () => {
    const r = await req('/dashboard', { token });
    assert(r.status === 200, 'expected 200, got ' + r.status);
    assert(r.data && 'mastery' in r.data && 'weak_concepts' in r.data && 'revision_plan' in r.data, 'missing expected dashboard keys');
    return 'returned mastery, weak_concepts, revision_plan';
  });

  // 9. GET /mistakes
  await runTest('9. GET /mistakes', async () => {
    const r = await req('/mistakes', { token });
    assert(r.status === 200, 'expected 200, got ' + r.status);
    assert(r.data && 'coaching' in r.data, 'missing coaching key');
    return 'returned coaching key';
  });

  // 10. GET /documents includes uploaded document
  await runTest('10. GET /documents contains uploaded doc', async () => {
    assert(uploadedId, 'no uploaded document id');
    const r = await req('/documents', { token });
    assert(r.status === 200, 'expected 200, got ' + r.status);
    const docs = (r.data && r.data.documents) || [];
    assert(docs.some(d => d.id === uploadedId), 'uploaded document not found in /documents');
    return 'found document ' + uploadedId;
  });

  // 11. Second user isolation (optional)
  if (EMAIL2 && PASSWORD2) {
    await runTest('11. user 2 isolation', async () => {
      assert(uploadedId, 'no uploaded document id');
      const login2 = await req('/auth/login', { method: 'POST', json: { email: EMAIL2, password: PASSWORD2 } });
      assert(login2.status === 200 && login2.data && login2.data.access_token, 'user 2 login failed with status ' + login2.status);
      const token2 = login2.data.access_token;
      const docs2 = await req('/documents', { token: token2 });
      assert(docs2.status === 200, 'user 2 GET /documents failed with ' + docs2.status);
      const list2 = (docs2.data && docs2.data.documents) || [];
      assert(!list2.some(d => d.id === uploadedId), 'user 2 can see user 1 document');
      const del2 = await req('/documents/' + encodeURIComponent(uploadedId), { method: 'DELETE', token: token2 });
      assert(del2.status === 404, 'expected 404 on cross-user delete, got ' + del2.status);
      return 'isolated and delete returned 404';
    });
  } else {
    report(true, '11. user 2 isolation', 'skipped (NEXORA_EMAIL2/NEXORA_PASSWORD2 not set)');
  }

  // 12. DELETE /documents/:id as user 1
  await runTest('12. DELETE /documents/:id', async () => {
    assert(uploadedId, 'no uploaded document id');
    const r = await req('/documents/' + encodeURIComponent(uploadedId), { method: 'DELETE', token });
    assert(r.status === 200, 'expected 200, got ' + r.status);
    assert(r.data && r.data.deleted === true, 'expected deleted true');
    return 'deleted true';
  });

  process.exit(failed ? 1 : 0);
}

main().catch(err => {
  console.error('FAIL smoke-test: ' + (err && err.message ? err.message : String(err)));
  process.exit(1);
});

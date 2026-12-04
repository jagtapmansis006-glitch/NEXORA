# NEXORA quiz and mistake-coach integration notes

Frontend integration reference only. No backend behavior is implemented in this repository. The Smart Next Quiz and Mistake Coach screens currently send natural-language requests through the existing `POST /chat` client and render the returned answer and citations. They do not create local AI responses or scores.

## Existing API calls used by the frontend

- `POST /chat` — `{ "message": "...", "conversation_id": "...", "document_ids": ["..."] }`
- `POST /upload` — multipart form field `file`; current file picker supports `.txt`, `.md`, PDF, common image formats, `.ppt`, and `.pptx`.
- `GET /documents` — returns the signed-in learner's materials.
- `DELETE /documents/:id` — removes a material.

For grounded chat and mistake coaching, `/chat` should accept the selected document IDs and return a stable answer plus citations when retrieval found sources. The UI recognizes either `answer` or `message`, and either `sources` or `citations`.

Suggested citation shape:

```json
{
  "title": "Biology · Chapter 6",
  "page": 87,
  "section": "Photosynthesis"
}
```

## Recommended structured quiz API

The current quiz flow can operate conversationally over `/chat`. A structured quiz API is recommended if the product needs reliably parsed questions, option selection, answer grading, and saved attempts rather than a conversational quiz transcript.

### `POST /quiz/sessions`

Request:

```json
{
  "topic": "photosynthesis",
  "mode": "adaptive",
  "question_count": 5,
  "document_ids": ["material-id"]
}
```

Response:

```json
{
  "session_id": "quiz-session-id",
  "status": "in_progress",
  "question": {
    "id": "question-id",
    "type": "multiple_choice",
    "prompt": "...",
    "choices": [{ "id": "a", "text": "..." }],
    "sources": []
  }
}
```

### `POST /quiz/sessions/:sessionId/answers`

Request:

```json
{ "question_id": "question-id", "answer": "a" }
```

Response:

```json
{
  "is_correct": false,
  "explanation": "...",
  "concept_updates": [{ "concept_id": "...", "mastery": 42, "status": "weak" }],
  "next_question": { "id": "next-question-id", "type": "short_answer", "prompt": "..." },
  "status": "in_progress",
  "sources": []
}
```

The backend should validate answer payloads, grade against the generated question, explain the reasoning, choose the next difficulty from saved learner performance, and persist the attempt. The final response should set `status` to `completed` and omit `next_question`.

## Recommended dedicated mistake-coach API (optional)

The coach currently uses `/chat`; a separate endpoint is not required if that route handles the coaching prompt and selected materials. A dedicated endpoint makes the response contract easier to validate:

### `POST /learning/mistake-coach`

Request:

```json
{
  "topic": "quadratic equations",
  "question": "...",
  "learner_answer": "...",
  "reference_answer": "...",
  "document_ids": ["material-id"]
}
```

Response:

```json
{
  "explanation": "...",
  "likely_misconception": "...",
  "recommended_review": ["..."],
  "check_question": "...",
  "sources": []
}
```

Do not return a numerical grade unless the grading policy and evidence support one.

## MindMap live data

The MindMap page currently shows labeled sample data because `VITE_MINDMAP_API_ENABLED` defaults to false. The required live routes and response structures are documented in [`MINDMAP_API_CONTRACT.md`](./MINDMAP_API_CONTRACT.md). Implement those routes before enabling the flag; otherwise the graph, concept mastery, weak topics, gaps, path, and progress cannot represent a learner's real data.

## Backend checks to confirm

1. Scope documents, chat history, quiz attempts, mastery, and learning insights to the authenticated learner; never trust a client-supplied learner ID.
2. Confirm `.ppt` and `.pptx` parsing (including text extraction and returned citations), rather than relying only on the browser file picker accepting them.
3. Confirm OCR for handwritten images is tested end to end and that extraction failures are visible to the client.
4. Keep citations stable and tied to the source document/page/section so the frontend can show verifiable references.
5. Persist quiz attempts and mastery changes before reporting them as learning progress.
6. Return consistent JSON errors and authentication expiry responses for `/chat`, `/upload`, `/documents`, and quiz endpoints.

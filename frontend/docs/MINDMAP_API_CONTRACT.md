# NEXORA MindMap API contract proposal

This is a frontend integration proposal only. The current MindMap page uses sample data from `src/services/mindmapMockData.js`; no server, model, database, OCR, RAG, or authentication behavior is implemented here.

## Frontend configuration

- Set `VITE_API_BASE_URL` to the backend service origin (the existing app-wide API base).
- Leave `VITE_MINDMAP_API_ENABLED` unset or `false` to use sample data.
- Set `VITE_MINDMAP_API_ENABLED=true` only after these endpoints are available.
- MindMap API calls are centralized in `src/services/mindmapApi.js`.

## Proposed endpoints

### `GET /mindmap/graph`

Returns graph nodes and edges for the learner workspace.

```json
{
  "nodes": [
    {
      "id": "entropy",
      "label": "Entropy",
      "status": "weak",
      "mastery": 24,
      "x": 550,
      "y": 570,
      "description": "A measure of uncertainty in a probability distribution.",
      "related": ["information-gain", "probability"],
      "prerequisites": ["probability"],
      "mistakes": ["Confusing entropy with dataset size."],
      "sources": ["Information theory · Unit 2"],
      "actions": ["Review probability distributions"]
    }
  ],
  "edges": [["probability", "entropy"]]
}
```

Supported statuses: `mastered`, `learning`, `weak`, `not-learned`, and `prerequisite`. Mastery is a number from 0 to 100. Node positions are optional; the frontend can use a layout if omitted.

### `GET /mindmap/concepts/:conceptId`

Returns the selected concept detail object using the node fields above. `related` and `prerequisites` are arrays of concept IDs.

### `GET /mindmap/gaps`

```json
{
  "rootConceptIds": ["probability", "entropy"],
  "gaps": [
    { "conceptId": "entropy", "reason": "Low mastery blocks information gain", "downstreamConceptIds": ["information-gain"] }
  ]
}
```

### `GET /mindmap/learning-path`

```json
{
  "steps": [
    {
      "id": "path-1",
      "title": "Understand Entropy",
      "conceptId": "entropy",
      "state": "current",
      "explanation": "Review uncertainty before studying tree splits.",
      "duration": "8 min"
    }
  ]
}
```

Valid step states: `completed`, `current`, and `upcoming`.

### `GET /mindmap/progress`

```json
{
  "weeklyProgress": [
    { "label": "W1", "value": 28 },
    { "label": "W2", "value": 35 }
  ]
}
```

Values are percentages from 0 to 100, ordered oldest to newest. The backend should scope progress to the authenticated learner using the app's existing auth/session policy; it should not accept arbitrary user IDs from this frontend.

### Optional concept actions

The UI action buttons are currently demo states and do not return AI answers. When ready, the service layer can call:

- `POST /mindmap/concepts/:conceptId/explain`
- `POST /mindmap/concepts/:conceptId/prerequisites`
- `POST /mindmap/concepts/:conceptId/practice`
- `POST /mindmap/concepts/:conceptId/diagnostic`

Suggested request: `{ "concept_id": "entropy" }`. The actual response structure can be finalized with the backend before setting `VITE_MINDMAP_API_ENABLED=true`.

## Error behavior

Use normal HTTP status codes and return a JSON error such as `{ "detail": "Progress is not available." }`. The frontend shows a retry state for initial load failures and keeps AI actions explicitly identified as integration placeholders until their endpoints exist.

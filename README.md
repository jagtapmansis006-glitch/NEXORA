# Nexora
Backend: n8n Cloud + Supabase (Postgres + pgvector) + Google Gemini.
Base URL: https://mansisjagtap06.app.n8n.cloud/webhook
All data is stored under one hard-coded student (demo). No authentication yet.
## Endpoints
- POST /ingest : multipart form, field "file" (PDF, image or text, set the MIME type)
- POST /ask : {"question": "..."}
- POST /quiz : {"count": 3, "concept": "optional"}
- POST /evaluate : {"question_id": "uuid", "selected_answer": "A"}
- GET /dashboard : mastery, weak_concepts, revision_plan
## Notes for frontend
- Treat any non-200 response as a failure and offer a retry.
- Errors come back as 500 {"message":"Error in workflow"}.
- Workflows must be Active in n8n for endpoints to respond.
- Set Allowed Origins (CORS) in each n8n Webhook node for browser calls.
## More endpoints
- GET /documents : returns count and a documents list (id, filename, file_type, created_at)
- POST /mistake-coach : {} returns mistakes_analyzed and coaching (plain text, takes a few seconds)
- POST /smart-quiz : {"count": 3} returns target {concept, reason} and questions
## More endpoints
- GET /documents : returns count and a documents list (id, filename, file_type, created_at)
- POST /mistake-coach : {} returns mistakes_analyzed and coaching (plain text, takes a few seconds)
- POST /smart-quiz : {"count": 3} returns target {concept, reason} and questions

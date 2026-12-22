# Spring Boot comparison project

This is an independent comparison project. The original Python backend and frontend in the repository root are not modified. The Next.js frontend is copied here and configured to call the Java backend at port 8080. The comparison copy uses a patched Next.js 15 release and overrides vulnerable transitive PostCSS/Sharp versions.

## What is migrated

The Java backend currently implements registration/login and email confirmation (SMTP required), HTTP-only sessions, accounts/credits and usage idempotency, referral codes and qualification rewards, a Gemini-powered teacher chat for explanations, exercises, and assessments, curriculum source ingestion/search, iterative draft refinement, assessment validation and reordered variants, signed idempotent payment webhooks, feedback confirmation/admin status/replies (SMTP required), and a tenant-scoped document library with revisions, review suggestions, style summaries, PDF/DOCX text extraction, source download, and DOCX export.

This is an initial migration, not yet full feature parity with the Python application. Image OCR is not implemented. Curriculum retrieval currently uses simple keyword matching rather than the original hybrid BM25/cosine scoring. The curriculum table starts empty: an administrator must sign in and add verified Tunisian curriculum excerpts at `/admin/curriculum` before the chat can cite those sources. Without a matching source, the assistant explicitly cannot confirm official curriculum alignment. Payment provider checkout/verification is not included in either version. Set up SMTP to test account/feedback email verification; set the administrator flag manually in the database before using administration features. Do not enter personal information about pupils or minors into AI prompts; review all generated educational content before use.

## Run locally

Requirements: Java 21+, Maven 3.9+, Node.js 20+, and Docker Desktop/Colima running.

1. Start PostgreSQL:

   ```sh
   docker compose up -d db
   ```

2. Start the backend from `backend/`:

   ```sh
   mvn spring-boot:run
   ```

   The API listens on `http://localhost:8080`; health is at `/health`. Open the interactive API docs at
   [`http://localhost:8080/swagger-ui/index.html`](http://localhost:8080/swagger-ui/index.html); the
   machine-readable OpenAPI document is at [`http://localhost:8080/v3/api-docs`](http://localhost:8080/v3/api-docs).
   Swagger UI supports trying the API endpoints. Signup/login set the `pedago_session` cookie used by protected
   endpoints.

3. In another terminal, start the copied frontend:

   ```sh
   cd frontend
   npm ci
   npm run dev
   ```

4. Open `http://localhost:3000`. The Next.js rewrite proxies `/api/*` to the Java API, so the session cookie remains same-origin.

The local database defaults to `pedago` / `pedago` on port 5432, matching the Compose file; it uses the `pgvector/pgvector` image because the migration enables the `vector` extension. Override `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, and `SPRING_DATASOURCE_PASSWORD` for another PostgreSQL instance. Set `GEMINI_API_KEY` on the backend to enable the AI chat, draft creation, and refinement; `GEMINI_MODEL` is optional and defaults to `gemini-2.5-flash`. Google AI Studio may offer free usage quotas, subject to current model, account, region, and rate limits; usage beyond any free quota may be billed. Each AI response also consumes one application credit. Configure SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM`, optional `SMTP_USERNAME`/`SMTP_PASSWORD` with `SMTP_AUTH=true`, and `SMTP_STARTTLS`) to try confirmation flows. Set unique `JWT_SECRET` and `PAYMENT_WEBHOOK_SECRET` values before staging/production.

## API errors

Error responses use a consistent JSON shape:

```json
{
  "error_code": "VALIDATION_ERROR",
  "message": "email: must be a well-formed email address",
  "hint": "Check the submitted data and retry if needed.",
  "request_id": "req_4f2910",
  "detail": "email: must be a well-formed email address"
}
```

The `X-Request-ID` response header matches `request_id`; include it when reporting a failure. The OpenAPI document
lists the standard error statuses, their machine-readable codes, and the shared `ApiErrorResponse` schema. Depending
on the endpoint, the codes are:

| HTTP | `error_code` | Typical cause |
|---|---|---|
| 400 | `BAD_REQUEST_ERROR` | Malformed body, invalid parameter, invalid referral or idempotency mismatch |
| 401 | `UNAUTHORIZED_ERROR` | Missing/expired session or invalid webhook signature |
| 402 | `PAYMENT_REQUIRED_ERROR` | Insufficient credits |
| 403 | `FORBIDDEN_ERROR` | User role, account, or profile restriction |
| 404 | `NOT_FOUND_ERROR` | Requested resource/provider does not exist |
| 405 / 406 | `METHOD_NOT_ALLOWED_ERROR` / `NOT_ACCEPTABLE_ERROR` | Unsupported method or response format |
| 409 | `CONFLICT` / `CONFLICT_ERROR` | Existing data or idempotency/event-key conflict |
| 413 / 415 | `PAYLOAD_TOO_LARGE_ERROR` / `UNSUPPORTED_MEDIA_TYPE_ERROR` | Upload exceeds limits or has unsupported file type |
| 422 | `VALIDATION_ERROR` / `UNPROCESSABLE_ENTITY_ERROR` | Invalid fields or business-rule validation |
| 429 | `TOO_MANY_REQUESTS_ERROR` | Rate limit exceeded |
| 500 | `INTERNAL_SERVER_ERROR` | Unexpected server failure |
| 503 | `SERVICE_UNAVAILABLE_ERROR` | Required email or document-processing service unavailable |

`error_code` is intended for client logic; `message` and `detail` are explanatory. Some error statuses are conditional
and do not apply to every endpoint.

## Compare with the original

Both backends use the same `/api` route prefixes and the copied frontend. Run one backend at a time, then compare registration, login, account details, draft generation, library revisions, and DOCX export using separate test accounts/databases. The root project remains available as the Python reference.

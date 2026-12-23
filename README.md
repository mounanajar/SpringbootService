# رفيق المعلّم والأستاذ — Spring Boot + Next.js

This repository currently uses Spring Boot 3 / Java 21 for the backend and Next.js App Router / TypeScript for the frontend. The backend is intentionally retained rather than converted to FastAPI. PostgreSQL with `pgvector` is used for local and hosted deployments; Flyway applies schema changes at startup.

## What is migrated

The backend implements registration/login and email confirmation, HTTP-only sessions, subscription credits, referrals, Gemini-powered draft/chat generation, cached responses and token metering, teaching assignments, trimester curriculum units with custom additions, assessment validation and variants, signed Flouci/Konnect webhook handling, verified feedback, and a tenant-scoped document library with revisions and DOCX/PDF support.

The curriculum catalog migration seeds starter units for third-year primary Arabic/mathematics and third-year secondary SVT. These are illustrative starter data, not official Ministry documents; the assistant only attributes retrieved curriculum sources according to their verified trust label. Provider checkout pages still require provider credentials/integration. Set up SMTP for email verification and feedback replies; grant admin access explicitly in the database. Do not enter pupils' names or other personal data about minors into prompts, and review generated material before use.

## Run locally

Requirements: Java 21+, Maven 3.9+, Node.js 20+, and Docker Desktop/Colima running.

1. Start PostgreSQL:

   ```sh
   docker compose up -d db
   ```

2. Start the backend from `backend/`:

   ```sh
   cp .env.example .env
   # Edit .env with a real GEMINI_API_KEY and unique secrets as needed.
   set -a
   . ./.env
   set +a
   mvn spring-boot:run
   ```

   The API listens on `http://localhost:8080`; health is at `/health`. Open interactive API docs at
   [`http://localhost:8080/docs`](http://localhost:8080/docs); the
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

Copy `backend/.env.example` to `backend/.env` (never commit it) and source it in the backend shell as shown above. The main variables are `GEMINI_API_KEY`, `DATABASE_URL`, `JWT_SECRET`, `ALLOWED_ORIGINS`, `NEXT_PUBLIC_API_URL`, and `ENV`; production also requires a unique `PAYMENT_WEBHOOK_SECRET` and `COOKIE_SECURE=true`. `DATABASE_URL` accepts a PostgreSQL URI such as `postgresql://user:password@host:5432/db?sslmode=require`; hosted PostgreSQL URIs automatically require SSL. Alternatively use `SPRING_DATASOURCE_URL` with the JDBC URL and the optional `SPRING_DATASOURCE_USERNAME` / `SPRING_DATASOURCE_PASSWORD`. `LLM_PROVIDER` is fixed to `gemini`; `GEMINI_MODEL` defaults to `gemini-2.5-flash`. Set `NEXT_PUBLIC_API_URL=http://localhost:8080` in the frontend so its Next.js rewrite proxies API calls and keeps the HttpOnly cookie same-origin. `ALLOWED_ORIGINS` is a comma-separated origin list; localhost and Vercel preview origins are also allowed. Set SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM`, optional `SMTP_USERNAME`/`SMTP_PASSWORD` with `SMTP_AUTH=true`, and `SMTP_STARTTLS`) to enable verification/reply email. Never put the Gemini, JWT, or payment secrets in frontend variables.

If the network requires an authorized HTTP proxy for Gemini, set backend-only `GEMINI_PROXY=http://proxy-host:port`. Do not include proxy credentials in this value; configure authenticated proxy access at the network/JVM layer. Use only a proxy approved to handle Gemini traffic. Never put this setting or other backend secrets in frontend variables.

## Verify before publishing v1

1. Start PostgreSQL and the backend, then check `http://localhost:8080/health`. It reports database connectivity, required tables, pgvector, JWT-secret configuration, and Gemini-key presence without returning secret values. Flyway applies migrations before requests are accepted.
2. Check `http://localhost:8080/docs` in development/staging. In production, Swagger/OpenAPI requires an authenticated session.
3. Run `cd frontend && npm ci && npm run build`.
4. Run `cd backend && mvn test`; set a real Gemini key only when exercising live generation.
5. Confirm `.env` files are ignored, configure Render/Vercel secrets outside Git, and review `git status --short` before pushing the v1 branch.

Quick local probes:

```sh
curl -fsS http://localhost:8080/health
curl -I http://localhost:8080/docs
cd frontend && npm run build
```

## API errors

Error responses use a consistent JSON shape:

```json
{
  "error_code": "VALIDATION_ERROR",
  "message": "email: must be a well-formed email address",
  "hint": "Check the submitted data and retry if needed.",
  "request_id": "req_4f2910",
  "detail": "email: must be a well-formed email address",
  "timestamp": "2026-12-23T18:00:00Z"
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

## Deployment

`render.yaml` defines a Docker-based backend service with `/health` as its health check. Set the secret environment variables in the hosting dashboard and deploy the frontend separately; use its HTTPS origin in `ALLOWED_ORIGINS`.

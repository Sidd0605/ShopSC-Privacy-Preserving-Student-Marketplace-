# ShopSC Technical Overview

This document describes the current implementation of ShopSC as it exists in this repository. It is intended to be a single reference for architecture, auth flows, data model, APIs, privacy guarantees, infrastructure, and known implementation details.

## 1. Project Summary

ShopSC is a USC-only marketplace with three major product goals:

- restrict access to verified USC students
- avoid storing personally identifiable information (PII)
- allow persistent marketplace behavior through anonymous pseudonyms

The product includes:

- USC-only authentication
- privacy-preserving pseudonymous identities
- listing creation and browsing
- anonymous chat between buyers and sellers
- AI-generated image detection for listings
- AI assistant support through Tommy Trojan
- gamification through tokens and tiers

## 2. High-Level Architecture

The codebase is organized as a monorepo with frontend, backend, shared constants, and circuits:

- `frontend/`: Next.js app router frontend
- `backend/`: Express API server
- `shared/`: shared constants and reward helpers
- `circuits/`: ZK circuit assets and related proving artifacts
- `docs/`: architecture and implementation notes

At runtime:

- the frontend runs on `http://localhost:3000`
- the backend runs on `http://localhost:4000`
- the frontend calls same-origin `/api/*`
- Next.js rewrites `/api/*` to the backend
- PostgreSQL stores all app state
- Docker Compose provides Postgres and MailHog for local development

## 3. Frontend Stack

Primary frontend technologies:

- Next.js 14 app router
- React 18
- client-side auth/session storage
- Google Identity Services for sign-in
- browser-side ZK proof helpers in `frontend/lib/zkp.js`

Important frontend areas:

- `frontend/app/page.js`: landing page and recent listings
- `frontend/app/marketplace/page.js`: marketplace browsing, search, category filtering, sort
- `frontend/app/marketplace/create/page.js`: create listing UI
- `frontend/app/marketplace/[id]/page.js`: listing detail and contact seller flow
- `frontend/app/chats/page.js`: conversations, messaging, mark-as-sold flow
- `frontend/app/profile/page.js`: listing management and rewards profile
- `frontend/components/AuthModal.jsx`: sign-in modal
- `frontend/components/AIChatbot.jsx`: Tommy Trojan floating chat UI
- `frontend/lib/api.js`: shared API helper
- `frontend/lib/auth.js`: session token storage
- `frontend/lib/zkp.js`: client-side identity and proof logic

## 4. Backend Stack

Primary backend technologies:

- Express
- PostgreSQL via `pg`
- JWT-based API authentication
- Google token verification via `google-auth-library`
- Semaphore proof verification
- Groth16 proof verification via `snarkjs`
- Groq SDK for the AI assistant
- SightEngine HTTP integration for AI-image detection

Important backend areas:

- `backend/src/server.js`: startup
- `backend/src/app.js`: Express app configuration
- `backend/src/config/database.js`: DB connection and schema bootstrap
- `backend/src/routes/*`: API route registration
- `backend/src/controllers/*`: endpoint handlers
- `backend/src/models/*`: DB access layer
- `backend/src/services/*`: auth, proof, group, rewards, and AI services

## 5. Runtime and Networking Model

### Frontend to backend routing

The frontend uses `frontend/lib/api.js` and defaults API calls to `/api`.

In `frontend/next.config.js`:

- `/api/:path*` is rewritten to `${BACKEND_URL || "http://127.0.0.1:4000"}/api/:path*`

This gives the frontend a same-origin API surface while the backend still runs on a separate port.

### Local services

`docker-compose.yml` defines:

- `postgres` on `5432`
- `mailhog` on `8025` and `1025`

Important nuance:

- the backend uses `process.env.DB_URL` if set
- otherwise it defaults to `postgresql://postgres:postgres@localhost:5432/shop_sc`
- in this repository, `backend/.env` currently points to `shopsc`, not `shop_sc`

That means your effective local database depends on the active `DB_URL`, not only on the Compose file defaults.

## 6. Authentication and Identity Model

ShopSC contains two authentication paths:

- a legacy Semaphore enrollment + proof path
- a newer JWT-circuit-based path

The backend supports both. The frontend behavior depends on `NEXT_PUBLIC_USE_JWT_ZK_LOGIN`.

### 6.1 Session model

After successful proof verification, the backend issues a signed JWT:

- `sub` is the pseudonymous stable identifier
- no real email or Google subject is used as the app identity

Protected routes expect:

- `Authorization: Bearer <token>`

The `authenticate` middleware verifies the JWT and populates `req.user`.

### 6.2 Google enrollment policy

Google verification happens in `backend/src/services/googleAuth.js`.

The backend verifies:

- token audience matches `GOOGLE_CLIENT_ID`
- hosted domain `hd === "usc.edu"`
- `email_verified === true`

The backend policy is explicitly designed to avoid persisting PII:

- it does not store email
- it does not store Google `sub`
- it stores only cryptographic commitments or pseudonymous IDs

## 7. Auth Flow A: Legacy Semaphore Path

This path still exists in the backend and frontend helpers.

### 7.1 Enrollment

Client:

- creates a Semaphore identity locally
- derives an identity commitment
- sends either:
  - `idToken + identityCommitment`, or
  - `email + identityCommitment` in dev mode

Backend:

- verifies the USC Google token or dev email suffix
- adds the commitment to the off-chain Semaphore group
- persists the commitment to PostgreSQL

### 7.2 Login

Client:

- fetches the group commitments and depth from `/api/group`
- reconstructs the group locally
- generates a Semaphore proof
- derives a stable pseudonym
- posts proof data plus `stableId` to `/api/auth/verify-proof`

Backend:

- validates payload shape as a Semaphore proof
- checks group-root freshness
- checks nullifier replay and revocation
- verifies the proof via `@semaphore-protocol/proof`
- marks the nullifier as used
- signs an app JWT with `sub = stableId`

### 7.3 Stable pseudonym

In the legacy path, the stable pseudonym is derived client-side from the identity commitment and a constant domain string. The result is used across:

- `listings.owner_id`
- `messages.sender_id`
- `messages.recipient_id`
- JWT `sub`

This gives persistent product identity without storing real identity.

## 8. Auth Flow B: JWT ZK Circuit Path

This is the newer proof path described in the repo docs and implemented in `frontend/lib/zkp.js` and `backend/src/services/jwtCircuitService.js`.

### 8.1 High-level idea

The browser:

- obtains a USC Google JWT
- constructs proof inputs locally
- generates a Groth16 proof
- sends only proof and public inputs/outputs to the backend

The backend:

- never needs the raw Google token in the verification request
- verifies server-side hash bindings for Google key and audience
- verifies the Groth16 proof
- treats the circuit nullifier as the pseudonymous user identity

### 8.2 Payload structure

JWT-circuit verification expects:

- `proof`
- `publicInputs`
- `publicOutputs`

The backend distinguishes this shape from the Semaphore payload in `validateProofPayload`.

### 8.3 Verification checks

`verifyJwtCircuitProof` performs:

- top-level payload validation
- public timestamp validation within a configurable skew window
- Google JWKS hash binding checks
- replay detection for `(nullifier, currentTime)`
- revocation check
- Groth16 verification using the verification key
- proof-use persistence on success

### 8.4 Verification key

The JWT circuit verification key is expected at:

- `backend/src/config/jwt_circuit_vkey.json`

This path can be overridden by `JWT_CIRCUIT_VKEY_PATH`.

### 8.5 Current implementation note

Both auth paths currently coexist:

- the backend route `/api/auth/verify-proof` supports both
- the frontend runtime path is driven by env configuration

## 9. Off-Chain Semaphore Group Management

ShopSC uses an off-chain group model rather than blockchain state.

Implemented in:

- `backend/src/services/groupManager.js`
- `backend/src/models/group.js`

Behavior:

- on startup, the backend reconstructs the group from `identity_commitments`
- new commitments are added in memory and persisted to DB
- `/api/group-root` exposes the current root
- `/api/group` exposes the full group commitments and depth

The default group depth is 20, which provides a large identity capacity.

## 10. Data Model

The backend bootstraps schema automatically in `backend/src/config/database.js`.

### Core tables

#### `identity_commitments`

- stores Semaphore commitments only
- no email or human identity metadata

Columns:

- `id`
- `commitment`
- `created_at`

#### `used_nullifiers`

- stores used Semaphore nullifiers

Columns:

- `id`
- `nullifier_hash`
- `used_at`

#### `revoked_nullifiers`

- stores revoked nullifiers and reasons

Columns:

- `id`
- `nullifier_hash`
- `reason`
- `revoked_at`

#### `used_jwt_proofs`

- stores JWT-circuit replay markers

Columns:

- `id`
- `nullifier_hash`
- `client_time`
- `used_at`

Unique key:

- `(nullifier_hash, client_time)`

#### `listings`

- stores marketplace listings keyed by pseudonymous owner ID

Columns:

- `id`
- `owner_id`
- `title`
- `description`
- `price`
- `category`
- `condition`
- `image_url`
- `location`
- `deleted_at`
- `created_at`

Soft deletion is implemented through `deleted_at`.

#### `messages`

- stores chat messages keyed by pseudonymous sender/recipient IDs

Columns:

- `id`
- `sender_id`
- `recipient_id`
- `body`
- `attachment_url`
- `read_at`
- `created_at`

#### `transactions`

- stores completed or pending marketplace transactions

Columns:

- `id`
- `listing_id`
- `buyer_id`
- `seller_id`
- `status`
- `created_at`

#### `user_rewards`

- stores gamification state

Columns:

- `stable_id`
- `successful_buys`
- `successful_sales`
- `token_balance`
- `tier`
- `updated_at`

#### `identity_backups`

- stores encrypted identity backups

Columns:

- `key_hash`
- `encrypted_identity`
- `created_at`

### Privacy characteristic

The schema is intentionally pseudonymous:

- no email storage
- no names
- no Google `sub`
- no direct mapping to a real-world student identity

## 11. API Surface

Base backend prefix:

- `/api`

### Health and group

- `GET /api/health`
- `GET /api/group-root`
- `GET /api/group`

### Auth

- `POST /api/auth/enroll`
- `POST /api/auth/verify-proof`
- `POST /api/auth/backup-identity`
- `POST /api/auth/recover-identity`

### Listings

- `GET /api/listings`
- `GET /api/listings/:id`
- `GET /api/listings/mine`
- `POST /api/listings`
- `PATCH /api/listings/:id`
- `DELETE /api/listings/:id`

### Chats

- `GET /api/chats/conversations`
- `GET /api/chats/messages?with=<stableId>`
- `POST /api/chats/messages`
- `POST /api/chats/messages/read`
- `GET /api/chats/unread-count`

### Transactions

- `POST /api/transactions`

### Rewards

- `GET /api/rewards/me`

### AI assistant

- `POST /api/ai-chat`

## 12. Listings Subsystem

Listings are implemented with:

- create, update, delete, list-all, list-by-owner, and get-by-id model functions
- soft deletion via `deleted_at`
- optional image upload to backend filesystem
- optional image URL support

Uploaded files are written under backend-local filesystem paths such as:

- `backend/uploads/<owner_id>/...`

The frontend converts relative upload paths into fully qualified image URLs using the backend base URL.

## 13. AI-Generated Image Detection

AI-generated image rejection is handled inside `backend/src/controllers/listingController.js`.

Behavior:

- if a file upload or image URL is present, the server may call SightEngine
- the request uses the `genai` model
- the server reads `type.ai_generated`
- if the score is greater than or equal to `AI_IMAGE_THRESHOLD`, the listing is rejected

Current rejection message:

- `Upload failed – this image appears to be AI-generated`

Current implementation note:

- if SightEngine credentials are missing, the check is skipped
- this is a fail-open behavior for local development

## 14. Messaging Subsystem

Messaging is pseudonymous and authenticated.

### Core behavior

- conversations are keyed by sender and recipient stable IDs
- unread counts are computed server-side
- messages can include text and optional images
- messages are polled on the frontend every 3 seconds when a conversation is open

### Contact seller flow

From listing detail:

- the buyer clicks `Contact Seller`
- the app routes to `/chats?with=<owner_id>&listingId=<id>`

### Mark-as-sold flow

In the chat UI:

- a seller can choose one of their listings from a dropdown
- clicking `Mark Sold` creates a completed transaction
- the listing is soft-deleted
- rewards are recalculated
- a neutral system message is added to the shared chat

## 15. Rewards and Gamification

Rewards are recalculated from transaction history in `backend/src/services/rewardsService.js`.

Current model:

- buys and sales are counted from `transactions` where `status = 'completed'`
- tier is derived from total trades
- token count is derived from reward helper logic in `shared/rewards.js`

Frontend display:

- tier
- tokens
- buys
- sales
- total trades

The seller also receives an immediate inline success alert in chat after marking an item as sold.

## 16. AI Assistant: Tommy Trojan

Tommy Trojan is implemented as:

- frontend UI in `frontend/components/AIChatbot.jsx`
- backend route/controller in `backend/src/controllers/aiChatController.js`

### Backend behavior

The backend:

- loads current listings from the database
- creates a grounded system prompt containing those listings
- sends the prompt and chat history to Groq
- returns the assistant response

### Guardrails

The system prompt instructs the model to:

- answer only using the real listing data supplied
- avoid making up listings or prices
- format listing links as markdown
- include listing images when available

### Model

Current model:

- `llama-3.3-70b-versatile`

### Access control

The frontend calls the API with the app JWT, so only authenticated users should be able to use the assistant in the intended product flow.

## 17. Logging

Logging is centralized and configurable.

Backend env:

- `LOG_MODE=disabled|basic|verbose`

Frontend env:

- `NEXT_PUBLIC_LOG_MODE=disabled|basic|verbose`

The repository’s logging policy intentionally avoids:

- raw JWT logging
- email logging
- Google `sub` logging

Verbose logs are mainly for:

- auth flow tracing
- proof verification tracing
- JWKS fetch diagnostics
- API request/response debugging

## 18. Environment Variables

### Backend

Common variables used by the current code:

- `DB_URL`
- `JWT_SECRET`
- `JWT_EXPIRY`
- `GOOGLE_CLIENT_ID`
- `LOG_MODE`
- `GROQ_API_KEY`
- `SIGHTENGINE_API_USER`
- `SIGHTENGINE_API_SECRET`
- `AI_IMAGE_THRESHOLD`
- `PORT`
- `ZKP_TIME_SKEW_SECONDS`
- `JWT_CIRCUIT_VKEY_PATH`
- `GOOGLE_JWKS_URL`
- `JWKS_CACHE_TTL_MS`

### Frontend

- `NEXT_PUBLIC_GOOGLE_CLIENT_ID`
- `NEXT_PUBLIC_LOG_MODE`
- `NEXT_PUBLIC_USE_JWT_ZK_LOGIN`
- `NEXT_PUBLIC_API_BASE` optional override

## 19. Security and Privacy Guarantees

The current design aims to provide:

- USC-only access policy
- pseudonymous application identity
- no persistent storage of email or Google subject
- no real-name exposure in listings or chats
- replay protection for both Semaphore and JWT-circuit proofs

What the app does store:

- commitments
- nullifiers
- stable pseudonymous IDs
- listing and message content
- encrypted identity backups if the user enables backup

What the app does not intentionally store:

- email addresses
- Google account IDs as app identity
- names or profile records tied to real identity

## 20. Identity Backup and Recovery

The client can back up its local identity with a password.

Flow:

- the browser derives an AES-GCM key from the password via PBKDF2
- the local identity is encrypted client-side
- the backend stores only:
  - `keyHash`
  - `encryptedIdentity`

Recovery:

- the client requests encrypted backup by `keyHash`
- the browser decrypts it locally using the user’s password

This keeps the recovery secret out of server-visible plaintext.

## 21. Local Development Workflow

Typical startup:

1. `docker compose up -d`
2. `npm install`
3. configure `backend/.env` and `frontend/.env.local`
4. `npm run dev:backend`
5. `npm run dev:frontend`

Useful local URLs:

- app: `http://localhost:3000`
- backend: `http://localhost:4000`
- MailHog UI: `http://localhost:8025`

## 22. Testing and Verification

Current automated tests in the repo:

- `tests/backend/zkpService.test.js`
- `tests/frontend/zkp.test.js`

The frontend also supports successful production builds with:

- `npm --workspace frontend run build`

## 23. Current Implementation Notes and Tradeoffs

### Coexisting auth systems

The codebase currently contains both:

- legacy Semaphore membership auth
- JWT-circuit auth

That makes the system flexible for demos and iteration, but it also increases complexity and documentation burden.

### JWT stored client-side

The current session model uses a JWT returned in the JSON body and then attached as a bearer token. A more hardened deployment could move to:

- HTTP-only cookies
- server-managed sliding sessions

### AI-image detection fail-open in dev

If SightEngine credentials are missing or the service fails, image checking is skipped instead of blocking listing creation.

### File uploads are local

Uploaded media is stored on the backend filesystem in local development. A production deployment would typically use object storage.

## 24. Suggested Reading in This Repo

For deeper detail, see:

- `README.md`
- `docs/zk-auth-architecture.md`
- `docs/logging-and-env.md`
- `docs/privacy-audit.md`
- `docs/cross-session-identity.md`
- `docs/zk-auth-implementation-plan.md`

## 25. Source-of-Truth Files for the Current Implementation

If you need to verify this document against code, start with:

- `backend/src/config/database.js`
- `backend/src/controllers/authController.js`
- `backend/src/services/jwtCircuitService.js`
- `backend/src/services/zkpService.js`
- `backend/src/services/groupManager.js`
- `backend/src/controllers/listingController.js`
- `backend/src/controllers/chatController.js`
- `backend/src/controllers/transactionController.js`
- `backend/src/controllers/aiChatController.js`
- `frontend/lib/zkp.js`
- `frontend/lib/api.js`
- `frontend/app/page.js`
- `frontend/app/marketplace/page.js`
- `frontend/app/chats/page.js`
- `frontend/app/profile/page.js`

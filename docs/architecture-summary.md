# ShopSC Architecture Summary

This is a compact architecture summary for slides, diagrams, or appendix pages.

## System Layers

### 1. Client Layer

Implemented in Next.js.

Responsibilities:

- landing page and marketplace UI
- sign-in modal
- listing creation and management
- chat interface
- profile and rewards display
- Tommy Trojan assistant UI
- client-side identity and proof helpers

Key files:

- `frontend/app/*`
- `frontend/components/*`
- `frontend/lib/api.js`
- `frontend/lib/zkp.js`

### 2. API Layer

Implemented in Express.

Responsibilities:

- auth enrollment and proof verification
- listing CRUD
- chat APIs
- transaction creation
- rewards lookup
- AI assistant endpoint
- group root and group member exposure for proof generation

Key files:

- `backend/src/routes/*`
- `backend/src/controllers/*`

### 3. Proof Layer

Responsibilities:

- Semaphore proof verification
- JWT-circuit Groth16 verification
- nullifier replay protection
- server-side JWT hash binding checks

Key files:

- `backend/src/services/zkpService.js`
- `backend/src/services/jwtCircuitService.js`
- `frontend/lib/zkp.js`
- `circuits/`

### 4. Persistence Layer

Implemented in PostgreSQL.

Responsibilities:

- commitments
- nullifiers
- listings
- messages
- transactions
- rewards
- encrypted identity backups

Key file:

- `backend/src/config/database.js`

## Main Data Flow

### Auth

1. user signs in on frontend
2. client generates or uses proof inputs
3. backend verifies proof
4. backend issues JWT with pseudonymous `sub`

### Listing

1. authenticated user creates listing
2. backend optionally checks uploaded image for AI generation
3. listing is stored under pseudonymous `owner_id`
4. listing becomes visible in marketplace

### Chat

1. buyer opens listing detail page
2. buyer clicks contact seller
3. chat opens using seller pseudonymous ID
4. messages are exchanged without real identity exposure

### Transaction

1. seller marks listing sold from chat
2. transaction row is created
3. listing is soft-deleted
4. rewards are recalculated
5. system message is inserted into chat

## Trust Model

The platform trusts:

- cryptographic proof verification
- USC Google sign-in policy enforcement
- pseudonymous stable IDs rather than personal identity

The platform intentionally avoids relying on:

- public profile identity
- email-based social graph
- names as primary marketplace keys

## Core Privacy Claim

ShopSC is designed so the marketplace can function using stable anonymous identities rather than stored personal identity.

## Best Diagram Caption

“ShopSC verifies USC eligibility, issues pseudonymous authenticated sessions, stores marketplace activity under anonymous stable IDs, and adds trust through AI moderation and gamified transaction history.”

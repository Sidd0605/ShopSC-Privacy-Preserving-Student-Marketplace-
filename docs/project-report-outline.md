# ShopSC Project Report Outline

This document is a polished, report-style outline for turning ShopSC into a PDF submission, capstone report, or final write-up. It is written to match the current implementation in this repository.

## Title Page

- Project title: ShopSC
- Subtitle: A Privacy-Preserving USC-Only Marketplace
- Team name and members
- Course, professor, semester
- Date

## Abstract

ShopSC is a marketplace designed exclusively for USC students that combines verified access, anonymous participation, and practical campus-commerce features. The platform addresses the lack of a trusted USC-only resale environment by restricting access to verified students while minimizing the storage of personally identifiable information. Instead of exposing real identities throughout the application, ShopSC uses cryptographic pseudonyms derived from proof-based authentication flows. The current system supports listing creation, marketplace browsing, anonymous chat, AI-generated image detection, a marketplace assistant chatbot, and a gamified rewards system. The result is a working end-to-end application that demonstrates how privacy-preserving identity can be combined with a real consumer-facing marketplace product.

## 1. Introduction

### 1.1 Problem Statement

USC students frequently buy and sell items such as textbooks, furniture, electronics, and tickets. Existing platforms such as Craigslist, Facebook Marketplace, and informal group chats introduce several problems:

- they do not ensure that counterparties are USC students
- they expose users to unnecessary privacy risks
- they often collect and centralize personal data
- they provide limited protection against fake listings or impersonation

### 1.2 Project Goal

The goal of ShopSC is to build a USC-exclusive marketplace that:

- verifies student eligibility
- avoids storing direct personal identity data
- enables persistent marketplace participation through pseudonymous identities
- improves trust with AI-assisted moderation and gamified reputation signals

### 1.3 Contributions

The current implementation delivers:

- USC-only authentication support
- dual privacy-preserving authentication architecture
- pseudonymous listings and chat
- AI-generated image detection for listing uploads
- AI assistant support for marketplace discovery
- rewards and tier progression tied to successful transactions

## 2. System Requirements and Design Goals

### 2.1 Functional Requirements

- users must be able to sign in as USC students
- users must be able to create, browse, edit, and delete listings
- users must be able to contact sellers anonymously
- sellers must be able to mark listings as sold
- users must be able to earn rewards from trades
- users must be able to interact with an AI assistant grounded in live marketplace data

### 2.2 Non-Functional Requirements

- minimize storage of PII
- maintain stable user identity across sessions without exposing real identity
- support local development and live demonstration on localhost
- provide understandable UI flows for listing, chat, and transaction completion
- provide reasonable runtime logging and diagnostics

### 2.3 Privacy Requirements

- do not store email addresses in the marketplace database
- do not store Google subject IDs as application identity
- key application records to pseudonymous stable identifiers

## 3. System Overview

### 3.1 Architecture Summary

ShopSC is implemented as a monorepo with:

- a Next.js frontend
- an Express backend
- a PostgreSQL database
- optional Docker Compose services for Postgres and MailHog
- shared constants and helpers
- zero-knowledge circuit assets and proof artifacts

### 3.2 Core Subsystems

- authentication and proof verification
- off-chain group management
- listings and uploaded media
- pseudonymous chat
- transactions and rewards
- AI-generated image moderation
- AI marketplace assistant

## 4. Authentication Architecture

### 4.1 Overview

The repository currently supports two authentication models:

- a legacy Semaphore-based membership proof flow
- a newer JWT-circuit-based proof flow

Both culminate in a signed application JWT whose `sub` claim is a pseudonymous stable identifier.

### 4.2 Legacy Semaphore Flow

In the legacy path:

- the client creates a Semaphore identity locally
- the backend verifies USC eligibility during enrollment
- the client sends an identity commitment
- the commitment is inserted into an off-chain group
- the client later proves group membership with a Semaphore proof
- the backend issues a session token tied to a stable pseudonym

This path demonstrates anonymous group-membership verification and replay-protected access control.

### 4.3 JWT Circuit Flow

In the JWT-circuit path:

- the client obtains a USC Google JWT
- the browser constructs proof inputs locally
- the browser generates a Groth16 proof
- the backend verifies the proof, server-side hash bindings, and replay conditions
- the circuit nullifier becomes the pseudonymous user identity

This path is closer to the long-term privacy objective because the backend verifies a proof rather than depending entirely on a conventional application identity exchange.

### 4.4 Session Issuance

After successful proof verification:

- the backend signs a JWT
- the pseudonymous identifier is stored in `sub`
- frontend requests include `Authorization: Bearer <token>`

## 5. Pseudonymous Identity Model

### 5.1 Stable Identity Requirement

A marketplace needs identity persistence so that the same user can:

- manage their listings
- keep conversation history
- accumulate rewards

At the same time, ShopSC is designed to avoid storing real-world identity.

### 5.2 Implementation

ShopSC solves this by assigning each user a stable pseudonymous identifier derived from proof-related identity material. That identifier becomes the primary key used across application behavior.

Examples:

- `listings.owner_id`
- `messages.sender_id`
- `messages.recipient_id`
- rewards ownership
- session `sub`

### 5.3 Privacy Tradeoff

This approach preserves product continuity without directly attaching listings and chat histories to names or email addresses.

## 6. Listings and Marketplace Design

### 6.1 Listing Creation

Users can create listings with:

- title
- description
- category
- condition
- price
- pickup location
- uploaded photo or image URL

Uploaded images are stored on the backend filesystem, while listing metadata is stored in PostgreSQL.

### 6.2 Marketplace Browsing

The marketplace UI supports:

- category filtering
- keyword search
- sorting by recency or price
- listing detail pages
- seller contact entry points

### 6.3 Soft Deletion

Listings are soft-deleted using `deleted_at`, allowing the app to hide sold or removed listings without immediately destroying row history.

## 7. Anonymous Messaging

### 7.1 Goals

The messaging system allows students to coordinate transactions while remaining pseudonymous within the platform.

### 7.2 Behavior

- each conversation is keyed by stable IDs
- users can send text and image attachments
- unread counts are computed server-side
- the client polls for updates

### 7.3 Transaction Integration

The chat interface also allows sellers to mark a listing as sold directly within a conversation. This connects chat, transaction state, listing visibility, and rewards progression.

## 8. AI-Generated Image Detection

### 8.1 Motivation

One marketplace trust issue is fake product imagery generated by AI systems. ShopSC addresses this directly during listing creation.

### 8.2 Implementation

When a file or image URL is submitted:

- the backend optionally sends it to the SightEngine API
- the `genai` model score is evaluated
- if the score exceeds the configured threshold, the listing is rejected

### 8.3 User-Facing Effect

The user sees an explicit rejection message when an uploaded image appears AI-generated, helping the platform discourage scam or misleading listings.

## 9. Tommy Trojan AI Assistant

### 9.1 Purpose

Tommy Trojan helps users:

- explore current listings
- find relevant items
- generate listing descriptions

### 9.2 Grounding Strategy

The backend fetches real listings from the database and injects them into the system prompt before calling Groq. This constrains the assistant to respond using live marketplace data rather than inventing fake listings.

### 9.3 Value

This improves usability while maintaining alignment with real application state.

## 10. Rewards and Gamification

### 10.1 Motivation

An anonymous marketplace can make it harder to build trust and sustained engagement. ShopSC addresses this by rewarding successful trading behavior.

### 10.2 Mechanics

When a transaction is completed:

- the listing is marked sold
- transaction history is recorded
- buyer and seller reward state is recalculated
- tokens and tier progress are updated

### 10.3 Display

The profile page shows:

- current tier
- token balance
- number of buys
- number of sales
- total trades

## 11. Data Model

Key tables in the current implementation include:

- `identity_commitments`
- `used_nullifiers`
- `revoked_nullifiers`
- `used_jwt_proofs`
- `listings`
- `messages`
- `transactions`
- `user_rewards`
- `identity_backups`

The schema is intentionally centered on cryptographic identifiers and pseudonymous IDs rather than human identity records.

## 12. Security and Privacy Analysis

### 12.1 What Is Protected

ShopSC is designed so that the main application database does not persist:

- email addresses
- user names
- Google subject identifiers as app identity

Instead, it stores commitments, nullifiers, encrypted backups, and stable pseudonymous identifiers.

### 12.2 Threats Addressed

- unauthorized marketplace access by non-USC users
- fake listing images
- proof replay
- direct exposure of personal identity in marketplace workflows

### 12.3 Remaining Tradeoffs

- the app currently uses bearer JWTs rather than HTTP-only cookie sessions
- uploaded media is stored locally in development
- both auth flows currently coexist, which increases complexity
- some integrations fail open in local development for demo convenience

## 13. Implementation Details

### 13.1 Frontend

Major frontend implementation files include:

- `frontend/app/page.js`
- `frontend/app/marketplace/page.js`
- `frontend/app/marketplace/create/page.js`
- `frontend/app/marketplace/[id]/page.js`
- `frontend/app/chats/page.js`
- `frontend/app/profile/page.js`
- `frontend/components/AuthModal.jsx`
- `frontend/components/AIChatbot.jsx`
- `frontend/lib/zkp.js`

### 13.2 Backend

Major backend implementation files include:

- `backend/src/config/database.js`
- `backend/src/controllers/authController.js`
- `backend/src/services/zkpService.js`
- `backend/src/services/jwtCircuitService.js`
- `backend/src/services/groupManager.js`
- `backend/src/controllers/listingController.js`
- `backend/src/controllers/chatController.js`
- `backend/src/controllers/transactionController.js`
- `backend/src/controllers/aiChatController.js`

## 14. Local Deployment and Demonstration

### 14.1 Local Stack

Typical local startup:

1. `docker compose up -d`
2. configure env files
3. `npm install`
4. `npm run dev:backend`
5. `npm run dev:frontend`

### 14.2 Demo-Ready State

The application is designed to support a live localhost demo that includes:

- sign-in
- listing creation
- AI-image rejection
- marketplace browsing
- two-user chat
- transaction completion
- rewards progression
- AI assistant interactions

## 15. Evaluation

### 15.1 Functional Validation

The current system has been validated through:

- live localhost end-to-end flows
- frontend production builds
- automated tests for proof-related logic

### 15.2 Product Strengths

- privacy-aware identity model
- strong demo value
- integrated AI safety and AI assistance
- cohesive end-to-end marketplace experience

### 15.3 Limitations

- local filesystem uploads instead of production object storage
- client-side bearer token session model
- complexity from supporting both legacy and newer proof flows
- production hardening still needed for large-scale deployment

## 16. Future Work

Suggested future improvements:

- move to HTTP-only cookie sessions
- simplify around one production auth path
- production-grade media storage
- stronger moderation and abuse workflows
- richer seller reputation signals
- real-time messaging instead of polling
- deployment infrastructure beyond localhost

## 17. Conclusion

ShopSC demonstrates that a student marketplace can be both usable and privacy-aware. The project combines verified community access, anonymous participation, anti-scam image checks, conversational assistance, and gamified engagement in a single working system. The current implementation is already strong as a technical demo and provides a realistic foundation for future work in privacy-preserving consumer applications.

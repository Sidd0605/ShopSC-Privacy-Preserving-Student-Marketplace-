# ShopSC Judge Technical Brief

## One-Sentence Summary

ShopSC is a USC-only marketplace that verifies access, preserves user anonymity through cryptographic pseudonyms, and adds trust features such as AI image moderation, anonymous chat, and gamified reputation.

## What Problem It Solves

Students currently use generic resale platforms that:

- do not verify USC affiliation
- expose too much personal information
- make it easy to post fake or misleading listings

ShopSC provides a campus-specific alternative where only verified USC students can participate and where the app does not rely on storing personal identity data for everyday marketplace behavior.

## What Makes It Technically Interesting

### 1. Privacy-Preserving Identity

The app is built around pseudonymous user identity rather than real names or emails.

- backend sessions are issued to a stable pseudonymous identifier
- listings, messages, rewards, and transactions are all keyed to that pseudonym
- the main database does not store email addresses or real identity profiles

### 2. Proof-Based Access Model

The repository supports two privacy-preserving authentication flows:

- a Semaphore-based legacy membership proof flow
- a JWT-circuit-based Groth16 proof flow

Both flows end with the same product outcome: a verified but anonymous user identity that can persist across sessions.

### 3. USC-Only Access Policy

Google sign-in is restricted to USC students by verifying:

- the Google client audience
- the hosted domain `usc.edu`
- verified email status

### 4. AI Trust Features

ShopSC includes two AI-related trust layers:

- SightEngine-based AI-generated image detection for listing uploads
- Tommy Trojan, a Groq-powered assistant grounded in real marketplace listings

### 5. End-to-End Product Completeness

This is not just an auth demo. The current system includes:

- homepage and marketplace UX
- listing creation with image upload
- listing detail pages
- pseudonymous buyer-seller chat
- mark-as-sold transaction flow
- rewards and tier progression

## Architecture at a Glance

- Frontend: Next.js
- Backend: Express
- Database: PostgreSQL
- Proof verification: Semaphore and Groth16
- AI assistant: Groq
- Image moderation: SightEngine
- Local infrastructure: Docker Compose for Postgres and MailHog

## Data Privacy Story

The strongest privacy claim in the current implementation is that the app avoids using personal identity as its persistent application key.

What the app stores:

- cryptographic commitments
- nullifiers
- stable pseudonymous IDs
- listings
- chats
- rewards
- transactions

What it does not intentionally store as application identity:

- email addresses
- names
- Google user IDs as the visible marketplace identity

## Demo Strengths

A live demo can show the full product loop:

1. sign in as a verified USC student
2. create a listing
3. reject an AI-generated fake image
4. browse and search listings
5. contact a seller anonymously
6. complete a sale
7. watch rewards update
8. use the AI assistant on real marketplace data

## Why Judges Should Care

ShopSC stands out because it turns privacy into product architecture rather than a policy promise. It combines real cryptographic identity ideas with a practical marketplace experience students can understand immediately. The result is a project that is both technically ambitious and easy to evaluate in a live demo.

## Current Limitations

- the repo still supports two auth flows, which adds complexity
- sessions currently use bearer JWTs instead of HTTP-only cookies
- local development uses filesystem uploads
- some moderation behavior is tuned for demo/development convenience

## Bottom Line

ShopSC is compelling because it proves that privacy-preserving authentication can power a real user-facing product, not just a standalone cryptography demo.

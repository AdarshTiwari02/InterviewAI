# Interview.AI Co-Pilot

A web workspace for coding practice, a study roadmap, and self-guided mock interview preparation.

> **Current MVP:** The app includes four curated JavaScript challenges with local tests, a lazy-loaded 100-problem Codeforces metadata catalog, JavaScript/Python/Java/C++ local drafts, roadmap progress, and self-guided mock sessions with optional private role/company/resume/project/JD context. Quick rounds and 45/60/90-minute agendas use deterministic local templates—not AI coaching, verified company questions, or outcome guarantees. Sections 1–6 and 14–17 below retain the original product proposal and future plans; they are not current capabilities or measured results. See [PRODUCT.md](PRODUCT.md) for confirmed scope and [DESIGN.md](DESIGN.md) for the shipped interface.

## Table of Contents
- [1. Problem Statement](#1-problem-statement)
- [2. Our Solution](#2-our-solution)
- [3. Why Existing Methods Fall Short](#3-why-existing-methods-fall-short)
- [4. Why Interview.AI Co-Pilot is Better](#4-why-interviewai-co-pilot-is-better)
- [5. How This Helps Candidates More Than Traditional Prep](#5-how-this-helps-candidates-more-than-traditional-prep)
- [6. Product Walkthrough](#6-product-walkthrough)
- [7. Complete Action Plan (Build & Ship)](#7-complete-action-plan-build--ship)
- [8. Architecture Overview](#8-architecture-overview)
- [9. Suggested Tech Stack](#9-suggested-tech-stack)
- [10. Repository Structure](#10-repository-structure)
- [11. Getting Started](#11-getting-started)
- [12. Usage Guide](#12-usage-guide)
- [13. MVP Scope](#13-mvp-scope)
- [14. Success Metrics](#14-success-metrics)
- [15. Security, Privacy, and Compliance](#15-security-privacy-and-compliance)
- [16. Monetization](#16-monetization)
- [17. Roadmap](#17-roadmap)
- [18. Contributing](#18-contributing)
- [19. License](#19-license)

## 1. Problem Statement

Interview preparation today is fragmented and inefficient:
- Candidates use scattered resources (DSA sites, YouTube, random notes, mock calls).
- Practice is often generic, not tailored to experience, role, projects, or target companies.
- Traditional prep lacks realistic interview pressure, dynamic cross-questioning, and deep post-interview diagnostics.
- Most candidates do not get a measurable preparation roadmap with clear feedback loops.

As a result, even strong developers underperform in interviews due to poor targeting, inconsistent practice, and lack of structured feedback.

## 2. Our Solution

Interview.AI Co-Pilot is an end-to-end, personalized interview preparation platform with four connected phases:
1. **Onboarding**: profile, resume, links, target role/company, optional job description.
2. **Preparation Blueprint**: AI generates a custom interview plan with expected rounds and focus areas.
3. **Mock Interview Simulation**: realistic AI-led interviews with voice + coding environment.
4. **Analysis & Practice**: scorecards, knowledge gaps, transcripts, and targeted practice recommendations.

## 3. Why Existing Methods Fall Short

- **One-size-fits-all prep**: most platforms are generic question repositories.
- **Low realism**: static quizzes do not simulate interviewer behavior or cross-questioning.
- **Weak feedback**: candidates get right/wrong outcomes, not interview-grade diagnostics.
- **No personalization depth**: limited use of candidate projects, resume context, and target company patterns.

## 4. Why Interview.AI Co-Pilot is Better

- **Personalized by design**: plans and questions adapt to candidate profile, target role, and JD.
- **Project-aware interviews**: AI asks deep questions from resume and GitHub projects.
- **Round-based simulation**: mirrors real interview structure (coding, core CS, project, behavioral).
- **Actionable analytics**: strengths, gaps, readiness level, and next-step learning path.
- **Single integrated workflow**: no context switching across multiple tools.

## 5. How This Helps Candidates More Than Traditional Prep

Traditional methods rely on passive learning and random practice. Interview.AI Co-Pilot provides:
- **Focused effort**: spend time only on high-impact gaps.
- **Interview conditioning**: practice under realistic time and communication pressure.
- **Feedback loops**: every session improves the next plan.
- **Progress visibility**: measurable readiness instead of guesswork.
- **Role/company alignment**: preparation mapped to actual interview patterns.

## 6. Product Walkthrough

### Phase 1: Onboarding & Profile Setup
- Sign up/login (email or OAuth).
- Select experience level, target roles, and company types.
- Upload resume and add LinkedIn/GitHub/project links.
- Optional: add specific company, job title, and JD.

### Phase 2: AI-Powered Preparation Path
- Resume/JD parsing extracts skills, projects, and missing competencies.
- External insight aggregation identifies relevant interview patterns.
- AI builds a personalized interview blueprint (round format + topic priorities).

### Phase 3: Mock Interview Simulator
- AI interviewer asks adaptive questions via chat/voice.
- Integrated IDE supports coding rounds.
- AI cross-questions based on candidate answers and submitted code.

### Phase 4: Feedback & Practice
- Post-interview report with round-wise breakdown.
- Strengths, knowledge gaps, and deep-dive recommendations.
- Suggested practice set from problem bank and learning hub.

## 7. Complete Action Plan (Build & Ship)

### Guiding principle
Always ship **demoable vertical slices** so there is a stable showcase every sprint.

### Phase A: Foundation (Week 1)
**Goal:** Demo basic user flow.
- Create monorepo with frontend, backend, and shared contracts.
- Set up auth, onboarding UI skeleton, and seeded demo user.
- Add static blueprint generation endpoint (mocked output).
**Demo:** User signs in, completes onboarding, sees a personalized blueprint card.

### Phase B: Personalization Engine v1 (Week 2)
**Goal:** Real profile-to-plan pipeline.
- Resume upload and storage.
- Resume/JD parser service (skills extraction + role mapping).
- Blueprint generator with prompt templates and output schema validation.
**Demo:** Upload resume + JD and receive dynamic blueprint.

### Phase C: Interview Room v1 (Week 3)
**Goal:** Real interview interaction.
- Interview session model and state machine.
- Text-based AI interviewer chat.
- Persist transcript and interview metadata.
**Demo:** Start a mock interview and complete one technical round in chat.

### Phase D: Voice + Persona (Week 4)
**Goal:** Improve realism.
- Integrate STT/TTS providers.
- Persona-based interviewer profiles by round type.
- Add latency/error fallbacks.
**Demo:** Voice-driven mock interview with persona prompts.

### Phase E: Coding Round (Week 5)
**Goal:** Technical coding simulation.
- Integrate Monaco editor.
- Secure code execution using Judge0 or isolated runner.
- AI reads code context and asks follow-up questions.
**Demo:** Solve a coding problem and receive contextual probing.

### Phase F: Feedback Dashboard v1 (Week 6)
**Goal:** Outcome quality.
- Round-wise score computation.
- Strength/gap/readiness narrative generation.
- Session transcript and downloadable report.
**Demo:** End interview and review full analytics report.

### Phase G: Practice Hub v1 (Week 7)
**Goal:** Continuous learning loop.
- Question bank with topic/difficulty/company tags.
- Solve workflow with test execution.
- Recommended problem sets from identified weaknesses.
**Demo:** Practice set automatically generated from latest interview feedback.

### Phase H: Freemium + Launch Hardening (Week 8)
**Goal:** Public launch readiness.
- Usage limits and premium gating.
- Billing integration.
- Security, observability, and production checks.
**Demo:** End-to-end product with free + premium behavior.

### Ongoing delivery checklist (every sprint)
- Stable seeded demo account and scenario.
- Feature flags and mock fallback for unstable integrations.
- 3-minute walkthrough script.
- One-click startup for local demo.
- Release notes and demo video clip.

## 8. Architecture Overview

```text
Client Apps (Web/Mobile)
  -> API Gateway / Backend (Auth, Profile, Blueprint, Reports)
  -> Realtime Interview Service (WebRTC/Socket)
  -> AI Orchestrator (LLM prompts, scoring, recommendations)
  -> Parsing Services (Resume, JD, profile signals)
  -> Code Execution Sandbox (Judge0 / isolated containers)
  -> Data Layer (PostgreSQL + object storage + cache/queue)
```

## 9. Suggested Tech Stack

- **Frontend:** Next.js (React + TypeScript), Tailwind CSS
- **Backend:** FastAPI (Python)
- **Realtime:** Node.js + Socket.IO/WebRTC
- **Database:** PostgreSQL
- **Object Storage:** AWS S3 (or equivalent)
- **Queue/Jobs:** Redis + Celery/RQ
- **AI Layer:** OpenAI/Gemini APIs, prompt orchestration
- **Editor/Execution:** Monaco Editor + Judge0
- **Infra:** Docker, Kubernetes/ECS, GitHub Actions

## 10. Repository Structure

```text
interview-ai-copilot/
  apps/
    web/                 # Next.js frontend
    api/                 # FastAPI backend
    realtime/            # Node.js realtime interview service
  packages/
    ui/                  # Shared UI components
    config/              # Shared lint/ts/eslint/prettier configs
    contracts/           # Shared API and schema contracts
    prompts/             # Prompt templates and evaluation rubrics
  infrastructure/
    docker/
    kubernetes/
    terraform/
  docs/
    architecture/
    product/
    api/
  scripts/
  .github/
    workflows/
  README.md
```

## 11. Getting Started

> Initial setup commands will vary by final stack choices. This section provides a baseline.

### Prerequisites
- Node.js 20+
- Python 3.11+
- PostgreSQL 15+
- Redis 7+
- Docker (recommended)

### Environment Variables (example)

```bash
# Core
APP_ENV=development
WEB_URL=http://localhost:3000
API_URL=http://localhost:8000

# Database / Cache
DATABASE_URL=postgresql://user:password@localhost:5432/interview_ai
REDIS_URL=redis://localhost:6379/0

# AI Providers
OPENAI_API_KEY=...
GEMINI_API_KEY=...

# Auth
JWT_SECRET=...
OAUTH_GOOGLE_CLIENT_ID=...
OAUTH_GOOGLE_CLIENT_SECRET=...

# Storage
S3_BUCKET=...
S3_REGION=...
S3_ACCESS_KEY_ID=...
S3_SECRET_ACCESS_KEY=...
```

### Run Locally

```bash
# Terminal 1: start the API
cd backend-api
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
python -m pip install -r requirements.txt
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

```bash
# Terminal 2: start the web app; /api requests proxy to the API above
cd frontend-web
npm install
npm run dev
```

The API creates an ignored SQLite database at `backend-api/data/auth.sqlite3`. For production, serve the frontend and API over HTTPS, set `AUTH_COOKIE_SECURE=true`, and configure `AUTH_ALLOWED_ORIGINS` for the frontend's exact origin when needed. The session cookie is same-site; keep separately hosted frontend/API origins on the same site. Guest preparation works when the API is unavailable.

## 12. Usage Guide

1. Use the guest workspace or optionally create an account with an account ID and password in Profile. Authentication does not sync practice data across devices.
2. Choose one of four curated coding problems or browse 100 Codeforces problems. The Codeforces catalog contains metadata and official statement links only. Edit JavaScript, Python, Java, or C++ drafts; only curated JavaScript drafts can run in the sandbox, while other code can be copied locally.
3. Optionally set your target role, experience, interview timeline, weekly study time, and focus/comfort topics in your local profile. Follow the eight-step roadmap of coding and interview skills, review each recommendation reason, and mark topics as you explore them. Non-coding steps open their matching mock round.
4. Choose a role- and topic-aware self-guided mock round. Optionally add a company, resume context, project links, or job description for transparent local prompt tailoring; run a quick rehearsal or a 45-, 60-, or 90-minute multi-round agenda and save per-round answers and a reflection.
5. Review your saved problems, roadmap steps, and mock sessions in Progress.

### Free APIs and privacy

The web MVP works without paid API keys. The study roadmap makes one read-only request to the public [DEV Community API](https://developers.forem.com/api) for recent interview articles. It sends only a fixed topic and page-size query, never profile details, answers, or code. Public API availability and rate limits can change; when the feed fails, the app explains the fallback and shows curated links instead.

The four curated coding challenges run JavaScript tests in a sandboxed browser frame with network access disabled. Codeforces adds exactly 100 public metadata records and official statement links; its bounded, lazy request does not include candidate code or profile data, and a cached catalog is used when available. JavaScript, Python, Java, and C++ drafts are stored separately per problem in browser local storage, but this preview executes only the curated JavaScript tests. Profile preferences, company notes, resume text, project links, job descriptions, answers, and reflections stay in local storage and are removed by Clear local practice data. Plain-text resume import is limited to `.txt`/`.md` files and processed in the browser. Mock prompt tailoring uses deterministic local rules and is not AI coaching or verified company interview intelligence. The optional public DEV.to feed receives only a fixed public reading request. Account sign-in is optional; the API stores a salted password hash and account record, while practice data remains browser-local and is not uploaded or synchronized.

## 13. MVP Scope

Included:
- Guest-first coding practice with four curated local JavaScript challenges plus 100 Codeforces metadata-only problems, language templates, separate local drafts, and a JavaScript-only sandbox runner
- An eight-step coding and interview-skills roadmap with transparent profile/progress-based ordering, a public no-key reading feed, and curated fallback links
- Self-guided mock interview prompts personalized by local role, experience, topic, and optional company/resume/project/JD context; quick rounds and 45/60/90-minute multi-round sessions with saved answers and private reflection
- An optional, editable preparation profile with browser-local preferences
- Browser-local progress tracking and clear-data controls

Deferred:
- Cloud sync; account sign-in does not upload practice data or synchronize it across devices
- AI-generated blueprints, interviews, scoring, and feedback analytics
- Voice interviews, automated scoring, and feedback analytics
- Advanced proctoring
- Global leaderboards and contest ecosystem
- Full LinkedIn/GitHub deep analytics at scale

## 14. Success Metrics

- Onboarding completion rate
- Blueprint generation success rate
- Mock interview completion rate
- Weekly active practice sessions per user
- User-reported confidence lift
- Conversion rate from free to premium
- 4-week retention

## 15. Security, Privacy, and Compliance

- Encrypt data in transit and at rest.
- Securely store recordings, resumes, and transcripts with scoped access.
- Explicit consent for recording and AI analysis.
- Retention and deletion controls for user-owned data.
- Isolate code execution workloads from core services.

## 16. Monetization

### Free
- Profile setup
- 1 mock interview
- Limited problem bank
- Basic tutorials

### Premium
- Unlimited mock interviews
- Full question bank access
- Advanced analytics and readiness comparisons
- Role-specific and niche blueprint packs

## 17. Roadmap

- **v1.0:** End-to-end MVP and freemium launch
- **v1.1:** Improved scoring models + rubric calibration
- **v1.2:** Contest mode + rating system
- **v1.3:** Mentor-assisted review workflows
- **v2.0:** Enterprise/campus partnerships and hiring integrations

## 18. Contributing

We welcome contributions across frontend, backend, AI evaluation, and DevOps.

1. Fork the repository.
2. Create a feature branch.
3. Make focused changes with tests.
4. Open a pull request with a clear description.

## 19. License

This project is currently proprietary unless otherwise specified by the maintainers.

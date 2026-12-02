# InterviewAI Co-Pilot

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Candidates preparing for technical interviews. (Confirmed by the current request.)

## Purpose and Positioning

- **Purpose (inferred):** Give candidates one local-first workspace for practicing coding, following a study roadmap, and rehearsing mock interviews.
- **Positioning (inferred):** A self-guided preparation workspace, not an online judge or AI-coaching service.

## Capabilities

- Four curated JavaScript challenges with local browser test execution, plus 100 Codeforces problem metadata records linking to official statements.
- JavaScript, Python, Java, and C++ starter templates with separate browser-local drafts. Only the curated JavaScript challenges run in the sandbox; other drafts can be copied but are not uploaded or executed by this preview.
- An optional preparation profile for target role, experience level, timeline, weekly time budget, and focus/comfort topics.
- An eight-step study roadmap spanning coding patterns, system design, behavioral stories, project deep dives, and communication; its order uses local preferences, solved challenges, and explored topics, with a short reason shown for each recommendation.
- Roadmap steps for interview skills open their corresponding self-guided mock round.
- Rule-based mock interview categories, prompts, follow-ups, and suggested durations shaped by local role, level, topic, and optional company/resume/project/JD context.
- Quick mock rehearsals plus 45-, 60-, and 90-minute multi-round agendas; answers and reflections are saved locally.
- Optional account-ID/password sign-up and sign-in using a SQLite-backed API, scrypt password hashes, and opaque HttpOnly sessions; guest access remains available.
- An optional public reading feed using the no-key DEV.to API, with curated links as fallback.

## Data and Privacy

- Progress, language-specific code drafts, profile preferences, company notes, resume text, project links, job descriptions, mock answers, and reflections are stored in browser local storage and removed by the clear-data control.
- Personalization is deterministic and runs locally; it does not call an AI service.
- The Codeforces request retrieves public problem metadata only; code, profile, and mock-preparation context are never sent. Problem statements remain at Codeforces.
- Text resume import accepts only local `.txt` and `.md` files within the UI size limit; project links are notes and are never fetched.
- The optional DEV.to feed request retrieves public articles only; candidate content and profile preferences are not sent to it.
- Account records and salted password hashes are stored by the backend; the browser receives only an HttpOnly session cookie, not a bearer token. Account authentication does not upload or synchronize practice data.

## Constraints

- The public feed may be unavailable or rate-limited; curated local resources remain available.
- The Codeforces catalog has a bounded request timeout and uses a cached catalog when available; without a cache, the four curated problems remain usable offline.
- Account sign-in requires the FastAPI backend; guest preparation remains available when the API is unavailable. Accounts currently protect sign-in only and do not provide cross-device progress sync.
- This MVP has no server-side code grading, AI-generated coaching, or AI scoring, and makes no interview-outcome guarantees.
- Company-aware prompts are transparent local templates, not verified company questions or insider information.

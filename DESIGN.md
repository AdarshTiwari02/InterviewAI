---
name: InterviewAI Co-Pilot
description: A compact dark workspace for technical interview practice.
colors:
  page: "#0a0d11"
  surface: "#10151a"
  surface-raised: "#151b21"
  surface-soft: "#0d1217"
  line: "#252e36"
  line-strong: "#35414a"
  ink: "#edf2f5"
  ink-soft: "#b4c0c8"
  muted: "#8d9ba5"
  quiet: "#6d7b85"
  cyan: "#66d8df"
  cyan-soft: "#173337"
  mint: "#83d8b2"
  mint-soft: "#193329"
  amber: "#e7bd7a"
  red: "#ef938d"
  action-primary: "#1b5960"
  action-primary-hover: "#216b72"
  action-light: "#cbf4e8"
  action-light-hover: "#e2fff5"
typography:
  interface:
    fontFamily: 'Aptos, "Segoe UI Variable", "Segoe UI", ui-sans-serif, sans-serif'
  headline:
    fontFamily: 'Aptos, "Segoe UI Variable", "Segoe UI", ui-sans-serif, sans-serif'
    fontSize: "30px"
    fontWeight: 660
    lineHeight: 1.15
    letterSpacing: "-0.045em"
  hero:
    fontFamily: 'Aptos, "Segoe UI Variable", "Segoe UI", ui-sans-serif, sans-serif'
    fontSize: "31px"
    fontWeight: 620
    lineHeight: 1.12
    letterSpacing: "-0.045em"
  label:
    fontFamily: 'Aptos, "Segoe UI Variable", "Segoe UI", ui-sans-serif, sans-serif'
    fontSize: "9px"
    fontWeight: 700
    letterSpacing: "0.12em"
  code:
    fontFamily: 'ui-monospace, "Cascadia Code", Consolas, monospace'
    fontSize: "11px"
    lineHeight: 1.65
rounded:
  compact: "4px"
  control: "7px"
  card: "10px"
  feature: "14px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.action-primary}"
    textColor: "#f1ffff"
    rounded: "{rounded.control}"
    padding: "0 15px"
    height: "40px"
  button-light:
    backgroundColor: "{colors.action-light}"
    textColor: "#102421"
    rounded: "{rounded.control}"
    padding: "0 15px"
    height: "40px"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.card}"
---

# Design System: InterviewAI Co-Pilot

## Overview

**Creative North Star: "Graphite Practice Console"** (a descriptive label inferred from the shipped interface).

The current frontend is a compact dark workspace. Persistent navigation and a restrained top bar frame task-focused views; cards, short labels, and direct controls carry the coding, roadmap, and mock-practice flows. This is a description of the implementation, not a separate brand promise.

**Key Characteristics:**
- Graphite surfaces with thin borders rather than elevated panels.
- Cyan indicates focus and primary interaction; mint marks positive progress.
- Compact sans-serif UI paired with monospace code fields.

## Colors

The palette is built from near-black graphite, cool text neutrals, a cyan interaction accent, mint progress states, and amber/red feedback.

### Primary
- **Signal cyan** (`cyan`): links, focus states, and selected technical-practice controls.
- **Muted teal action** (`action-primary`): filled primary buttons; the lighter mint surface is reserved for secondary high-contrast actions.

### Secondary
- **Progress mint** (`mint`, `mint-soft`): completion markers and positive states.

### Tertiary
- **Warm status colors** (`amber`, `red`): warnings and failure states.

### Neutral
- **Graphite base** (`page`) and layered dark surfaces (`surface`, `surface-raised`, `surface-soft`) separate the page, cards, and editor areas.
- **Cool text** (`ink`, `ink-soft`, `muted`, `quiet`) steps from headings to supporting copy and metadata.
- **Divider lines** (`line`, `line-strong`) structure panels without heavy elevation.

### Named Rules
**The State-Color Rule.** Cyan, mint, amber, and red communicate interaction or status; keep large surfaces neutral.

## Typography

**Display Font:** Aptos with Segoe UI and system sans-serif fallbacks.
**Body Font:** The same interface stack.
**Label/Mono Font:** Cascadia Code and system monospace fallbacks for code and examples.

### Hierarchy
- **Headline:** The page title uses the interface stack and tight tracking; it reduces on narrow screens.
- **Hero:** The suggested-session title is larger and uses a mint accent for its second line.
- **Body:** Supporting copy is short, muted, and comfortably line-spaced.
- **Label:** Small uppercase, tracked labels identify section and status.
- **Code:** Monospace text is used in the solution editor, examples, and solution display.

## Layout

Desktop uses a 244px left rail and a centered content area capped at 1440px. At 1120px the main content tightens; at 900px the rail collapses to icons; at 650px it becomes a 65px bottom navigation; at 380px several dense labels and columns simplify. Main sections move from paired grids to single-column layouts as space narrows.

## Elevation & Depth

The interface is flat by default: borders, tonal surface changes, and a subtle dashboard gradient separate regions. Shadows are limited to small mint status rings and an inset selected-row marker; cards do not use drop shadows.

**The Flat-Surface Rule.** Use surface tone and border before adding elevation.

## Shapes

Controls use the `control` radius, standard panels use `card`, and the suggested-session panel uses the larger `feature` shape. Pills, circular avatars, and status dots provide the round forms; borders remain thin and restrained.

## Components

### Buttons
- **Primary:** Filled teal with pale text; the shared button has a 40px minimum height and 15px horizontal padding.
- **Light:** Pale mint fill with dark text for the suggested next action.
- **Quiet:** Transparent at rest; gains a subtle surface and clearer border on hover.
- **Hover / Focus:** Buttons lift by one pixel on hover; keyboard focus uses the shared high-contrast outline.

### Chips
- **Filters:** Difficulty chips are transparent until selected; selection adds a teal-tinted fill and border.
- **Metadata:** Language, difficulty, and status tags use compact text and small rounded borders.

### Cards / Containers
- **Standard panels:** Dark surface, thin divider border, and the `card` radius.
- **Feature panel:** The dashboard session card combines a restrained teal gradient, a larger radius, and an outlined elliptical detail.

### Inputs / Fields
- **Search:** Dark filled field with a thin border and compact inline controls.
- **Account:** Profile settings offer optional account-ID/password sign-up and sign-in. Account identity is separate from browser-local practice data; guest use remains available if the API is offline.
- **Code editor:** Monospace textarea with a near-black surface, resizable height, and teal focus border. Language selection offers JavaScript, Python, Java, and C++; drafts are separate per problem/language. Only curated JavaScript challenges run here. Other drafts have a copy control and are not uploaded.
- **Preparation profile:** Standard dark selects for role, experience, timeline, and weekly time, with paired topic-chip groups for focus and comfort areas. Changes save locally as they are made; general defaults remain usable without profile setup.
- **Mock preparation context:** The rehearsal setup optionally stores a company name, resume notes, up to five project-link lines, and a job description locally. Plain `.txt`/`.md` resume import is read in-browser and bounded.
- **Focus:** Keyboard focus uses the global visible outline; no field relies on color alone for its label.

### Personalized Practice
- **Roadmap:** A next-recommendation summary and ordered eight-step list use a short reason per step. Focus areas, role path, weekly budget, interview timeline, solved challenges, and explored steps determine the order. Coding steps open their linked challenge; system-design, behavioral, project, and communication steps open the matching mock round.
- **Coding catalog:** Four curated challenges retain local JavaScript test execution. A bounded lazy Codeforces metadata request adds 100 official problem links, with cached metadata used when the network is unavailable and the curated set retained as the no-cache fallback. The statement text is not copied into the app.
- **Mock rounds:** The setup lists a focus-area round, a role-framed project story, and a comfort-area warm-up. Prompt wording and follow-ups use local profile choices and transparent context rules; company names are preparation context, not claims about verified company questions. Quick practice remains available alongside 45-, 60-, and 90-minute agendas with a total timer and per-round answer records.

### Navigation

The desktop rail uses muted labels and a teal-tinted active row. At tablet widths it collapses to icons; on mobile it moves to a fixed bottom bar with compact labels.

### Practice Results

Test output uses a bordered status panel: mint/green treatment for success and muted red treatment for failures. Individual results remain text-labeled as well as color-coded.

## Do's and Don'ts

### Do:
- **Do** use the existing graphite layers and thin borders for structural separation.
- **Do** reserve cyan and mint accents for active, focused, or positive states.
- **Do** keep code and inline examples in the existing monospace stack.

### Don't:
- **Don't** add heavy card shadows; the interface is flat at rest.
- **Don't** use color as the only way to distinguish a test result or selected control.
- **Don't** replace the compact task UI with a large marketing-style hero.

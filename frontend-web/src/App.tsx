import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import "./App.css";
import { ApiError, api, type AuthUser } from "./lib/api";
import {
  challenges,
  roadmap,
  type Challenge,
  type Difficulty,
  type RoadmapStep,
} from "./data/learning";
import {
  createDefaultPreparationProfile,
  getPersonalizedMockQuestions,
  getPersonalizedRoadmap,
  applyMockPreparationContext,
  createDefaultMockPreparationContext,
  normalizeMockPreparationContext,
  normalizePreparationProfile,
  preparationTopicOptions,
  targetRoleOptions,
  experienceLevelOptions,
  interviewTimelineOptions,
  weeklyTimeOptions,
  type PersonalizedMockQuestion,
  type PersonalizedRoadmapStep,
  type PreparationProfile,
  type MockPreparationContext,
  type ProfileTopicList,
} from "./lib/personalization";
import {
  loadCodeforcesCatalog,
  type CatalogSource,
} from "./lib/codeforces";
import {
  codingLanguages,
  getDraftKey,
  getStarterCode,
  type CodingLanguage,
} from "./lib/languages";
import {
  fetchCommunityResources,
  getCuratedResources,
  type LearningResource,
} from "./lib/publicResources";
import { runJavascriptTests, type TestResult } from "./lib/runCode";

type View = "dashboard" | "practice" | "roadmap" | "mock" | "progress" | "profile";
type MockState = "ready" | "live" | "review";
type MockSession = {
  id: string;
  questionTitle: string;
  completedAt: string;
  answer: string;
  reflection: string;
  selfRating: number | null;
  durationMinutes?: number;
  rounds?: { questionTitle: string; answer: string }[];
};
type MockRoundDraft = {
  question: PersonalizedMockQuestion;
  answer: string;
};
type AuthFeedback = {
  message: string;
  tone: "error" | "success";
};
type StoredProgress = {
  solvedChallengeIds: string[];
  completedRoadmapIds: string[];
  mockSessions: MockSession[];
  drafts: Record<string, string>;
  preferredLanguage: CodingLanguage;
  checkpointGoal: number;
  preparationProfile: PreparationProfile;
  mockPreparationContext: MockPreparationContext;
};

const storageKey = "interviewai-prep-v1";
const normalizeTopic = (topic: string) =>
  topic.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
const emptyProgress: StoredProgress = {
  solvedChallengeIds: [],
  completedRoadmapIds: [],
  mockSessions: [],
  drafts: {},
  preferredLanguage: "javascript",
  checkpointGoal: 3,
  preparationProfile: createDefaultPreparationProfile(),
  mockPreparationContext: createDefaultMockPreparationContext(),
};

const navItems: { id: View; label: string; icon: string }[] = [
  { id: "dashboard", label: "Overview", icon: "⌂" },
  { id: "practice", label: "Coding practice", icon: "⌘" },
  { id: "roadmap", label: "Study roadmap", icon: "↗" },
  { id: "mock", label: "Mock interview", icon: "◉" },
  { id: "progress", label: "Progress", icon: "▥" },
];

function readProgress(): { progress: StoredProgress; warning: string } {
  try {
    const saved = localStorage.getItem(storageKey);
    if (!saved) return { progress: emptyProgress, warning: "" };
    const parsed: unknown = JSON.parse(saved);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      !Array.isArray((parsed as StoredProgress).solvedChallengeIds) ||
      !Array.isArray((parsed as StoredProgress).completedRoadmapIds) ||
      !Array.isArray((parsed as StoredProgress).mockSessions) ||
      typeof (parsed as StoredProgress).drafts !== "object" ||
      (parsed as StoredProgress).drafts === null ||
      typeof (parsed as StoredProgress).checkpointGoal !== "number"
    ) {
      throw new Error("Saved progress has an unexpected format.");
    }
    const savedProgress = parsed as Partial<StoredProgress>;
    const savedProfile = (parsed as Record<string, unknown>).preparationProfile;
    const savedMockContext = (parsed as Record<string, unknown>).mockPreparationContext;
    const savedLanguage = (parsed as Record<string, unknown>).preferredLanguage;
    return {
      progress: {
        ...emptyProgress,
        ...savedProgress,
        preferredLanguage: codingLanguages.some((language) => language.id === savedLanguage)
          ? (savedLanguage as CodingLanguage)
          : "javascript",
        preparationProfile: normalizePreparationProfile(savedProfile),
        mockPreparationContext: normalizeMockPreparationContext(savedMockContext),
      },
      warning: "",
    };
  } catch {
    return {
      progress: emptyProgress,
      warning: "Saved progress could not be read. New activity will be saved locally.",
    };
  }
}

function makeId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function buildMockAgenda(
  duration: 45 | 60 | 90,
  questions: PersonalizedMockQuestion[],
): MockRoundDraft[] {
  const roundCount = duration / 15;
  return Array.from({ length: roundCount }, (_, index) => {
    const source = questions[index % questions.length];
    if (index < questions.length) return { question: source, answer: "" };
    const prompt = source.followUp;
    return {
      question: {
        ...source,
        id: `${source.id}-follow-up`,
        type: `${source.type} · follow-up`,
        title: `Follow-up: ${source.title}`,
        prompt,
        followUp: source.prompt,
        minutes: 15,
        reason: `A second pass on ${source.title.toLowerCase()} using your saved preparation context.`,
      },
      answer: "",
    };
  });
}

function App() {
  const [activeView, setActiveView] = useState<View>("dashboard");
  const [account, setAccount] = useState<AuthUser | null>(null);
  const [accountLoading, setAccountLoading] = useState(true);
  const [authBusy, setAuthBusy] = useState(false);
  const [authFeedback, setAuthFeedback] = useState<AuthFeedback | null>(null);
  const [initialStorage] = useState(readProgress);
  const [progress, setProgress] = useState(initialStorage.progress);
  const [storageNotice, setStorageNotice] = useState(initialStorage.warning);
  const [notice, setNotice] = useState("");
  const [selectedChallengeId, setSelectedChallengeId] = useState(challenges[0].id);
  const [query, setQuery] = useState("");
  const [difficulty, setDifficulty] = useState<"All" | Difficulty>("All");
  const [sourceFilter, setSourceFilter] = useState<"All" | "Curated" | "Codeforces">("All");
  const [topicFilter, setTopicFilter] = useState("All topics");
  const [copyMessage, setCopyMessage] = useState("");
  const [hintOpen, setHintOpen] = useState(false);
  const [solutionOpen, setSolutionOpen] = useState(false);
  const [testResults, setTestResults] = useState<TestResult[] | null>(null);
  const [runError, setRunError] = useState("");
  const [running, setRunning] = useState(false);
  const [resourceItems, setResourceItems] = useState<LearningResource[]>(
    getCuratedResources,
  );
  const [resourceLoaded, setResourceLoaded] = useState(false);
  const [resourceLoading, setResourceLoading] = useState(false);
  const [resourceSource, setResourceSource] = useState<"community" | "curated">(
    "curated",
  );
  const [resourceMessage, setResourceMessage] = useState("");
  const [codeforcesChallenges, setCodeforcesChallenges] = useState<Challenge[]>([]);
  const [catalogSource, setCatalogSource] = useState<CatalogSource>("curated");
  const [catalogMessage, setCatalogMessage] = useState("");
  const [catalogState, setCatalogState] = useState<"idle" | "loading" | "loaded">("idle");
  const [mockState, setMockState] = useState<MockState>("ready");
  const [selectedQuestionId, setSelectedQuestionId] = useState("focus-round");
  const [mockFocusTopicOverride, setMockFocusTopicOverride] =
    useState<PreparationProfile["focusTopics"][number] | null>(null);
  const [sessionQuestion, setSessionQuestion] =
    useState<PersonalizedMockQuestion | null>(null);
  const [mockSeconds, setMockSeconds] = useState(8 * 60);
  const [mockAnswer, setMockAnswer] = useState("");
  const [showFollowUp, setShowFollowUp] = useState(false);
  const [reflection, setReflection] = useState("");
  const [selfRating, setSelfRating] = useState<number | null>(null);
  const [selectedSessionDuration, setSelectedSessionDuration] = useState<0 | 45 | 60 | 90>(0);
  const [sessionRounds, setSessionRounds] = useState<MockRoundDraft[]>([]);
  const [currentRoundIndex, setCurrentRoundIndex] = useState(0);

  useEffect(() => {
    let active = true;
    api.me()
      .then((user) => {
        if (active) setAccount(user);
      })
      .catch((error: unknown) => {
        if (error instanceof ApiError && error.status === 401) return;
        if (active) {
          setAuthFeedback({
            tone: "error",
            message: "Account service is unavailable. You can still prepare as a guest.",
          });
        }
      })
      .finally(() => {
        if (active) setAccountLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const submitAccount = async (
    mode: "login" | "signup",
    loginId: string,
    password: string,
    fullName: string,
  ): Promise<boolean> => {
    setAuthBusy(true);
    setAuthFeedback(null);
    try {
      const user = mode === "signup"
        ? await api.signup({
            login_id: loginId,
            password,
            ...(fullName.trim() ? { full_name: fullName.trim() } : {}),
          })
        : await api.login({ login_id: loginId, password });
      setAccount(user);
      setAuthFeedback({
        tone: "success",
        message: mode === "signup" ? "Your account is ready." : "You are signed in.",
      });
      return true;
    } catch (error) {
      setAuthFeedback({
        tone: "error",
        message: error instanceof ApiError
          ? error.message
          : "Could not reach the account service. Check that the backend is running.",
      });
      return false;
    } finally {
      setAuthBusy(false);
    }
  };

  const signOut = async () => {
    setAuthBusy(true);
    setAuthFeedback(null);
    try {
      await api.logout();
      setAccount(null);
      setAuthFeedback({ tone: "success", message: "Signed out. Your browser-local practice data is unchanged." });
    } catch (error) {
      setAuthFeedback({
        tone: "error",
        message: error instanceof ApiError
          ? error.message
          : "Could not reach the account service. Try again when it is available.",
      });
    } finally {
      setAuthBusy(false);
    }
  };

  const updateProgress = (updater: (current: StoredProgress) => StoredProgress) => {
    const updated = updater(progress);
    setProgress(updated);
    try {
      localStorage.setItem(storageKey, JSON.stringify(updated));
      setStorageNotice("");
    } catch {
      setStorageNotice(
        "Browser storage is unavailable. Progress will reset when this page closes.",
      );
    }
  };

  const allChallenges = useMemo(
    () => [...challenges, ...codeforcesChallenges],
    [codeforcesChallenges],
  );
  const challenge =
    allChallenges.find((item) => item.id === selectedChallengeId) ?? challenges[0];
  const selectedLanguage = progress.preferredLanguage;
  const selectedDraftKey = getDraftKey(challenge.id, selectedLanguage);
  const currentCode =
    progress.drafts[selectedDraftKey] ??
    (selectedLanguage === "javascript" ? progress.drafts[challenge.id] : undefined) ??
    getStarterCode(challenge, selectedLanguage);
  const personalizedQuestions = useMemo(
    () =>
      applyMockPreparationContext(
        getPersonalizedMockQuestions(
        progress.preparationProfile,
        mockFocusTopicOverride,
        ),
        progress.mockPreparationContext,
      ),
    [
      progress.preparationProfile,
      progress.mockPreparationContext,
      mockFocusTopicOverride,
    ],
  );
  const question =
    personalizedQuestions.find((item) => item.id === selectedQuestionId) ??
    personalizedQuestions[0];
  const personalizedRoadmap = useMemo(
    () =>
      getPersonalizedRoadmap(
        progress.preparationProfile,
        progress.solvedChallengeIds,
        progress.completedRoadmapIds,
      ),
    [
      progress.preparationProfile,
      progress.solvedChallengeIds,
      progress.completedRoadmapIds,
    ],
  );
  const completedCheckpoints =
    progress.solvedChallengeIds.length +
    progress.completedRoadmapIds.length +
    progress.mockSessions.length;
  const percentToGoal = Math.min(
    100,
    Math.round((completedCheckpoints / progress.checkpointGoal) * 100),
  );

  const topicOptions = useMemo(() => {
    const topics = new Map<string, string>();
    for (const item of allChallenges) {
      for (const topic of [item.topic, ...(item.tags ?? [])]) {
        const label = topic.normalize("NFKC").trim().replace(/\s+/g, " ");
        const key = normalizeTopic(label);
        const existingLabel = topics.get(key);
        const firstLetter = label.match(/[a-z]/i)?.[0];
        const existingFirstLetter = existingLabel?.match(/[a-z]/i)?.[0];
        const preferLabel =
          firstLetter !== undefined &&
          firstLetter === firstLetter.toUpperCase() &&
          (existingFirstLetter === undefined ||
            existingFirstLetter !== existingFirstLetter.toUpperCase());
        if (key && (!existingLabel || preferLabel)) topics.set(key, label);
      }
    }
    return ["All topics", ...topics.values()];
  }, [allChallenges]);
  const visibleChallenges = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return allChallenges.filter((item) => {
      const matchesDifficulty = difficulty === "All" || item.difficulty === difficulty;
      const matchesSource =
        sourceFilter === "All" ||
        (sourceFilter === "Codeforces"
          ? item.source === "codeforces"
          : item.source !== "codeforces");
      const matchesTopic =
        topicFilter === "All topics" ||
        normalizeTopic(item.topic) === normalizeTopic(topicFilter) ||
        (item.tags ?? []).some((tag) => normalizeTopic(tag) === normalizeTopic(topicFilter));
      const matchesQuery =
        !normalizedQuery ||
        `${item.title} ${item.topic} ${item.description} ${(item.tags ?? []).join(" ")}`
          .toLowerCase()
          .includes(normalizedQuery);
      return matchesDifficulty && matchesSource && matchesTopic && matchesQuery;
    });
  }, [allChallenges, difficulty, query, sourceFilter, topicFilter]);

  useEffect(() => {
    if (activeView !== "practice" || catalogState !== "idle") return;
    void Promise.resolve()
      .then(() => {
        setCatalogState("loading");
        return loadCodeforcesCatalog();
      })
      .then((result) => {
        setCodeforcesChallenges(result.challenges);
        setCatalogSource(result.source);
        setCatalogMessage(result.message);
      })
      .catch(() => {
        setCodeforcesChallenges([]);
        setCatalogSource("curated");
        setCatalogMessage(
          "Codeforces is unavailable. Your curated starter problems are still available.",
        );
      })
      .finally(() => setCatalogState("loaded"));
  }, [activeView, catalogState]);

  useEffect(() => {
    if (activeView !== "roadmap" || resourceLoaded) return;

    const controller = new AbortController();
    let cancelled = false;
    const timeout = window.setTimeout(() => controller.abort(), 4500);

    fetchCommunityResources(controller.signal)
      .then((items) => {
        if (cancelled) return;
        setResourceItems(items);
        setResourceSource("community");
        setResourceMessage("");
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setResourceItems(getCuratedResources());
        setResourceSource("curated");
        setResourceMessage(
          controller.signal.aborted
            ? "The community feed took too long. Showing curated resources instead."
            : error instanceof Error
              ? `${error.message} Showing curated resources instead.`
              : "The community feed is unavailable. Showing curated resources instead.",
        );
      })
      .finally(() => {
        if (cancelled) return;
        window.clearTimeout(timeout);
        setResourceLoading(false);
        setResourceLoaded(true);
      });

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [activeView, resourceLoaded]);

  useEffect(() => {
    if (mockState !== "live") return;
    const timer = window.setInterval(() => {
      setMockSeconds((current) => {
        if (current <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return current - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [mockState]);

  const openChallenge = (id: string) => {
    setSelectedChallengeId(id);
    setTestResults(null);
    setRunError("");
    setHintOpen(false);
    setSolutionOpen(false);
    setActiveView("practice");
  };

  const openRoadmapStep = (step: RoadmapStep) => {
    if (step.mockTopic) {
      setMockFocusTopicOverride(step.mockTopic);
      setSelectedQuestionId("focus-round");
      setMockState("ready");
      setSessionQuestion(null);
      setMockAnswer("");
      setReflection("");
      setSelfRating(null);
      setShowFollowUp(false);
      setNotice("");
      setActiveView("mock");
      return;
    }
    if (step.challengeId) openChallenge(step.challengeId);
  };

  const navigate = (view: View) => {
    setActiveView(view);
    setNotice("");
    if (view === "mock") setMockFocusTopicOverride(null);
    if (view === "roadmap" && !resourceLoaded) setResourceLoading(true);
  };

  const runChallenge = async () => {
    if (selectedLanguage !== "javascript" || challenge.source === "codeforces") {
      setRunError("This preview runs JavaScript tests only for curated challenges.");
      return;
    }
    setRunning(true);
    setRunError("");
    setTestResults(null);
    try {
      const results = await runJavascriptTests(
        currentCode,
        challenge.tests,
      );
      setTestResults(results);
    } catch (error) {
      setRunError(
        error instanceof Error
          ? error.message
          : "The local test runner could not complete. Try again.",
      );
    } finally {
      setRunning(false);
    }
  };

  const copyCurrentCode = async () => {
    try {
      await navigator.clipboard.writeText(currentCode);
      setCopyMessage(`${codingLanguages.find((item) => item.id === selectedLanguage)?.label} draft copied.`);
    } catch {
      setCopyMessage("Clipboard access is unavailable here. Select and copy the draft manually.");
    }
  };

  const updateMockContext = (mockPreparationContext: MockPreparationContext) =>
    updateProgress((current) => ({ ...current, mockPreparationContext }));

  const saveRoundAndContinue = () => {
    if (currentRoundIndex >= sessionRounds.length - 1) {
      finishMock();
      return;
    }
    const nextIndex = currentRoundIndex + 1;
    setCurrentRoundIndex(nextIndex);
    setSessionQuestion(sessionRounds[nextIndex].question);
    setMockAnswer(sessionRounds[nextIndex].answer);
    setShowFollowUp(false);
  };

  const markChallengeComplete = () => {
    updateProgress((current) => ({
      ...current,
      solvedChallengeIds: current.solvedChallengeIds.includes(challenge.id)
        ? current.solvedChallengeIds
        : [...current.solvedChallengeIds, challenge.id],
    }));
    setNotice(`${challenge.title} added to your progress.`);
  };

  const startMock = () => {
    const agenda = selectedSessionDuration
      ? buildMockAgenda(selectedSessionDuration, personalizedQuestions)
      : [{ question, answer: "" }];
    setSessionRounds(agenda);
    setCurrentRoundIndex(0);
    setSessionQuestion(agenda[0].question);
    setMockSeconds(
      (selectedSessionDuration || agenda[0].question.minutes) * 60,
    );
    setMockAnswer("");
    setReflection("");
    setSelfRating(null);
    setShowFollowUp(false);
    setMockState("live");
  };

  const finishMock = () => {
    const finishedQuestion = sessionQuestion ?? question;
    const rounds = sessionRounds.length
      ? sessionRounds
      : [{ question: finishedQuestion, answer: mockAnswer }];
    const session: MockSession = {
      id: makeId(),
      questionTitle: selectedSessionDuration
        ? `${selectedSessionDuration}-minute full session`
        : finishedQuestion.title,
      completedAt: new Date().toISOString(),
      answer: rounds.map((round) => round.answer.trim()).filter(Boolean).join("\n\n"),
      reflection: "",
      selfRating: null,
      durationMinutes: selectedSessionDuration || finishedQuestion.minutes,
      rounds: rounds.map((round) => ({
        questionTitle: round.question.title,
        answer: round.answer.trim(),
      })),
    };
    updateProgress((current) => ({
      ...current,
      mockSessions: [session, ...current.mockSessions],
    }));
    setMockState("review");
  };

  const saveReflection = () => {
    const currentSession = progress.mockSessions[0];
    if (currentSession) {
      updateProgress((current) => ({
        ...current,
        mockSessions: current.mockSessions.map((session) =>
          session.id === currentSession.id
            ? { ...session, reflection: reflection.trim(), selfRating }
            : session,
        ),
      }));
    }
    setMockState("ready");
    setSessionQuestion(null);
    setSessionRounds([]);
    setCurrentRoundIndex(0);
    setSelectedSessionDuration(0);
    setMockFocusTopicOverride(null);
    setNotice("Your reflection is saved in this browser.");
  };

  const clearProgress = () => {
    if (!window.confirm("Clear saved drafts, progress, mock reflections, preparation preferences, and interview context from this browser?")) {
      return;
    }
    setProgress(emptyProgress);
    setMockState("ready");
    setSessionQuestion(null);
    setMockFocusTopicOverride(null);
    setSelectedQuestionId("focus-round");
    setMockAnswer("");
    setSessionRounds([]);
    setCurrentRoundIndex(0);
    setSelectedSessionDuration(0);
    setReflection("");
    setSelfRating(null);
    setShowFollowUp(false);
    try {
      localStorage.removeItem(storageKey);
      setStorageNotice("");
      setNotice("Your local preparation data and preferences were cleared.");
    } catch {
      setStorageNotice(
        "Browser storage could not be cleared. Check browser permissions and try again.",
      );
      setNotice("This page was reset, but saved browser data may remain.");
    }
  };

  return (
    <div className="app-shell">
      <aside className="sidebar" aria-label="InterviewAI navigation">
        <button
          className="brand"
          type="button"
          onClick={() => navigate("dashboard")}
          aria-label="InterviewAI Co-Pilot overview"
        >
          <span className="brand-mark" aria-hidden="true">
            <span />
            <span />
          </span>
          <span className="brand-copy">
            <strong>interview<span>.ai</span></strong>
            <small>CO-PILOT</small>
          </span>
        </button>

        <div className="sidebar-label">YOUR WORKSPACE</div>
        <nav className="primary-nav">
          {navItems.map((item) => (
            <button
              className={`nav-link ${activeView === item.id ? "is-active" : ""}`}
              key={item.id}
              type="button"
              onClick={() => {
                navigate(item.id);
              }}
              aria-current={activeView === item.id ? "page" : undefined}
            >
              <span className="nav-glyph" aria-hidden="true">{item.icon}</span>
              <span>{item.label}</span>
              {item.id === "practice" && (
                <span className="nav-count">{progress.solvedChallengeIds.length}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-spacer" />
        <div className="sidebar-note">
          <span className="local-indicator" />
          <div>
            <strong>Private by default</strong>
            <span>Progress stays in this browser</span>
          </div>
        </div>
        <button
          className={`profile-shortcut ${activeView === "profile" ? "is-active" : ""}`}
          type="button"
          onClick={() => navigate("profile")}
          aria-current={activeView === "profile" ? "page" : undefined}
        >
          <span className="profile-avatar">{account?.full_name.trim().charAt(0).toUpperCase() || "Y"}</span>
          <span><strong>{account?.full_name ?? "Your workspace"}</strong><small>{account ? `@${account.login_id}` : "Guest mode"}</small></span>
          <span className="shortcut-arrow" aria-hidden="true">↗</span>
        </button>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <div className="breadcrumb">
            <span>INTERVIEW.AI</span><span aria-hidden="true">/</span>
            <strong>{navItems.find((item) => item.id === activeView)?.label ?? "Profile"}</strong>
          </div>
          <div className="topbar-right">
            <span className="privacy-chip"><span /> Your data stays yours</span>
            <button className="topbar-avatar" type="button" onClick={() => navigate("profile")} aria-label="Open profile and account settings">{account?.full_name.trim().charAt(0).toUpperCase() || "Y"}</button>
          </div>
        </header>

        <main className="main-content">
          {notice && (
            <div className="notice" role="status">
              <span aria-hidden="true">✓</span>{notice}
              <button type="button" aria-label="Dismiss message" onClick={() => setNotice("")}>×</button>
            </div>
          )}
          {storageNotice && (
            <div className="storage-warning" role="status">
              <span aria-hidden="true">!</span>{storageNotice}
            </div>
          )}

          {activeView === "dashboard" && (
            <Dashboard
              progress={progress}
              completedCheckpoints={completedCheckpoints}
              percentToGoal={percentToGoal}
              onNavigate={navigate}
              onOpenChallenge={openChallenge}
            />
          )}
          {activeView === "practice" && (
            <PracticeView
              progress={progress}
              challenge={challenge}
              visibleChallenges={visibleChallenges}
              query={query}
              difficulty={difficulty}
              sourceFilter={sourceFilter}
              topicFilter={topicFilter}
              topicOptions={topicOptions}
              catalogLoading={catalogState !== "loaded"}
              catalogSource={catalogSource}
              catalogMessage={catalogMessage}
              codeforcesCount={codeforcesChallenges.length}
              selectedLanguage={selectedLanguage}
              code={currentCode}
              copyMessage={copyMessage}
              hintOpen={hintOpen}
              solutionOpen={solutionOpen}
              testResults={testResults}
              runError={runError}
              running={running}
              onQueryChange={setQuery}
              onDifficultyChange={setDifficulty}
              onSourceChange={setSourceFilter}
              onTopicChange={setTopicFilter}
              onLanguageChange={(preferredLanguage) =>
                {
                  setTestResults(null);
                  setCopyMessage("");
                  updateProgress((current) => ({ ...current, preferredLanguage }));
                }
              }
              onSelectChallenge={(item) => {
                setSelectedChallengeId(item.id);
                setTestResults(null);
                setRunError("");
                setCopyMessage("");
                setHintOpen(false);
                setSolutionOpen(false);
              }}
              onCodeChange={(value) =>
                updateProgress((current) => ({
                  ...current,
                  drafts: { ...current.drafts, [selectedDraftKey]: value },
                }))
              }
              onCopy={copyCurrentCode}
              onRun={runChallenge}
              onToggleHint={() => setHintOpen((open) => !open)}
              onToggleSolution={() => setSolutionOpen((open) => !open)}
              onComplete={markChallengeComplete}
            />
          )}
          {activeView === "roadmap" && (
            <RoadmapView
              progress={progress}
              profile={progress.preparationProfile}
              roadmapItems={personalizedRoadmap}
              resources={resourceItems}
              resourceSource={resourceSource}
              resourceLoading={resourceLoading}
              resourceMessage={resourceMessage}
              onToggleTopic={(id) =>
                updateProgress((current) => ({
                  ...current,
                  completedRoadmapIds: current.completedRoadmapIds.includes(id)
                    ? current.completedRoadmapIds.filter((item) => item !== id)
                    : [...current.completedRoadmapIds, id],
                }))
              }
              onPracticeStep={openRoadmapStep}
            />
          )}
          {activeView === "mock" && (
            <MockView
              sessions={progress.mockSessions}
              question={mockState === "ready" ? question : sessionQuestion ?? question}
              questions={personalizedQuestions}
              selectedQuestionId={selectedQuestionId}
              preparationContext={progress.mockPreparationContext}
              selectedSessionDuration={selectedSessionDuration}
              roundCount={sessionRounds.length}
              currentRoundIndex={currentRoundIndex}
              currentRounds={sessionRounds}
              state={mockState}
              secondsLeft={mockSeconds}
              answer={mockAnswer}
              showFollowUp={showFollowUp}
              reflection={reflection}
              selfRating={selfRating}
              onSelectQuestion={(id) => {
                setSelectedQuestionId(id);
                setMockState("ready");
              }}
              onContextChange={updateMockContext}
              onSelectSessionDuration={setSelectedSessionDuration}
              onStart={startMock}
              onAnswerChange={(value) => {
                setMockAnswer(value);
                setSessionRounds((current) =>
                  current.map((round, index) =>
                    index === currentRoundIndex ? { ...round, answer: value } : round,
                  ),
                );
              }}
              onToggleFollowUp={() => setShowFollowUp((open) => !open)}
              onFinish={finishMock}
              onNextRound={saveRoundAndContinue}
              onReflectionChange={setReflection}
              onRatingChange={setSelfRating}
              onSaveReflection={saveReflection}
            />
          )}
          {activeView === "progress" && (
            <ProgressView
              progress={progress}
              problems={allChallenges}
              completedCheckpoints={completedCheckpoints}
              onPractice={openChallenge}
              onNavigate={navigate}
            />
          )}
          {activeView === "profile" && (
            <ProfileView
              progress={progress}
              account={account}
              accountLoading={accountLoading}
              authBusy={authBusy}
              authFeedback={authFeedback}
              onAccountSubmit={submitAccount}
              onSignOut={signOut}
              preparationProfile={progress.preparationProfile}
              onProfileChange={(preparationProfile) =>
                updateProgress((current) => ({ ...current, preparationProfile }))
              }
              onGoalChange={(goal) =>
                updateProgress((current) => ({ ...current, checkpointGoal: goal }))
              }
              onClear={clearProgress}
            />
          )}
        </main>
      </div>
    </div>
  );
}

function PageHeading({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: { label: string; onClick: () => void };
}) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action && (
        <button className="button button-primary heading-action" type="button" onClick={action.onClick}>
          {action.label}<span aria-hidden="true">↗</span>
        </button>
      )}
    </div>
  );
}

function Dashboard({
  progress,
  completedCheckpoints,
  percentToGoal,
  onNavigate,
  onOpenChallenge,
}: {
  progress: StoredProgress;
  completedCheckpoints: number;
  percentToGoal: number;
  onNavigate: (view: View) => void;
  onOpenChallenge: (id: string) => void;
}) {
  const nextChallenge =
    challenges.find((item) => !progress.solvedChallengeIds.includes(item.id)) ??
    challenges[0];

  return (
    <>
      <PageHeading
        title="Make the next hour count."
        description="A clear path from the problem you solve to the story you tell."
        action={{ label: "Start a practice session", onClick: () => onOpenChallenge(nextChallenge.id) }}
      />

      <section className="dashboard-focus" aria-label="Suggested preparation session">
        <div className="focus-copy">
          <div className="focus-label"><span className="focus-dot" /> A SUGGESTED SESSION · 45 MIN</div>
          <h2>One session.<br /><span>Three kinds of practice.</span></h2>
          <p>Build a solution, name the pattern, then practise explaining your approach out loud.</p>
          <button className="button button-light" type="button" onClick={() => onOpenChallenge(nextChallenge.id)}>
            Begin with {nextChallenge.title}<span aria-hidden="true">→</span>
          </button>
          <span className="focus-footnote">Suggested sequence · adjust it to your day</span>
        </div>
        <div className="session-sequence" aria-label="Suggested 45-minute sequence">
          <div className="sequence-line" aria-hidden="true" />
          <div className="sequence-step">
            <span className="sequence-number">01</span>
            <div><strong>Solve</strong><span>20 min · {nextChallenge.topic}</span></div>
            <span className="sequence-state">START HERE</span>
          </div>
          <div className="sequence-step">
            <span className="sequence-number">02</span>
            <div><strong>Connect</strong><span>10 min · review the pattern</span></div>
            <span className="sequence-state">ROADMAP</span>
          </div>
          <div className="sequence-step">
            <span className="sequence-number">03</span>
            <div><strong>Rehearse</strong><span>15 min · explain your reasoning</span></div>
            <span className="sequence-state">MOCK ROOM</span>
          </div>
        </div>
        <div className="focus-stamp" aria-hidden="true">45<span>MIN</span></div>
      </section>

      <section className="stat-strip" aria-label="Your saved progress">
        <div className="stat-intro"><span>YOUR WORK SO FAR</span><strong>Only what you do counts.</strong></div>
        <Stat label="Problems solved" value={progress.solvedChallengeIds.length} detail="in this browser" />
        <Stat label="Topics explored" value={progress.completedRoadmapIds.length} detail={`of ${roadmap.length} roadmap steps`} />
        <Stat label="Mock sessions" value={progress.mockSessions.length} detail="self-reviewed" />
      </section>

      <div className="dashboard-lower">
        <section className="next-steps">
          <div className="section-heading">
            <div><span className="section-kicker">PICK UP THE THREAD</span><h2>Choose your next move</h2></div>
            <button className="text-button" type="button" onClick={() => onNavigate("progress")}>View progress <span aria-hidden="true">→</span></button>
          </div>
          <button className="next-step-row" type="button" onClick={() => onOpenChallenge(nextChallenge.id)}>
            <span className="step-type step-code" aria-hidden="true">⌘</span>
            <span className="step-main"><strong>{nextChallenge.title}</strong><small>{nextChallenge.topic} · {nextChallenge.minutes} min</small></span>
            <DifficultyPill difficulty={nextChallenge.difficulty} />
            <span className="row-arrow" aria-hidden="true">↗</span>
          </button>
          <button className="next-step-row" type="button" onClick={() => onNavigate("roadmap")}>
            <span className="step-type step-map" aria-hidden="true">↗</span>
            <span className="step-main"><strong>Follow a learning path</strong><small>{roadmap.length} focused steps · no account needed</small></span>
            <span className="row-meta">{progress.completedRoadmapIds.length}/{roadmap.length} DONE</span>
            <span className="row-arrow" aria-hidden="true">↗</span>
          </button>
          <button className="next-step-row" type="button" onClick={() => onNavigate("mock")}>
            <span className="step-type step-mock" aria-hidden="true">◉</span>
            <span className="step-main"><strong>Say it out loud</strong><small>Short, structured mock interview</small></span>
            <span className="row-meta">8 MIN</span>
            <span className="row-arrow" aria-hidden="true">↗</span>
          </button>
        </section>

        <aside className="goal-panel">
          <div className="goal-topline"><span>YOUR PREP TARGET</span><span>{completedCheckpoints}/{progress.checkpointGoal}</span></div>
          <h2>Small steps add up.</h2>
          <p>Choose a few checkpoints and make them yours. There is no readiness score or deadline.</p>
          <div className="goal-progress" role="progressbar" aria-label="Preparation checkpoints completed" aria-valuenow={Math.min(completedCheckpoints, progress.checkpointGoal)} aria-valuemin={0} aria-valuemax={progress.checkpointGoal}>
            <span style={{ transform: `scaleX(${percentToGoal / 100})` }} />
          </div>
          <div className="goal-foot"><span>{Math.min(completedCheckpoints, progress.checkpointGoal)} complete</span><button type="button" onClick={() => onNavigate("profile")}>Adjust target</button></div>
          <div className="goal-note"><span aria-hidden="true">✦</span> Suggested plans are starting points, not predictions.</div>
        </aside>
      </div>

      <footer className="page-footer"><span>Built for thoughtful practice.</span><span>Curated content · progress saved locally</span></footer>
    </>
  );
}

function Stat({ label, value, detail }: { label: string; value: number; detail: string }) {
  return <div className="stat-item"><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>;
}

function DifficultyPill({ difficulty }: { difficulty: Difficulty }) {
  return <span className={`difficulty-pill difficulty-${difficulty.toLowerCase()}`}>{difficulty}</span>;
}

function PracticeView({
  progress,
  challenge,
  visibleChallenges,
  query,
  difficulty,
  sourceFilter,
  topicFilter,
  topicOptions,
  catalogLoading,
  catalogSource,
  catalogMessage,
  codeforcesCount,
  selectedLanguage,
  code,
  copyMessage,
  hintOpen,
  solutionOpen,
  testResults,
  runError,
  running,
  onQueryChange,
  onDifficultyChange,
  onSourceChange,
  onTopicChange,
  onLanguageChange,
  onSelectChallenge,
  onCodeChange,
  onCopy,
  onRun,
  onToggleHint,
  onToggleSolution,
  onComplete,
}: {
  progress: StoredProgress;
  challenge: Challenge;
  visibleChallenges: Challenge[];
  query: string;
  difficulty: "All" | Difficulty;
  sourceFilter: "All" | "Curated" | "Codeforces";
  topicFilter: string;
  topicOptions: string[];
  catalogLoading: boolean;
  catalogSource: CatalogSource;
  catalogMessage: string;
  codeforcesCount: number;
  selectedLanguage: CodingLanguage;
  code: string;
  copyMessage: string;
  hintOpen: boolean;
  solutionOpen: boolean;
  testResults: TestResult[] | null;
  runError: string;
  running: boolean;
  onQueryChange: (value: string) => void;
  onDifficultyChange: (value: "All" | Difficulty) => void;
  onSourceChange: (value: "All" | "Curated" | "Codeforces") => void;
  onTopicChange: (value: string) => void;
  onLanguageChange: (value: CodingLanguage) => void;
  onSelectChallenge: (challenge: Challenge) => void;
  onCodeChange: (value: string) => void;
  onCopy: () => void;
  onRun: () => void;
  onToggleHint: () => void;
  onToggleSolution: () => void;
  onComplete: () => void;
}) {
  const passedCount = testResults?.filter((result) => result.passed).length ?? 0;
  const allPassed = Boolean(testResults?.length && passedCount === testResults.length);
  const canRun = selectedLanguage === "javascript" && challenge.source !== "codeforces";
  const languageLabel =
    codingLanguages.find((language) => language.id === selectedLanguage)?.label ?? "JavaScript";
  const sourceLabel =
    catalogLoading
      ? "Loading Codeforces catalog…"
      : codeforcesCount
        ? `100 Codeforces problems · ${catalogSource === "cached" ? "saved offline" : "public metadata"}`
        : "Curated starter problems · Codeforces catalog unavailable";

  return (
    <>
      <PageHeading title="Practice, with a point." description="Four curated challenges run JavaScript tests locally. Explore 100 more Codeforces problems through official statement links; no submitted code leaves this browser." />
      <div className="practice-toolbar">
        <label className="search-field">
          <span aria-hidden="true">⌕</span>
          <input type="search" value={query} onChange={(event) => onQueryChange(event.target.value)} placeholder="Find a problem or topic" aria-label="Search coding problems" />
          {query && <button type="button" onClick={() => onQueryChange("")} aria-label="Clear search">×</button>}
        </label>
        <div className="filter-group" aria-label="Filter by difficulty">
          {(["All", "Easy", "Medium", "Hard"] as const).map((level) => (
            <button className={difficulty === level ? "filter-chip selected" : "filter-chip"} type="button" key={level} aria-pressed={difficulty === level} onClick={() => onDifficultyChange(level)}>{level}</button>
          ))}
        </div>
        <label className="practice-select">
          <span className="visually-hidden">Filter by topic</span>
          <select value={topicFilter} onChange={(event) => onTopicChange(event.currentTarget.value)}>
            {topicOptions.map((topic) => <option value={topic} key={topic}>{topic}</option>)}
          </select>
        </label>
        <div className="filter-group" aria-label="Filter by source">
          {(["All", "Curated", "Codeforces"] as const).map((source) => (
            <button className={sourceFilter === source ? "filter-chip selected" : "filter-chip"} type="button" key={source} aria-pressed={sourceFilter === source} onClick={() => onSourceChange(source)}>{source}</button>
          ))}
        </div>
      </div>

      <div className="practice-layout">
        <aside className="problem-list" aria-label="Problem library">
          <div className="problem-list-heading"><span>{sourceLabel}</span><strong>{visibleChallenges.length} shown</strong></div>
          {catalogMessage && <p className="catalog-status" role="status">{catalogMessage}</p>}
          {visibleChallenges.length === 0 ? (
            <div className="empty-state"><strong>No problems match.</strong><span>Try another topic or difficulty.</span></div>
          ) : visibleChallenges.map((item) => (
            <button className={`problem-row ${item.id === challenge.id ? "selected" : ""}`} type="button" key={item.id} onClick={() => onSelectChallenge(item)} aria-current={item.id === challenge.id ? "true" : undefined}>
              <span className="problem-row-top"><strong>{item.title}</strong>{progress.solvedChallengeIds.includes(item.id) && <span className="solved-mark" aria-label="Solved">✓</span>}</span>
              <span className="problem-row-bottom"><span>{item.topic}</span><DifficultyPill difficulty={item.difficulty} /></span>
              {item.source === "codeforces" && <span className="problem-source">Codeforces{item.rating ? ` · ${item.rating}` : ""}</span>}
            </button>
          ))}
          <div className="problem-list-note"><span aria-hidden="true">⌘</span><span>Codeforces contributes metadata only; official statements stay on Codeforces. Your drafts remain local.</span></div>
        </aside>

        <section className="challenge-panel" aria-label={`${challenge.title} coding challenge`}>
          <div className="challenge-head">
            <div>
              <div className="challenge-meta"><DifficultyPill difficulty={challenge.difficulty} /><span>{challenge.topic}</span><span>·</span><span>{challenge.minutes} min</span></div>
              <h2>{challenge.title}</h2>
              <p>{challenge.description}</p>
            </div>
            {progress.solvedChallengeIds.includes(challenge.id) && <span className="completed-label">✓ SOLVED</span>}
          </div>
          <div className="challenge-body">
            <p className="problem-prompt">{challenge.prompt}</p>
            {challenge.officialUrl && <a className="official-problem-link" href={challenge.officialUrl} target="_blank" rel="noreferrer">Open the official Codeforces statement <span aria-hidden="true">↗</span></a>}
            {challenge.examples.length > 0 && <div className="example-grid">
              {challenge.examples.map((example) => <div className="example" key={example.input}><span>Example</span><code>{example.input}</code><code className="example-output">→ {example.output}</code></div>)}
            </div>}
            {challenge.constraints.length > 0 && <details className="constraints"><summary>Constraints</summary><ul>{challenge.constraints.map((item) => <li key={item}>{item}</li>)}</ul></details>}
          </div>

          <div className="editor-heading">
            <div><span className="editor-live-dot" /><strong>Solution</strong><label className="language-picker"><span className="visually-hidden">Choose solution language</span><select value={selectedLanguage} onChange={(event) => onLanguageChange(event.currentTarget.value as CodingLanguage)}>{codingLanguages.map((language) => <option key={language.id} value={language.id}>{language.label}</option>)}</select></label></div>
            <span className="editor-local">{canRun ? "RUNS LOCALLY · NO API" : "EDIT & COPY · NOT RUN HERE"}</span>
          </div>
          <label className="visually-hidden" htmlFor="code-editor">{languageLabel} solution editor</label>
          <textarea
            id="code-editor"
            className="code-editor"
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            value={code}
            onChange={(event) => onCodeChange(event.target.value)}
          />
          <div className="editor-actions">
            <button className="button button-primary run-button" type="button" onClick={onRun} disabled={running || !canRun}>
              {running ? <><span className="button-spinner" /> Running tests…</> : canRun ? <>Run tests <span aria-hidden="true">▶</span></> : "Run unavailable"}
            </button>
            <button className="button button-quiet" type="button" onClick={onCopy}>Copy draft</button>
            {challenge.source !== "codeforces" && <button className="button button-quiet" type="button" onClick={onToggleHint} aria-expanded={hintOpen}>{hintOpen ? "Hide hint" : "Show a hint"}</button>}
            {challenge.source !== "codeforces" && <button className="button button-quiet" type="button" onClick={onToggleSolution} aria-expanded={solutionOpen}>{solutionOpen ? "Hide solution" : "View solution"}</button>}
          </div>
          {copyMessage && <p className="copy-status" role="status">{copyMessage}</p>}
          {!canRun && <p className="runner-limit" role="note">{challenge.source === "codeforces" ? "This entry links to the official statement and shows metadata only. The draft stays here; this preview does not run or upload it." : "This preview runs JavaScript tests only. Other languages can be edited and copied locally."}</p>}
          {hintOpen && challenge.hints.length > 0 && <div className="learning-callout"><strong>A nudge</strong><p>{challenge.hints[0]}</p><p>{challenge.hints[1]}</p></div>}
          {solutionOpen && <div className="solution-panel"><div><strong>One possible approach</strong><span>Try it, then explain the trade-offs.</span></div><pre>{challenge.solution}</pre></div>}

          {(testResults || runError) && (
            <section className={`test-output ${runError || !allPassed ? "has-failure" : "has-success"}`} aria-live="polite">
              <div className="test-output-heading"><strong>{runError ? "Run stopped" : allPassed ? "All tests passed" : "Some tests need another look"}</strong>{testResults && <span>{passedCount}/{testResults.length} passed</span>}</div>
              {runError && <p className="test-error">{runError}</p>}
              {testResults?.map((result, index) => (
                <div className="test-result" key={`${challenge.id}-test-${index}`}>
                  <span className={result.passed ? "test-status passed" : "test-status failed"}>{result.passed ? "✓" : "!"}</span>
                  <span>Test {index + 1}</span>
                  {result.error ? <code>{result.error}</code> : <span className="test-values"><code>expected {formatValue(result.expected)}</code><code>got {formatValue(result.actual)}</code></span>}
                </div>
              ))}
              {allPassed && (
                <button className="button button-success" type="button" onClick={onComplete}>
                  {progress.solvedChallengeIds.includes(challenge.id) ? "Solved · keep going" : "Mark problem solved"}<span aria-hidden="true">✓</span>
                </button>
              )}
            </section>
          )}
          {challenge.source === "codeforces" && !progress.solvedChallengeIds.includes(challenge.id) && (
            <button className="button button-success external-practice-complete" type="button" onClick={onComplete}>Mark as practiced <span aria-hidden="true">✓</span></button>
          )}
        </section>
      </div>
    </>
  );
}

function formatValue(value: unknown): string {
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function RoadmapView({
  progress,
  profile,
  roadmapItems,
  resources,
  resourceSource,
  resourceLoading,
  resourceMessage,
  onToggleTopic,
  onPracticeStep,
}: {
  progress: StoredProgress;
  profile: PreparationProfile;
  roadmapItems: PersonalizedRoadmapStep[];
  resources: LearningResource[];
  resourceSource: "community" | "curated";
  resourceLoading: boolean;
  resourceMessage: string;
  onToggleTopic: (id: string) => void;
  onPracticeStep: (step: RoadmapStep) => void;
}) {
  const percent = Math.round((progress.completedRoadmapIds.length / roadmap.length) * 100);
  const recommendation = roadmapItems.find((item) => item.recommended);
  const weeklyHours = profile.weeklyMinutes / 60;
  const weeklyBlocks = Math.floor(profile.weeklyMinutes / 30);
  return (
    <>
      <PageHeading title="A roadmap you can actually use." description="Your profile and practice history shape this order. Each step explains why it appears here; your preferences stay on this device." />
      <section className="roadmap-overview">
        <div>
          <span>NEXT RECOMMENDATION</span>
          <h2>{recommendation?.step.title ?? "Every topic explored."}</h2>
          <p>{recommendation?.reason ?? "Revisit a topic or adjust your focus from your profile."}</p>
          <small className="roadmap-plan-note">
            {profile.targetRole} · {weeklyHours} {weeklyHours === 1 ? "hour" : "hours"}/week
            {" "}({weeklyBlocks} × 30-minute practice blocks)
          </small>
        </div>
        <div className="roadmap-progress"><strong>{progress.completedRoadmapIds.length}<small> / {roadmap.length}</small></strong><span>topics explored</span><div className="goal-progress"><span style={{ transform: `scaleX(${percent / 100})` }} /></div></div>
      </section>
      <div className="roadmap-resource-note">
        <span className="resource-icon" aria-hidden="true">↗</span>
        <p>Community reading is optional. This page never sends your profile or practice work to the reading source.</p>
        <span className={`source-badge ${resourceSource}`}>{resourceLoading ? "UPDATING LIST" : resourceSource === "community" ? "DEV.TO · PUBLIC FEED" : "CURATED FALLBACK"}</span>
      </div>
      {resourceMessage && <div className="inline-warning" role="status"><span>!</span>{resourceMessage}</div>}
      <div className="roadmap-layout">
        <section className="roadmap-list" aria-label="Study roadmap">
          {roadmapItems.map(({ step, recommended: isRecommended, reason }, index) => {
            const complete = progress.completedRoadmapIds.includes(step.id);
            return (
              <article className={`roadmap-step ${complete ? "complete" : ""} ${isRecommended ? "recommended" : ""}`} key={step.id}>
                <div className="roadmap-marker"><span>{complete ? "✓" : String(index + 1).padStart(2, "0")}</span></div>
                <div className="roadmap-step-content">
                  <div className="roadmap-step-meta"><span>{step.duration}</span><span>·</span><span>{step.topics.length} topics</span>{isRecommended && <span className="recommendation-badge">NEXT FIT</span>}</div>
                  <h3>{step.title}</h3><p>{step.subtitle}</p>
                  <p className="roadmap-step-reason">{reason}</p>
                  <div className="topic-tags">{step.topics.map((topic) => <span key={topic}>{topic}</span>)}</div>
                  <div className="roadmap-actions">
                    <button className="button button-small button-primary" type="button" onClick={() => onPracticeStep(step)} aria-label={`${step.mockTopic ? "Rehearse" : "Practice"} ${step.title}`}>{step.mockTopic ? "Rehearse this" : "Practice this"} <span aria-hidden="true">→</span></button>
                    <button className="button button-small button-quiet" type="button" onClick={() => onToggleTopic(step.id)} aria-pressed={complete}>{complete ? "Mark unfinished" : "Mark explored"}</button>
                    <a href={step.resource} target="_blank" rel="noreferrer">{step.resourceLabel}<span aria-hidden="true"> ↗</span></a>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
        <aside className="resource-panel">
          <div className="section-heading"><div><span className="section-kicker">OPEN WEB, NO KEY</span><h2>Worth a read</h2></div></div>
          <p className="resource-intro">{resourceSource === "community" ? "Recent public articles from the DEV community." : "A few reliable starting points from the open web."}</p>
          {resourceLoading && <div className="resource-loading" role="status"><span />Checking the community list…</div>}
          <div className="resource-list">
            {resources.map((resource) => (
              <a className="resource-item" href={resource.url} key={resource.url} target="_blank" rel="noreferrer">
                <span className="resource-item-tag">{resource.tag} · {resource.readingTime}</span>
                <strong>{resource.title}</strong><span>{resource.description}</span>
                <span className="resource-link">Open resource <span aria-hidden="true">↗</span></span>
              </a>
            ))}
          </div>
          <p className="resource-footnote">The public feed is rate-limited and may be unavailable; curated links remain available offline.</p>
        </aside>
      </div>
    </>
  );
}

function MockView({
  sessions,
  question,
  questions,
  selectedQuestionId,
  preparationContext,
  selectedSessionDuration,
  roundCount,
  currentRoundIndex,
  currentRounds,
  state,
  secondsLeft,
  answer,
  showFollowUp,
  reflection,
  selfRating,
  onSelectQuestion,
  onContextChange,
  onSelectSessionDuration,
  onStart,
  onAnswerChange,
  onToggleFollowUp,
  onFinish,
  onNextRound,
  onReflectionChange,
  onRatingChange,
  onSaveReflection,
}: {
  sessions: MockSession[];
  question: PersonalizedMockQuestion;
  questions: PersonalizedMockQuestion[];
  selectedQuestionId: string;
  preparationContext: MockPreparationContext;
  selectedSessionDuration: 0 | 45 | 60 | 90;
  roundCount: number;
  currentRoundIndex: number;
  currentRounds: MockRoundDraft[];
  state: MockState;
  secondsLeft: number;
  answer: string;
  showFollowUp: boolean;
  reflection: string;
  selfRating: number | null;
  onSelectQuestion: (id: string) => void;
  onContextChange: (context: MockPreparationContext) => void;
  onSelectSessionDuration: (duration: 0 | 45 | 60 | 90) => void;
  onStart: () => void;
  onAnswerChange: (value: string) => void;
  onToggleFollowUp: () => void;
  onFinish: () => void;
  onNextRound: () => void;
  onReflectionChange: (value: string) => void;
  onRatingChange: (value: number) => void;
  onSaveReflection: () => void;
}) {
  const [fileMessage, setFileMessage] = useState("");
  const minutes = Math.floor(secondsLeft / 60).toString().padStart(2, "0");
  const seconds = (secondsLeft % 60).toString().padStart(2, "0");
  const completed = state === "review";
  const projectLinkCount = preparationContext.projectLinks
    .split(/\r?\n/)
    .filter((link) => link.trim()).length;
  const importResumeText = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    if (!/\.(txt|md)$/i.test(file.name)) {
      setFileMessage("Choose a .txt or .md file. Other formats are not parsed or uploaded.");
      return;
    }
    if (file.size > 20000) {
      setFileMessage("Text files must be 20 KB or smaller.");
      return;
    }
    try {
      const text = await file.text();
      if (text.length > 12000) {
        setFileMessage("This file is longer than the 12,000-character local context limit.");
        return;
      }
      onContextChange({ ...preparationContext, resumeContext: text });
      setFileMessage("Resume text imported locally.");
    } catch {
      setFileMessage("This text file could not be read.");
    }
  };
  const contextField = (
    field: keyof MockPreparationContext,
    value: string,
  ) => {
    const boundedValue =
      field === "projectLinks"
        ? value.split(/\r?\n/).slice(0, 5).join("\n").slice(0, 2400)
        : value;
    onContextChange({ ...preparationContext, [field]: boundedValue });
  };
  return (
    <>
      <PageHeading title="Practice the conversation." description="Self-guided prompts use your local role, experience, and optional preparation notes. No recording, AI-generated coaching, company-insider claims, or scorecard." />
      {state === "ready" && (
        <div className="mock-ready-layout">
          <section className="mock-setup">
            <div className="mock-section-title"><span>CHOOSE A ROUND</span><h2>What would you like to rehearse?</h2></div>
            <div className="mock-question-list">
              {questions.map((item) => <button className={`mock-question-option ${selectedQuestionId === item.id ? "selected" : ""}`} key={item.id} type="button" onClick={() => onSelectQuestion(item.id)} aria-pressed={selectedQuestionId === item.id}><span className="question-check">{selectedQuestionId === item.id ? "✓" : "○"}</span><span><strong>{item.type}</strong><small>{item.title}</small><small className="question-reason">{item.reason}</small></span><span className="question-duration">~{item.minutes} MIN</span></button>)}
            </div>
            <section className="mock-context-form" aria-labelledby="mock-context-heading">
              <div><span className="section-kicker">OPTIONAL · STORED ON THIS DEVICE</span><h3 id="mock-context-heading">Add preparation context</h3><p>Local templates use these notes to suggest relevant angles. Nothing is uploaded or checked against company interview data.</p></div>
              <label className="profile-field"><span>Company you are preparing for</span><input type="text" maxLength={120} value={preparationContext.company} onChange={(event) => contextField("company", event.currentTarget.value)} placeholder="Optional company name" /></label>
              <label className="profile-field"><span>Resume context <small>· up to 12,000 characters</small></span><textarea maxLength={12000} rows={4} value={preparationContext.resumeContext} onChange={(event) => contextField("resumeContext", event.currentTarget.value)} placeholder="Paste selected experience or project notes; avoid details you do not want stored here." /></label>
              <label className="context-file-field"><span>Import plain text</span><input type="file" accept=".txt,.md,text/plain,text/markdown" onChange={importResumeText} /><small>Only .txt/.md, up to 20 KB; read locally in your browser.</small></label>
              {fileMessage && <p className="copy-status" role="status">{fileMessage}</p>}
              <label className="profile-field"><span>Project links <small>· up to 5 lines</small></span><textarea maxLength={2400} rows={3} value={preparationContext.projectLinks} onChange={(event) => contextField("projectLinks", event.currentTarget.value)} placeholder="One URL per line. Links are notes only; the app does not open or fetch them." /></label>
              <p className="context-count">{projectLinkCount}/5 project links counted · URLs stay local and are never added to outbound requests.</p>
              <label className="profile-field"><span>Job description <small>· up to 12,000 characters</small></span><textarea maxLength={12000} rows={5} value={preparationContext.jobDescription} onChange={(event) => contextField("jobDescription", event.currentTarget.value)} placeholder="Paste the role description. Local keyword rules may suggest relevant themes." /></label>
            </section>
            <fieldset className="session-duration-picker">
              <legend>Session length</legend>
              {([
                { duration: 0, label: "Quick rehearsal", detail: `One round · about ${question.minutes} min` },
                { duration: 45, label: "45 minutes", detail: "3 rounds · 15 min each" },
                { duration: 60, label: "60 minutes", detail: "4 rounds · 15 min each" },
                { duration: 90, label: "90 minutes", detail: "6 rounds · 15 min each" },
              ] as const).map(({ duration, label, detail }) => (
                <button className={selectedSessionDuration === duration ? "duration-option selected" : "duration-option"} type="button" key={duration} onClick={() => onSelectSessionDuration(duration)} aria-pressed={selectedSessionDuration === duration}>
                  <strong>{label}</strong><small>{detail}</small>
                </button>
              ))}
            </fieldset>
            <div className="mock-privacy"><span aria-hidden="true">⌁</span><p>Your answer stays in this browser. You decide what to save after the session.</p></div>
          </section>
          <section className="mock-preview">
            <div className="mock-preview-top"><span>{selectedSessionDuration ? "FULL PRACTICE AGENDA" : question.type}</span><span>{selectedSessionDuration ? `${selectedSessionDuration} minutes` : `About ${question.minutes} minutes`}</span></div>
            <div className="quote-mark" aria-hidden="true">“</div>
            {selectedSessionDuration ? (
              <div className="agenda-preview">
                {buildMockAgenda(selectedSessionDuration, questions).map((round, index) => <div key={`${round.question.id}-${index}`}><span>ROUND {index + 1} · 15 MIN</span><strong>{round.question.title}</strong></div>)}
              </div>
            ) : <><h2>{question.prompt}</h2><p>{question.reason} Start with the context, make your reasoning clear, and land on what you learned.</p></>}
            <button className="button button-primary button-wide" type="button" onClick={onStart}>{selectedSessionDuration ? `Start ${selectedSessionDuration}-minute session` : "Start this rehearsal"} <span aria-hidden="true">→</span></button>
            <span className="preview-disclaimer">Self-guided practice · not an AI interview</span>
          </section>
        </div>
      )}
      {state === "live" && (
        <section className="mock-room">
          <div className="mock-room-top"><span className="live-session"><span /> PRACTICE SESSION {roundCount > 1 && <b>· ROUND {currentRoundIndex + 1} OF {roundCount}</b>}</span><span className="timer" aria-label={`${minutes} minutes ${seconds} seconds remaining`}>{minutes}:{seconds}</span></div>
          <div className="mock-room-body">
            <section className="interviewer-prompt"><span className="question-category">{question.type.toUpperCase()}</span><h2>{question.prompt}</h2><p>Take a moment to structure your answer. You can finish early whenever you are ready.</p><button className="text-button" type="button" onClick={onToggleFollowUp} aria-expanded={showFollowUp}>{showFollowUp ? "Hide follow-up question" : "Reveal a follow-up"} <span aria-hidden="true">↓</span></button>{showFollowUp && <blockquote>{question.followUp}</blockquote>}</section>
            <label className="answer-field"><span>Your answer <small>· saved with this round when you continue</small></span><textarea value={answer} onChange={(event) => onAnswerChange(event.target.value)} placeholder="Structure your answer here. Try: context → decision → result → reflection." rows={10} /></label>
          </div>
          <div className="mock-room-footer"><span>{secondsLeft === 0 ? "Time is up. Finish whenever you are ready." : "Round answers stay in this browser and are included when you finish."}</span>{roundCount > 1 && currentRoundIndex < roundCount - 1 ? <button className="button button-primary" type="button" onClick={onNextRound}>Save round & continue <span aria-hidden="true">→</span></button> : <button className="button button-primary" type="button" onClick={onFinish}>Finish & reflect <span aria-hidden="true">→</span></button>}</div>
        </section>
      )}
      {completed && (
        <section className="reflection-panel">
          <div className="reflection-heading"><span className="reflection-check" aria-hidden="true">✓</span><div><span>SESSION COMPLETE</span><h2>What felt clear?</h2><p>Take a moment to notice one thing to keep and one to improve.</p></div></div>
          <div className="self-rating"><span>How did your explanation feel?</span><div role="group" aria-label="Rate your confidence"><span className="rating-caption">Not yet</span>{[1, 2, 3, 4, 5].map((rating) => <button className={selfRating === rating ? "rating-button selected" : "rating-button"} type="button" key={rating} onClick={() => onRatingChange(rating)} aria-pressed={selfRating === rating} aria-label={`${rating} out of 5`}>{rating}</button>)}<span className="rating-caption">Clear</span></div></div>
          <label className="reflection-field"><span>One thing I want to remember</span><textarea value={reflection} onChange={(event) => onReflectionChange(event.target.value)} placeholder="A strong example, a clearer structure, a question to revisit…" rows={4} /></label>
          {currentRounds.length > 1 ? <details className="answer-review"><summary>Review saved round answers</summary>{currentRounds.map((round, index) => <div key={`${round.question.id}-${index}`}><strong>Round {index + 1} · {round.question.title}</strong><p>{round.answer || "No answer saved."}</p></div>)}</details> : answer && <details className="answer-review"><summary>Review your answer</summary><p>{answer}</p></details>}
          <div className="reflection-footer"><span>This is your own reflection—not an automated evaluation.</span><button className="button button-primary" type="button" onClick={onSaveReflection}>Save reflection <span aria-hidden="true">✓</span></button></div>
        </section>
      )}
      <section className="session-history">
        <div className="section-heading"><div><span className="section-kicker">YOUR PRACTICE LOG</span><h2>Rehearsals saved here</h2></div><span className="history-count">{sessions.length} saved</span></div>
        {sessions.length === 0 ? <p className="history-empty">Your first rehearsal will appear here after you finish and save it.</p> : sessions.slice(0, 4).map((session) => <div className="history-row" key={session.id}><span className="history-date">{new Date(session.completedAt).toLocaleDateString()}</span><strong>{session.questionTitle}</strong><span>{session.durationMinutes ? `${session.durationMinutes} min${session.rounds?.length ? ` · ${session.rounds.length} rounds` : ""}` : "Quick round"}</span><span>{session.selfRating ? `Self-rating ${session.selfRating}/5` : "Reflection pending"}</span></div>)}
      </section>
    </>
  );
}

function ProgressView({
  progress,
  problems,
  completedCheckpoints,
  onPractice,
  onNavigate,
}: {
  progress: StoredProgress;
  problems: Challenge[];
  completedCheckpoints: number;
  onPractice: (id: string) => void;
  onNavigate: (view: View) => void;
}) {
  const activityRows = [
    { label: "Coding problems", current: progress.solvedChallengeIds.length, total: problems.length, action: () => onPractice(challenges[0].id) },
    { label: "Roadmap topics", current: progress.completedRoadmapIds.length, total: roadmap.length, action: () => onNavigate("roadmap") },
    { label: "Mock interviews", current: progress.mockSessions.length, total: null, action: () => onNavigate("mock") },
  ];
  return (
    <>
      <PageHeading title="Your progress, in context." description="A private record of the practice you choose to do—not a prediction of interview outcomes." />
      <section className="progress-summary"><div><span>CHECKPOINTS COMPLETED</span><strong>{completedCheckpoints}</strong><p>Each checkpoint is a practice step you marked complete.</p></div><div className="progress-summary-note"><span aria-hidden="true">✦</span><p>There is no composite readiness score. Use this view to decide what to work on next.</p></div></section>
      <section className="activity-section"><div className="section-heading"><div><span className="section-kicker">YOUR PRACTICE MIX</span><h2>Three ways to build confidence</h2></div></div><div className="activity-list">{activityRows.map((row) => {const percent = row.total ? Math.round((row.current / row.total) * 100) : 0; return <div className="activity-row" key={row.label}><div className="activity-row-head"><strong>{row.label}</strong><span>{row.current}{row.total ? ` / ${row.total}` : " saved"}</span></div>{row.total ? <div className="activity-track"><span style={{ transform: `scaleX(${percent / 100})` }} /></div> : <span className="activity-note">Saved sessions · no target set</span>}<button className="text-button" type="button" onClick={row.action}>Continue <span aria-hidden="true">→</span></button></div>;})}</div></section>
      <section className="history-section"><div className="section-heading"><div><span className="section-kicker">RECENT SESSIONS</span><h2>What you have worked on</h2></div></div>
        {progress.mockSessions.length === 0 && progress.solvedChallengeIds.length === 0 ? <div className="empty-state wide"><strong>Your practice history starts with one step.</strong><span>Try a challenge or rehearse a question. Your progress stays local.</span><button className="button button-primary" type="button" onClick={() => onPractice(challenges[0].id)}>Try a problem <span aria-hidden="true">→</span></button></div> : <div className="history-list">
          {progress.solvedChallengeIds.map((id) => {const item = problems.find((challenge) => challenge.id === id); return item ? <div className="history-row" key={id}><span className="history-type">PROBLEM</span><strong>{item.title}</strong><span>{item.topic}</span><span className="history-done">Solved ✓</span></div> : null;})}
          {progress.mockSessions.map((session) => <div className="history-row" key={session.id}><span className="history-type">MOCK</span><strong>{session.questionTitle}</strong><span>{new Date(session.completedAt).toLocaleDateString()}</span><span className="history-done">{session.selfRating ? `Reflection ${session.selfRating}/5` : "Review saved"}</span></div>)}
        </div>}
      </section>
    </>
  );
}

function ProfileView({
  progress,
  account,
  accountLoading,
  authBusy,
  authFeedback,
  onAccountSubmit,
  onSignOut,
  preparationProfile,
  onProfileChange,
  onGoalChange,
  onClear,
}: {
  progress: StoredProgress;
  account: AuthUser | null;
  accountLoading: boolean;
  authBusy: boolean;
  authFeedback: AuthFeedback | null;
  onAccountSubmit: (
    mode: "login" | "signup",
    loginId: string,
    password: string,
    fullName: string,
  ) => Promise<boolean>;
  onSignOut: () => void;
  preparationProfile: PreparationProfile;
  onProfileChange: (profile: PreparationProfile) => void;
  onGoalChange: (goal: number) => void;
  onClear: () => void;
}) {
  const [accountMode, setAccountMode] = useState<"login" | "signup">("login");
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");

  const submitAuthForm = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void onAccountSubmit(accountMode, loginId, password, fullName).then((signedIn) => {
      if (signedIn) {
        setPassword("");
        setFullName("");
        setAccountMode("login");
      }
    });
  };

  const toggleTopic = (field: ProfileTopicList, topic: PreparationProfile["focusTopics"][number]) => {
    const currentTopics = preparationProfile[field];
    const nextTopics = currentTopics.includes(topic)
      ? currentTopics.filter((item) => item !== topic)
      : [...currentTopics, topic];
    onProfileChange({ ...preparationProfile, [field]: nextTopics });
  };

  const renderTopicGroup = (
    field: ProfileTopicList,
    title: string,
    description: string,
  ) => (
    <div className="topic-preference-group">
      <h3>{title}</h3>
      <p>{description}</p>
      <div className="profile-topic-options" role="group" aria-label={title}>
        {preparationTopicOptions.map((topic) => {
          const selected = preparationProfile[field].includes(topic);
          return (
            <button
              className={`profile-topic-option ${selected ? "selected" : ""}`}
              key={topic}
              type="button"
              onClick={() => toggleTopic(field, topic)}
              aria-pressed={selected}
            >
              {topic}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <>
      <PageHeading title="Your space, your pace." description="Optional preferences can shape your study order and mock rounds. Keep the general defaults or tune them any time." />
      <section className="settings-layout">
        <div className="settings-main">
          <section className="settings-section account-section">
            <h2>{account ? "Your account" : "Sign in or create an account."}</h2>
            <p>Accounts protect your sign-in with a password. Coding drafts, study preferences, mock answers, and progress remain in this browser and do not sync across devices.</p>
            {accountLoading ? (
              <p className="account-status" role="status">Checking your sign-in…</p>
            ) : account ? (
              <div className="account-summary">
                <div>
                  <strong>{account.full_name}</strong>
                  <span>Account ID: {account.login_id}</span>
                </div>
                <button
                  className="button button-quiet"
                  type="button"
                  onClick={() => {
                    setAccountMode("login");
                    setPassword("");
                    setFullName("");
                    onSignOut();
                  }}
                  disabled={authBusy}
                >
                  {authBusy ? "Signing out…" : "Sign out"}
                </button>
              </div>
            ) : (
              <>
                <div className="account-mode-switch" role="group" aria-label="Account action">
                  <button
                    className={accountMode === "login" ? "account-mode-option selected" : "account-mode-option"}
                    type="button"
                    onClick={() => { setAccountMode("login"); setPassword(""); }}
                    aria-pressed={accountMode === "login"}
                  >
                    Sign in
                  </button>
                  <button
                    className={accountMode === "signup" ? "account-mode-option selected" : "account-mode-option"}
                    type="button"
                    onClick={() => { setAccountMode("signup"); setPassword(""); }}
                    aria-pressed={accountMode === "signup"}
                  >
                    Create account
                  </button>
                </div>
                <form className="account-form" onSubmit={submitAuthForm}>
                  {accountMode === "signup" && (
                    <label className="profile-field">
                      <span>Name <small>(optional)</small></span>
                      <input
                        autoComplete="name"
                        minLength={2}
                        maxLength={100}
                        value={fullName}
                        onChange={(event) => setFullName(event.currentTarget.value)}
                      />
                    </label>
                  )}
                  <label className="profile-field">
                    <span>Account ID</span>
                    <input
                      autoComplete="username"
                      minLength={3}
                      maxLength={48}
                      pattern="[A-Za-z0-9][A-Za-z0-9._-]{2,47}"
                      required
                      value={loginId}
                      onChange={(event) => setLoginId(event.currentTarget.value)}
                      aria-describedby="account-id-help"
                    />
                    <small id="account-id-help" className="account-field-hint">3–48 letters, numbers, dots, underscores, or hyphens.</small>
                  </label>
                  <label className="profile-field">
                    <span>Password</span>
                    <input
                      autoComplete={accountMode === "signup" ? "new-password" : "current-password"}
                      type="password"
                      minLength={8}
                      maxLength={128}
                      required
                      value={password}
                      onChange={(event) => setPassword(event.currentTarget.value)}
                    />
                    {accountMode === "signup" && (
                      <small className="account-field-hint">Use at least 8 characters. Passwords are never stored as plain text.</small>
                    )}
                  </label>
                  <button className="button button-primary" type="submit" disabled={authBusy || accountLoading}>
                    {authBusy ? "Please wait…" : accountMode === "signup" ? "Create account" : "Sign in"}
                  </button>
                </form>
              </>
            )}
            {authFeedback && (
              <p className={`account-feedback ${authFeedback.tone}`} role={authFeedback.tone === "error" ? "alert" : "status"}>
                {authFeedback.message}
              </p>
            )}
          </section>
          <section className="settings-section profile-section">
            <span className="section-kicker">OPTIONAL PREPARATION PROFILE</span>
            <h2>Make the next steps fit you.</h2>
            <p>Preferences save automatically in this browser. They are used for transparent, rule-based suggestions—not AI coaching or scoring.</p>
            <div className="profile-field-grid">
              <label className="profile-field">
                <span>Target role</span>
                <select
                  value={preparationProfile.targetRole}
                  onChange={(event) =>
                    onProfileChange({
                      ...preparationProfile,
                      targetRole: event.currentTarget.value as PreparationProfile["targetRole"],
                    })
                  }
                >
                  {targetRoleOptions.map((role) => <option key={role} value={role}>{role}</option>)}
                </select>
              </label>
              <label className="profile-field">
                <span>Experience level</span>
                <select
                  value={preparationProfile.experienceLevel}
                  onChange={(event) =>
                    onProfileChange({
                      ...preparationProfile,
                      experienceLevel: event.currentTarget.value as PreparationProfile["experienceLevel"],
                    })
                  }
                >
                  {experienceLevelOptions.map((level) => <option key={level} value={level}>{level}</option>)}
                </select>
              </label>
              <label className="profile-field">
                <span>Interview timeline</span>
                <select
                  value={preparationProfile.interviewTimeline}
                  onChange={(event) =>
                    onProfileChange({
                      ...preparationProfile,
                      interviewTimeline: event.currentTarget.value as PreparationProfile["interviewTimeline"],
                    })
                  }
                >
                  {interviewTimelineOptions.map((timeline) => <option key={timeline} value={timeline}>{timeline}</option>)}
                </select>
              </label>
              <label className="profile-field">
                <span>Weekly study time</span>
                <select
                  value={preparationProfile.weeklyMinutes}
                  onChange={(event) =>
                    onProfileChange({
                      ...preparationProfile,
                      weeklyMinutes: Number(event.currentTarget.value) as PreparationProfile["weeklyMinutes"],
                    })
                  }
                >
                  {weeklyTimeOptions.map((minutes) => (
                    <option key={minutes} value={minutes}>
                      {minutes / 60} {minutes === 60 ? "hour" : "hours"} per week
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>
          <section className="settings-section profile-topics-section">
            <span className="section-kicker">TOPIC PREFERENCES</span>
            <h2>Choose what to practice and what feels familiar.</h2>
            <p>Focus topics rise in your roadmap and shape a mock round. Comfortable topics become an optional warm-up.</p>
            <div className="topic-preference-grid">
              {renderTopicGroup("focusTopics", "Focus areas", "Choose topics you want to strengthen.")}
              {renderTopicGroup("comfortableTopics", "Comfort areas", "Choose topics you are happy to start with.")}
            </div>
            <div className="profile-reset-row">
              <span>Leave both groups empty to use a balanced general path.</span>
              <button
                className="button button-small button-quiet"
                type="button"
                onClick={() => onProfileChange(createDefaultPreparationProfile())}
              >
                Use general defaults
              </button>
            </div>
          </section>
          <section className="settings-section"><span className="section-kicker">A GENTLE TARGET</span><h2>How many checkpoints feel right?</h2><p>A checkpoint is a solved problem, explored roadmap topic, or saved mock session. Change this whenever you like.</p><div className="goal-options" role="group" aria-label="Preparation checkpoint target">{[2, 3, 5, 8].map((goal) => <button type="button" key={goal} className={progress.checkpointGoal === goal ? "goal-option selected" : "goal-option"} onClick={() => onGoalChange(goal)} aria-pressed={progress.checkpointGoal === goal}>{goal}<small>steps</small></button>)}</div></section>
          <section className="settings-section privacy-section">
            <span className="section-kicker">DATA & PRIVACY</span><h2>Local by default.</h2>
            <p>Your preparation preferences, code drafts, company notes, resume text, project links, job descriptions, answers, and reflections stay in this browser. If you create an account, its ID, optional name, and password go to the configured account API; the backend stores a salted password hash, not a plain-text password. Your practice data is never uploaded. Public Codeforces and DEV.to requests contain only fixed reading queries.</p>
            <div className="privacy-details">
              <div><span>Practice runner</span><strong>Local JavaScript only</strong></div>
              <div><span>Codeforces catalog</span><strong>Public problem metadata only</strong></div>
              <div><span>Personalization</span><strong>Local rules · no AI service</strong></div>
              <div><span>Text import</span><strong>TXT/MD read in this browser</strong></div>
            </div>
            <button className="button button-danger" type="button" onClick={onClear}>Clear local practice data</button>
          </section>
        </div>
        <aside className="settings-aside"><div className="local-card-mark" aria-hidden="true">⌂</div><h3>{account ? "Account connected" : "Guest workspace"}</h3><p>{account ? `Signed in as @${account.login_id}. Your practice data is still saved only in this browser.` : "Practice as a guest or create a password-protected account. Account sign-in does not move your local preparation data."}</p><div className="local-card-stat"><span>Saved checkpoints</span><strong>{progress.solvedChallengeIds.length + progress.completedRoadmapIds.length + progress.mockSessions.length}</strong></div><span className="local-card-foot"><span /> {account ? "ACCOUNT · LOCAL PRACTICE" : "GUEST · THIS BROWSER"}</span></aside>
      </section>
    </>
  );
}

export default App;

import type { TestCase } from "../data/learning";

export type TestResult = {
  passed: boolean;
  expected: unknown;
  actual: unknown;
  error?: string;
};

const workerSource = `(() => {
  const normalize = (value) => {
    if (Array.isArray(value)) return value.map(normalize);
    if (value && typeof value === "object") {
      return Object.keys(value).sort().reduce((result, key) => {
        result[key] = normalize(value[key]);
        return result;
      }, {});
    }
    return value;
  };
  const safeValue = (value) => {
    try {
      const serialized = JSON.stringify(value);
      return serialized === undefined ? String(value) : JSON.parse(serialized);
    } catch {
      return "[unserializable result]";
    }
  };
  const errorMessage = (error) =>
    String(error instanceof Error ? error.message : error).slice(0, 180);

  self.addEventListener("message", (event) => {
    const request = event.data;
    if (
      typeof request !== "object" ||
      request === null ||
      request.type !== "practice-run" ||
      typeof request.runId !== "string" ||
      typeof request.code !== "string" ||
      !Array.isArray(request.tests)
    ) {
      return;
    }

    const { runId, code, tests } = request;
    const results = [];
    try {
      for (const test of tests) {
        const solve = new Function(
          "input",
          '"use strict";\\n' +
            code +
            '\\nreturn typeof solve === "function" ? solve(input) : undefined;',
        );
        const actual = solve(test.input);
        const passed =
          JSON.stringify(normalize(actual)) ===
          JSON.stringify(normalize(test.expected));
        results.push({ passed, expected: test.expected, actual: safeValue(actual) });
      }
    } catch (error) {
      results.push({
        passed: false,
        expected: null,
        actual: null,
        error: errorMessage(error),
      });
    }

    self.postMessage({ type: "practice-result", runId, results });
  });
})();`;

const sandboxDocument = `<!doctype html>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval'; worker-src blob:; connect-src 'none'; img-src 'none'; media-src 'none'; style-src 'none'; form-action 'none'; object-src 'none'; base-uri 'none'; frame-src 'none'; child-src 'none'">
<script>
(() => {
  const workerSource = ${JSON.stringify(workerSource)};
  const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
  const isTestCase = (value) =>
    typeof value === "object" &&
    value !== null &&
    hasOwn(value, "input") &&
    hasOwn(value, "expected");
  const isRunRequest = (value) =>
    typeof value === "object" &&
    value !== null &&
    value.type === "practice-run" &&
    typeof value.runId === "string" &&
    typeof value.code === "string" &&
    Array.isArray(value.tests) &&
    value.tests.length > 0 &&
    value.tests.every(isTestCase);
  const errorResult = (error) => [{
    passed: false,
    expected: null,
    actual: null,
    error: String(error instanceof Error ? error.message : error).slice(0, 180)
  }];
  const isTestResult = (value) =>
    typeof value === "object" &&
    value !== null &&
    typeof value.passed === "boolean" &&
    hasOwn(value, "expected") &&
    hasOwn(value, "actual") &&
    (!hasOwn(value, "error") ||
      (typeof value.error === "string" && value.error.length <= 180));
  const isWorkerMessage = (value, runId, testCount) =>
    typeof value === "object" &&
    value !== null &&
    value.type === "practice-result" &&
    value.runId === runId &&
    Array.isArray(value.results) &&
    value.results.length > 0 &&
    value.results.length <= testCount &&
    value.results.every(isTestResult);

  window.addEventListener("message", (event) => {
    if (event.source !== parent || !isRunRequest(event.data)) return;
    const { runId, code, tests } = event.data;
    let workerUrl = "";
    let worker = null;
    let settled = false;
    const complete = (results) => {
      if (settled) return;
      settled = true;
      if (worker) worker.terminate();
      if (workerUrl) URL.revokeObjectURL(workerUrl);
      parent.postMessage({ type: "practice-result", runId, results }, "*");
    };

    try {
      workerUrl = URL.createObjectURL(
        new Blob([workerSource], { type: "text/javascript" }),
      );
      worker = new Worker(workerUrl);
    } catch (error) {
      complete(errorResult(error));
      return;
    }

    worker.addEventListener("message", (workerEvent) => {
      if (!isWorkerMessage(workerEvent.data, runId, tests.length)) return;
      complete(workerEvent.data.results);
    });
    worker.addEventListener("error", (workerEvent) => {
      workerEvent.preventDefault();
      complete(errorResult(workerEvent.message || "The local code worker failed."));
    });
    worker.addEventListener("messageerror", () => {
      complete(errorResult("The local code worker returned an unreadable result."));
    });

    try {
      worker.postMessage({ type: "practice-run", runId, code, tests });
    } catch (error) {
      complete(errorResult(error));
    }
  });
})();
</script>`;

type RunnerMessage = {
  type: "practice-result";
  runId: string;
  results: TestResult[];
};

function isTestResult(value: unknown): value is TestResult {
  if (typeof value !== "object" || value === null) return false;
  const result = value as Partial<TestResult>;
  return (
    typeof result.passed === "boolean" &&
    Object.prototype.hasOwnProperty.call(value, "expected") &&
    Object.prototype.hasOwnProperty.call(value, "actual") &&
    (result.error === undefined ||
      (typeof result.error === "string" && result.error.length <= 180))
  );
}

function isRunnerMessage(
  value: unknown,
  runId: string,
  testCount: number,
): value is RunnerMessage {
  if (typeof value !== "object" || value === null) return false;
  const message = value as Partial<RunnerMessage>;
  return (
    message.type === "practice-result" &&
    message.runId === runId &&
    Array.isArray(message.results) &&
    message.results.length > 0 &&
    message.results.length <= testCount &&
    message.results.every(isTestResult)
  );
}

export function runJavascriptTests(
  code: string,
  tests: TestCase[],
): Promise<TestResult[]> {
  if (tests.length === 0) return Promise.resolve([]);

  return new Promise((resolve, reject) => {
    const frame = document.createElement("iframe");
    const runId = crypto.randomUUID();
    frame.title = "Local code test runner";
    frame.tabIndex = -1;
    frame.setAttribute("aria-hidden", "true");
    frame.setAttribute("sandbox", "allow-scripts");
    frame.style.cssText =
      "position:fixed;left:-10000px;top:0;width:1px;height:1px;border:0";
    frame.srcdoc = sandboxDocument;

    const cleanup = () => {
      window.clearTimeout(timeout);
      window.removeEventListener("message", receiveMessage);
      frame.remove();
    };

    const timeout = window.setTimeout(() => {
      cleanup();
      reject(new Error("Execution exceeded 2 seconds. Check for an infinite loop."));
    }, 2000);

    const receiveMessage = (event: MessageEvent<unknown>) => {
      if (event.source !== frame.contentWindow) return;
      if (!isRunnerMessage(event.data, runId, tests.length)) return;
      cleanup();
      resolve(event.data.results);
    };

    window.addEventListener("message", receiveMessage);
    frame.onload = () => {
      frame.contentWindow?.postMessage(
        { type: "practice-run", runId, code, tests },
        "*",
      );
    };
    document.body.append(frame);
  });
}

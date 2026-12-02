import type { Challenge } from "../data/learning";

export const codingLanguages = [
  { id: "javascript", label: "JavaScript" },
  { id: "python", label: "Python" },
  { id: "java", label: "Java" },
  { id: "cpp", label: "C++" },
] as const;

export type CodingLanguage = (typeof codingLanguages)[number]["id"];

const curatedTemplates: Record<string, Partial<Record<CodingLanguage, string>>> = {
  "two-sum": {
    python: "class Solution:\n    def twoSum(self, nums: list[int], target: int) -> list[int]:\n        # Return the two indices that add up to target.\n        pass\n",
    java: "class Solution {\n    public int[] twoSum(int[] nums, int target) {\n        // Return the two indices that add up to target.\n        return new int[]{};\n    }\n}\n",
    cpp: "#include <vector>\nusing namespace std;\n\nclass Solution {\npublic:\n    vector<int> twoSum(vector<int>& nums, int target) {\n        // Return the two indices that add up to target.\n        return {};\n    }\n};\n",
  },
  "valid-parentheses": {
    python: "class Solution:\n    def isValid(self, s: str) -> bool:\n        # Return whether the brackets are correctly paired.\n        return False\n",
    java: "class Solution {\n    public boolean isValid(String s) {\n        // Return whether the brackets are correctly paired.\n        return false;\n    }\n}\n",
    cpp: "#include <string>\nusing namespace std;\n\nclass Solution {\npublic:\n    bool isValid(string s) {\n        // Return whether the brackets are correctly paired.\n        return false;\n    }\n};\n",
  },
  "binary-search": {
    python: "class Solution:\n    def search(self, nums: list[int], target: int) -> int:\n        # Return the target index, or -1 when it is absent.\n        return -1\n",
    java: "class Solution {\n    public int search(int[] nums, int target) {\n        // Return the target index, or -1 when it is absent.\n        return -1;\n    }\n}\n",
    cpp: "#include <vector>\nusing namespace std;\n\nclass Solution {\npublic:\n    int search(vector<int>& nums, int target) {\n        // Return the target index, or -1 when it is absent.\n        return -1;\n    }\n};\n",
  },
  "max-subarray": {
    python: "class Solution:\n    def maxSubArray(self, nums: list[int]) -> int:\n        # Return the maximum sum of a contiguous subarray.\n        return 0\n",
    java: "class Solution {\n    public int maxSubArray(int[] nums) {\n        // Return the maximum sum of a contiguous subarray.\n        return 0;\n    }\n}\n",
    cpp: "#include <vector>\nusing namespace std;\n\nclass Solution {\npublic:\n    int maxSubArray(vector<int>& nums) {\n        // Return the maximum sum of a contiguous subarray.\n        return 0;\n    }\n};\n",
  },
};

function standardInputTemplate(language: CodingLanguage): string {
  switch (language) {
    case "python":
      return "import sys\n\ndef solve():\n    data = sys.stdin.read().split()\n    # Parse the official input format and print the answer.\n\nif __name__ == \"__main__\":\n    solve()\n";
    case "java":
      return "import java.io.*;\nimport java.util.*;\n\npublic class Main {\n    public static void main(String[] args) throws Exception {\n        // Parse stdin using the official input format and print the answer.\n    }\n}\n";
    case "cpp":
      return "#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n    ios::sync_with_stdio(false);\n    cin.tie(nullptr);\n    // Parse stdin using the official input format and print the answer.\n    return 0;\n}\n";
    default:
      return "const fs = require('fs');\nconst input = fs.readFileSync(0, 'utf8').trim().split(/\\s+/);\n\nfunction solve() {\n  // Parse the official input format and return the answer.\n}\n\n// Print the result from solve().\n";
  }
}

export function getStarterCode(
  challenge: Challenge,
  language: CodingLanguage,
): string {
  if (challenge.source === "codeforces") return standardInputTemplate(language);
  if (language === "javascript") return challenge.starterCode;
  return curatedTemplates[challenge.id]?.[language] ?? standardInputTemplate(language);
}

export function getDraftKey(challengeId: string, language: CodingLanguage): string {
  return `${challengeId}::${language}`;
}

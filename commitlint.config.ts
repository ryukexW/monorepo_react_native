import type { UserConfig } from "@commitlint/types";

const config: UserConfig = {
  extends: ["@commitlint/config-conventional"],
  rules: {
    "type-enum": [
      2,
      "always",
      [
        "feat",
        "fix",
        "chore",
        "docs",
        "refactor",
        "test",
        "perf",
        "ci",
        "style",
        "revert",
      ],
    ],
    "scope-case": [2, "always", "kebab-case"],
    "subject-max-length": [2, "always", 100],
    "body-max-line-length": [2, "always", 200],
    "subject-empty": [2, "never"],
    "type-empty": [2, "never"],
    "header-max-length": [2, "always", 100],
  },
};

export default config;

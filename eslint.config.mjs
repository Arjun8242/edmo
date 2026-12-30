import next from "eslint-config-next/core-web-vitals";

const config = [
  ...next,
  {
    rules: {
      "padding-line-between-statements": [
        "error",
        { blankLine: "always", prev: "import", next: "*" },
        { blankLine: "any", prev: "import", next: "import" },
        { blankLine: "always", prev: "*", next: ["function", "export"] },
        { blankLine: "always", prev: "*", next: "return" },
      ],
      "one-var": ["error", "never"],
      curly: ["error", "all"],
    },
  },
];

export default config;

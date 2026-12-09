// Rule numbers in the messages refer to SKILL.md.
import { defineConfig } from "eslint/config";
import astro from "eslint-plugin-astro";
import typescriptEslint from "typescript-eslint";
import sharedSettings from "./rules.json" with { type: "json" };

const { bannedWords, minimumNameLength, allowedShortNames, exemptNames } = sharedSettings;
const { typescriptSuffixes, astroSuffixes, declarationSuffix, coreFolder, skippedFolders } = sharedSettings;
/** Return one glob per suffix, so a lone suffix still matches. */
const filesEnding = (suffixes, folder = "**") => suffixes.map((suffix) => `${folder}/*.${suffix}`);
const IGNORED = [...skippedFolders.map((folder) => `**/${folder}/**`), `**/*.${declarationSuffix}`];
const BOOLEAN_FLAG_MESSAGE = "Boolean flag parameter (2, 5); split the function or use an enum.";
const CLOCK_MESSAGE = "Core code reads the clock (1); pass the time in.";

const lowerWords = bannedWords.join("|");
const capitalWords = bannedWords.map((word) => word[0].toUpperCase() + word.slice(1)).join("|");
const upperWords = bannedWords.map((word) => word.toUpperCase()).join("|");
const bannedNamePattern = [
  `(^|_)(${lowerWords})($|_|[A-Z0-9])`,
  `[a-z0-9](${capitalWords})($|_|[A-Z0-9])`,
  `^(${capitalWords})($|[A-Z0-9])`,
  `(^|_)(${upperWords})($|_)`,
].join("|");

const MODULE_STATE = {
  selector: "Program > VariableDeclaration[kind=/^(let|var)$/]",
  message: "Module-level mutable state (4); pass state in instead.",
};
const BOOLEAN_FLAG = {
  selector: ":matches(FunctionDeclaration, MethodDefinition > FunctionExpression) > Identifier[typeAnnotation.typeAnnotation.type='TSBooleanKeyword']",
  message: BOOLEAN_FLAG_MESSAGE,
};
const BOOLEAN_DEFAULT = {
  selector: ":matches(FunctionDeclaration, MethodDefinition > FunctionExpression) > AssignmentPattern[right.raw=/^(true|false)$/]",
  message: BOOLEAN_FLAG_MESSAGE,
};
const CLOCK_READ = {
  selector: "NewExpression[callee.name='Date'][arguments.length=0]",
  message: CLOCK_MESSAGE,
};

const SIMPLE_RULES = {
  complexity: ["error", 8],
  "max-depth": ["error", 3],
  "max-params": ["error", 4],
  "no-else-return": ["error", { allowElseIf: false }],
  "no-empty": ["error", { allowEmptyCatch: false }],
  "id-length": [
    "error",
    { min: minimumNameLength, exceptions: [...allowedShortNames, ...exemptNames], properties: "never" },
  ],
  "@typescript-eslint/naming-convention": [
    "error",
    {
      selector: ["variableLike", "class", "classMethod", "typeLike"],
      format: null,
      custom: { regex: bannedNamePattern, match: false },
    },
  ],
  "no-restricted-syntax": ["error", MODULE_STATE, BOOLEAN_FLAG, BOOLEAN_DEFAULT],
};

/** Simple-code lint rules for TypeScript and Astro. */
export default defineConfig(
  { ignores: IGNORED },
  // Parses frontmatter and splits each script into its own file.
  ...astro.configs["flat/base"],
  {
    files: filesEnding(typescriptSuffixes),
    languageOptions: {
      parser: typescriptEslint.parser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { "@typescript-eslint": typescriptEslint.plugin },
    rules: SIMPLE_RULES,
  },
  {
    files: filesEnding(astroSuffixes),
    plugins: { "@typescript-eslint": typescriptEslint.plugin },
    rules: SIMPLE_RULES,
  },
  {
    files: filesEnding(typescriptSuffixes, `**/${coreFolder}/**`),
    rules: {
      "no-restricted-globals": [
        "error",
        ...["fetch", "console", "crypto", "caches", "setTimeout", "setInterval"].map((name) => ({
          name,
          message: "Core code must stay pure (1); do this in the shell.",
        })),
      ],
      "no-restricted-properties": [
        "error",
        { object: "Date", property: "now", message: CLOCK_MESSAGE },
        { object: "Math", property: "random", message: "Core code uses randomness (1); pass a seed in." },
      ],
      "no-restricted-imports": [
        "error",
        { patterns: ["node:*", "fs", "child_process"] },
      ],
      "no-restricted-syntax": ["error", MODULE_STATE, BOOLEAN_FLAG, BOOLEAN_DEFAULT, CLOCK_READ],
    },
  },
);

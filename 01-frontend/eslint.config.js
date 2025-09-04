import tseslint from "typescript-eslint";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import jsxA11y from "eslint-plugin-jsx-a11y";
import _import from "eslint-plugin-import";
import jest from "eslint-plugin-jest";
import cypress from "eslint-plugin-cypress";
import globals from "globals";

export default tseslint.config(
  {
    ignores: ["src-tauri/target/**", "dist/**", "node_modules/**"],
  },
  ...tseslint.configs.recommended,
  {
    plugins: {
      react,
      "react-hooks": reactHooks,
      "jsx-a11y": jsxA11y,
      import: _import,
    },
    settings: {
      react: {
        version: "detect",
      },
    },
    rules: {
      ...react.configs.recommended.rules,
      ...reactHooks.configs.recommended.rules,
      ...jsxA11y.configs.recommended.rules,
      "react/react-in-jsx-scope": "off",
      "react/prop-types": "off",
    },
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
  },
  {
    files: ["**/*.test.ts", "**/*.test.tsx"],
    plugins: { jest },
    rules: jest.configs.recommended.rules,
    languageOptions: {
      globals: {
        ...globals.jest,
      },
    },
  },
  {
    files: ["**/*.cy.ts", "**/*.cy.tsx"],
    plugins: { cypress },
    rules: cypress.configs.recommended.rules,
    languageOptions: {
      globals: {
        ...globals.cypress,
      },
    },
  }
);

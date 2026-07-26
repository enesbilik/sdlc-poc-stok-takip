// Düz (flat) yapılandırma. CI'da `npm run lint` ile koşuyor.
export default [
  {
    files: ["**/*.{js,mjs}"],
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: "module",
      globals: { process: "readonly", console: "readonly", fetch: "readonly", URL: "readonly" },
    },
    rules: {
      "no-unused-vars": ["warn", { argsIgnorePattern: "^_" }],
      "no-undef": "error",
      eqeqeq: "warn",
    },
  },
  { ignores: ["node_modules/", ".vercel/"] },
];

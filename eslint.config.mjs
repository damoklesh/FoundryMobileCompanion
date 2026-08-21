export default [
  {
    files: ["scripts/**/*.mjs"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {
        Hooks: "readonly", game: "readonly", ui: "readonly", foundry: "readonly", canvas: "readonly", ChatMessage: "readonly", Roll: "readonly", CONFIG: "readonly", CONST: "readonly", FilePicker: "readonly", navigator: "readonly", document: "readonly", window: "readonly", console: "readonly", setTimeout: "readonly", clearTimeout: "readonly", DOMParser: "readonly"
      }
    },
    rules: { "no-undef": "error", "no-use-before-define": ["error", { "functions": false }], "no-unreachable": "error", "no-dupe-class-members": "error", "no-redeclare": "error" }
  }
];

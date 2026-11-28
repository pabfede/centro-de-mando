---
name: gen-test
description: Scaffold a Jest test for a given source file in this project (api module, React component, or hook), using verified mock patterns, then run it and report real pass/fail.
argument-hint: <path to the source file to test>
---

# Generate Test

The user invoked this with: $ARGUMENTS

If $ARGUMENTS is empty, ask which file to test before doing anything else.

The test framework (`jest-expo`, `jest`, `@testing-library/react-native`, `@react-native/jest-preset`) is already installed and configured in this project — `package.json` has a `"test": "jest"` script and a `"jest": { "preset": "jest-expo" }` block. If a fresh clone is missing `node_modules`, just `npm install`; no further setup is needed.

## Step 1 — Read the target file and classify it

- **React component** (`.tsx`, returns JSX): component test pattern.
- **API/module** (plain exported functions, typically importing `supabase` from `src/lib/supabase.ts`): module test pattern.
- **Hook** (`use*` function, may use React state/effects): closest to the module pattern, but render it with `renderHook` from `@testing-library/react-native` instead of calling it directly.

## Step 2 — Write the test from the matching example

Use these as your starting point — don't reinvent the pattern, both encode real gotchas that cost real debugging time to find:

- `.claude/skills/gen-test/templates/module.test.ts.example` + `.claude/skills/gen-test/templates/supabase-mock.ts` for API modules.
- `.claude/skills/gen-test/templates/component.test.tsx.example` for components.

Two non-obvious things baked into those examples that you must preserve, not "simplify away":

1. **`jest.mock()` factories are hoisted above `const` declarations.** Build any mock object fully *inside* the factory function — never reference an outer `const` from it (it silently resolves to `undefined`, not an error). To get the mock instance back for assertions, import the now-mocked module *after* the `jest.mock()` call instead.
2. **`render()` from `@testing-library/react-native` is async in this project's version.** Always `await render(...)`. Forgetting this produces a confusing "`getByText` is not a function" error that points at the wrong line.

Co-locate the test next to its source file (`foo.ts` → `foo.test.ts`, `Foo.tsx` → `Foo.test.tsx`), matching the two example tests already in the repo (`src/features/notes/api.test.ts`, `src/components/FloatingNotesButton.test.tsx`).

Write real assertions for the actual logic in the target file — the examples are scaffolding, not the deliverable. Cover at least one happy path and one error path for modules; at least one render + interaction for components.

## Step 3 — Run it and report the real result

```bash
npx jest <path-to-the-new-test-file>
```

Report pass/fail honestly. If it fails, fix it — don't hand back a red test and call the task done.

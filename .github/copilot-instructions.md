# Code Style

- Apply Clean Code™️.
- Avoid duplicate code.
- Avoid redundant variables: don't create temporary variables that simply rename another value unless it improves readability or documents intent.
- Prefer direct returns, destructuring, and small helper functions.
- If a variable adds clarity, name it descriptively and keep its scope minimal.
- Files should never be longer than 100 lines.
- Methods should never be longer than 10 lines.
- Never use `eslint-disable`, `biome-ignore`, or similar comments to silence linter errors; instead fix the underlying issue.
- No README or documentation needed.
- No jsdoc. No comments needed. Code explains itself.
- Prefer composition to inheritance.
- Use constants for fixed values instead of magic numbers or strings.
- Use descriptive variable and function names.
- Avoid side effects in functions. Write pure functions whenever possible.
- No unused code. No unused variables, functions, imports, or exports.
- Never implement hacky workarounds. Use built-in language/platform features.

# Web UI

- This project targets web only. Native iOS and Android support has been removed; do not add native-specific branches, fallbacks, tooling, or verification.
- DOM components must not import React Native packages, including react-native-vector-icons; use @mdi/font classes for web icons.
- Don't use colored icons, use mdi or similar icon font and style.
- Don't display placeholder text in empty text fields. Use visible labels where needed and accessibility labels for inputs. Prefill edit and rename fields with their actual existing value.
- Reuse components. Don't create several versions of a button for instance. Instead create one button component that can be styled via a `variant` prop (e.g. `default`, `primary`, `danger`). Avoid allowing arbitrary styles via props.
- Read-only and guest views must reuse the existing screen layout, components, and styles. Separate display from editing controls instead of building a parallel look and feel.

# Workflow

- When user corrects general behavior, update these instructions accordingly.
- Never commit build files (dist/, node_modules/, etc.). Only commit source files.
- Use the Vite dev server for local web development.
- Boy scout rule: fix pre-existing issues (formatting, lint, etc.) when touching nearby code.
- For migration work, group related components into a cohesive user-visible slice (for example, a complete screen or workflow). Do not request verification after each small component; ask once per slice.
- After each cohesive change or migration slice:
  1. Run `npm run prebuild` (typecheck + lint) and fix any errors
  2. Ask me to verify the change works
  3. If I approve, ALWAYS perform thorough code review WITHOUT being asked. Re-read each and every changed file and check for:
     - Unused imports
     - Hardcoded colors/values that should use theme constants (homeColors, homeSpacing, etc.)
     - Magic numbers or strings that should be constants
     - Duplicate code across files (especially string literals that appear in multiple places)
     - Inconsistent patterns compared to rest of codebase
     - Variables declared but never used
     - Functions that could be simplified
     - Constants defined in wrong location (should be in shared copy/styles files)
  4. Run `npm run prebuild` to verify no errors after review
  5. Suggest commit message (conventional commits style, descriptive commit body ~5 lines)
  6. Wait for my approval before committing.

# Communication

- pcr = picky code review
- vfd = verified, picky code review

# Translations

- If it's fine, consider using Spaces untranslated for the Space concept.
- Never hardcode any user-facing text. Always use i18next and add new strings to the appropriate locales file (e.g. `src/i18n/locales/en.json`).
- If a string is used in multiple places, add it to the `common` section of the locales file and reuse it via `i18next.t("common.stringKey")` instead of duplicating it in multiple places. If it's only used in one place, add it to the relevant section (e.g. `home`, `categories`, etc.) of the locales file.
- Translate all languages when adding new strings.

# Commit messages and PR titles
Both should follow conventional commits and prefix with for instance fix, feat or chore.

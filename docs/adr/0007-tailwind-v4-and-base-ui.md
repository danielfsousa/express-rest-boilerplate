# ADR-0007: Tailwind CSS v4 and Base UI for `@starter/ui` and `apps/web`

- **Status:** Accepted (supersedes [ADR-0002](./0002-astryx-stylex-and-tanstack-start.md))
- **Date:** 2026-12-20

## Context

[ADR-0002](./0002-astryx-stylex-and-tanstack-start.md) adopted Meta Astryx (`@astryxdesign/*`) and StyleX (`@stylexjs/*` + `@babel/core`) for `@starter/ui` and `apps/web`. In practice this introduced:

1. Heavy build-time coupling (`@babel/core`, `@stylexjs/unplugin`, custom Vite environment layer-splitting patches).
2. Over 100 extra transitive packages and pre-1.0 upstream churn.
3. Unfamiliar styling conventions for indie developers and AI coding agents expecting standard Tailwind CSS v4 utility classes and `@base-ui/react` headless primitives.

## Decision

1. **Tailwind CSS v4 (`tailwindcss` + `@tailwindcss/vite`)** is the styling engine for `@starter/ui` and `apps/web`, with all **Starter Stone** semantic design tokens defined once in `packages/ui/src/styles.css` via `@theme` and `:root` / `[data-theme='dark']` CSS custom properties.
2. **`@base-ui/react`** provides accessible, unstyled interactive primitives (`Switch`, `Input`, `Accordion`, `Fieldset`, `Meter`, `ToggleGroup`, `InputOTP`) wrapped with Starter Stone Tailwind styling in `packages/ui/src/web/`.
3. **`packages/ui/src/tokens.ts`** exports pure, zero-dependency TypeScript token objects (`starterLightTokens`, `starterDarkTokens`, `resolveStarterTokens`) mirroring the CSS custom properties 1:1 for transactional email templates (`@starter/ui/email` and `@starter/email`).
4. **Storybook 10** (`@storybook/react-vite` + `@storybook/addon-docs` + `@storybook/addon-a11y` + `@storybook/addon-mcp`) lives in `apps/storybook` and catalogs `@starter/ui` components, email primitives, and `apps/web` components.

## Consequences

- Removes `@astryxdesign/*`, `@stylexjs/*`, and `@babel/core` (~100 packages) from the workspace.
- Simplifies `apps/web/vite.config.ts` and `packages/ui/vite.config.ts` to standard `tailwindcss()` + `viteReact()`.
- Keeps the Starter Stone visual identity (`DESIGN.md`) and public `@starter/ui` component API intact.
- Eliminates StyleX runtime code from `@starter/email` bundles.

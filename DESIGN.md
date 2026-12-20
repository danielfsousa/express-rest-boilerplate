---
version: '2.0'
name: 'Starter Stone'
description: 'Editorial monochrome stone and ink design system built with Tailwind CSS v4 and Base UI for web applications, admin consoles, and transactional email.'
colors:
  background: '#FAFAFA'
  surface: '#FFFFFF'
  primary: '#171717'
  secondary: '#4D4D4D'
  accent: '#297A3A'
  border: '#EBEBEB'
typography:
  heading:
    fontFamily: 'Montserrat, Figtree, sans-serif'
    fontSize: '24px'
    fontWeight: '600'
    lineHeight: '1.38'
  body:
    fontFamily: 'Figtree, sans-serif'
    fontSize: '14px'
    fontWeight: '400'
    lineHeight: '1.5'
  mono:
    fontFamily: 'JetBrains Mono, SF Mono, monospace'
    fontSize: '14px'
    fontWeight: '400'
    lineHeight: '1.5'
rounded:
  sm: '4px'
  md: '8px'
  lg: '12px'
  full: '9999px'
spacing:
  xs: '4px'
  sm: '8px'
  md: '16px'
  lg: '24px'
  xl: '32px'
---

# Starter Stone Design System

## Overview

Starter Stone is an editorial monochrome design system pairing warm stone neutrals (`#FAFAFA` light canvas, `#FFFFFF` surfaces, `#171717` ink) with high-contrast semantic accents. It is implemented with **Tailwind CSS v4** (`@theme` + semantic CSS custom properties) and **`@base-ui/react`** headless primitives in [`packages/ui`](./packages/ui/package.json) (`@starter/ui`).

### Token Architecture

Design tokens live in [`packages/ui`](./packages/ui/package.json) (`@starter/ui`) rather than a separate `@starter/tokens` package:

- **Web (`apps/web`)**: Consumes Tailwind CSS v4 `@theme` tokens and semantic CSS custom properties (`--color-*`, `--spacing-*`, `--radius-*`, `--font-*`) from `@starter/ui/styles.css` via `<StarterThemeProvider>`, plus accessible `@base-ui/react` primitives (`Switch`, `TextInput`, `Accordion`, `Fieldset`, `InputOTP`, `Meter`, `ToggleGroup`).
- **Transactional Email (`packages/email`)**: Consumes pure, zero-dependency resolved values from `@starter/ui/tokens` (`starterLightTokens`, `starterDarkTokens`, `resolveStarterTokens`), with email-safe pixel radii (`toEmailPx`) and explicit Montserrat + Figtree `<Font>` declarations.

## Colors

All color pairs satisfy WCAG AA contrast (`>= 4.5:1` for body text, `>= 3:1` for borders/UI controls) in both light and dark modes.

| Role            | CSS Token                    | Tailwind Utility         | Light     | Dark      | Usage                                           |
| --------------- | ---------------------------- | ------------------------ | --------- | --------- | ----------------------------------------------- |
| Canvas          | `--color-background-body`    | `bg-canvas`              | `#FAFAFA` | `#111110` | Page background and email body backdrop         |
| Surface         | `--color-background-surface` | `bg-surface`             | `#FFFFFF` | `#191918` | Cards, popovers, email content container        |
| Muted Surface   | `--color-background-muted`   | `bg-surface-muted`       | `#F3F3F2` | `#262624` | Summary boxes, secondary panels                 |
| Primary Ink     | `--color-text-primary`       | `text-ink`               | `#171717` | `#F5F5F4` | Headings, body copy, strong labels              |
| Secondary Ink   | `--color-text-secondary`     | `text-ink-secondary`     | `#4D4D4D` | `#B5B5B0` | Descriptions, metadata, subtitles               |
| Muted Ink       | `--color-text-disabled`      | `text-ink-muted`         | `#7D7D7D` | `#787873` | Captions, eyebrow labels, footers               |
| Primary Accent  | `--color-accent-fill`        | `bg-accent`              | `#171717` | `#F5F5F4` | Primary buttons, focus rings, active indicators |
| On Accent       | `--color-accent-ink`         | `text-on-accent`         | `#FFFFFF` | `#171717` | Text and icons placed on `bg-accent`            |
| Hairline Border | `--color-border`             | `border-border-hairline` | `#EBEBEB` | `#2E2E2B` | Card outlines, dividers, table separators       |
| Strong Border   | `--color-border-emphasized`  | `border-border-strong`   | `#C9C9C9` | `#454540` | Interactive input borders, total separators     |
| Success         | `--color-success`            | `var(--color-success)`   | `#297A3A` | `#4ADE80` | Active status, confirmations, healthy checks    |
| Warning         | `--color-warning`            | `var(--color-warning)`   | `#B45309` | `#FBBF24` | Warnings, impersonation banners                 |
| Error           | `--color-error`              | `var(--color-error)`     | `#C81E1E` | `#F87171` | Destructive actions, validation errors          |

## Typography

- **Headings (`font-heading`)**: `Montserrat`, `Figtree`, system sans-serif
- **Body (`font-sans`)**: `Figtree`, system sans-serif
- **Code / Monospace (`font-mono`)**: `JetBrains Mono`, `SF Mono`, `Monaco`, `Consolas`, `monospace`

| Role       | Size               | Weight           | Line Height |
| ---------- | ------------------ | ---------------- | ----------- |
| Heading 1  | `1.5rem` (24px)    | `600` (Semibold) | `1.38`      |
| Heading 2  | `1.25rem` (20px)   | `600` (Semibold) | `1.33`      |
| Heading 3  | `1.0625rem` (17px) | `600` (Semibold) | `1.4`       |
| Body       | `0.875rem` (14px)  | `400` (Normal)   | `1.5`       |
| Label      | `0.875rem` (14px)  | `500` (Medium)   | `1.5`       |
| Supporting | `0.75rem` (12px)   | `400` (Normal)   | `1.54`      |

## Layout

- **Base spacing unit**: `4px` (`gap={1}` = 4px, `gap={2}` = 8px, `gap={4}` = 16px, `gap={6}` = 24px, `gap={8}` = 32px).
- **Web Page Frame**: `PageShell` centers content (`max-w-6xl`) with `padding={6}` and `gap={6}`, a top header bar (`HStack justify="between"`), and vertical section stack.
- **Email Frame**: Centered `560px` max-width `<Container>` inside a `#FAFAFA` `<Body>` with `32px` card padding and `16px` mobile gutter.

## Elevation & Depth

Starter Stone uses a **flat, hairline-bordered surface hierarchy** rather than heavy drop shadows:

- Resting cards and sections sit on `#FFFFFF` (`bg-surface`) over a `#FAFAFA` (`bg-canvas`) canvas, separated by `1px solid #EBEBEB` (`border-border-hairline`).
- Transient overlays (popovers, dialogs, dropdowns) use `--shadow-low`, `--shadow-med`, and `--shadow-high`.
- Email containers rely exclusively on `1px solid` borders (`starterLightTokens.colors.border`) since email clients strip `box-shadow`.

## Shapes

- **Inner elements** (`rounded-inner` / `--radius-inner`): `4px` — badges, inline tags, small controls
- **Interactive elements** (`rounded-element` / `--radius-element`): `8px` — buttons, inputs, email callouts, email CTAs
- **Containers** (`rounded-container` / `--radius-container`): `12px` — cards, sections, email card container
- **Pill / Full** (`rounded-full` / `--radius-full`): `9999px` — status dots, circular avatars

## Components

### Web UI Kit (`@starter/ui` / `@starter/ui/web`)

- **Theme & Layout**: `StarterThemeProvider`, `Theme`, `useTheme`, `PageShell`, `SectionCard`, `DataRow`, `EmptyNotice`, `VStack`, `HStack`, `Card`, `Section`, `Divider`.
- **Feedback & Display**: `Badge`, `Banner`, `EmptyState`, `Heading`, `Spinner`, `StatusDot`, `StatusPill`, `Text`.
- **Interactive & Base UI**: `Button`, `TextInput`, `TextArea`, `Switch`, `Accordion`, `Fieldset`, `InputOTP`, `Meter`, `ToggleGroup`.

### Transactional Email (`@starter/ui/email` + `@starter/email`)

Built with tokenized primitives in `@starter/ui/email` (`Document`, `Card`, `Eyebrow`, `Heading`, `Text`, `Button`, `Link`, `Divider`, `Callout`, `Section`, `Row`, `Column`) over `@react-email/components` and `starterLightTokens`.

### Storybook & Storybook MCP

- The shared Storybook app lives in [`apps/storybook`](./apps/storybook). It loads web and email UI kit stories from `packages/ui`, plus stories for `apps/web` components maintained in `apps/storybook/stories/web`.
- Run `pnpm run storybook` (served via Portless; use `pnpm --silent run portless-cli get storybook` to print its URL), or `pnpm run storybook:build` to build the static catalog.
- The `Resources/Base UI` entry links to the upstream [Base UI component documentation and demos](https://base-ui.com/react/overview/quick-start). Base UI does not publish a separate Storybook.
- `@storybook/addon-mcp` exposes component manifests and stories at `/mcp` on the active Storybook URL.

## Do's and Don'ts

- **Do** import UI primitives and kit components from `@starter/ui` in `apps/web` and resolved tokens from `@starter/ui/tokens` in `packages/email`.
- **Do** use Tailwind v4 semantic utilities (`bg-canvas`, `bg-surface`, `text-ink`, `border-border-hairline`) and `@starter/ui` layout primitives (`VStack`, `HStack`, `Card`, `Section`, `Divider`).
- **Do** follow React 19 composition patterns (compound components, explicit variants, no `forwardRef`).
- **Do** pair `StatusDot` with visible text via `StatusPill` so status never relies on color alone.
- **Don't** hardcode hex colors or pixel radii in `apps/web` or `packages/email` templates; always reference design tokens.

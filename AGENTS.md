# Repository Guidelines

## Project Structure & Module Organization
This is a Vite + React + TypeScript app with most code at the repo root.
- `index.tsx` boots the app and renders `App.tsx`.
- `App.tsx` orchestrates the main workflow and state.
- `components/` holds reusable UI pieces (for example, `components/StepIndicator.tsx`).
- `services/` contains AI prompts, pricing, and media utilities (for example, `services/geminiService.ts`).
- `types.ts` centralizes shared types and enums.
- `vite.config.ts` injects env vars and maps the `@` alias to the repo root.

## Build, Test, and Development Commands
Use pnpm from the repository root:
- `corepack enable` enables the package manager shim if pnpm is not installed.
- `pnpm install` installs dependencies.
- `pnpm dev` starts the dev server on `http://localhost:3000`.
- `pnpm build` creates a production build and surfaces type issues.
- `pnpm preview` serves the built output locally.

## Coding Style & Naming Conventions
- Use TypeScript and React functional components.
- Match the existing style: 2-space indentation, semicolons, and small focused functions.
- Components use PascalCase filenames/exports (for example, `GlobalDebugger.tsx`).
- Service and utility modules use camelCase (for example, `audioUtils.ts`).
- Prefer named exports and keep cross-cutting types in `types.ts`.
- Use the alias when it improves clarity: `import { AppStep } from '@/types';`.

## Veo Prompting Guidelines
- Align prompts with Veo basics: subject/context, action, style, camera, composition, lens/focus, and ambience.
- Describe negative prompts as nouns/phrases (for example, `text overlays, watermarks, logos`) rather than "no/don't" instructions.
- Put optional Veo audio cues in `audioNotes` and use quotes for dialogue.
- Veo-native audio is opt-in via the UI and should remain unchecked by default for this project.
- `App.tsx` composes these fields into the final Veo prompt; keep new prompt fields compatible with that flow.

## Testing Guidelines
A formal test runner is not configured yet.
- If you add tests, prefer Vitest with React Testing Library.
- Name tests `*.test.ts` / `*.test.tsx` and keep them near the code under test.
- At minimum, run `pnpm build` and manually verify the core flow (idea -> script -> generation -> result).

## Local Data & Object Storage (Docker Compose)
This project is for personal use and should remain frontend-only (no server required).
- If persistence is needed, run a local SQL database via Docker Compose (for example, Postgres on `localhost:5432`).
- Use MinIO via Docker Compose for object storage (for example, API `http://localhost:9000`, console `http://localhost:9001`).
- `docker compose up -d` starts the local Postgres and MinIO stack from `docker-compose.yml`.
- `docker compose down` stops the local stack.
- Keep all credentials and endpoints in `.env.local` (never commit secrets).

## Security & Configuration Tips
- Set `GEMINI_API_KEY` in `.env.local`.
- Env vars are injected by `vite.config.ts` as `process.env.API_KEY`.
- If no env key is present, the app prompts for it and stores it in browser localStorage via `services/apiKey.ts`.
- Avoid logging secrets or raw responses that may contain sensitive data.

## Commit & Pull Request Guidelines
Git history is not available in this workspace, so use clear, consistent commits.
- Prefer Conventional Commits (for example, `feat: add local storage config notes`).
- PRs should include: goal, key changes, manual test steps, and screenshots or short clips for UI updates.

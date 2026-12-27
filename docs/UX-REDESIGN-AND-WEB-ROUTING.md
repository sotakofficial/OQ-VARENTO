# OQ VARENTO — UX refresh and web delivery map

## Canonical application entry points

The user-facing and owner-facing web artifacts built by the current Docker topology are Expo Web exports from:

- `apps/mobile-user` → `infra/docker/web-user.Dockerfile` → Nginx on port 3000.
- `apps/mobile-admin` → `infra/docker/web-admin.Dockerfile` → Nginx on port 3001.

These are the canonical browser/PWA delivery paths for the current build. They share the React Native screen implementation with Android/iOS; the web Dockerfiles do not build a separate Next.js application.

## Unbundled web-user components

Files under `apps/web-user/src/components/`, including `EmployeesStudio.tsx` and `GrowthAndFactoryStudio.tsx`, are separate web-oriented component prototypes. The current `web-user.Dockerfile` does not copy or compile `apps/web-user`; therefore those components are **not part of the shipped web-user container** and must not be presented as live product screens.

Do not import these DOM/Next-style components directly into the Expo React Native application. To make a feature available consistently on mobile and web, implement its presentation in the canonical Expo app or extract platform-neutral business logic into a shared package and create explicit platform-specific views. Any future standalone web app must have its own package manifest, entry point, route map, build target, tests, and health check before it is added to Docker Compose.

## Shared design tokens

The common palette and font stacks are defined in `packages/sdk/src/design-tokens.ts` and consumed by both Expo applications. The applications use `System` as their native fallback. The custom font files themselves are not bundled yet.

## Quiet UI design direction

- Base background: `#070A12`; restrained surfaces: `#111827` / `#0D1420`; fine borders: `#1B2433`.
- Gold `#D4AF37` is reserved for the active navigation state and primary action, not repeated status banners.
- Arabic content uses natural RTL layout. System fonts remain the safe native fallback. Web font stacks should prefer IBM Plex Sans Arabic for Arabic, Inter for Latin UI, and JetBrains Mono for technical identifiers, then fall back to system sans/monospace fonts.
- The current repository does not bundle those three font files. The stack/fallback is a design target, not a claim that the custom fonts are already downloaded or loaded.
- Conversation is the primary screen. One composer stays at the bottom; secondary tasks, channels, notifications, privacy, billing, approvals, and security controls are moved to navigation or focused secondary surfaces.
- Execution detail and references remain collapsed by default. Technical state is shown once in the screen header where possible.

## Owner employee registry source

`packages/agents/src/registry-23.ts` remains the single source of truth. `scripts/sync-mobile-admin-employee-registry.mjs` copies it into `apps/mobile-admin/employee-registry.generated.ts` before local Expo start/web and before the owner web Docker bundle. The app renders the generated registry rather than a manually fabricated employee list. The existing Metro configuration from the earlier P1-3 package is left unchanged.

## Runtime truth

The interface refresh does not activate providers, employee execution, live audio, publishing, payments, or Production. Existing Sandbox/Mock indicators remain explicit. Sensitive owner operations continue to require server-side authentication and approval; local UI state is not proof of Step-up or authorization.

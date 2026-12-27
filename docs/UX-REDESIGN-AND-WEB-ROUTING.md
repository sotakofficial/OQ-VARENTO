# OQ VARENTO — UX redesign and canonical web routing

## Four independent application surfaces

- User website / PWA: `apps/web-user` → Vite build → `infra/docker/web-user.Dockerfile` → Nginx port 3000 → public root `/`.
- User mobile app: `apps/mobile-user` → independent Expo/EAS package and mobile bundle identifiers.
- Owner web dashboard: `apps/web-admin` → Vite build → `infra/docker/web-admin.Dockerfile` → Nginx port 3001 → public `/owner/`.
- Owner mobile app: `apps/mobile-admin` → independent Expo/EAS package and owner-specific bundle identifiers.

The website builds are not Expo exports. The mobile apps remain independent native applications. Nginx strips the `/owner/` prefix when proxying to the owner web container; the owner Vite build uses `base: "/owner/"` so its assets resolve under that route.

## User web studio integration

The user PWA mounts `EmployeesStudio.tsx` and `GrowthAndFactoryStudio.tsx` only after the user opens the production studio and selects the corresponding view. These components are now part of the `apps/web-user` Vite build instead of being unbundled prototypes.

`EmployeesStudio.tsx` reads employee definitions from `packages/agents/src/registry-23.ts`; it no longer maintains a second manually copied 23-person registry. Its employee trials, memory previews and creation previews remain local Sandbox actions.

The mobile user app has its own native `PersonalProductionStudio` for video Hook/script/Arabic voiceover text/Safe Zones, schedule drafts and partnership notes. It does not call live voice, video, CRM or publishing providers.

## Owner web dashboard and mobile app

The owner web dashboard is a separate React/Vite application. It authenticates against the existing owner login endpoint, keeps the returned JWT in page memory, and calls the versioned owner API with that token. It does not persist JWTs in LocalStorage.

The owner mobile app uses the owner auth realm and SecureStore. It requires `EXPO_PUBLIC_API_BASE_URL` at build time for real login. Without it, the screen reports `missing_credential`. It does not create a Sandbox session to enable sensitive operations.

The authenticated control-plane overview is read-only and returns allowlisted audit fields, approvals metadata and workspace runs joined across tenant/project/employee-agent scope. It does not expose raw outputs, secrets or stack traces.

## Quiet design direction

- Base background: `#070A12`; restrained surfaces: `#111827` / `#0D1420`; quiet borders: `#1B2433`.
- Gold `#D4AF37` is reserved for primary actions and active navigation rather than repeated status banners.
- Arabic content uses natural RTL. Web font stacks prefer IBM Plex Sans Arabic for Arabic, Inter for Latin UI and JetBrains Mono for technical identifiers, with system fallbacks. Custom font files are not bundled in this PR.
- Conversation is the primary user experience. One composer stays at the bottom; the production studio appears on demand.
- Owner approvals, Step-up and Kill Switch status are separated from the director conversation. Approval decisions and Kill Switch activation/release are not exposed until the signed 4-Eyes workflow is demonstrably complete.
- Execution detail is collapsed by default. Technical state is shown once in the header.

## Runtime truth

- The user chat and content studio are Sandbox/local drafts; no external AI, audio, video, CRM, scheduling or publishing provider is activated by these UI changes.
- The owner dashboard can show live server data only after successful owner login and a valid JWT session. Otherwise it remains in `missing_credential`.
- The radar uses authenticated audit events and safe execution metadata; it does not create automatic alerts from mock data or execute remediation.
- Capability proposals do not grant tools. External publishing, browser writes, purchases, charges and payouts remain locked.
- No production deploy, billing update, new secret, live D1 migration or paid fallback is included.

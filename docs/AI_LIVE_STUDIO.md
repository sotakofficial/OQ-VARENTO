# OQ VARENTO — AI Live Studio

Status: **approved scope / not implemented end-to-end**.

The user's separate AI livestream project is to be incorporated as a first-class module inside OQ VARENTO. It is not a separate deployment and must not be mixed with Sotak.

## Product scope

AI Live Studio is intended to support real-time live sessions from the web/PWA on mobile and desktop.

### Creator and session controls
- Create, schedule, start, pause where supported, resume, and end a live session.
- Request camera and microphone permissions explicitly and explain denied permissions.
- Configure title, description, visibility, and session access.
- Show connection state, stream health, session duration, and available viewer metrics.
- Provide a clear recovery path for network interruption and failed publishing.

### AI capabilities
- Support an AI presenter/co-host or original digital character as a live participant.
- Support real-time speech and interaction only when a genuinely streaming-capable speech/model path is connected.
- Allow the AI to respond to audience questions under creator-defined rules.
- Keep AI-generated speech/media distinguishable from prerecorded clips and disclose when responses are delayed or unavailable.

### Audience and moderation
- Provide live audience chat and creator moderation controls.
- Include reporting, blocking/muting, rate limits, and an auditable moderation event history.
- Apply configurable safety rules to text and, where technically supported, live audio/video.
- Provide owner-level emergency stop and session termination controls.

### Owner administration
- List active and recent sessions with tenant-scoped access.
- Manage feature flags, safety policies, reports, and provider health.
- Expose only verified viewer/usage metrics; do not fabricate counts.
- Keep owner administration separate from creator controls and personal user data.

## Free-first implementation constraints

- No paid API, subscription, media delivery provider, or hidden metered service may be enabled without the user's explicit approval.
- Cloudflare Stream Live WebRTC is not treated as a free default: its published delivery pricing is usage-billed. Do not create live inputs or enable billing as part of this scope.
- A browser WebRTC peer-to-peer prototype may be evaluated for small sessions, but it must be labeled as limited-scale. STUN-only connectivity does not guarantee traversal through every NAT/firewall; a TURN relay or SFU may add cost and must be evaluated separately.
- A Worker/Durable Object signaling service is control-plane signaling only; it is not itself a media relay or scalable SFU.
- No recording or replay feature should be exposed until durable storage, retention, deletion, and access-control behavior are implemented and tested.
- The module remains disabled by default until a fully free and operational media path passes security, device, reconnect, and multi-viewer acceptance tests.

## Security and privacy gates

- Publish credentials must be short-lived, session-scoped, and visible only to the authorized host.
- Playback access must enforce session visibility and tenant/account permissions.
- Never put provider secrets or publish credentials in D1 rows, browser source, logs, URLs, or chat transcripts.
- Require explicit camera/microphone permission and visible live indicators.
- Define consent, retention, export, and deletion before recording or replay is enabled.
- Isolate sessions, chat, reports, and moderation records by tenant and session.

## Acceptance tests

1. A signed-in creator can create and end a session; an anonymous or unauthorized account cannot publish.
2. Camera/microphone denial is handled without breaking the rest of the app.
3. A viewer can join only when permitted by session visibility and access policy.
4. Chat is rate-limited, moderated, reportable, and scoped to the correct session.
5. Network loss and reconnect produce accurate state; no false “live” status is shown.
6. AI presenter/co-host is marked unavailable unless its real-time model/audio path is connected.
7. Host credentials cannot be read by viewers or another tenant.
8. Owner emergency stop prevents or terminates publishing.
9. Mobile Android and desktop browser acceptance passes.
10. Usage, cost, and scale limits are documented and remain within the approved free tier.

## Current blockers

- No free, production-suitable media relay/SFU has been selected and verified.
- No live media provider credentials or signaling runtime are configured.
- R2 is not enabled in the Cloudflare account; recordings must remain disabled.
- Real-time AI voice/video generation and moderation are not connected.
- No real live broadcast or multi-viewer acceptance test has passed.

This scope is approved for inclusion in OQ VARENTO. The technical transport/provider decision remains open; no paid provider is implicitly approved.

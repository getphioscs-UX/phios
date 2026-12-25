# Reality architecture · WS-09 RA-0 / RA-1

Explicit contract version upgrade, additive logical v1. No change to frozen routes, providers, persistence, lineage, access or runtime schemas.
Apply content/registry/master-governance.json first. Extend CX-R10 in content/customer-experience-rebuild/{authority/my-reality-workspace-authority-v1,contracts/my-reality-workspace-contract-v1}.json.
Keep /reality/ as Reality entry and My Reality as its personal default. Workspace is embedded in each Reality. No additional destination, registry or writable projection.

## Capability inventory and authority matrix

IMPLEMENTED means an executable path exists. PARTIAL identifies a narrower path.
LOCAL_ONLY and ISOLATED_QA constrain admission. PRODUCTION_ENABLED requires verified live evidence, unavailable here.
MISSING means no general capability found in these owners. DUPLICATE identifies overlapping presentation, LEGACY identifies a compatibility surface.
Flags are necessary conditions only. SQL below identifies definitions under db/migrations, never proof of execution.
API names refer to functions/api/*.js unless stated otherwise.

Capability | Evidence and authority | Reach and limits
---|---|---
Account | account/index.html → account.js, account-hub-r5.js and account-profile-evidence-bridge.js | IMPLEMENTED login and commercial access surface, no subject grant
Account Identity | functions/account/oidc-auth.js, auth/session, 0007 account_provider_subjects and account_verified_sessions, 0009 canonical account person | IMPLEMENTED verified session and linked person have distinct identities
Profile | perspectives/profile/index.html, profile-account-bridge.js, profile-visitor-r1.js | IMPLEMENTED sourced characteristics, session refreshed on persisted pageshow, no account transfer
Personal Evidence | personal-evidence-dossier-r12.js, perspectives/personal/index.html → personal-reality.js → customer-personal-reality | PARTIAL method output requires evidence classification before reuse
Subject Profile | functions/profile/subject-context-r1.js readSubjectWorkspace validates active version and payload digest | IMPLEMENTED six dimensions, bounded discovery of 100, no general editor
Current Reality | customer-current-reality, functions/current-reality/personal-current-reality-runtime.js | IMPLEMENTED current conditions as sourced or reported, no universal multi-subject write
My Reality | reality/index.html → my-reality.js → customer-my-reality GET projections and POST ASK bundle | IMPLEMENTED private read model, POST builds a view without durable observation
Reality Workspace | CX-R10 my-reality-workspace-projection.js under functions/customer-projection, my-reality.html journey mapping | LEGACY technical route and DUPLICATE presentation risk, retain one CX-R10 owner
Subject Workspace | subject-workspace-r1.js → customer-subject-workspace GET list/detail | LOCAL_ONLY with PHIOS_SUBJECT_PROFILE_LOCAL and loopback or ISOLATED_QA for PERSONAL/FAMILY only
Family | SUBJECT_CONTEXT_ACCESS and professional/consent/joint-household-consent.js | ISOLATED_QA scoped view, PARTIAL participant grants
Team | PROJECT scope and dimensions | LOCAL_ONLY projection, MISSING production collaboration
Business | BUSINESS_OPERATIONS and functions/profile/business-subject-authorization-candidate-r6.js | LOCAL_ONLY candidate, sole proprietor remains separate
Institution | INSTITUTION_BUDGET scope | LOCAL_ONLY projection, MISSING institutional policy adapter
Country | publicCountry/Catalog on customer-subject-workspace, functions/profile/public-country-profile-r1.js | IMPLEMENTED public branch before private auth, numerical data requires admission and matching SHA or loopback PHIOS_WORLD_R2_LOCAL_FACTS, otherwise 503
External Reality | functions/customer-projection/external-reality-customer-projection.js, externalContextRef=WORLD_PUBLIC_CONTEXT | PARTIAL contextual projection, ignoring a card mutates local view only
World Context | world/index.html → world-journey-shell-r3.js, account-world-contexts, db/migration-candidates/0018_account_world_contexts.sql | PARTIAL dated country, region, market, industry or global conditions require source and scope, account saving is separately gated
Reality Navigation | functions/runtime/navigation/nav-accepted-batch-* and customer-projection/accepted-navigation-customer.js | IMPLEMENTED NAV 01–30 retain IDs, content and user choice
Reality Orchestration | reality-orchestrate → functions/reality-orchestration/reality-orchestrator.js buildCurrentRealityBundle, createRealitySourceResolver | IMPLEMENTED source/version checks for resolved inputs, reject authority inferred from client bundles
Reality Timeline | functions/runtime/timeline/{timeline-contract,event-append-service,event-versioning}.js, 0002 runtime_events/revisions/lineages | PARTIAL journey events and projected history, MISSING cross-owner corrected timeline
Saved Sources | functions/account/my-reality-saved-sources.js → account-reports, account-method-reports, symbolic-method-readings, account-financial-will-drafts, account-report-questions, confirmed briefs and World | PARTIAL verified symbolic identity + PHIOS_MY_REALITY_SAVED_QA_ENABLED in local/qa/preview, max 20 per lane, no production read here
Professional Workspace | functions/professional/workspace and reports (PWS-I5), access (I3) | IMPLEMENTED assignment/deliverable boundary, no generic access to members
Universal Registry | functions/pws/registry/universal-registry.js and schema, 0005 pws_registry_objects/versions/relationships/restrictions/audit/outbox | IMPLEMENTED reuse references and version history
Subject Relationships | readSubjectRelationships and SUBJECT_RELATIONSHIPS in subject-context-r1 | IMPLEMENTED descriptive edges never substitute for scoped access
Consent | PWS-I8 professional/consent and privacy, joint household participant scopes | PARTIAL purpose-specific, no blanket sharing
Guardian Authority | authorizeSubject rejects requiresGuardianAuthority | MISSING bound owner, keep GUARDIAN_AUTHORITY_OWNER_NOT_BOUND
Permission Grants | financial-purpose-grants.js under functions/professional/consent and db/migration-candidates/0019_financial_purpose_grants.sql | PARTIAL distinct financial purposes, no generic permission migration
Simulation | content/academy/academy-learning-runtime/registries/simulation-registry-v1.json | IMPLEMENTED Academy synthetic branch semantics, MISSING independent Reality integration
Commercial Entitlements | PWS-I2/I4 functions/commerce and membership, 0004/0006 commerce | IMPLEMENTED product boundary, MISSING verified simulation entitlement adapter

## Subject and workspace ownership

Use SUBJECT_TYPES directly. One primary view per subject by default. Restricted secondary views dereference the same canonical version.
Only owner modules write. The PWS SUBJECT_CONTEXT_REF points to the canonical subject. Never promote the six display dimensions to records.

Type | Authority and primary projection | Exclusions
---|---|---
PERSONAL | Account person + SELF source owner, My Reality | only the verified individual, no implied household access
FAMILY | household participants, household conditions and budget | no member originals or inherited roles
TEAM | team mandate, PROJECT conditions | no parent business inheritance
BUSINESS | business delegate, BUSINESS_OPERATIONS | no employee or sole proprietor private records
INSTITUTION | institution delegate, INSTITUTION_BUDGET | restrictions override grant
COUNTRY | WORLD public source, public observation | no personal ownership or write

## Reality Core mapping

S = customer-subject-workspace GET, M = customer-my-reality, P = profile:read + subject version and restrictions, A = verified owner and source admission.
Each row maps a logical concern. No new tables. Recommended owner names specify integration responsibility within existing write boundaries.

RC | Existing authority and schema | API → customer projection | Permission | Gap → owner and decision
---|---|---|---|---
01 Identity | Account 0007/0009, ACCOUNT_REFERENCE | auth/session + S → profile switcher | session + P | multi-account selection → Account reuse references
02 Structure | PWS SUBJECT_CONTEXT_REF, dimensions | S → six lenses | P | primary view selection → WS-09 extend view contract
03 State | RMO current bundle and snapshots | M → currentReality | source policy, A for saved | as-of resolution → Core extend version consumer
04 Resources | subject financial.metrics, evidenceRefs | S → scoped financial summary | P + financial:read | joint budget mutations → Financial extend participant grants
05 Capabilities | Profile growth and potential observations | S → lenses | P + owned evidence | measured vs inferred → Profile extend provenance
06 Constraints | orchestrator reportedContext and unknown | M POST → reading | submitted context only | dated constraint scope → Core extend bundle
07 Responsibilities | PWS case membership and household consent | S → role and relationships | P + current case when bound | obligations and expiry → PWS extend references
08 Relationships | PWS relationships and SUBJECT_RELATIONSHIPS | S → relationship dimension, no full edge editor | P per endpoint | bilateral visibility → WS-09 reuse authorized edge reader
09 Goals | ASK whatMattersMostNow and potential | M POST → navigation | session input, no automatic share | shared vs private wishes → Core extend purpose model
10 Events | runtime_events and source occurredAt | M → history | A per source | deduplication across lanes → Core reuse timeline
11 Decisions | Core selectedPath, selectedAt, selectionSource | M → directions | explicit choice | proof of execution → Core extend action references
12 Continuity | PWS-I6 runtime/continuity and runtime_lineages | M → continuity and review | A and journey policy | revocation propagation → I6 extend recheck

## Permissions and consent

Evaluate authentication, product entitlement when applicable, active subject membership, role, resource and revision grant, explicit consent, purpose, validity window and revocation independently on each use.
Deny unknowns, restrictions, expired membership, guardian blocks and mismatches. No access by purchase, relation, leadership or client ID.
Private questionnaires, personality results, wishes, raw finances, psychological reflections and private simulations stay personal even for family and company owners.
Share only a newly approved common condition with explicit recipient, fields, duration and purpose. Recheck downstream reads.

Operation | Existing basis | v1 boundary
---|---|---
PROFILE_READ | profile:read, SUBJECT_PROFILE_DISPLAY | active ACCOUNT_REFERENCE, matching grant version, OWNER/EDITOR/VIEWER
REALITY_READ | per-source owner checks | separate condition grant, admitted WORLD public observation exception
REALITY_WRITE | intake:write limited to its native scope | dedicated target and purpose, never from read scope
MEMBER_MANAGE | case membership dependency | explicit owner management grant required
BUDGET_MANAGE | financial:read covers display only | separate budget mandate and all applicable participant consents
SIMULATION_USE | commercial eligibility separate | scenario grant plus each input read
REPORT_READ | released report owner and consent | private owner only in v1
EXPORT | no general scope found | separately approved condition only
SHARE | participant purpose grant | separate condition/wish grant, grant and consent recipient must match, delivery adapter pending

## Lifecycle and possibilities

Formation appends sourced versions with subjectRef, source, sourceVersion, effectiveAt (applicable time), recordedAt (ingestion), confirmationStatus, uncertainty, visibility, consentRef and supersededBy (successor link derived from append history).
Unknown dates remain unknown and cannot establish ordering. Preserve originals, conflicts, refusals and historical versions. Current Reality selects admissible effective versions as of a time and a recorded-time cutoff. Navigation only consumes this read model.
Keep user statement, external material, professional report, assessment result, method interpretation, public statistic, simulation assumption and observed event distinct. Preserve native kind and hash. Neither VERIFIED_CALCULATION nor METHOD_INTERPRETATION establishes occurrence.
Historical reality is an as-of view. Future possibilities and hypotheses are conditional alternatives. Simulation state stays isolated. A proposed action needs explicit confirmation to become a plan. Only a separate actual observation with evidence can record occurrence.

Each possibility links a NAV reference, conditions, required resources, dependencies, time window, constraints, supporting evidence, uncertainty and review date.
AVAILABLE has current evidence for all prerequisites. CONDITIONAL has named unmet prerequisites. EMERGING has early supporting signals.
BLOCKED has an evidenced current constraint. CLOSED requires documented end of this specific window. UNKNOWN covers absent or conflicting evidence.
Reassess on expiry or new evidence. Never predict destiny or declare a life direction permanently closed.

## Simulation integration v1

Executable specification in scripts/lib/reality-architecture-v1.mjs. Run node --test tests/reality-architecture.test.mjs.
This local validator has no endpoint or write capability. Accept only decoded JSON. Server supplies trusted clock (epoch ms), synchronous resolver and independent attestation adapter. Neither client flags nor callbacks are authority. Resolve one consistent snapshot per validation, repeat at consumption and before any future commit. Persist previously accepted prefixes immutably server-side and enforce unique run and replay rejection there.

All records require version 1, kind, run, actor, subject and mode. Bind a single participant per run in v1. The following is the complete ordered allowlist for additional fields.

Record | Fields and owner checks
---|---
SimulationParticipation | scenario, revision. Authorize SIMULATION_USE for SIMULATE using session, scoped membership, consent and entitlement
SimulationInputSnapshot | inputs and assumedHours. FICTIONAL has no real input. HYBRID has a real field and assumption. REALITY_BASED has a real field and null assumption. Only one approved weekly availableHours scalar (0–168) with resource, revision, field and hours. Require SIMULATE read and SOURCE_FIELD attestation of owner value and field permission
SimulationOutcome | simulatedHours only, hypothetical consequences stay in run
RealityActionProposal | proposedHours, target and revision, no plan write
ConfirmedAction | confirmationRef, confirmedAt, explicit human approval binding entire proposal prefix and separate PLAN write check
ActualObservation | observationRef, effectiveAt, recordedAt, OBSERVE write check and independent owner evidence after confirmation. Attestor verifies event time, original evidence, sequence and actor against owner records

No automatic promotion or inferred consent. Only the Reality owner may append independent facts. Never pass raw profile, report, identity data or private questionnaires to the engine.
## Product boundary · Owner alignment R2 (2026-12-20)

PHI OS Reality Simulator is the single customer-facing product. Reality Navigation (NAV 01–30 and Volume VIII Reality Navigation) provides its theory and method. Reality Play is an interactive experience inside it. No separate Navigation product, subscription, entitlement, engine or workstream. Preserve Explorer, Intelligence and Advanced as existing tier references pending explicit commercial mapping. No Workspace SKU, catalog rename or activation.

WS-09 coordinates Account/authentication, Subject Registry, Profile and Assessment authority, actual Reality state, workspace, membership, permissions, consent, guardian authority, history, authorized input projection and confirmed real-life actions through existing owners.
Simulator owns situation exploration, Navigation method execution inside simulation, future alternatives and reachability, rules and engine, personalized boards, gameplay, multiplayer, persistent worlds, simulation decision history, consequences, reflection, debrief and proposed actions. A run ID never identifies a subject. No real-world delegation between players.

Migration dependencies to preserve before any adapter change:

- content/runtime/reality-navigation-engine/{contracts,registries,fixtures} feeds scripts/lib/reality-navigation-engine foundation, decision support (including buildScenarioSimulationSet) and integration/feedback. Reuse this chain. scripts/check-master-a-batch4-rne-reuse.mjs exercises all three. Preserve the RNE W0–W14 checks and freeze evidence.
- functions/runtime/navigation/nav-accepted-batch-06-runtime.js supplies accepted-navigation-customer.js and the My Reality projection through 30. Keep reading-navigation-contract.js, navigation-path-rules.js, nav-contract-freeze.js and reality-navigation.html compatible. Preserve the existing journey stage and public identifiers.
- customer-navigation-handoff GET/POST reopens and saves via canonical-navigation-handoff.js. Preserve owner and version checks on prior selections. Keep account-report-navigation and academy-navigation consumers separate pending dedicated compatibility tests. Retain content/production-closure/live-customer-commercial-convergence/reality-navigation-network-r1 historical acceptance.
- Before migration, compare old and proposed projections on the same accepted fixtures, replay saved handoffs, verify bilingual deep links and preserve refusal, lineage and professional review. Only purpose-limited, authorized, versioned adapters may cross the boundary.

## Isolation review and release blockers

Reproduction for RA-2 using the actual /reality/ modules with local mocked endpoints: seed personal report and history markers and four synthetic subject labels. Load FAMILY, delay TEAM until BUSINESS loads, switch to INSTITUTION, change language and refresh. Then push a FAMILY history entry and go back and forward. Dispatch phios:subject-access-changed, deny further requests and dispatch phios:account-logout.
The delayed TEAM response did not replace BUSINESS. Markers stayed in hidden personal DOM, absent from subject detail and visible text. The synthetic history sequence left FAMILY in the URL with INSTITUTION selected. Access invalidation cleared detail but retained all four names. Following logout and denied reload, markers and switcher disappeared while a subject query could persist. Treat these as browser fixture findings, not claims about live customer data.

- Initial load and refresh start independent personal, subject catalogue and SELF picker requests. The switcher waits for discovery before hiding selected personal sections. Empty/failed discovery returns early. Deep links need a fail-closed loading state. Hidden DOM and currentView remain personal data in memory.
- Subject detail increments sequence and clears old content before fetch. Late detail replies are ignored. The initial list and personal load have separate lifetimes. Language mutation reloads an active detail, while an in-flight initial detail can keep the old locale. Personal locale rendering reuses currentView.
- replaceState updates subjectId. My Reality popstate restores tabs. Subject selection lacks corresponding history and persisted pageshow reauthorization. Profile bridge rechecks session only. No-store reduces HTTP reuse but cannot clear a restored DOM.
- Logout invalidates detail, drops private options, resets the URL and reloads My Reality. Picker removes itself. Listeners installed after catalogue fetch cannot cover every early logout. Access change resets detail but retains catalogue labels. Membership exit needs a server recheck and reliable invalidation signal even without a client event.
- Subject detail constructs an explicit view, filters ownerSubjectId/public evidence, authorizes both relationship endpoints and gates financial metrics. Account reports, history and saved sources come from separate readers. No automatic account merge found in the subject handler. This does not establish isolation of the entire page. Audit navigation constraints, dynamic controls and all restored state before enabling more types.
- functions/_lib/isolated-customer-scope-r1.js requires isolated QA, approved Access context, pinned D1 and READ_ONLY maintenance. Native authentication remains separate. functions/_middleware.js additionally checks PHIOS_ISOLATED_SELF_SUBJECT_WRITES for account-self-source-bindings. The C3 service limits selection to SELF, active consent and owned PERSONAL subjects. No inferred production admission.

## Gap roadmap

Stage | Owner and exit evidence
---|---
RA-2 | WS-09 + UI owner coordinate a single selection lifecycle. Gate deep links before personal paint, discard stale list/detail/account responses and clear labels. Exercise denied discovery, back/forward, persisted restore, locale races, logout, revocation and member exit with two synthetic sessions
RA-3 | PWS-I8 + Account bind purpose, recipient, expiry and membership invalidation across sources. Prove report, export and cache denial after revocation. Keep guardian block
RA-4 | WS-09 + Profile bind primary view to versioned references and validate all six subject projections
RA-5 | Core append sourced formation and correction links. Replay both effective and recorded cutoffs
RA-6 | RMO resolve current state with conflicting and missing evidence visible
RA-7 | Financial + PWS verify shared budgets and wishes with participant consent and sole proprietor separation
RA-8 | WORLD verify coverage, units, source date, digest and public admission per observation
RA-9 | Navigation validate six possibility states, review dates and stable NAV 01–30 lineage
RA-10 | Simulator + WS-09 implement trusted scalar resolver, replay control and three-mode interoperability without reality writes
RA-11 | Core + PWS-I6 prove distinct confirmation and observation receipts through timeline replay
RA-12 | Release owner review isolated QA, bilingual accessibility, privacy, entitlement and rollback evidence before any separate production authorization

## RA-3A R1 | Account and server session authority

Account owns the sealed login cookie, active user and verified session row. Reality reuses that authority. GET /api/auth/session with X-PHIOS-Session-View set to 1 adds sessionContext. Anonymous responses carry null. Verified responses carry version 1, ref and expiresAt (cookie ceiling in Unix milliseconds). The legacy response stays unchanged. The opaque comparison value is scoped to origin, purpose and login. It rotates on every new login, including a return to the same account. No account identifier or session credential belongs in the view, storage, URL or cross-tab signal.

Reality requests send X-PHIOS-Reality-Context as an optional precondition. Middleware resolves the cookie and checks issuer, session, user, active status, expiry and revocation on each request. A mismatch stops dispatch with 409. Matching or omitting the header grants no access. Domain handlers still check their own permissions. Earlier revocation or expiry in the database always takes precedence.

The subject controller owns the request lifetime. Replacement, logout, loss of connectivity, unavailable authentication and invalid context clear private content, abort pending requests and discard stale results. Personal projections, source selection and navigation share that lifetime. Language and public World context survive. Account tabs send hints without identity. Receivers revalidate without rebroadcasting. Page restoration, focus, visibility, reconnection and a timer (up to 60 seconds while running, bounded by expiry) provide recovery. Background throttling and suspended pages can delay checks. There is no remote push or global sign-out on replacement.

For RA-3B reserve a server-only decision per subject, resource, participant and purpose with membershipVersion, permissionVersion, consentVersion, participantBinding, revocationStatus and effectiveExpiry (earliest applicable deadline). Re-evaluate these from their respective authorities before projection. No grants, guardian overrides or changes to Simulation v1 follow from this session view.

Local evidence combines tests/reality-session-r3a.mjs (synthetic provider and in-memory SQLite) and tests/reality-isolation-r2.mjs (intercepted Chromium, including simulated restoration). Live provider, remote device propagation and native back-forward cache eviction remain outside this evidence.

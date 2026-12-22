# PHI OS Reality Simulator · WS-10 · R13.1

Additive local engineering foundation under GOVERNANCE.md and content/registry/master-governance.json.
Owner WS-10. R13A overrides the broad example records in R13 §04. No production admission, UI,
SKU, real subject, persistence service, or change to NAV 01–30, Volume VIII or Reality Play ownership.
Run `node --test tests/reality-simulator.test.mjs` from the repository root.

## Integration decision

Read-only inspection of 4a94e5f890d6cbd55339e073626005fd63714a60 using Git objects for
docs/reality-architecture.md, scripts/lib/reality-architecture-v1.mjs and tests/reality-architecture.test.mjs.
Absent from base 9a14314485d876d7d5a07b950dcf68f5afb35775. The ordered local validator checks
version 1, kind, run, actor, subject and mode throughout one actor's prefix. It has no endpoint.
No material discrepancy between those four documented records and their validator was found.

| Candidate and tests | WS-09 checks | WS-10 boundary and open dependency |
|---|---|---|
| SimulationParticipation, O and N | scenario and revision, SIMULATION_USE for SIMULATE, entitlement plus verified session, membership, role, scoped grant and consent | Local A and B are fixture handles only. WS-09 owns server resolution and replay prevention. |
| SimulationInputSnapshot, N | inputs and assumedHours. FICTIONAL has no source, HYBRID one availableHours and an assumption, REALITY_BASED one availableHours and null assumption. Whole weekly hours 0–168. Source requires resource, revision, field, hours, REALITY_READ for SIMULATE and SOURCE_FIELD attestation. | Only FICTIONAL starts. Other modes remain denied until WS-09 supplies the trusted source and clock. |
| SimulationOutcome, N | simulatedHours only. Additional fields rejected. | The journal, simulated money and alternative futures remain internal. Joint RA-10 interoperability pending. |
| RealityActionProposal, P | proposedHours, target, revision. Confirmation separately requires PLAN write and explicit attestation. Observation needs OBSERVE and independent evidence. | Review suggests optional discussion only. WS-09 owns confirmation and observations. |

Private records require personal ownership. Shared conditions require explicit sharing. Expired, revoked,
restricted, guardian-blocked or mismatched records fail. Public Country observation cannot grant simulation.
The native display policy in functions/profile/subject-context-r1.js and the isolated branch in
functions/api/customer-subject-workspace.js confer no simulation permission. No substitute authority here.

## Reuse and gaps

- Preserve scripts/lib/reality-navigation-engine/rne-navigation-decision-support-v1.mjs and its validation-only
  scenario-simulation-contract-v1.json. Academy W22 simulation-registry-v1.json covers synthetic branches.
  Neither supplies room lifecycle or authority. No verified live multiplayer adapter was found.
- functions/financial/calculation-runtime/range-arithmetic.js handles uncertain values. This bounded
  fixture uses exact MYR sen only. There is no projection from a real financial draft.
- reality/index.html loads my-reality.js. The historical data-rw-stage expectation belongs to the
  workspace owner. Preserve the gate. No change to functions/_middleware.js or Account entry.
- Read canonical ECR deck v2.0.0 only. REVIEW-T04-FAM addresses competing time commitments,
  excluding cash shortage alone. REVIEW-C02-FIN addresses optional spending, excluding essential costs.
  Both await bilingual and semantic approval. No teaching effect, random configuration or assessment.

## Local execution

The trusted test harness creates room(), supplies monotone fixture time and retains join and revoke.
Only a returned seat handle goes to a synthetic participant. Joining means accepting the shared synthetic
budget and A's clock role. B's time and transport require a separate agreement. Solo marks B as computer
and only auto-accepts zero cover. The keyed die selects a location, never consent or a monetary reward.
F01 uses one repeated monthly slot arrangement from month two. Unassigned gaps use the agreed transport
budget. F02 independently suspends all income over six months. Ledger totals are household aggregates.
No tax, interest, loans, internal transfers, foreign currency, personal wallets or inferred probabilities.

Commands use runId, branchId, rev, id, type and optional private reason. Offers and counters additionally
take route and slots. The reducer applies a cloned command atomically. Duplicate requests return the
original receipt reference with a fresh view. Saved command prefixes are private in-memory fixtures.
Restore replays locked rules. Older checkpoints are read-only. Expiry, departure and revocation clear
stored views and branches. Previously received copies cannot be recalled. A fork uses the first month
checkpoint and hypothetical agreement. Changed costs start a new scenario. No branch can commit back.

Scope is single-process synthetic testing. No cross-device, durable restart, real invitation, browser
accessibility, remote race or customer report acceptance. No migration of old saves. Reject unavailable
versions. Any additional rule set needs a new version, positive and negative tests and owner review.

## WS-10 R13.1 participant privacy correction

This FICTIONAL harness is a local test boundary. Keep room controls separate from participant handles.
The harness creates an opaque participant with participant(), issues a single-use authorizeFixture
ticket for this room, seat and expiry, then passes that ticket to join. A ticketless join always creates
a new anonymous participant. A seat is a role. An assignment is one occupancy of that role. The
returned handle only operates while that assignment is live. Restart invalidates handles and tickets.
To reopen personal history the harness must explicitly reauthorize the same participant for the same role.

The trusted command prefix records the participant and assignment independently. Replay uses those
original bindings. It cannot restore a grant. Only the owner's decisions appear in the journal. Only B
with the relevant owner binding sees study effects. Shared projections keep the household ledger,
schedule, common event references and generic review. Pending approval never reveals a private goal.
Any accepted but unexecuted month-one plan is cancelled on replacement. Already posted months stand.
The wire revision is scoped to the assignment. Request IDs are deduplicated within that scope.
Private saves and branch results are scoped to the current assignment and cleared at restart or
invalidation. An anonymous restart can reopen the current shared waiting screen via the waiting alias.
An exact retry of the last reason-free guest clock step can return the public ledger posting only.
Neither mechanism restores private rows, grants, old handles or effects.

WS-09 integration requirement for a future SimulationParticipation revision: provide a trusted,
run-scoped participant reference, a distinct seat assignment ID and lifetime, current session and
revocation version, purpose, permitted fields and explicit history scope. Revalidate at join, command,
retry, replay, event delivery, save, restore, branch and review. Require fresh proof of continuity
before permitting historical access. Keep immutable ownership and shared effects separate. Do not
infer identity from a seat, command ID, receipt, run ID or save. Legacy unowned records cannot be
attributed by position. The inspected single-actor v1 validator does not grant multiplayer access.
No production identity, client token format or second contract is defined here.

## R13B ? synthetic quote changes

F03 runs the same RB-02 calendar and RB-06 monthly ledger as F01. Provide price in MYR sen
per uncovered slot on offer or counter. Allowed F03 values are 6000, 8000 and 10000.
An omitted offer price defaults to 8000. A counter with no price keeps the current quote.
Each new proposal replaces the previous terms and removes any scheduled start. It creates no
posting. The other seat must confirm the new revision. Retries cannot restore superseded terms.
Only the agreed quote settles in months two and three. F02 remains a separate six-month stress case.

The F01 benchmark stays fixed at 8000. Its pre-existing private cost experiments are separate
learning assumptions outside the benchmark. F03 applies its three-price restriction to private
experiments as well. A fork defaults to the currently proposed price, labels a different price
NEW_SCENARIO and retains the comparison price. Hypothetical agreement has no shared authority.
Only the authorized B participant sees the 360-minute threshold and cost of freeing enough slots
over the two months. Losing a study window is neither a diagnosis nor a card selection.

The R13B review workbook adds 12 priority, 78 conditional and 390 standard candidates to the
review index. All 480 remain pending and disabled. R13's two review references are historical.
Only IDs, review priority and status are used. No private triggers, card content or scoring rules
are imported. Workbook sheet 04 labels optional actions as privacy fields. Use rulebook privacy
boundaries instead. The other eight boards remain non-executable designs.

## R13B final evidence before R13C

At 757cb61f66be8a811c30d5a1b960aec21eb334f8 one uninterrupted npm run check
finished with exit 0 on 2026-12-21 from 13:30:40 through 15:29:43 UTC+8.
WS10-R13B-uninterrupted.txt and its companion log are retained outside Git.
Sparse checkout materialized the tracked dist tree 8c06795a4ec985d30a6ec74d32511c59a0f453dd
shared with main. PTRC-W10 checked 34 source hashes. The separate Pages build
and publication checks passed. Pages output is distinct from tracked dist.

The independent npm run check:reality-workspace-current still expects UNDERSTAND
in reality/index.html. Compare 4188ce3cb33fc4bb0ddf80b29a4ab546a74841d6
(HTML 974a7ba1c6b7d368ab0b63b7e50a54660f0fee3d) with the replacement at
400ac5eed99fb73d7db085e1df3394933dd2fb57 and main/R13B
(HTML eba769c42b65466eaba604601f1a2361082c594e). The checker
scripts/check-reality-workspace-canonical-current.mjs retains blob
349ecd01c1d11da81b3e194a5dac45a8924360b3. This historical workspace gate
is separate from the full check. Neither file changed here. WS-09 owns reconciliation.

## R13C identity formation and boundaries

Use room({scenario:'LIFE',seed:47}) with synthetic fixture handles only. LIFE@1
uses rules R13C.1, the existing start, assignment checks, revision and idempotency,
private command log, posting arithmetic, checkpoint replay and restart. Each owner
within a seat has a separate 36-month clock. The room shares presence, pause, end
and revision. Activity counts may therefore be observable. No partner can read
the private card, answers, ledger or reasons. Only fresh authorization for the
same synthetic participant and seat can resume the same history. Saves are
assignment-limited. LIFE rejects household forks. F01 and F03 retain their own
private comparisons. There is no server persistence or identity proof here.

Form a target career and select or deterministically generate a home. Seeded
keys fix household, task ordering and handoff windows independently of turn
interleaving. Age starts at 24 by default and increases each 12 months. All
money below is **fictional MYR sen**, all durations are invented monthly minutes.
These values have no wage, credential, clinical or country evidence status.

### Career rules and family matrix

Challenge the target by selecting the earlier of two jobs (40), scheduling
0–30 units (one point each) and choosing the matching handoff window (30).
Only scores above 70 qualify through the existing fictionalChallenge rule.
A valid failure gives paid helper work at 210000 and requires a correct priority
and handoff drill before retry. Missing or malformed answers have no effect.
A transition requires a new occupation, no arrears, 60000 cash and room for
study and work. The drill costs a month without income and 60000 tuition.
A new challenge follows. Prior qualifications, balances and journals persist.

| Career | Pay | Alternative | Opportunity | Minutes | Skill threshold | Bonus | Shock loss % |
|---|---:|---|---|---:|---:|---:|---:|
| Nurse |420000|wardAssistant|mentorShift|840|2|42000|5|
| Teacher |380000|classHelper|workshop|960|2|36000|10|
| Freelance designer |450000|studioHelper|milestone|1200|3|80000|40|
| Shopkeeper |400000|shopAssistant|bulkOrder|1320|2|54000|30|
| Delivery driver |350000|dispatchHelper|extraRoute|900|1|33000|25|
| Business operator |510000|officeAssistant|supplierDeal|1440|3|95000|20|

| Home | Obligation | Duty | Optional relief | Town time with support |
|---|---:|---:|---:|---:|
| Independent living |0|180|0|2100|
| Single caregiver |95000|1320|240|1200|
| Dual income household |40000|600|360|2040|
| Multigenerational household |70000|960|480|1800|
| Geographically separated household |80000|1080|120|1320|

The tests cross every row of both tables. Household costs are the player's
share. Support frees time without introducing another person's income.
Town, city and remote cost 150000, 220000 and 125000 with commute 120, 300
and 420. Subtract duty and commute from 2400 and add available relief.
Initial reserves are 100000, 500000 or 1200000. Skill 0–5 plus foundation,
diploma or degree bonus 0/1/2 affects opportunity access only. Study costs
600 minutes and 60000 for one skill point. A third-month downturn adds 10%
to essentials and blocks high-exposure opportunities at 30% loss or above.
Goals compare net reserves with three months of costs, skill with four or
remaining time with 1200. Each monthly entry records its conditions and costs.

Private card.links reserves board IDs, a possible mission and a reflection goal.
Inspect next.choices and opportunity.blocked before offering any action. Teaching
is empty and assessment UNKNOWN. No runnable board flag, mapping or ECR rule
changes. Future dice, stages, games, cooperation, alternative lives and assisted
reflection require further design and authorization.

### Scenario evidence in tests/reality-simulator.test.mjs

| Case | Numerical or isolation check |
|---|---|
| F04 | All 30 packages qualify at 71. Scores 69 and 70 fail. A nurse helper carries 5000 arrears and reaches 100000 after retry. Conflicting duplicates and wrong drills leave progress intact. |
| F05 | At age 24 under stable conditions workshop ends at 766000 and mentor shift at 812000. Crossed actions fail. |
| F06 | Equal teacher pay leaves 660000 or 565000. Care support raises 780 free minutes to 1020, restoring access to a 36000 workshop. |
| F07 | Year-one designer balances are 4100000 regular, 4780000 after two study months or 5060000 with early access. |
| F08 | Month three deducts 21000 and 15000 for a town nurse vs 120000 and 31500 for a city shopkeeper. The latter ends at 203500 or 1303500 by opening buffer. |
| F09 | Teacher to designer preserves the first posting, drops to 520000 during study and reaches 820000 after resuming work. Month 37 is refused. |
| F10 | Fresh B sees no predecessor card or journal and cannot reuse commands or saves. Reauthorized owner replays identical records. Seeded families cover all five homes. Real modes and profile fields fail closed. |

## R13C asset recovery inventory

Read-only baseline 9a14314485d876d7d5a07b950dcf68f5afb35775, also present at R13B 757cb61f66be8a811c30d5a1b960aec21eb334f8 unless marked WS-09. Reuse levels describe the Simulator boundary. File presence and registry status alone do not establish live access.

| Asset and authority path | Existing capability | Permitted reuse and limit | Missing interface and proposed use |
|---|---|---|---|
| Questionnaire · PRF, content/profile/freeze/self-assessment-instrument-freeze-v2.json and content/professional/profile/assessment/self-assessment-instrument-v2.json | Frozen self-assessment and separate scoring contract | Reference only. No item, response or score import | Purpose-limited voluntary signal adapter pending. Fictional task answers stay separate |
| Profile · functions/profile/profile-foundation-runtime.js | Source classes, normalization, consent checks and signal envelopes | Reference only. Never create profile observations from play | Owner-authorized projection needed for any future opt-in context |
| Career and occupation · functions/profile/academic-bridge-runtime.js and content/profile/academic/onet/contracts/onet-career-exploration-normalization-contract-v1.json | Provider career details, tasks, RIASEC interest matches and Job Zone | Terminology only. No provider calls, job guarantees or eligibility inference | No approved simulator transfer. Keep fictional tasks distinct from O*NET |
| Education · same O*NET normalization contract and content/academy/academy-learning-runtime/contracts/assessment-contract-v1.json | Preparation context and Academy objectives. No general education transcript adapter verified | Partial concept only. No qualification claims | Use synthetic education choices pending an education evidence owner |
| IQ and cognitive assessment · content/profile/academic/reasoning/reasoning-bank-authority-v1.json and functions/profile/academic-bridge-runtime.js | 25-task sample with explicit non-IQ limits | Excluded. No testing, diagnosis, norming or job gate | No validated IQ integration. No simulator need for one |
| Big Five · content/profile/academic/ipip/ipip-big-five-50-v1.json and content/profile/academic/ipip/ipip-scoring-contract-v1.json | IPIP self-report with instrument-specific scoring | Excluded from simulation inputs and career decisions | No simulator permission. Preserve instrument owner |
| 16 Personality · content/professional/profile/registries/external-profile-provider-registry-v1.json | Separate 16P_NERIS and MBTI_OFFICIAL external provider families | Bounded external results only under Profile. No first-party re-scoring or game use | No admitted game adapter. Never infer personality |
| PHI Configuration · content/embodied-configuration/v4-1/ecr-human-runtime-v4-1-authority-freeze-v1.json | Frozen Human Runtime Configuration layers | Naming and ownership reference only | No game interpretation grant. Reserve a future reviewed teaching link |
| 48 PHI Cards · content/ecr-phi-card/ecr-phi-card-deck-registry-v2.json | ECR customer presentation identities, random draw forbidden | Direct read of IDs/version via teachingIndex only | 480 unapproved pairings. No selection, triggers or scoring |
| ECR · content/embodied-configuration/ecr-theory-authority-v1.json and functions/embodied-configuration/ecr-canonical-projection-runtime-v2.js | Theory and method-specific calculation/projection | Reference only. No execution or semantic rewrite | No authorized assessment bridge. Keep fictional reflection independent |
| Reality Navigation · functions/runtime/navigation/nav-accepted-batch-06-runtime.js and content/runtime/reality-navigation-engine/contracts/scenario-simulation-contract-v1.json | Accepted chain through NAV-30 and separate validation-only RNE W8 | Preserve method, identifiers and bounded choice. No customer handoff writes | No authorized game-to-handoff mapping. Future reviewed links only |
| Volume VIII · content/knowledge/structured/successors/master-a-v2-batch4/book-viii-identity-reuse-v1.json | BOOK-8 Reality Navigation, Part 15, navigation and continuation | Identity reference only. The older content/registry/books.json also labels BOOK-5 Reality Navigation | Preserve both histories. No manuscript or node entitlement inferred from a title |
| Financial Intelligence · functions/financial/calculation-runtime/financial-calculation-runtime.js | FCR cash flow, liquidity, education funding and ranges | Conceptual only. No actual balances, drafts or report calls | No fictional settlement adapter. Keep exact synthetic amounts on the simulation ledger |
| World and Country · functions/profile/public-country-profile-r1.js and functions/_lib/world-country-evidence.js | Country evidence, public projections and historical observations | Reference only. No country-specific wage or cost claims | No admitted local cost feed. Use named fictional conditions |
| Academy · content/academy/academy-learning-runtime/registries/simulation-registry-v1.json and contracts/assessment-contract-v1.json under the same runtime | W22 deterministic synthetic branches, W24 assessment definitions | Reference only. No course credit, learner state or entitlement | No approved task-to-lesson link. Keep practice local |
| Knowledge · functions/knowledge-runtime/knowledge-completion-runtime.js and content/knowledge/completion/book-completion-registry-v1.json | Coverage read model, distinct from source admission | Reference only. No manuscript access or invented citations | Link only when approved canonical source references exist |
| Subject Workspace · functions/profile/subject-context-r1.js and functions/api/customer-subject-workspace.js | Scoped PWS read projection, restricted isolated subject path | No profile grant or subject creation. Synthetic family is a scenario | WS-09 must resolve purpose separately before any real context |
| SimulationInputSnapshot v1 · WS-09 validateRun, test N | One weekly scalar, or empty source for FICTIONAL | No runtime binding. Monthly life assumptions never stand in for authorized weekly hours | Trusted field resolver and attestation outstanding |
| SimulationParticipation v1 · WS-09 authorize/validateRun, tests N/O | Single actor and scenario revision | No multiplayer grant. Private synthetic ownership only | Participant binding, assignment lifetime and refreshed history scope needed |
| SimulationOutcome v1 · WS-09 validateRun, test N | simulatedHours only | No export of identities, tasks, finances or history | Future scoped outcome adapter requires owner review |
| RealityActionProposal v1 · WS-09 validateRun, test P | proposedHours, target and revision, distinct from confirmation | No real plan or observation | WS-09 owns confirmation, write authorization and independent evidence |

WS-09 evidence is read from docs/reality-architecture.md,
scripts/lib/reality-architecture-v1.mjs and tests/reality-architecture.test.mjs. The RA-3A object
6d1adc719a22a7d1ee9c9f648cc11173f7fc3fca retains the validator and test blobs from
4a94e5f890d6cbd55339e073626005fd63714a60. Its session context is a freshness
precondition only. RA-3B proposes server-side membership, permission and consent versions,
participant binding, revocation status and earliest expiry. RA-3B and RA-3C are on hold.
No implementation, session context or credentials imported. Existing cross-stream
ACCEPTED_CX_SOURCE_DRIFT is outside this module. Coordinate admission metadata by owned entries.

## R13D R2 · PHI OS Reality Simulator

Explicit contract version upgrade for local FICTIONAL validation. R13C
d4eead83970ed3852188ca2df2409e6062f54925 passed one uninterrupted npm run check
on 21 Dec 2026, 16:30:45–18:35:12 MYT, exit 0, fixed clean HEAD. The separate
workspace UNDERSTAND check reproduced exit 1. It did not block the full command.

One journey binds all ten rulebook dimensions. No theme, primary or secondary
board, independent era, parallel-life start or purchase selector. RB identifiers
remain internal. The historical F01–F03 and LIFE@1 fixtures remain accessible
to regression callers. LIFE@1 / R13C.1 retains its independent clock and
36-month cap. Saves stay in their original room and version. There is no
upgrade or client state import. WS-09 retains NAV 01–30, real world inputs,
consent and action confirmation. The 21-row inventory and four contract limits
above still apply. No ECR calls or teaching grants.

### Clock, decisions and private state

Use room({scenario:'FOUR_GENERATIONS',seed:47,participation:'solo'}) for
FOUR_GENERATIONS@1. Commands carry version R13D.1 alongside the existing
room, branch, revision and assignment-local command ID. Only the test harness
generationFixture can inject a shorter span, absolute review months or a
fixed die tape. Its fixture options never enter the ordinary command API.
All sen, costs, ages and minutes are invented validation inputs.

- A starts. Each authorized seat forms a new character and submits the existing
  40/30/30 challenge. A failed challenge gives helper pay in this scenario.
  LIFE retains its own complete remedial training and career transition loop.
  Each chapter has independent goals, skills, opening assumptions and finances.
- Industry, internet, supply disruption and automation share one timeline.
  Four synthetic spans of 480 months from age 240 to 720 months have no
  genealogical date meaning. Room month never rewinds. Chapter month and
  personal age reset at handover. The wall clock only controls access.
- A rolls. Each active player confirms the same 1–min(face,5) step plan.
  The category is industry, community or learning for adjacent pairs of faces.
  Seed keys separate version, run, chapter, die index and personal task.
  Fixed world months do not depend on those draws. No opportunity is awarded
  in transit. Stops discard remaining movement and preserve month modulo 12.
- Tick and travel share the same monthly posting function. The order is seat A
  then B income, obligations and arrears, invoice due, world closure, scheduled
  review, retirement, then ordinary landing if applicable. Test reviews are
  restricted to the first chapter. A required response precedes retirement
  when both fall in the same month. World IDs use absolute month and event.
  Ledger keys use absolute month and character subject. Restoring a stale
  checkpoint returns a private review only. The command revision differs
  between manual and fast travel because their command counts differ.
- Station order is departure, workshop, market, station, academy, neighbourhood,
  square, port, clinic, garden, studio and lighthouse. Fees and available
  actions vary by station. Opportunity claims use generation, station, category
  and career. One main action per seat per landing. A private compare uses
  a discarded draft with no new roll or partner vote. Explicit early end
  preserves outstanding items and never grants completion.
- Only the current authorized participant and seat can see the character,
  task performance, decisions and training window. The private audit can
  review that participant's earlier postings across generations. The next
  character receives none of those accounts. Seat replacement cannot reuse
  that history. Loss of membership invalidates unsettled approvals. Resumption
  requires fresh fixture authorization. The fixture host is trusted and
  private. No real service, authentication or production save is provided.

### Three handovers

Give records the outgoing character's disposition and route. Receive is a
separate incoming-role decision by the authorized player. These are fictional
roles played by one participant per seat. Relative, apprentice and community
routes all work. Each positive transfer removes one pattern book from the
source, records its ID, chapter endpoints, disposition and receipt, and makes
it available only to that participant's next character. Refusal or abandonment
retains it at source. Adaptation invalidates original completeness. A lapsed
verification stays invalid. At the start of chapter four the player may
inspect the left pocket. Verification costs 60 minutes and requires three
verified transfers of the same complete asset. A sample costs 6000 and 180
minutes. Asking costs 2000 and 120 minutes. There is no automatic bonus.

### F11–F19 and endurance evidence

F11 tests every die and step pair plus malformed values. F12 stops at 18 and
30 with six months carried. F13 compares 120-minute nursing and 240-minute
design responses. F14–F15 isolate a 300000 fund, 60000 enrolment, two
1800-minute periods and a 360-minute care gap per period. F16–F17 cover
checkpoint, replay, replacement, revocation, board wrap, retirement and exit.
F18–F19 use the 5/4/6/2/1 tape. Steps 1/3/5/1 spend a coupon then 12000
and finish at 228000. Steps 1/3/4/1/1 earn a second coupon and finish at
240000. Both can apply. Extending the latter third move to five permits only
the final training action at age thirty. No route grants admission.

The 1920-month test compares every posting and the whole final projection
except command revision. There are four retirements, three transfers of play
and one finish. Normal-room final save, restore and restart are tested too.
The short calendar ending chapter three at month 18 retains an outstanding
invoice explicitly. Only that chapter's month 19 can settle it.

### Third generation east coast closure, a single synthetic incident

| Dimension | Causal evidence and alternative |
|---|---|
| RB-10 World | Month 18 closure holds movement even across different step plans |
| RB-05 Enterprise | Procurement changes to a local tender with an isolated customer payable |
| RB-01 Entrepreneurship | A or B can submit the first local bid or decline with zero transfer |
| RB-03 Business | The trusted shop role separately selects, agrees and dispatches. Insufficient funds roll back all postings |
| RB-04 Relationships | Slot 1 requires each selected driver to release an old commitment. Slot 2 requires fresh terms |
| RB-09 Team | A and B compete for one contract or split a relay. Missing approval blocks dispatch |
| RB-02 Family | Different protected family windows leave A 2160 and B 2040 available minutes before transport |
| RB-07 Career | B solo leaves 1680, below 1800. Relay leaves 1860 and permits application only |
| RB-08 Life | A tracks reserves and B skill. Private eligibility lets B consider relay rather than lose the training window |
| RB-06 Finance | Six balances total 182000. A month-18 receivable is unavailable until one month-19 collection |

Every selection binds a new contract revision, route, roles, slot and price.
Changes invalidate approvals. Confirmations are assignment-scoped. The trusted
merchant interface is separate from driver handles. The public projection
omits assignments and training details. The public ledger exposes transaction
amounts and route only as shared simulation facts. Wages, tuition and household
balances never enter it.

| Route | Shop 18 / 19 | Driver A / B balances | A / B minutes left |
|---|---|---|---|
| A at 18000 | 62000 / 104000 | 26000 / 20000 | 1800 / 2040 |
| B at 16000 | 64000 / 106000 | 20000 / 24000 | 2160 / 1680 |
| Relay at 20000 | 60000 / 102000 | 24000 / 24000 | 1980 / 1860 |

### Balance sample

Each cell gives landing actions, summed retirement balances and summed remaining
energy across four separate characters. All nine plans reach four reserve goals
and have zero pending invoices. Target aims at the next departure crossing.
These are descriptive synthetic observations. The balances are never inherited.

| Seed | Minimum | Maximum | Target |
|---|---|---|---|
| 7 | 156 / 520447400 / 180 | 47 / 520430200 / 50 | 55 / 520436700 / 50 |
| 47 | 156 / 520466500 / 160 | 45 / 520427000 / 50 | 54 / 520439400 / 120 |
| 101 | 156 / 520452500 / 100 | 44 / 520423100 / 20 | 49 / 520427600 / 70 |

Short steps consistently yield more actions and larger balances here.
Five and six also share a step ceiling. Review opportunity cadence per elapsed
year and goal difficulty before changing balance. No balance override applied.

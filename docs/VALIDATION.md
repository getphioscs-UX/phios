# Test matrix
| Scope | Required evidence |
|---|---|
| Local change | Targeted tests, git diff --check, reviewed filenames and preserved fixtures |
| Shared or release | npm run check, npm run build:pages, clean tree and publication boundaries |
| Financial | Global pricing, saved identity, bilingual surcharge and five browser widths per language |
| Stripe Webhook | scripts/check-isolated-stripe-webhook-scope-r1.mjs with synthetic signed events, account, amount, currency, duplicate handling and refunds |
| Customer UI | CSS guards, DOM and visual tests, language switching, keyboard and mobile layout |
| Books and figures | Figure Story Deck, Book VI retired 50-page evidence and active bilingual 30+30 hashes, registered covers, Book VII previews, BaZi rendering |
| Release | Exact SHA workflows, artifact digest, Preview isolation, live identity and rollback |

Record path and branch filters for skipped checks. A skip is never a pass. Keep immutable historical evidence. Retirement requires an approved successor, manifest, expected retired response and active coverage. Never weaken a live assertion to fit a historical fixture.
Check sparse inputs against Git objects, including review files read by manuscript metadata. Run clean reproducibility tests outside active worktrees. Record missing dependencies without automatic installation.

After a Pages build run node scripts/check-repository-admission.mjs --publication and compare its file list with the approved artifact. Developer guidance, scratch files and review metadata must stay private.

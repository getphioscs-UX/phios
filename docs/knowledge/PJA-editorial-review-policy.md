# PJA Editorial Review Policy

## Review dimensions

Every Article Review record contains:

| Dimension | Core question |
| --- | --- |
| Canonical | Does the Article preserve the Node's question, thesis, boundary and next Node? |
| Factual | Are facts, dates, technical descriptions, causality and qualifications accurate? |
| Source | Do real, reviewed sources support the precise Claims, including contrary evidence? |
| Boundary | Does the Article avoid paid-content leakage, case advice and professional overreach? |
| Language | Is Chinese natural, consistent and free of advertising, translation or paper-like prose? |
| Readability | Can the public follow the opening, progression, rhythm and internal terms? |
| Cross-node | Does the Article avoid duplication and premature answers to later Nodes? |
| Continuity | Do the ending, connection and `next_node` agree with the Registry? |
| Visual | Is every registered visual explanatory, accurate, accessible and localizable? |
| Localization Readiness | Is Chinese stable and structurally safe to localize without semantic drift? |

`not_applicable` must be explicit. A missing dimension is not a bypass.

## Reviewer identity and authority

Reviewer types are `human`, `ai_assistant`, `automated_validator` and
`system`. AI suggestions remain attributed to AI. Validators report structural
results. System identity records automatic transitions only.

Canonical, Factual, Source, Boundary, Final Editorial and Publication approval
are human-only. `approved`, `conditionally_approved`, `rejected` and
`accepted_risk` require real human evidence. Never invent a person, date or
editorial board.

## Findings

Findings record severity, category, Article/Block/Claim location, description,
required action, status and resolution evidence.

- `critical` blocks approval until verified, withdrawn by a human, or accepted
  as risk by a human.
- `major` must be addressed and independently verified before publication.
- `minor` may be treated as blocking or non-blocking by a human.
- AI cannot close a critical Finding or accept risk.

## Version binding

Review binds to Article, Claim set and Source set versions. Hash fields are
reserved for workflows that calculate immutable content hashes. Body wording,
Claim wording or source replacement invalidates the affected decision; the
same filename does not preserve approval.

## Human workflow

1. ChatGPT creates an Article draft from the Production Brief.
2. ChatGPT drafts a Claim dossier and candidate sources.
3. A human or controlled research process verifies sources.
4. Automated validation checks structure and illegal state combinations.
5. Humans perform Canonical, Factual, Source and remaining reviews.
6. ChatGPT applies changes requested by Findings.
7. Humans verify resolutions and record the final decision.
8. A human moves the Article to publication-ready and separately authorizes
   publication.
9. Only then may commit, push, deploy and production retest occur.

A ZIP, a GitHub file, a passing Cloudflare build or a reachable page is not
evidence of editorial approval.

## Publishing review levels for Articles, Academy and Books

Owner decision 2026-12-16, Publishing Review and Release R1. Classify each item by its effect on meaning, evidence, visibility, reader action and access rights. Use the highest applicable level.

| Level | Scope | Review |
| --- | --- | --- |
| L0 | Layout, accessibility, responsive images or player controls with the same meaning and access | Run the affected functional and visual checks. No per-item review. |
| L1 | Unambiguous spelling and punctuation, equivalent wording or headings, subtitle timing, links to the same approved edition, ordering of already admitted recommendations | Standing editorial permission. Record the actual diff and verify meaning, attribution, locale, target and access. Apply the relevant existing admission controls. |
| L2 | New article, chapter, video, course, translation, teaching example, substantive rewrite, new cover design or authorized-scope preview revision | Use the existing review entry to submit one batch with a summary, before/after, preview, sources and intended use. Preserve item exclusions and review only changed items or dependencies. |
| L3 | Facts, evidence conclusions, definitions, professional advice, source or copyright rights, official editions and eISBN, private material, protected controls, price or entitlement | List each decision explicitly in the same review. Obtain the relevant owner, source owner, professional or platform maintainer decision where required. Keep pending items gated. |

Record the stable identity, language or edition, existing approval reference, level and reason, precise before/after SHA, scope and affected dependencies in the existing review and release evidence. For Articles use Article ID and Locale. For Academy use Course/Video ID, locale, asset version and free/paid access. For Books use Volume ID, Language Edition ID, content version and preview/publication scope. Test each surface through its existing viewer, player or preview reader and its access checks where applicable.

A rebuild, unrelated commit or CI retry with identical approved content, language, source rights and use inherits the recorded decision. A changed media object needs reliable version evidence even at the same URL. A replacement within a reviewed batch reopens that item and affected dependencies. Missing, revoked, expired or pending approval stays gated. Editorial authority and deployment authorization are separate. Human acceptance requires a real human decision bound to its exact scope and evidence.

Spacing and caption timing are routine when the content is preserved. Clear spelling fixes can use standing L1 permission. New text and new translations go to one L2 batch. A changed negation, unit, factual conclusion, rights restriction or free-to-paid switch gets explicit review. A wrong language, private source, revoked item or arbitrary digest drift fails admission. An exact-byte gate continues to require its native evidence. If it lacks a supported L0/L1 successor, submit one L3 proposal for the smallest scoped extension with exact predecessor and new bytes, negative fixtures, and rollback. Preserve the prior record and refuse unrelated changes.

Use the existing review entry for completed routine changes, batches awaiting a decision and named exceptions. Keep internal evidence separate from customer content. Existing excerpt, payment, preview, source and professional boundaries continue to apply.

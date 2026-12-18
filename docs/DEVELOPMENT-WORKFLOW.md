# Development workflow
Open the currently approved local entry from the operations handover. Confirm git rev-parse --show-toplevel, git rev-parse --path-format=absolute --git-common-dir, git status --porcelain=v2 --branch, git worktree list --porcelain and live origin/main.
Record an owner, baseline, scope, tests and shared-file reservations. Create a worktree only for an active task, on codex/<area>-<scope>-rNN from the approved commit. One writer owns the directory and branch. Coordinate changes to shared registries and UI before editing.
Review staged and working changes separately. Preserve binary patches, index, raw files, untracked assets and recovery hashes before handoff. Leave existing locks and unfinished work in place. Submit a scoped PR after authorisation. Archive only after a tested restore and explicit cleanup approval.
After release compare deployed SHA to main and fast-forward the clean canonical baseline only when authorized. Keep recovery refs local and separate from origin pushes.

## Repository hygiene
Before opening a task, register owner, sole writer, branch, approved base, expiry and purpose locally. Check the branch against docs/repository-admission.json for the governance task. Record the closing SHA, unresolved changes, restore ID and risk before retiring it. A locked tree or a changed capture stays frozen.

Declare new paths in the admission manifest. Give the canonical registry ID and rights for media. For generated exceptions list the generator, locked inputs, output digest, review date and reason. Existing tracked audit fixtures remain protected. Keep local scratch under .phios-scratch/ and exclude it from publication. Do not use it for secrets or private data.

Run node scripts/check-repository-admission.mjs --self-test and node scripts/check-repository-admission.mjs with a full approved base SHA monthly and before releases. Review file and object growth, duplicate blobs and worktree activity. Reconcile external backup sizes, permissions and recovery IDs in the private handover. The proposed 5 percent growth warning and 25 MiB single-file warning require investigation by the release steward, not automatic deletion. Treat code review of changes to governance logic and its exception list as mandatory.

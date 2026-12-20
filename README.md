# PHI OS
A bilingual public knowledge and personal decision-support platform deployed on Cloudflare Pages. Start with GOVERNANCE.md and [the existing rebuild handoff](docs/REBUILD-HANDOFF.md).

Use Git, Node.js and npm versions compatible with package.json and .github/workflows/ptrc-validation.yml. Browser tests need the selected browser and project Playwright runtime. Confirm dependencies before running commands. Use an isolated worktree for builds.

- [Project context](docs/PROJECT-CONTEXT.md) and [architecture](docs/ARCHITECTURE.md)
- [Development workflow](docs/DEVELOPMENT-WORKFLOW.md) and [validation](docs/VALIDATION.md)
- [Asset ownership](docs/ASSET-REGISTRY-GUIDE.md) and [commerce](docs/COMMERCIAL-INTEGRATION.md)
- [Deployment](docs/DEPLOYMENT.md) and [session handover](docs/SESSION-HANDOVER-TEMPLATE.md)

Run npm run check for repository validation and npm run build:pages to prepare .pages-output. Submit scoped changes through review. Publication needs separate approval.

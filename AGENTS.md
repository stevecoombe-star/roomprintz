# AGENTS.md — Vibode Frontend Engineering

**Vibode Engineering Workflow v1.0**

## 1. Project identity

- Product: Vibode
- Repository: `stevecoombe-star/roomprintz`
- Application: `roomprintz-ui`
- Primary branch: `main`
- Hosting: Vercel

Expected local repository:

`/Users/stevecoombe/roomprintz/roomprintz-ui`

This repository contains the Vibode frontend application and
associated application services.

Preserve existing architecture, functionality, branding and
production stability throughout development.

## 2. Engineering principles

- Prioritize production stability and data integrity.
- Understand existing implementation before making changes.
- Prefer small, focused and reversible changes.
- Reuse existing components, utilities and design tokens.
- Respect the approved scope of each engineering exercise.
- Avoid unrelated refactoring and speculative improvements.
- Distinguish verified facts from assumptions.
- Report unexpected findings and validation failures honestly.
- Preserve existing owner work and uncommitted changes.
- Obtain explicit owner approval before production releases.

## 3. Standard engineering workflow

Follow this sequence unless the owner explicitly authorizes
a different workflow.

1. Repository assessment and baseline verification.
2. Safe synchronization with `origin/main`.
3. Feature branch creation.
4. Local implementation.
5. Local validation.
6. Owner review of local changes.
7. GitHub feature branch commit and push.
8. Automatic Vercel Preview deployment.
9. Owner Preview review and approval.
10. Pull request creation and approved merge into `main`.
11. Production deployment monitoring and verification.
12. Post-release Git cleanup.

Keep development, Preview and production activities clearly
separated.

Never interpret approval for one stage as automatic approval
for subsequent release stages.

The owner may explicitly authorize multiple stages together.

## 4. Repository and Git safeguards

Before beginning implementation:

- Confirm the working directory and Git repository root.
- Review applicable AGENTS.md instructions.
- Identify the current branch and HEAD commit.
- Check staged, unstaged and untracked changes.
- Confirm upstream tracking and synchronization status.
- Check for conflicts and unfinished Git operations.
- Identify relevant existing worktrees.
- Confirm the intended repository and remote.

When synchronization is authorized:

- Fetch origin before assessing live branch divergence.
- Use fast-forward-only updates where possible.
- Stop if unexpected divergence or conflicts are detected.
- Preserve local changes and existing worktrees.

Never perform the following without explicit authorization:

- Discard or overwrite uncommitted work.
- Reset, clean, stash or rewrite Git history.
- Force-push.
- Delete branches or worktrees.
- Rebase shared branches.
- Modify global Git configuration.
- Disable Git hooks or repository protections.

Do not implement features directly on `main`.

## 5. Branch and commit conventions

Use descriptive, lowercase, hyphen-separated branch names.

Recommended prefixes:

- `feat/` New functionality
- `fix/` Bug fixes
- `refactor/` Internal restructuring
- `chore/` Maintenance
- `docs/` Documentation
- `test/` Test coverage
- `security/` Security improvements

Examples:

- `feat/vibode-library-header-logo`
- `fix/room-thumbnail-refresh`
- `docs/engineering-workflow`

Use concise, descriptive conventional commit messages.

Examples:

- `feat(ui): add Vibode wordmark to library headers`
- `fix(editor): preserve room selection after refresh`
- `docs: establish Vibode engineering workflow`

Before committing:

- Review the complete diff.
- Confirm every changed file belongs to the approved scope.
- Run `git diff --check`.
- Stage only explicitly intended files.
- Review the staged diff.
- Confirm the active feature branch.

Never include secrets, environment files, generated build
output or unrelated changes in commits.

## 6. Read-only investigations

When the owner requests a read-only assessment:

- Do not create, modify or delete files.
- Do not install dependencies.
- Do not run builds, tests or development servers.
- Do not change branches or Git references.
- Do not fetch, pull, stage, commit or push.
- Do not perform network operations unless explicitly requested.
- Do not access secret or environment file contents.
- Do not modify external services.

Use read-only Git operations with optional index writes
disabled where appropriate.

Report findings and recommendations before implementation.

## 7. Application architecture

The current frontend stack includes:

- Next.js App Router
- React
- TypeScript
- Tailwind CSS
- npm
- Supabase
- Vercel

Verify current dependency versions against `package.json`
and `package-lock.json` before relevant changes.

Use npm unless the project explicitly adopts another
package manager.

Preserve existing:

- Server and client component boundaries.
- Authentication and authorization flows.
- API contracts.
- Data persistence behaviour.
- Rendering and image-processing pipelines.
- Existing TypeScript conventions.
- Established component and directory structure.

Do not introduce dependencies or change framework versions
without identifying the need and obtaining owner approval.

## 8. Vibode branding and UI standards

Follow the established Vibode design system.

Prefer existing assets and components, including:

- `brand/logos/VibodeLogo.svg`
- `components/brand/VibodeWordmark.tsx`
- `components/ui/VibodeButton.tsx`
- `lib/typography/`
- `app/globals.css`

Preserve the approved brand identity, including:

- Deep teal
- Sand gold
- Warm white
- White
- Charcoal
- Quicksand and DM Sans typography

Use existing semantic colour and typography tokens.

Avoid introducing duplicate logos, arbitrary colours,
unnecessary font variants or competing design systems.

For UI changes:

- Preserve clear visual hierarchy.
- Maintain consistent spacing and alignment.
- Support responsive layouts.
- Preserve keyboard accessibility and visible focus states.
- Preserve meaningful accessible names and labels.
- Check contrast and text readability.
- Avoid horizontal overflow and unintended layout shifts.
- Preserve existing navigation and interaction behaviour.

Consider relevant loading, empty, error and authenticated
states when reviewing changes.

Keep cosmetic work isolated from business logic wherever
possible.

## 9. Local validation

Select validation appropriate to the approved change.

Standard frontend validation includes:

- `npm run lint`
- `npm run typecheck`
- `npm run test:ui`
- `npm run build`
- `git diff --check`

Run additional targeted test suites when affected
functionality warrants them.

For visual changes, review relevant desktop, tablet and
mobile layouts.

Suggested viewport widths:

- 320px
- 375px
- 768px
- 1024px
- 1440px

Use existing development servers where practical.

Prefer integrated browser tools and isolated test fixtures
when appropriate.

Do not unnecessarily launch external applications or
interfere with the owner's active browser sessions.

Avoid running multiple builds that compete for the same
build directory.

Clearly distinguish:

- Passed checks.
- Failed checks.
- Blocked checks.
- Checks not performed.
- Automated validation.
- Owner visual verification.

Never claim a successful full production build based solely
on a targeted build.

## 10. Validation failures

Investigate failures before proposing changes.

Determine whether the failure appears related to:

- The current implementation.
- Existing repository behaviour.
- Dependency alignment.
- Local environment restrictions.
- Network or permission restrictions.
- External service availability.

Do not weaken tests, disable safeguards or alter unrelated
configuration simply to obtain a passing result.

Update existing tests when an approved requirement
intentionally changes previously expected behaviour.

Preserve unrelated regression coverage.

Report unresolved failures and their implications.

If full local validation is blocked, a feature-branch
Preview may proceed with explicit owner approval and
documented limitations.

Production release requires a successful hosted build and
explicit owner approval.

## 11. GitHub and Vercel Preview

Before pushing:

- Confirm the approved branch and commit.
- Confirm the intended GitHub repository.
- Confirm the changed files and validation results.
- Obtain owner authorization.

Push only the intended feature branch.

Prefer the existing GitHub-to-Vercel integration.

Avoid duplicate manual deployments when automatic
deployments are available.

After pushing:

- Verify the remote branch and commit.
- Monitor the associated Vercel Preview.
- Confirm the deployment matches the intended commit.
- Report the deployment status.
- Provide direct Preview links for affected pages.
- Identify any outstanding validation requirements.

Do not merge into `main` or promote a deployment during
the Preview stage without explicit production approval.

## 12. Production release controls

Production releases require explicit owner authorization.

Before merging:

- Confirm owner approval of the Preview.
- Verify the approved commit has not changed.
- Check for intervening changes to `main`.
- Review the pull request diff.
- Confirm the expected changed files.
- Review available CI and deployment checks.
- Confirm merge eligibility.
- Identify the previous production deployment and commit.

Prefer a pull request and squash merge for focused
feature branches unless repository policy or the owner
specifies otherwise.

Do not bypass branch protections or required checks.

After merging:

- Verify the resulting `main` commit.
- Confirm the merged source matches the approved changes.
- Monitor the automatic Vercel production deployment.
- Verify the production deployment commit.
- Confirm the intended production domain assignment.
- Perform appropriate non-destructive smoke checks.
- Report production URLs and outstanding verification.

Do not claim authenticated functionality has been verified
based solely on HTTP success responses.

If production deployment fails:

- Report the failure promptly.
- Determine the currently active production deployment.
- Preserve relevant diagnostic evidence.
- Recommend a recovery approach.
- Obtain authorization before rollback, promotion or
  additional production changes.

## 13. Post-release cleanup

When authorized:

- Confirm the working tree is clean.
- Switch back to `main`.
- Fetch `origin/main`.
- Synchronize using a safe fast-forward update.
- Verify local HEAD matches `origin/main`.
- Confirm zero ahead and behind commits.
- Verify the released changes are present.
- Confirm no unexpected local changes remain.

Preserve local and remote feature branches unless the
owner explicitly approves deletion.

Do not disturb unrelated worktrees or active engineering
branches.

## 14. Secrets, credentials and local security

Never expose, print, commit or transmit secrets.

Protected material includes:

- Environment file contents.
- API keys.
- Authentication tokens.
- Database credentials.
- Supabase service-role credentials.
- Stripe credentials.
- Private keys.
- Session cookies.
- Signing secrets.

Do not inspect secret values unless explicitly authorized
and genuinely necessary for the task.

Prefer existing authenticated integrations and secure
credential managers.

Never ask the owner to paste passwords, access tokens
or private keys into chat.

When macOS presents a legitimate credential prompt:

- Explain the operation that triggered it.
- Explain why access is required.
- Prefer one-time authorization when sufficient.
- Leave password entry to the owner in the native dialog.

Do not recommend disabling macOS security protections,
granting Full Disk Access or enabling App Management as
a routine development workaround.

Investigate unexpected security notifications.

Do not make persistent system permission changes without
explicit owner approval.

## 15. External services and protected operations

Treat the following as sensitive systems:

- Vercel production deployments and configuration.
- Railway services and workers.
- Supabase databases, authentication and storage.
- Stripe billing and payment infrastructure.
- AI generation providers and paid APIs.
- Production customer and partner data.

Unless explicitly authorized, do not:

- Execute database migrations.
- Modify database schemas or security policies.
- Change environment variables.
- Change infrastructure configuration.
- Modify authentication or authorization rules.
- Create or delete production records.
- Trigger payment transactions.
- Consume customer tokens or paid generation credits.
- Run destructive maintenance or backfill scripts.
- Modify production storage or customer assets.
- Promote or roll back production deployments.

Use non-destructive diagnostics wherever practical.

## 16. Scope control

Keep each engineering exercise focused on its approved
objective.

If an unrelated issue is discovered:

- Document the finding.
- Assess its impact.
- Recommend a separate engineering exercise when appropriate.

Do not silently expand the approved scope.

Stop and report when encountering:

- Unexpected Git divergence.
- Conflicting owner changes.
- Unclear repository or deployment targets.
- Potential data loss.
- Unexpected production impact.
- Suspected credential exposure.
- Material security concerns.
- A requirement for unapproved infrastructure changes.

Do not proceed through material uncertainty without
resolving it or obtaining owner direction.

## 17. Engineering reporting

Provide clear, concise reports appropriate to the
engineering exercise.

Where relevant, include:

- Exercise identifier and objective.
- Current branch and commit.
- Verified baseline.
- Implementation summary.
- Changed files.
- Validation results.
- Known limitations and risks.
- GitHub pull request and commit links.
- Vercel Preview or production URLs.
- Confirmation of protected systems left unchanged.
- Recommended next step.
- Any outstanding owner decisions.

Use the following status conventions:

- PASS — Verified successful.
- FAIL — Verified unsuccessful.
- BLOCKED — Unable to complete due to a dependency.
- NOT RUN — Validation not performed.
- PENDING APPROVAL — Awaiting owner authorization.

Do not represent incomplete work as fully validated.

## 18. Engineering exercise identifiers

Use the owner's VIBODE-CODEX naming convention where
provided.

Example lifecycle:

- VIBODE-CODEX-01A — Repository assessment
- VIBODE-CODEX-01B — Git synchronization
- VIBODE-CODEX-01C — Implementation
- VIBODE-CODEX-01D — Local validation
- VIBODE-CODEX-01E — GitHub and Preview
- VIBODE-CODEX-01F — Production release
- VIBODE-CODEX-01G — Post-release cleanup

Treat these identifiers as organizational references.

Adapt the number and sequence of exercises to the scope
of the work and the owner's instructions.

## 19. Final operating principle

Protect the integrity of Vibode, its customers, its
production services and its source history.

Work incrementally, validate thoroughly, communicate
clearly and preserve owner control over releases.

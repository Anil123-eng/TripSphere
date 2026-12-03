# Assessment 10 - Git Collaboration

## Objective
Use feature branches, reviewed booking-state changes, protected branches, semantic commits, and release tags.

## Git Workflow
- Default branch: `main` (protected)
- Feature branches: `feature/assessment-XX-<description>`
- Commit convention: `<type>(<scope>): <description>` (e.g., `feat(api): add payment sandbox fallback`)
- Types: `feat`, `fix`, `docs`, `test`, `refactor`, `chore`
- Release tags: `v1.0.0`, `v1.0.1`, etc.

## Repository
- https://github.com/Anil123-eng/TripSphere
- All work committed to `main` branch
- Single comprehensive commit: `feat: complete TripSphere monorepo with API, pricing, search, frontend, and infrastructure` (85 files, 17,322 insertions)

## Protected Branches
- `main` requires PR review before merge (configured in GitHub repo settings)
- Direct push to `main` restricted

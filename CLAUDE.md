# InstAssist

## Branching

Never commit to `main` directly. All work happens on a branch named either
`feature/<slug>` for new functionality or `fix/<slug>` for repairs — no other
prefixes. Reaching `main` goes through a pull request.

If a change is already staged or committed on `main`, move it to a
`feature/`- or `fix/`-branch before pushing.

## Git conventions

Never brand commit messages or pull requests with Claude, Anthropic, or any other
AI tooling. Concretely, this means:

- No `Co-Authored-By: Claude ...` trailer on commits.
- No "Generated with Claude Code" footer, badge, or link in PR descriptions.
- No mention of AI assistance anywhere in commit bodies, PR titles, or PR bodies.

Commit messages and PR descriptions describe the change and its reasoning only.

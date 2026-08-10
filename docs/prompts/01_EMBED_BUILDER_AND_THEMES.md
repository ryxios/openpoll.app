# Standard Workflow (use for every phase)

## Discovery (mandatory)
Before writing code:
- Read AGENTS.md
- Read the relevant docs for this phase.
- Search the repository for existing implementations.
- Do NOT assume the feature is missing.

Produce a Discovery Report with:
1. Already implemented
2. Partially implemented
3. Missing
4. Files likely to change
5. Reuse opportunities
6. Risks

## Planning
Produce a numbered implementation plan.
Do not modify code until the plan is approved.

## Implementation
- Extend existing code.
- Avoid duplicate implementations.
- Keep backward compatibility.
- Keep commits logically separable.
- Explain any architectural decisions.

## Validation
Run:
- pnpm check
- pnpm build
- pnpm test

## Final Report
- Changed files
- Database changes
- Manual test checklist
- Remaining work


# Phase Goal
Implement an Embed Link Builder.

Requirements:
- Generate URL, iframe and Markdown.
- Support Vote, Results and Moderator embeds.
- Support themes: default, classroom, dark, pastel.
- Support embed options:
  transparent, compact, scale, showQuestion, showStatus,
  showVotes, showPercentages.
- Reuse existing embed pages.
- Do not redesign routing unless necessary.
Definition of Done:
- Builder works from UI.
- All generated links are valid.
- No secrets in URLs.

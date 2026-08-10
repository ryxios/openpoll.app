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
Implement Wordcloud v1.

Requirements:
- one submitted term per submission
- configurable limits
- normalization
- SVG rendering
- more frequent = larger
- more frequent = closer to center
- no overlap
- live SSE updates
- moderator delete support

Reuse chart/result/embed infrastructure where possible.

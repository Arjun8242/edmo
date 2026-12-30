# Release checklist

Submit a GitHub repository link and a working deployed prototype URL. This guide is for the implementer. Write a real root README after implementation.

## README content

- [ ] Explain the Connected University workflow, simulated launch and demo accounts. Include verified links, a short walkthrough and optional screenshots.
- [ ] Document prereqs, supported runtime, exact environment variables, and clean setup in at most five commands. Supply .env.example with placeholders. Example sequence for pnpm follows. Implement the referenced script before documenting it. Explain how to set DATABASE_URL and SESSION_SECRET after copying the example.

```sh
pnpm install --frozen-lockfile
cp .env.example .env
pnpm db:setup
pnpm dev
```

- [ ] Make db:setup generate Prisma client, apply committed migrations and idempotently seed fictional users. Verify commands in a clean checkout. Include separate quality-check commands and isolated test database instructions.
- [ ] Include a Mermaid architecture sketch, implemented model and relationships, approval lifecycle, server checks, audit behavior and test coverage. Adapt the design notes to the final code.
- [ ] Explain channel choice, fictional CPR assumptions, rounding, budget and goal behavior, Google limits vs demo caps, template variants, role/session limitations, and compliance limitations. Cite sources only if actually consulted.
- [ ] Explain key tradeoffs and next steps such as production identity, richer policy review or optional chat. Disclose AI use accurately, including ChatGPT planning and any Codex implementation, tests or debugging. Describe what was verified manually. Be prepared to explain every part.

## Deployment

- [ ] Check tracked files and history for accidental credentials. Use fictional example.edu identities only. Keep database and session secrets server-only. No model key required.
- [ ] With authorization configure persistent hosted PostgreSQL and Vercel environment values. Follow the installed Prisma version's connection and migration configuration. Run migrations and seed once against the intended database. Generate the client during install/build. Keep test and production targets separate.
- [ ] Confirm the deployed link is accessible to evaluators. Run the EVALS walkthrough, reload a saved draft and verify a direct advisor API request fails. Record actual results and outstanding limitations.
- [ ] Verify repository link, deployment link, README and latest commit correspond. Do not mark a local-only build as deployed.

## Evaluation weights from the assignment

| Area | Weight |
|---|---:|
| End-to-end functionality, product depth and research | 30% |
| Gates, checks and role access | 20% |
| Code structure and readability | 20% |
| Tests | 15% |
| UX polish and README | 15% |

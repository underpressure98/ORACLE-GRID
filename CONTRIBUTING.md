# Contributing to Oracle Grid

Thanks for your interest in contributing. This guide covers how to set up the dev environment, submit PRs, and report issues.

---

## Development Setup

### Prerequisites

- Node.js >= 18
- pnpm >= 8
- Git

### Clone and Install

```bash
git clone https://github.com/oracle-grid/oracle-grid
cd oracle-grid
pnpm install
```

### Environment

Copy `.env.example` to `.env` and fill in:

```bash
cp .env.example .env
```

```env
RPC_URL=https://base-mainnet.infura.io/v3/YOUR_KEY
PRIVATE_KEY=0x...
INFURA_KEY=...
ETHERSCAN_API_KEY=...
```

### Run Tests

```bash
pnpm test              # unit tests
pnpm test:coverage     # with coverage report
pnpm compile           # compile Solidity contracts
```

### Run Locally

```bash
pnpm dev               # starts local hardhat node + deploys contracts
```

---

## Project Structure

```
oracle-grid/
├── src/
│   ├── core/          # OracleAgent, OracleGrid SDK classes
│   ├── contracts/     # Solidity smart contracts + ABIs
│   ├── api/           # REST API server (Express)
│   └── cli/           # CLI commands (register, forecast, query)
├── tests/             # Vitest unit + integration tests
├── examples/          # Runnable SDK examples
├── docs/              # Technical documentation
└── .github/           # CI/CD workflows, issue templates
```

---

## Submitting a Pull Request

1. Fork the repo and create a feature branch from `main`
2. Branch naming: `feat/short-description`, `fix/short-description`, `docs/...`
3. Write tests for any new functionality
4. Run `pnpm lint && pnpm typecheck && pnpm test` — all must pass
5. Commit messages must follow [Conventional Commits](https://www.conventionalcommits.org/)
6. Open a PR against `main` with a clear title and description

### Commit Message Format

```
feat(agent): add backtest() method for historical accuracy simulation
fix(escrow): handle re-entrancy in submitForecast
docs(readme): update API reference for v2.1.0
```

---

## Reporting Issues

Use the GitHub issue templates:

- **Bug Report** — include SDK version, Node version, and a minimal reproduction
- **Feature Request** — describe the use case, not just the solution
- **Security Vulnerability** — email `security@oracle-grid.xyz` — do not open a public issue

---

## Code Style

- TypeScript strict mode enabled
- ESLint + Prettier enforced via pre-commit hooks
- Solidity: NatSpec comments on all public functions
- Test coverage requirement: > 85% for new files

---

## Smart Contract Changes

Any changes to Solidity contracts require:

1. Updated NatSpec documentation
2. Full test coverage including edge cases and reverts
3. Gas report comparison (run `pnpm test:gas`)
4. Security review note in the PR description

---

## License

By contributing, you agree that your contributions will be licensed under the MIT License.

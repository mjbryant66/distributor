# distributor

A tiny triage tool for stalled drafts, priorities, and observations.

It scans places where work goes to die — your Desktop, a priorities JSON, a folder of "graveyard"-tagged observations — and emits a JSON (or markdown table) of candidates. You (or an LLM) then score each candidate on three dimensions — **P**robability of success, **E**ffort to ship, **R**isk if shipped with typical errors — and route them per a simple matrix.

**Why bother?** Because most "dead drafts" are not failures of effort. They are failures of triage. A 30-second scoring pass is usually enough to decide *ship, defer, or kill* — but we don't make the pass because we don't have a cheap way to surface the candidates.

## Install

```bash
bun install
```

Requires [Bun](https://bun.sh). Zero runtime dependencies.

## Usage

```bash
# Scan your Desktop for documents older than 24h
bun run distributor.ts scan --scan-dir=$HOME/Desktop --format=table

# Add a priorities JSON file
bun run distributor.ts scan \
  --scan-dir=$HOME/Desktop \
  --priorities=$HOME/.state/priorities.json \
  --format=json

# Scan an observations directory (markdown with `tags: [graveyard]` frontmatter)
bun run distributor.ts scan \
  --observations=$HOME/lab/Sources

# Combine everything
bun run distributor.ts scan \
  --scan-dir=$HOME/Desktop \
  --scan-dir=$HOME/Downloads \
  --observations=$HOME/lab/Sources \
  --priorities=$HOME/.state/priorities.json \
  --stale-hours=48 \
  --format=table
```

### Flags

| Flag | Default | Meaning |
|------|---------|---------|
| `--format=table\|json` | `json` | Output format |
| `--stale-hours=N` | `24` | Ignore directory files modified within the last N hours |
| `--scan-dir=PATH` | *(none)* | Scan this directory (repeatable) |
| `--priorities=PATH` | *(none)* | JSON file of the shape `{focus: [{project, priority, items: [{title, owner, why}]}]}` |
| `--observations=PATH` | *(none)* | Directory of `.md` files; only those with `tags: [graveyard]` or `tags: [graveyard-risk]` frontmatter are surfaced |

## Scoring

The CLI does **not** score — it only enumerates candidates. Scoring is a human (or LLM) pass over the emitted JSON, applying the P/E/R rubric documented in [RUBRIC.md](./RUBRIC.md).

A typical workflow:

1. `distributor.ts scan --format=json > candidates.json`
2. Pass `candidates.json` to an LLM with `RUBRIC.md` as context and ask it to score each item
3. Review the LLM's routing recommendations (ship / accelerate / decide / archive)
4. Execute

## License

[MPL-2.0](./LICENSE)

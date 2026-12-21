# Changelog

All notable changes to Chime are noted here. Versions are small on purpose —
one capability per step, slow and steady.

## Unreleased

Housekeeping for the public repo.

- **Models**: the Claude tier defaults move to the current generation —
  `claude-haiku-5-5` / `claude-sonnet-5-6` / `claude-opus-5-6` (were
  `claude-haiku-4-5` / `claude-sonnet-5` / `claude-opus-4-8`). The README said the
  Claude default was the strong model; it is the balanced one, and now says so.
  `CHIME_TIER_*` and `CHIME_MODEL` still override every tier.
- **Claude requests**: Chime now sends `effort: medium` to the Claude models that
  accept it.
- **Reply limit**: the default `CHIME_MAX_TOKENS` is 8192 (was 2048), for every backend.
  The new Claude models think before they answer, and the thinking counts toward it.
- **Backlog**: `TODO.md` is gone; it was empty. New work is tracked in GitHub issues.
- **README**: the `colima-disk-maintenance` link pointed at a private sibling repo
  (a 404 for everyone else); it is plain text now.

## 0.0.4

`ledger list` finds your inbox — a configured default directory.

- **Capability**: `ledger list` no longer needs a path every time. With no `dir`
  given it reads your **default inbox**: `CHIME_HANDOFF_DIR` if set, else
  `handoffDir` in `~/.chime/config.json` (env-over-file, the same rule Chime uses
  everywhere). So "check my handoff inbox" just works once the shared handoff repo
  is set once. An explicit `dir`/`dirs` still wins, and the result reports `source`
  (`arg`/`env`/`config`) so it is always clear which directory was read.
- **Implementation**: one optional `handoffDir` field on `ChimeFileConfig` (parsed
  fail-soft in `readChimeConfig`, trimmed, ignored unless a non-empty string) + a
  small fallback in the `ledger` tool's `list` action. No new dependency; the path
  is private user data in the gitignored `~/.chime/config.json`. Still strictly
  read-only.
- **Tests**: +6 offline — fallback to env, fallback to config, an explicit dir
  wins, env wins over config, the nothing-configured case fails closed with a
  helpful error, and a whitespace-only `dirs[0]` falls through to config the same
  as a whitespace `dir` (an adversarial review caught the trim asymmetry) → 148
  suite total, green.
- **Risk**: low — read-only, fails closed, no network.

## 0.0.3

Cross-agent ledger — Chime interoperates with cool-workflow's `cw ledger`.

- **Capability**: a new `ledger` tool speaks cool-workflow's exact cross-agent
  handoff format, so the two agents hand each other a change **proposal** or a
  review **verdict** as VERIFIABLE data, not chat. Each entry is a self-contained
  JSON object carrying its own sha256 content digest and a content-addressed
  `ldg-<hex>` id. `verify` checks one entry **fail-closed** before acting (a
  tampered or malformed entry is refused); `list` verifies a whole ledger
  directory — a shared handoff repo's working tree — as an inbox (and
  union-verifies mirror `dirs`); `propose` / `review` mint a sealed entry to relay
  back. This makes Chime the "chime" side of cw's documented round-trip:
  *cw proposes → chime verifies → chime reviews → cw verifies*.
- **Interop is proven, not assumed**: `src/ledger.ts` is a byte-for-byte port of
  cool-workflow's kernel (`stableStringify` → sha256 → `ldg-` id). The tests carry
  two entries produced by cw's OWN compiled kernel and assert Chime both
  **verifies** them and **reproduces their exact id + digest** — if the two
  serializations ever drift, a test goes red. `schemaVersion` is the lockstep
  contract if the shape must change.
- **Read-only**: `verify`/`list` only read (an entry, or a directory);
  `propose`/`review` only build a sealed entry and return it — Chime writes
  nothing and mutates no repo. Distinct from Chime's local `handoff` consensus
  board (same split cw keeps between `cw handoff` and `cw ledger`).
- **Implementation**: one `src/ledger.ts` kernel (pure, zero-dep) + one
  `src/tools/ledger.ts` + one registry row. **Tests**: +18 offline
  (digest determinism, every fail-closed code, id-binding, dir/mirror-union, the
  tool round-trip, and the genuine cw fixtures) → 142 suite total, green.
- **Risk**: low — read-only, fails closed, no network.

Pin the backend to your saved login (privacy lock).

- **Capability**: a saved `chime login` now **wins over a stray env API key**. Once
  you're on Vertex, a leftover `GEMINI_API_KEY` in your shell can no longer silently
  switch you to the free tier (where inputs are used to improve Google products). The
  startup line says when an env key is being ignored. `CHIME_BACKEND` is the one
  deliberate override, so backend precedence is `CHIME_BACKEND` > saved login > key.
- **Implementation**: one-line reorder in `loadConfig` plus a cli note; no key path
  removed.
- **Tests**: saved-vertex pins over a stray key; `CHIME_BACKEND` still overrides.

`project_doctor` — a CI probe.

- **Probe**: `project_doctor` now warns when a repo has no continuous-integration
  config, `ok` when it does. GitHub Actions is detected by listing `.github/workflows/`
  directly (a `.github/` holding only issue templates does not count); other systems
  are matched by a root marker (`.gitlab-ci.yml`, `.circleci`, `Jenkinsfile`, Travis,
  Azure, Bitbucket, Drone, Buildkite, Cirrus). Read-only, one nested `readdirSync`.
- **Provenance**: this probe was produced by the multi-agent handoff loop — proposed
  to the panel, approved 3–1 (claude/codex/gemini approve, deepseek requested changes),
  with deepseek's rigor (nested detection, the non-GitHub marker matrix) folded into
  the accepted implementation.
- **Tests**: +3 (root marker satisfies; no-CI warns; nested `.github/workflows/`
  present vs templates-only) → 20 doctor tests; full suite green.

The handoff ledger — multi-agent, cross-platform collaboration.

- **Capability**: `handoff` is a shared, vendor-neutral channel where any agents
  (Claude, Codex, DeepSeek, Gemini, Chime, …) propose changes and review each other.
  `propose` records a structured change proposal (an agent proposes instead of
  editing code; a coding agent turns an accepted proposal into a real PR). `review`
  records a verdict (approve / request-changes / comment) about a proposal id or PR
  ref; a proposal gathers reviews from many agents and its status reflects the
  **consensus** of the whole panel. `status` shows one proposal with its panel and
  consensus; `list` shows what's open. Every entry has `from`/`to` (open agent slugs,
  or `to: all` to broadcast), so arbitrary permutations of agents collaborate and a
  new platform joins with no code change.
- **Implementation**: one `src/tools/handoff.ts` + one registry row. A JSON ledger
  at `~/.chime/handoff/ledger.json` — Chime's own data, so appending never touches
  the user's project code. Agent normalization, id allocation, single-verdict status,
  and panel `consensus` are pure functions; the ledger fails soft (junk reads empty).
- **Tests**: 18 offline tests — pure helpers (normalizeAgent, consensus), the
  propose→multi-agent-review round-trip (panel consensus advances the proposal),
  `status`, list filters, broadcast/bidirectional routing, and fail-closed paths.
- **Risk**: low — writes only under `~/.chime`; fails closed and never mutates the
  user's repos.

The doctor — a universal project health score.

- **Capability**: `project_doctor` diagnoses a whole project and reports a 0–100
  score with an A–F grade and prioritized, actionable findings. It internalizes the
  core idea behind [react.doctor](https://react.doctor) — one command → a health
  score with fixes — and makes it language-agnostic and strictly read-only. It
  auto-detects the toolchain (Node, Rust, Python, Go, Ruby) and runs non-mutating
  probes: git hygiene (repo? clean? in sync? stale?), dependency pinning (lockfile?),
  housekeeping (README, `.gitignore`, license), committed build artifacts, and whether
  a fast check gate is wired. Pass `all` for a health board ranked worst-first.
- **Dogfooding**: after Chime adopted an MIT `LICENSE`, its own doctor gained a
  matching **license probe** (warn when no `LICENSE`/`COPYING` file defines reuse
  terms) — the tool now encodes the lesson Chime learned about itself, and running
  `project_doctor chime` scores Chime a clean **A**.
- **Implementation**: one `src/tools/project-doctor.ts` + one registry row. Scoring
  and toolchain detection are pure functions; findings are gathered by thin `git`
  read commands and directory listings. Every fix is returned as a next-step command,
  never run.
- **Tests**: 17 offline tests — pure scoring/grade bands, toolchain detection, each
  probe driven by a fake git, and a real temp-directory diagnosis.
- **Risk**: low — read-only git/log/ls-files and directory reads; fails closed and
  never mutates.

## 0.0.2

Smoother `chime login`.

- **Capability**: `chime login` now reuses any working gcloud credential — either
  Application Default Credentials **or** a plain `gcloud auth login` — and skips the
  browser when one already works. It only signs in when there is no token, and gives
  clear next steps (check every consent box; try `gcloud auth login`; Workspace
  domains may block the scope) instead of a bare failure.
- **Implementation**: `tokenFrom()` tries the two token sources in order; the Vertex
  transport and login share it. No forced re-login.
- **Tests**: token-source order/fallback covered (`tokenFrom`).
- **Risk**: low — read-only credential checks; nothing saved unless a token works.

## 0.0.1

First public release. Chime is a personal terminal secretary with a small tool
registry and zero runtime dependencies.

- **Capability**: a REPL assistant that reads your intent and calls tools. Tools:
  `colima_disk` (check/reclaim the Docker/Colima VM disk), a read-only project
  secretary (`projects`, `project_status`, `project_check`, `project_health`) over
  a private `~/.chime/projects.json`, and a per-project `memory` notebook under
  `~/.chime/memory`. A deterministic router picks a model tier per turn.
- **Brains**: Anthropic or Gemini by API key, or Vertex AI via `chime login`
  (Google sign-in through gcloud — no key to paste). One `Transport` seam; the
  loop and tools are provider-agnostic.
- **Implementation**: TypeScript on Node 22.18+ native TS, the model APIs over
  native `fetch` (no SDK). One capability = one `src/tools/<name>.ts` + one
  registry row. Registry data is private and local; the code carries none of it.
- **Tests**: 85 offline tests (`node --test`, no network), a no-network dispatch
  smoke, and an opt-in live smoke.
- **Risk**: early days — surfaces may change before 1.0. Secretary tools are
  strictly read-only; state-changing work is returned as a next-step command.

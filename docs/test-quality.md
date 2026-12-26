# Test quality and independent review

How every project measures whether its tests are strong, and how its pull requests get a review that does not come from the code's author. The global rules (`~/.claude/CLAUDE.md`) point here. Decision and sources: [decisions.md](decisions.md), entry of 2026-12-18 "Test quality is measured by mutation testing".

## The rule in one screen

| When | What runs | Gate |
| :- | :- | :- |
| Every PR | Mutation testing on the **changed lines only**, in CI. | No surviving mutant in core code. Each survivor gets a test that kills it, or a skip annotation in the code with a one-line reason (the reviewer checks the reason). |
| Every PR | Review by a **fresh-context reviewer** (`dev-workflow:pr-reviewer`), not in the author's session. | Its confirmed findings are fixed red test first, or answered in the PR. |
| Milestone boundary | A **full** mutation run (locally or in a manual CI job), plus a second reviewer on a different model for the milestone review. | The score goes into the milestone review with the list of survivors. No fixed number: the score must not drop without a written reason. |
| Any time | Coverage report, if the project has one. | Never a gate or a target. A low-coverage file is a hint about where to look, nothing more. |

**Why mutation testing and not coverage.** Coverage says a line ran during a test. It does not say any test would notice if that line were wrong. A mutation tool changes the code on purpose (flips a `<` to `<=`, deletes a call, returns a default) and runs the tests: a mutant that no test catches ("survives") is a behavior nobody checks. Running it only on the PR's changed lines keeps it fast enough for every PR; this is how Google runs it at scale (diff-based mutants surfaced in code review, Petrović et al., ICSE SEIP 2018), and cargo-mutants documents the same recipe.

**What "core code" is.** Logic with behavior worth testing: parsing, rules, calculations, state changes, anything a spec describes. Not core: generated code, thin UI glue, logging, `main` wiring. Each project lists its non-core paths once in the tool's exclude config (below), so the gate applies to everything else without a per-PR argument.

**Skip annotations are the escape hatch, with a reason next to them.** An equivalent mutant (a change that cannot alter behavior) or a deliberate gap gets the tool's skip marker and a comment that says why. The reason lives next to the code, so the next full run does not report it again, and the reviewer sees it in the diff.

## Per language

Checked 2026-12-18. Versions are the latest releases on that day.

| Language | Tool | Status | Diff-only runs |
| :- | :- | :- | :- |
| Rust | [cargo-mutants](https://mutants.rs) | v27.1.0 (2026-06), maintained; Windows and Linux. | Yes: `--in-diff`. |
| Python | [cosmic-ray](https://github.com/sixty-north/cosmic-ray) | 8.9.0 (2026-11), maintained; works on native Windows (used here 2026-11-01). | Yes: the `cr-filter-git` filter skips mutants outside `git diff <base>`. |
| Dart / Flutter | [mutation_test](https://pub.dev/packages/mutation_test) | 1.8.1 (2026-09), maintained; Windows, Linux, macOS. | No: pass the changed files. Pilot first. |
| C++ / UE5 | none practical | Mull (0.39, maintained) needs Clang and Linux/macOS; dextool's last release is 2025-09. Neither works with UBT, MSVC and Unreal's Automation tests. | Fallback below. |
| JavaScript (hook scripts in this repo) | not adopted yet | StrykerJS is the usual choice; evaluate when this repo's scripts grow. | — |

### Rust: cargo-mutants

Exclude non-core code once, in `.cargo/mutants.toml`:

```toml
exclude_globs = ["src/main.rs", "src/ui/**"]
```

Skip one function with a reason: `#[mutants::skip] // equivalent: the cache only changes speed` (needs the `mutants` crate as a dependency, or `#[cfg_attr(test, mutants::skip)]`).

PR job (from the cargo-mutants docs, [pr-diff](https://mutants.rs/pr-diff.html)); it fails when a mutant in the diff is missed:

```yaml
  mutants:
    if: github.event_name == 'pull_request'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - run: git diff origin/${{ github.base_ref }}.. | tee git.diff
      - uses: Swatinem/rust-cache@v2
      - uses: taiki-e/install-action@v2
        with:
          tool: cargo-mutants
      - run: cargo mutants --no-shuffle -vV --in-diff git.diff
      - uses: actions/upload-artifact@v4
        if: always()
        with:
          name: mutants.out
          path: mutants.out
```

Milestone: `cargo mutants` (full). If it gets slow in CI, split it with `--shard k/n` across a job matrix. A Tauri app needs the same system packages in this job as in its test job (WebKitGTK on Linux).

### Python: cosmic-ray

One tool for both Windows (local) and Linux (CI). `mutmut` 3 is the better-known tool, but on Windows it runs without `fork` (one new process per mutant, slower) and has no diff filter; use it only if a project already does.

`cosmic-ray.toml`:

```toml
[cosmic-ray]
module-path = "src/mypkg"
timeout = 30.0
excluded-modules = []
test-command = "pytest -x -q tests"

[cosmic-ray.distributor]
name = "local"

[cosmic-ray.filters.git-filter]
branch = "origin/main"
```

PR job:

```yaml
  mutants:
    if: github.event_name == 'pull_request'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - uses: actions/setup-python@v5
        with:
          python-version: "3.12"
      - run: pip install -e ".[dev]" cosmic-ray
      - run: cosmic-ray baseline cosmic-ray.toml
      - run: cosmic-ray init cosmic-ray.toml session.sqlite
      - run: cr-filter-pragma session.sqlite
      - run: cr-filter-git --config cosmic-ray.toml session.sqlite
      - run: cosmic-ray exec cosmic-ray.toml session.sqlite
      - run: cr-report session.sqlite --surviving-only
      - run: cr-rate session.sqlite --fail-over 0
      # cr-rate counts INCOMPETENT (tests did not run) as killed, so check it apart.
      - name: Fail on incompetent mutants
        run: |
          if cosmic-ray dump session.sqlite | grep -q '"test_outcome": "incompetent"'; then
            echo "Some mutants were never tested (INCOMPETENT): check test-command."; exit 1
          fi
```

Skip one line with a reason: `x = a or b  # pragma: no mutate (equivalent: b is never falsy here)`.

Lessons from the first run (2026-11-01): run `baseline` first; never trust a run with `INCOMPETENT` results (the tests did not start: a "0 survivors" run where everything is INCOMPETENT measured nothing, and `cr-rate` counts them as killed, hence the last step). `cr-filter-git` diffs against the tip of the configured branch, not the merge base: right in CI's PR checkout, but locally fetch and rebase first, or it also picks up lines that changed on main. On Windows set `test-command` to the venv's `pytest`, not `python -m pytest`, and set `PYTHONIOENCODING=utf-8`. Milestone: the same commands without `cr-filter-git`; expect about an hour per 900 mutants.

### Dart / Flutter: mutation_test (pilot)

`dart pub add --dev mutation_test`, then `dart run mutation_test <files>`. Its default test command is `dart test`; for a Flutter package, set the command to `flutter test` in its XML rules file. That combination and its CI time are not verified yet: the first Flutter project runs it once locally before adding the CI job. It has no diff mode, so the PR job passes the changed files:

```yaml
      - name: Mutation test changed files
        env:
          BASE_REF: ${{ github.base_ref }}
        run: git diff --name-only --diff-filter=AM "origin/$BASE_REF"... -- 'lib/**.dart' | xargs -r dart run mutation_test
```

If the pilot fails, Flutter projects use the C++ fallback below until a tool works.

### C++ / Unreal Engine 5: no practical tool, so a fallback

There is no mutation tool that works with Unreal's build (UBT, MSVC on Windows) and its Automation or Spec tests. Mull, the maintained C++ tool, needs code built with Clang and runs on Linux and macOS. This rests on finding no integration, not on a source that says it cannot be done; revisit when one appears.

The fallback has two parts:

1. **Mutation questions in review.** The `pr-reviewer` agent already asks, for each changed behavior, "would a test fail if this line were wrong?" and names the mutation that would survive. For UE5 projects, the brief says there is no mutation tool, so this check is the gate: each named surviving mutation gets a test, or a reason in the PR.
2. **Keep testable logic in plain C++.** Rules, math and state machines that do not need `UObject` go in a plain C++ module with its own unit tests (Unreal's Automation tests, or GoogleTest/Catch2 for a library outside the engine). That code can later run under Mull in a Linux Clang CI job if a project wants it; Unreal-dependent code stays review-gated.

## Independent review

**Every PR.** Right after opening it, the author session spawns `dev-workflow:pr-reviewer` with a brief that carries only:
- the PR number (or `base...head`),
- the spec or issue the change implements,
- the project status file (for example `docs/status.md`),
- the mutation job's surviving mutants, if any.

The reviewer also reads the PR description, whose "Decisions made for you" list it treats as claims to check. Leave the author's reasoning and chat history out of the brief: the reviewer's value is that it reads what the code does, not what the author meant. The reviewer is read-only and verifies each finding before it reports it. The author session then answers each finding: a failing test and the fix for a confirmed bug, or a short reason in the PR for a finding it rejects.

**Milestone review.** The architecture review against the ADRs and specs (already a global rule) gets two reviewers: `pr-reviewer` on the session model, and a second one on a different strong model (`model:` override in the Agent call, for example Opus and Fable, or Sonnet at high effort where the plan has no other strong model). Two different models miss different bugs; a small model adds little.

**`/code-review`.** In a terminal session the built-in `/code-review` also runs in its own subagent context, so it is an acceptable substitute there. It is not the default because how it runs depends on the client (the docs say "in a terminal session"), while a `pr-reviewer` spawn is fresh everywhere and takes the spec. `/code-review ultra` (billed cloud review) is not used.

## Adopting it in a project

One PR per project, its own branch:

- [ ] CI runs the tests on every PR (if not, that comes first).
- [ ] Add the mutation job for the project's language from above, `pull_request` only.
- [ ] Put non-core paths in the tool's exclude config.
- [ ] Run the full mutation run once locally; record the baseline score and the survivors in the project's `docs/decisions.md` or status file. Old survivors are not this PR's job: they go on the project's to-do list, and the gate applies to changed lines only.
- [ ] Add one line to the project's `CLAUDE.md`: the mutation command for local runs, and that reviews go to `dev-workflow:pr-reviewer`.
- [ ] UE5 projects: no mutation job; add "no mutation tool: mutation questions are the gate" to the project's `CLAUDE.md` so every reviewer brief carries it.

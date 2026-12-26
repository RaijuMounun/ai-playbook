# Enforcing the branch-and-PR workflow on GitHub

The `dev-workflow` hook stops Claude from committing or pushing to the default branch on this PC. It does not stop anything else: a push from another machine, a cloud session, or a manual `git push` in a terminal. A **ruleset** on the repository is the server-side lock. It is optional: for a solo project where Claude makes every push, the hook is enough (decision of 2026-12-18). Use this page if a project gets collaborators, or if you start pushing by hand.

Decision: [decisions.md](decisions.md), entry of 2026-12-18.

## What the ruleset does

On the default branch (whatever it is called, `main` or `master`):

| Rule | Effect |
| :- | :- |
| `pull_request` | Changes land only through a pull request. 0 required approvals, because a solo developer cannot approve their own PR; the review is the fresh-context `dev-workflow:pr-reviewer` agent ([test-quality.md](test-quality.md)), not a GitHub approval. Only squash merges are allowed. |
| `required_status_checks` | The PR can merge only when the named CI checks pass. |
| `non_fast_forward` | No force pushes (history on the default branch cannot be rewritten). |
| `deletion` | The default branch cannot be deleted. |
| `required_linear_history` | No merge commits on the default branch (follows from squash-only). |

No bypass actors: the rules apply to the owner too. An urgent fix still goes through a short PR.

## What works on which plan

| Account | Public repository | Private repository |
| :- | :- | :- |
| GitHub Free | Rulesets and branch protection work. | Not enforced: GitHub shows the rules but says they won't be enforced until an upgrade (the API may refuse instead). |
| GitHub Pro / Team | Works. | Works. |

GitHub Pro is free for students through the **GitHub Student Developer Pack** (education.github.com/pack). With it, private repositories get rulesets too. Without it, a private repository relies on the local hook alone.

## Step 1: find the CI check names

The ruleset names checks by the job name GitHub shows on a PR (for a workflow job `test:` it is usually `test`, or the job's `name:` if set). After CI has run once on any commit:

```powershell
gh api repos/OWNER/REPO/commits/HEAD/check-runs --jq '.check_runs[].name'
```

Or open any PR and run `gh pr checks <number>`. Use the names exactly as printed.

## Step 2: repository merge settings

Squash only, and delete the branch after merge:

```powershell
gh api -X PATCH repos/OWNER/REPO -F allow_squash_merge=true -F allow_merge_commit=false -F allow_rebase_merge=false -F delete_branch_on_merge=true -f squash_merge_commit_title=PR_TITLE -f squash_merge_commit_message=PR_BODY
```

## Step 3: create the ruleset

Save this as `ruleset.json` (outside the repository or in the scratch folder), replace `CHECK_NAME` with the names from step 1 (one object per check), then:

```json
{
  "name": "protect-default-branch",
  "target": "branch",
  "enforcement": "active",
  "conditions": { "ref_name": { "include": ["~DEFAULT_BRANCH"], "exclude": [] } },
  "bypass_actors": [],
  "rules": [
    { "type": "deletion" },
    { "type": "non_fast_forward" },
    { "type": "required_linear_history" },
    {
      "type": "pull_request",
      "parameters": {
        "required_approving_review_count": 0,
        "dismiss_stale_reviews_on_push": false,
        "require_code_owner_review": false,
        "require_last_push_approval": false,
        "required_review_thread_resolution": false,
        "allowed_merge_methods": ["squash"]
      }
    },
    {
      "type": "required_status_checks",
      "parameters": {
        "strict_required_status_checks_policy": false,
        "do_not_enforce_on_create": false,
        "required_status_checks": [ { "context": "CHECK_NAME" } ]
      }
    }
  ]
}
```

```powershell
gh api -X POST repos/OWNER/REPO/rulesets --input ruleset.json
```

A repository with no CI yet: leave out the `required_status_checks` rule (a required check that never runs blocks every merge), and add it with an update once CI exists:

```powershell
gh api repos/OWNER/REPO/rulesets --jq '.[] | {id, name}'
```

```powershell
gh api -X PUT repos/OWNER/REPO/rulesets/RULESET_ID --input ruleset.json
```

`strict_required_status_checks_policy: false` means a PR does not have to be rebased on the latest default branch before merging. For a solo project with short branches that is enough; set it to `true` if two branches start breaking each other.

## Step 4: check it

```powershell
gh api repos/OWNER/REPO/rules/branches/DEFAULT_BRANCH --jq '.[].type'
```

Replace `DEFAULT_BRANCH` with the branch name (`main` or `master`). It should list five rule types, or four if you left out the status checks. Then try `git push origin main` from a terminal: GitHub should refuse it with a message about the ruleset.

## The daily flow it enforces

1. `git switch -c fix/short-name` (one milestone step or one fix per branch).
2. Commit, `git push -u origin fix/short-name`, `gh pr create` with a description that ends with "Decisions made for you" and "Look at before merging" (not `--fill`, which only copies the commit messages).
3. CI runs (tests and the mutation job); `dev-workflow:pr-reviewer` reviews the diff in a fresh context ([test-quality.md](test-quality.md)).
4. Each finding: a failing test that shows the bug, then the fix, then green.
5. `gh pr merge --squash --delete-branch`, then `git switch main && git pull`.

Architecture reviews are separate: at a milestone boundary, against the project's ADRs and specs.

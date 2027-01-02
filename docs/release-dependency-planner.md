# Offline release dependency planner

Use the explicit graph supplied by the release coordinator, not PR titles/bodies.
For each PR record its exact head SHA, actual recorded state, predecessor/base and
cross-stack prerequisites. Include any referenced already-merged PRs in the
snapshot; the planner does not fetch or infer missing information.

Example input (synthetic IDs and SHAs):

```json
{
  "main_head": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "pull_requests": [
    {"number": 1, "head": "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb", "state": "merged", "base": "main", "depends_on": []},
    {"number": 2, "head": "cccccccccccccccccccccccccccccccccccccccc", "state": "open", "base": 1, "depends_on": []},
    {"number": 3, "head": "dddddddddddddddddddddddddddddddddddddddd", "state": "draft", "base": 2, "depends_on": [1]}
  ]
}
```

Run:

```bash
python3 scripts/plan_pr_waves.py < explicit-release-graph.json
python3 scripts/plan_pr_waves.py --json < explicit-release-graph.json
python3 scripts/test_plan_pr_waves.py
```

States: `open` = open non-draft; `draft` = open draft; `merged` =
confirmed merged; `closed` = closed without merge. Base must be `main`
or the explicit predecessor PR number. `depends_on` lists only additional
prerequisites. Use positive integer PR numbers and exact 40-character Git SHAs.

Waves are dependency order assuming prerequisites could eventually be approved and
landed; drafts appear in waves but remain blocked now. `ready_now` means only that
the recorded state is open and listed prerequisites are merged. Closed, missing,
cyclic and transitively structurally blocked entries cannot enter a wave.
Duplicate/unknown/malformed inputs stop planning; bad references/cycles make
the report invalid (nonzero exit), with unaffected partial waves only for diagnosis.

The snapshot can be stale, incomplete or wrong. This tool never queries GitHub,
runs git, checks diffs/CI, changes PRs, merges or rebases. A wave is not a release
authorization, a conflict/mergeability check, or a substitute for integrating and
testing the exact code. Recheck identities and states before any independently
authorized release action.

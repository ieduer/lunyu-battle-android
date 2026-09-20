# Project State

## Git source reconciliation — 2026-09-19

Reviewed README release-link correction and scoped AGENTS instructions are preserved on `codex/source-preservation-20260919`; application source bytes and all runtime releases are unchanged.

[Exact source, verification and recovery receipt](/Users/ylsuen/CF/reports/operations/fleet-git-repair-20260919/REPORT.md).


Last updated: 2026-08-11 PDT
Current version: 34d3154
Current objective: preserve the verified Android 1.1.3 acceptance candidate without publishing it
Completed work: immutable APK metadata, package/version/signer validation, native updater policy, web build, release verification, and JDK 21 Android unit tests passed
Pending work: run the documented selected-device acceptance and reversible expanded-layout check before any separately authorized pointer publication
Known problems: physical-device acceptance is still pending; the public update pointer must remain on the accepted 1.1.1 release until that gate closes
Next recommended task: execute the exact 1.1.3 physical-device acceptance plan and record device readback without publishing first
Deployment status: 1.1.3 source and immutable candidate traces committed; no app publication or production deployment performed
Rollback anchor: retain the accepted 1.1.1 pointer and installer until 1.1.3 physical-device acceptance passes
Operations authority: /Users/ylsuen/CF/lunyu-battle-android/docs/OPERATIONS.md
Ownership status: no mutation authority is implied; consult reports/agent_action_log.jsonl

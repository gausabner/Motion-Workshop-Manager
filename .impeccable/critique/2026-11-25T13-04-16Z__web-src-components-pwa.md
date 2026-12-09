---
target: pwa only
total_score: 31
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 0
target_identity: "file:/Users/barfortlander/Documents/MOTION Workshop Manager/web/src/components/pwa"
timestamp: 2026-11-25T13-04-16Z
slug: web-src-components-pwa
---
⚠️ DEGRADED: single-context (A then B in this context; no sub-agents — usage limit). A recorded before detector output. Code at 0d2d4b1 (#60).

## Design Health Score
| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | Visibility | 3 | "3 waiting for parts" but no card/sheet says which |
| 2 | Match | 4 | |
| 3 | Control | 3 | Reason reachable only for 10 s from the toast |
| 4 | Consistency | 3 | Running job's sheet shows "On the clock" without Stop |
| 5 | Prevention | 3 | |
| 6 | Recognition | 3 | Findings/Parts behind segmented control |
| 7 | Flexibility | 2 | No way from clock bar to running job's sheet |
| 8 | Aesthetic | 4 | Dashed box gone; strip calmer |
| 9 | Recovery | 3 | Try again added; error line persists |
| 10 | Help | 3 | Floor help added; no first-run cue |
| Total | | 31/40 | Good |

## Specificity
Authored; detector source scan 0/7 files; overlay 1 (overused-font: Geist 100%) down from 4 — Geist is the brand's committed face, false positive.

## Priority issues
1. [P2] Job status (waiting for parts) invisible on cards and sheet — add ObjectStatus chip. /impeccable clarify
2. [P2] Reasons only via the 10 s toast — add them as sheet actions. /impeccable harden
3. [P2] No Stop in the running job's sheet; clock bar doesn't open it. /impeccable polish

## Personas
Casey: can't tell which job waits for parts. Thabo: can't give a reason after the toast goes. Sam: no red flags.

## Minor
Empty status div keeps a gap above My jobs; "This week 0 min" low value early in the week.

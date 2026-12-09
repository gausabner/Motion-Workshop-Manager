---
target: pwa only
total_score: 29
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 2
target_identity: "file:/Users/barfortlander/Documents/MOTION Workshop Manager/web/src/components/pwa"
timestamp: 2026-11-25T12-49-26Z
slug: web-src-components-pwa
---
⚠️ DEGRADED: single-context (assessments A then B in this context; sub-agents not spawned — session reserves them for explicit requests, account near usage limit). A recorded before detector output.

## Design Health Score
| # | Heuristic | Score | Key issue |
|---|---|---|---|
| 1 | Visibility of system status | 3 | Bell count refreshes only on open |
| 2 | Match system / real world | 4 | Job numbers, plates, places, "My part is done" |
| 3 | User control and freedom | 3 | Waiting for parts can't be taken back from the floor |
| 4 | Consistency and standards | 3 | Two "On the clock" treatments; three Start labels |
| 5 | Error prevention | 3 | Single-tap Stop, mitigated by Undo |
| 6 | Recognition rather than recall | 3 | Findings/Parts behind a segmented control with counts |
| 7 | Flexibility and efficiency | 2 | No jump from clock bar to running job's sheet |
| 8 | Aesthetic and minimalist design | 3 | Three bands before the first job |
| 9 | Error recovery | 3 | No retry on a sheet that failed to load |
| 10 | Help and documentation | 2 | No help on the floor |
| Total | | 29/40 | Good |

## Design specificity
Authored for this product (plates, job numbers, route places, thumb-side Stop, per-card offline). Generic: the three-stat Today strip.
Detector: source scan 0 findings / 7 files. Browser overlay (home): 4 anti-patterns — undersized-ui-text ×3 (10px "Today", "Jobs", "Next"), 1 not itemised; schedule view not re-scanned (detect.js runs once per load).

## Priority issues
1. [P1] Reasons panel after every Stop covers the list — move "Why?" into the stop toast or show only mid-shift. /impeccable distill
2. [P1] First Start ~470px down below header, Today strip and dashed "Not on the clock" box — drop the box or fold into the strip. /impeccable layout
3. [P2] 10px strip labels, 12px hints at arm's length — ≥12px labels, 13px captions. /impeccable typeset
4. [P2] No help on the floor — "?" sheet with the existing /pwa help topic. /impeccable onboard
5. [P2] Bell count stale while open — poll every minute and on visibility. /impeccable harden

## Persona red flags
Casey: reasons panel after every stop; dashed box pushes jobs down. Sam: segmented control named only "Show". Thabo (mechanic, gloves, bright floor): 10px labels and 12px hints unreadable at a step away.

## Minor observations
"This week 0 min" low value early in week; Schedule labelled vs bell icon-only; error line persists until next tap.

## Questions
Should "My part is done" offer to send the vehicle on along its route when the mechanic is the lead? Should the schedule remember the last day opened?

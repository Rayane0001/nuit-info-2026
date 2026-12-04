| Demo | Primary | Verdict old → new | Primary median old → new (IQR old / new) | wall median old → new | Δ primary before / after |
|---|---|---|---|---|---|
| cs-string-concat | cpuMs | improved → improved ✓ | before 390 → 370 (25/25); after 20 → 20 (0/0) | before 403.8 → 386.6; after 30.8 → 30.6 | -5.1% / 0.0% |
| c-strlen-loop | cpuMs | improved → improved ✓ | before 250 → 280 (10/10); after < 10 → < 10 (0/0) | before 262.9 → 286.4; after 2.3 → 2.4 | 12.0% / 0 |
| c-strlen-loop-O2 | cpuMs | no-gain → no-gain ✓ | before 0 → 0 (0/0); after 0 → 0 (0/0) | before 1.8 → 2; after 1.8 → 1.9 | 0 / 0 |
| java-string-concat-loop | cpuMs | improved → improved ✓ | before 280 → 300 (5/10); after 30 → 30 (0/0) | before 246.3 → 270.9; after 21.6 → 24.5 | 7.1% / 0.0% |
| js-await-in-loop | wallMs | improved → improved ✓ | before 383.1 → 380.4 (5.9/8.1); after 121.4 → 131.8 (7.2/18.5) | before 383.1 → 380.4; after 121.4 → 131.8 | -0.7% / 8.6% |
| js-json-deep-clone | cpuMs | trade-off → trade-off ✓ | before 90 → 100 (0/5); after 60 → 70 (0/5) | before 99.7 → 109.5; after 62.6 → 66.5 | 11.1% / 16.7% |
| py-list-membership | cpuMs | trade-off → trade-off ✓ | before 490 → 570 (35/110); after 10 → 10 (0/0) | before 498.2 → 580; after 16.9 → 18.7 | 16.3% / 0.0% |
| py-sqlite-n-plus-one | cpuMs | improved → improved ✓ | before 290 → 300 (20/20); after 140 → 150 (10/10) | before 304.8 → 311.5; after 147.4 → 154.8 | 3.4% / 7.1% |

Primary gain % (old → new): cs-string-concat 94.9 → 94.6; c-strlen-loop ≥ 96 → ≥ 96 (after = 0 ms CPU, i.e. < résolution of the 10 ms GNU-time tick, so the gain is bounded as in the report, not 100 %; wall 262.9 → 2.3 and 286.4 → 2.4 ms); java-string-concat-loop 89.3 → 90.0; js-await-in-loop (wallMs) 68.3 → 65.4; js-json-deep-clone 33.3 → 30.0; py-list-membership 98.0 → 98.2; py-sqlite-n-plus-one 51.7 → 50.0.
All 8: same verdict, equivalent=true, identical output hashes. Old: 2026-12-03 20:12–20:14 Paris; new: 2026-12-03 23:41 Paris, same machine (i5-1135G7, Node v26.13.0), 15 runs / 3 warmups, load average 1.7 at the end of the rerun.

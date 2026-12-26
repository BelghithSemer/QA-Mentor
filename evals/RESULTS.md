# Benchmark results

Every saved run is on this page, also the bad and unfinished ones. `npm run compare` writes it from the files in `results/`.

## Version 760adbcd

Model: claude-opus-5-5. Claude Code: 2.1.322.

| Run | Finished | Bugs found | Missed | False alarms | Time | Cost |
| --- | --- | --- | --- | --- | --- | --- |
| bugs-1 | yes | 20 of 20 | 0 | 0 | 29 min | $3.01 |
| bugs-2 | yes | 20 of 20 | 0 | 0 | 16 min | $3.95 |
| bugs-3 | yes | 20 of 20 | 0 | 0 | 18 min | $2.28 |
| clean-1 | yes | - | - | 0 | 10 min | $1.57 |
| clean-2 | yes | - | - | 0 | 55 min | $2.10 |
| clean-3 | yes | - | - | 0 | 15 min | $2.98 |

- Bugs found: 60 of 60, over 3 runs.
- False alarms: 0 in 3 runs of the shop with bugs, 0 in 3 runs of the clean shop.
- clean-2: 1 call was not allowed by the settings of the benchmark (Monitor).
- clean-2: the computer was asleep for 44 minutes of this time, so the run itself took about 11 minutes. One test could not start because of that. It was marked as flaky, and passed when it was run again.

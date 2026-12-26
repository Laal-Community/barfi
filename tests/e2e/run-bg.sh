#!/bin/sh
# Run Playwright detached (for sandboxes whose shell calls time out): ./run-bg.sh <log> [playwright args]
LOG=$1; shift
cd "$(dirname "$0")"
export NO_PROXY=127.0.0.1,localhost no_proxy=127.0.0.1,localhost
setsid nohup sh -c "npx playwright test $* > $LOG 2>&1; echo EXIT \$? >> $LOG" > /dev/null 2>&1 &

#!/bin/bash
# Run the whole suite. Needs: node, Playwright with Chromium, python3.
# REPO defaults to the repo root two levels up.
cd "$(dirname "$0")"
REPO="${REPO:-$(cd ../.. && pwd)}"
export REPO
./build.sh
# b9 needs the build before the rename (117c56c) next to the new one: old-app.html, old-app-cf.html
OLD_REV="${OLD_REV:-117c56c}"
mkdir -p runs/old-src && git -C "$REPO" show "$OLD_REV:index.html" > runs/old-src/index.html && REPO="$PWD/runs/old-src" PREFIX=old- ./build.sh
# b14 needs the build before the tavern (c4bb736): old14-app-cf.html
mkdir -p runs/old14-src && git -C "$REPO" show "${OLD14_REV:-c4bb736}:index.html" > runs/old14-src/index.html && REPO="$PWD/runs/old14-src" PREFIX=old14- ./build.sh
# campaign needs the build before campaigns (25965cf): live-app.html, to write tables, sessions and autosaves with
mkdir -p runs/live-src && git -C "$REPO" show "${LIVE_REV:-25965cf}:index.html" > runs/live-src/index.html && REPO="$PWD/runs/live-src" PREFIX=live- ./build.sh
# monsters needs the build before monsters (604d909): old1-app.html, a campaign of phase 1
mkdir -p runs/old1-src && git -C "$REPO" show "${OLD1_REV:-604d909}:index.html" > runs/old1-src/index.html && REPO="$PWD/runs/old1-src" PREFIX=old1- ./build.sh
# portals needs the build before the new doors and windows (25965cf): oldp-app.html
mkdir -p runs/oldp-src && git -C "$REPO" show "${OLDP_REV:-25965cf}:index.html" > runs/oldp-src/index.html && REPO="$PWD/runs/oldp-src" PREFIX=oldp- ./build.sh
mkdir -p runs shots
export LC_ALL="${LC_ALL:-C.UTF-8}"    # without it the browser names a download with an ß or é in it just "download"
# Each script runs with its own web server and stand-in. Where the machine allows it (Linux, root) every script also
# gets its own 127.0.0.1, so JOBS of them run side by side; otherwise they run one after another.
# Usage: ./run-all.sh [script ...]   JOBS=3 ./run-all.sh   (no names: the whole suite)
ALL="party monsters campaign notices below tutorial help review2 b14 b12 b13 b8 pass7 codm b9 cfcond pass6 b8sel b10 b11 pass1 pass2 pass2b pass3 pass4 pass5 pass5b pass8 pass9 pass10 pass11 hpstates doors share props vscene layout reconnect cflink cfconn cffix cfhp cfroom cffix2 cfdead cfjoint cfoff cfcond2 codm2 b8scene b8join b8hold give review1 redesign effects light portals"
one() {
  python3 -m http.server 8765 --bind 127.0.0.1 >/dev/null 2>&1 & local srv=$!
  node cf-standin.js >/dev/null 2>&1 & local cfs=$!
  sleep 1
  timeout 900 node "$1.js" > "runs/$1.log" 2>&1
  local code=$?
  kill $srv $cfs 2>/dev/null
  echo "$1 exit=$code $(grep -oE '^(Pass|Fail|Unknown|Blocked)\b' "runs/$1.log" | sort | uniq -c | tr -s ' \n' ' ')"
}
export -f one
if [ "${JOBS:-3}" -gt 1 ] && unshare -n true 2>/dev/null; then
  # pass8 asks GitHub about the last deploy, so it runs on its own with the real network
  for t in ${@:-$ALL}; do [ -f "$t.js" ] && [ "$t" != pass8 ] && echo "$t"; done | xargs -P "${JOBS:-3}" -I{} unshare -n bash -c 'python3 lo-up.py; one {}'
  case " ${*:-$ALL} " in *" pass8 "*) one pass8;; esac
else
  for t in ${@:-$ALL}; do [ -f "$t.js" ] && one "$t"; done
fi

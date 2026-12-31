#!/usr/bin/env bash
set -eu
mkdir -p evidence
npm run build
npm test > model-results.log
run_suite(){
  local f="$1"
  shift
  python "test/$f.py" "$@" >"$f.log" 2>&1 || { tail -c 600 "$f.log";return 1; }
  echo "$f passed"
}
run_suite core-browser dist/QualiLab-Pro.html core-tests.json & core=$!
run_suite react-checks & analysis=$!
run_suite studio & studio=$!
wait "$analysis"; run_suite repeat & repeat=$!
wait "$studio"; run_suite guide & guide=$!
wait "$repeat";run_suite workflows & workflows=$!
wait "$guide";run_suite findings & findings=$!
wait "$core";run_suite migration;run_suite v5-migration
wait "$workflows";wait "$findings"
cp core-tests.json react-results.json extended-react-results.json workflow-results.json migration-results.json v5-upgrade.json studio-results.json guide-results.json finding-results.json model-results.log evidence/
echo "All release suites passed"

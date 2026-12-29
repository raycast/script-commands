#!/bin/bash

# Choose an existing queue you trust, or try a sample in an empty directory.
# The optional setup runs the published CLI. Use Node 24.24.0 and npm 11.
# Check that your registry returns 0.8.1 before running it.
#   npm view @primitivesystemsdev/first-worker@0.8.1 version
#   npx --workspaces=false --ignore-scripts --yes @primitivesystemsdev/first-worker@0.8.1 --init &&
#     cd first-export &&
#     node worker.mjs request november 2026-11 &&
#     echo "$PWD/first-export.sqlite"
# After saving a request, paste the absolute path to first-job/requests.sqlite
# or first-export/first-export.sqlite. In first-export, run
#   node worker.mjs work-next
# Then check again. Requires the macOS SQLite CLI with -safe and -nofollow.

# @raycast.schemaVersion 1
# @raycast.title Check Local Worker Queue
# @raycast.mode fullOutput
# @raycast.packageName Primitive
# @raycast.icon 📋
# @raycast.argument1 { "type": "text", "placeholder": "Absolute path to the queue .sqlite file" }
# @raycast.description Count pending and completed jobs without starting the worker or displaying request data.
# @raycast.author Primitive Systems
# @raycast.authorURL https://github.com/primitivesystemsdev

set -eu

fail() {
  echo "$1"
  exit 1
}

[[ $# -eq 1 ]] || fail "Provide one queue file."
case "$1" in
  /*/requests.sqlite)
    table=requests
    columns=id,binding,input,result,sha256
    valid='id IS NOT NULL AND binding IS NOT NULL AND input IS NOT NULL
           AND (result IS NULL) = (sha256 IS NULL)'
    ;;
  /*/first-export.sqlite)
    table=exports
    columns=id,month,rows,bytes,sha256,csv
    valid='id IS NOT NULL AND month IS NOT NULL
           AND (rows IS NULL) = (sha256 IS NULL)
           AND (bytes IS NULL) = (sha256 IS NULL)
           AND (csv IS NULL) = (sha256 IS NULL)'
    ;;
  *) fail "Use the absolute path to requests.sqlite or first-export.sqlite." ;;
esac

[[ -x /usr/bin/sqlite3 ]] || fail "The macOS SQLite command is required."
[[ -f "$1" && -r "$1" && ! -L "$1" ]] || fail "Choose a readable queue file after saving the first job."

# The worker saves every result field together. Refuse partial rows in the
# same snapshot as the counts. Only constants enter SQL and only counts leave it.
counts=$(/usr/bin/sqlite3 -batch -bail -safe -readonly -nofollow -init /dev/null "$1" "
  PRAGMA trusted_schema = OFF;
  SELECT total - done, done
    FROM (SELECT count(*) AS total, count(sha256) AS done
            FROM $table
          HAVING count(*) FILTER (WHERE NOT ($valid)) = 0)
   WHERE (SELECT type FROM sqlite_schema WHERE name = '$table') = 'table'
     AND (SELECT group_concat(name) FROM pragma_table_info('$table')) = '$columns';
" 2>/dev/null) || fail "Cannot read this queue. Check the file and retry if it is busy."

[[ "$counts" =~ ^([0-9]+)\|([0-9]+)$ ]] || fail "Unrecognized worker queue format."
printf 'Pending     %s\nCompleted   %s\n\nPending includes jobs in progress.\n' "${BASH_REMATCH[1]}" "${BASH_REMATCH[2]}"

#!/bin/bash

# @raycast.schemaVersion 1
# @raycast.title Preview Monthly Dates
# @raycast.mode fullOutput
# @raycast.packageName Monthly Planning
# @raycast.icon 📅
# @raycast.argument1 {"type":"text","placeholder":"Start YYYY-MM-DD [HH:MM]"}
# @raycast.argument2 {"type":"text","placeholder":"Through YYYY-MM-DD [HH:MM]","optional":true}
# @raycast.description Preview up to 12 monthly dates. Short months use their last day. Start defaults to 09:00 and cutoff to 23:59.
# @raycast.author sleepfin
# @raycast.authorURL https://github.com/sleepfin

# Use local wall times. Validate in UTC so the Mac time zone cannot shift a date.
parse_date() {
    local input="$1" normalized
    if [[ "$input" != *" "* ]]; then
        input="$input $2"
    fi
    normalized=$(date -ju -f '%Y-%m-%d %H:%M' "$input" '+%Y-%m-%d %H:%M' 2>/dev/null) || return 1
    [[ "$input" == "$normalized" && "$input" != 0000-* ]] || return 1
    echo "$normalized"
}

usage() {
    echo 'Enter YYYY-MM-DD or YYYY-MM-DD HH:MM, for example 2027-01-31 09:00.'
    exit 1
}

start=$(parse_date "$1" 09:00) || usage
end=$(parse_date "${2:-9999-12-31}" 23:59) || usage
if [[ "$start" > "$end" ]]; then
    echo 'The end must be on or after the start.'
    exit 1
fi

year=$((10#${start:0:4}))
month=$((10#${start:5:2}))
anchor=$((10#${start:8:2}))
echo 'Monthly dates (up to 12)   * last day of a shorter month'
for ((i = 0; i < 12 && year <= 9999; i++)); do
    # Count from the original day each time so March can return to the 31st.
    day=$anchor
    mark=''
    case $month in
        2) last=$((28 + (year % 4 == 0 && (year % 100 != 0 || year % 400 == 0)))) ;;
        4|6|9|11) last=30 ;;
        *) last=31 ;;
    esac
    if (( day > last )); then
        day=$last
        mark=' *'
    fi
    printf -v run '%04d-%02d-%02d %s' "$year" "$month" "$day" "${start:11}"
    [[ "$run" > "$end" ]] && break
    printf -- '- [ ] %s%s\n' "$run" "$mark"
    (( month++ ))
    if (( month > 12 )); then
        month=1
        (( year++ ))
    fi
done
exit 0

#!/usr/bin/env bash
# Checks the deployed service is still shut to the public and still holds no
# secrets in anything it hands the browser.
#
# This exists because a deploy once quietly opened the game to the world.
# `gcloud run deploy --set-secrets` REPLACES the service's whole secret set
# rather than adding to it, and the deploy command named only the Gemini key,
# so the playtest password was dropped from the revision and every page
# started answering 200 to anyone. Nothing failed, nothing logged, and the
# only way to notice was to ask.
set -euo pipefail

PROJECT="${SHOPKEEPER_PROJECT:-shopkeeper-game}"
REGION="${SHOPKEEPER_REGION:-us-west1}"
SERVICE="${SHOPKEEPER_SERVICE:-shopkeeper}"

# The service URL is asked for rather than written down.
#
# This is a public repository and that URL is a billed endpoint behind a
# shared password; the README says it is deliberately not printed, and a
# default here would have made that untrue. Reading it needs IAM on the
# project, which is the same thing the script already needs to fetch the
# password below. Override with SHOPKEEPER_URL to check somewhere else.
URL="${SHOPKEEPER_URL:-}"
if [ -z "$URL" ]; then
  URL="$(gcloud run services describe "$SERVICE" --project "$PROJECT" --region "$REGION" \
    --format='value(status.url)')"
  [ -n "$URL" ] || { echo "DEPLOY CHECK FAILED: could not read the service URL" >&2; exit 1; }
fi
fail() { echo "DEPLOY CHECK FAILED: $*" >&2; exit 1; }

code() { curl -s -o /dev/null -w '%{http_code}' "$@"; }

# Status and body from ONE request.
#
# Cloud Run shifts traffic between revisions over a few seconds, so two curls
# to the same URL during a rollout can land on different revisions. Asking for
# the status in one request and the body in another is a race, and it cost a
# false failure (and an automatic rollback of a perfectly good deploy) on
# 2026-11-20: the first call got 200 from the new revision and the second got
# the old one's 401 page, which read as "it answers, but it is not the
# statement".
#
# Sets REPLY_CODE and REPLY_BODY.
fetch() {
  local out; out="$(curl -s -w '\n%{http_code}' "$@")"
  REPLY_CODE="${out##*$'\n'}"
  REPLY_BODY="${out%$'\n'*}"
}

# Retry while the service is still settling onto the new revision.
settle() {
  local want="$1" url="$2" i
  for i in 1 2 3 4 5 6 7 8; do
    fetch "$url"
    [ "$REPLY_CODE" = "$want" ] && return 0
    sleep 5
  done
  return 1
}

settle 401 "$URL/" || fail "the game answers without a password (status $REPLY_CODE) — it is open to the public"
[ "$(code -u 'player:definitely-not-it' "$URL/")" = 401 ] || fail "a wrong password gets in"
[ "$(code -X POST "$URL/api/turn")" = 401 ] || fail "the model endpoint answers without a password"

# The child-safety statement is the ONE page outside the gate, because
# Anthropic's guidelines for products serving minors ask for the compliance
# statement to be public and the AI disclosure links to it. Both halves are
# asserted: that it answers, and that nothing else does.
settle 200 "$URL/child-safety.md" \
  || fail "the child-safety statement is NOT public (last status $REPLY_CODE) — the AI disclosure links to a password prompt"
# REPLY_BODY is from the same response as the 200 above, so these cannot
# disagree with it about which revision answered.
printf '%s' "$REPLY_BODY" | grep -q 'Child safety and privacy' \
  || fail "/child-safety.md answers without a password but is not the statement"
for secret_ish in 'sk-ant' 'AIza' 'PLAYTEST_PASSWORD'; do
  if printf '%s' "$REPLY_BODY" | grep -q "$secret_ish"; then
    fail "the public page contains '$secret_ish'"
  fi
done

PW="$(gcloud secrets versions access latest --secret=playtest-password --project "$PROJECT")"
[ "$(code -u "player:$PW" "$URL/")" = 200 ] || fail "the right password does not get in"

# Nothing served to the browser may carry a key. See the global rule: a key in
# a bundle was once scraped and abused until the project was suspended.
HTML="$(curl -s -u "player:$PW" "$URL/")"
for asset in $(printf '%s' "$HTML" | grep -o '/assets/[A-Za-z0-9._-]*' | sort -u); do
  if curl -s -u "player:$PW" "$URL$asset" | grep -qE 'AIza[0-9A-Za-z_-]{30,}'; then
    fail "an API key is in $asset"
  fi
done

echo "deploy check: shut to the public except the child-safety statement, password works, no keys in anything served"

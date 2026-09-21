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

URL="${SHOPKEEPER_URL:-https://shopkeeper-930198607900.us-west1.run.app}"
PROJECT="${SHOPKEEPER_PROJECT:-shopkeeper-game}"
fail() { echo "DEPLOY CHECK FAILED: $*" >&2; exit 1; }

code() { curl -s -o /dev/null -w '%{http_code}' "$@"; }

[ "$(code "$URL/")" = 401 ] || fail "the game answers without a password — it is open to the public"
[ "$(code -u 'player:definitely-not-it' "$URL/")" = 401 ] || fail "a wrong password gets in"
[ "$(code -X POST "$URL/api/turn")" = 401 ] || fail "the model endpoint answers without a password"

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

echo "deploy check: shut to the public, password works, no keys in anything served"

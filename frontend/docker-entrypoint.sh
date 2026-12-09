#!/bin/sh
set -e

# BACKEND_HOST must be set as a container environment variable.
[ -z "$BACKEND_HOST" ] && echo "ERROR: BACKEND_HOST is required" >&2 && exit 1

# Optional analytics hosts for the CSP (task #313), e.g.
#   UMAMI_SCRIPT_ORIGIN=https://cloud.umami.is
#   UMAMI_CONNECT_ORIGINS="https://cloud.umami.is https://api-gateway.umami.dev"
# Empty by default, which allows no analytics host. Values may only contain
# origins separated by spaces, so they can't inject other CSP directives.
export UMAMI_SCRIPT_ORIGIN="${UMAMI_SCRIPT_ORIGIN:-}"
export UMAMI_CONNECT_ORIGINS="${UMAMI_CONNECT_ORIGINS:-}"
NL='
'
CR=$(printf '\r')
for value in "$UMAMI_SCRIPT_ORIGIN" "$UMAMI_CONNECT_ORIGINS"; do
  # Reject CR/LF first: grep checks line by line, so a newline could smuggle
  # extra CSP tokens past the pattern below.
  case "$value" in
    *"$NL"*|*"$CR"*)
      echo "ERROR: UMAMI_*_ORIGIN(S) must be on a single line" >&2
      exit 1
      ;;
  esac
  if [ -n "$value" ] && ! printf '%s' "$value" | grep -Eq '^https://[A-Za-z0-9.:-]+( https://[A-Za-z0-9.:-]+)*$'; then
    echo "ERROR: UMAMI_*_ORIGIN(S) must be space-separated https origins" >&2
    exit 1
  fi
done

# Substitute ${BACKEND_HOST} and the analytics origins in the nginx config
# template at container startup. Only these are substituted — all other $var
# nginx variables are left intact.
envsubst '${BACKEND_HOST} ${UMAMI_SCRIPT_ORIGIN} ${UMAMI_CONNECT_ORIGINS}' \
  < /etc/nginx/conf.d/default.conf.template \
  > /etc/nginx/conf.d/default.conf

exec nginx -g 'daemon off;'

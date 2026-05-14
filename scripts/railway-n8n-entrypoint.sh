#!/usr/bin/env sh
# Railway injects PORT; n8n listens on N8N_PORT.
set -e
if [ -n "${PORT}" ]; then
  export N8N_PORT="${PORT}"
fi
export N8N_LISTEN_ADDRESS="${N8N_LISTEN_ADDRESS:-0.0.0.0}"

# Preserve upstream image entrypoint (tini + /docker-entrypoint.sh)
for tini in /usr/bin/tini /bin/tini /sbin/tini; do
  if [ -x "${tini}" ]; then
    exec "${tini}" -- /docker-entrypoint.sh "$@"
  fi
done

exec /docker-entrypoint.sh "$@"

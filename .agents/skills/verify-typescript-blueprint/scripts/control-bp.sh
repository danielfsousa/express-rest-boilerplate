#!/usr/bin/env bash
set -Eeuo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/../../../.." && pwd)"
RUN_ID="${RUN_ID:-default}"
STATE_DIR="/tmp/bp-verify-${RUN_ID}"
ARTIFACT_DIR="${ARTIFACT_DIR:-/tmp/bp-verify-artifacts-${RUN_ID}}"
PID_FILE="${STATE_DIR}/pids.env"
SESSION_NAME="bp-${RUN_ID}"

cmd="${1:-}"
shift || true

resolve_urls() {
  WEB_URL="$(cd "${ROOT_DIR}" && pnpm --silent run portless-cli get web)"
  API_URL="$(cd "${ROOT_DIR}" && pnpm --silent run portless-cli get api)"
}

wait_for_http() {
  local url="$1"
  local label="$2"
  local attempts="${3:-45}"
  for _ in $(seq 1 "${attempts}"); do
    if curl -sf "${url}" >/dev/null 2>&1; then
      return 0
    fi
    sleep 1
  done
  echo "[fail] Timed out waiting for ${label} at ${url}" >&2
  return 1
}

wait_for_log() {
  local file="$1"
  local pattern="$2"
  local label="$3"
  local attempts="${4:-45}"
  for _ in $(seq 1 "${attempts}"); do
    if [ -f "${file}" ] && grep -q "${pattern}" "${file}"; then
      return 0
    fi
    sleep 1
  done
  echo "[fail] Timed out waiting for ${label} (${pattern}) in ${file}" >&2
  return 1
}

start_bg_process() {
  local name="$1"
  local log_file="$2"
  shift 2
  (
    cd "${ROOT_DIR}"
    exec "$@" >"${log_file}" 2>&1
  ) &
  local pid=$!
  echo "${name}_PID=${pid}" >>"${PID_FILE}"
}

cleanup_pids_file() {
  local API_PID=''
  local WEB_PID=''
  local WORKER_PID=''
  if [ -f "${PID_FILE}" ]; then
    # shellcheck disable=SC1090
    source "${PID_FILE}"
    kill_tree "${API_PID:-}"
    kill_tree "${WEB_PID:-}"
    kill_tree "${WORKER_PID:-}"
  fi
}

cmd_launch() {
  if [ -f "${PID_FILE}" ]; then
    local API_PID=''
    local WEB_PID=''
    local WORKER_PID=''
    # shellcheck disable=SC1090
    source "${PID_FILE}"
    for var in API_PID WEB_PID WORKER_PID; do
      local pid="${!var:-}"
      if [ -n "${pid}" ] && kill -0 "${pid}" 2>/dev/null; then
        echo "[fail] RUN_ID=${RUN_ID} already has a running process (${var}=${pid}). Run 'cleanup' first or use a new RUN_ID." >&2
        exit 1
      fi
    done
  fi

  mkdir -p "${STATE_DIR}" "${ARTIFACT_DIR}"
  : >"${PID_FILE}"

  trap 'cleanup_pids_file' ERR

  cd "${ROOT_DIR}"

  # Ensure Portless proxy is running
  if ! pnpm --silent run portless-cli list >/dev/null 2>&1; then
    pnpm run portless:ci >/dev/null 2>&1 || true
  fi

  pnpm run infra:up >/dev/null

  # Wait for Postgres container readiness before migrating
  local pg_ready=0
  for _ in $(seq 1 30); do
    if docker compose exec -T postgres pg_isready -U postgres -d bookstore >/dev/null 2>&1; then
      pg_ready=1
      break
    fi
    sleep 1
  done
  if [ "${pg_ready}" -ne 1 ]; then
    echo "[fail] Timed out waiting for Postgres readiness in docker compose" >&2
    exit 1
  fi

  pnpm run with:local-services -- pnpm --filter @starter/db db:migrate >/dev/null
  pnpm run with:local-services -- pnpm --filter @starter/db db:seed >/dev/null

  start_bg_process "API" "${STATE_DIR}/api.log" pnpm run dev:api
  start_bg_process "WEB" "${STATE_DIR}/web.log" pnpm run dev:web
  start_bg_process "WORKER" "${STATE_DIR}/worker.log" pnpm run dev:worker

  resolve_urls
  wait_for_http "${API_URL}/health/ready" "API /health/ready" 45
  wait_for_http "${WEB_URL}/s/default" "Web /s/default" 45
  wait_for_log "${STATE_DIR}/worker.log" "Worker started and listening for pg-boss jobs" "Worker startup" 45

  trap - ERR

  echo "RUN_ID=${RUN_ID}"
  echo "WEB_URL=${WEB_URL}"
  echo "API_URL=${API_URL}"
  echo "STATE_DIR=${STATE_DIR}"
  echo "ARTIFACT_DIR=${ARTIFACT_DIR}"
}

cmd_doctor() {
  if [ ! -f "${PID_FILE}" ]; then
    echo "[fail] No active run state found at ${PID_FILE}. Run 'launch' first." >&2
    exit 1
  fi

  # shellcheck disable=SC1090
  source "${PID_FILE}"
  resolve_urls

  local failures=0
  for var in API_PID WEB_PID WORKER_PID; do
    local pid="${!var:-}"
    if [ -n "${pid}" ] && kill -0 "${pid}" 2>/dev/null; then
      echo "[ok]   ${var} (${pid}) alive"
    else
      echo "[fail] ${var} (${pid:-unset}) not running" >&2
      failures=$((failures + 1))
    fi
  done

  if curl -sf "${API_URL}/health/ready" | grep -q '"database":"ok"'; then
    echo "[ok]   API ready at ${API_URL}/health/ready"
  else
    echo "[fail] API health probe failed at ${API_URL}/health/ready" >&2
    failures=$((failures + 1))
  fi

  if curl -sf "${WEB_URL}/api/v1/stores/default/books" | grep -q '"BP-TS-001"'; then
    echo "[ok]   Web same-origin proxy + seeded default catalog reachable at ${WEB_URL}"
  else
    echo "[fail] Seeded catalog check failed through ${WEB_URL}/api/v1/stores/default/books" >&2
    failures=$((failures + 1))
  fi

  if (cd "${ROOT_DIR}" && pnpm bp doctor --json | grep -q '"ok": true'); then
    echo "[ok]   pnpm bp doctor --json"
  else
    echo "[fail] pnpm bp doctor --json failed" >&2
    failures=$((failures + 1))
  fi

  if [ "${failures}" -gt 0 ]; then
    exit 1
  fi
}

kill_tree() {
  local pid="$1"
  if [ -z "${pid}" ]; then
    return 0
  fi
  local children
  children="$(pgrep -P "${pid}" 2>/dev/null || true)"
  for child in ${children}; do
    kill_tree "${child}"
  done
  kill -TERM "${pid}" 2>/dev/null || true
}

cmd_cleanup() {
  local down_infra=0
  for arg in "$@"; do
    if [ "${arg}" = "--down-infra" ]; then
      down_infra=1
    fi
  done

  if command -v agent-browser >/dev/null 2>&1; then
    agent-browser --session "${SESSION_NAME}" close >/dev/null 2>&1 || true
  fi

  cleanup_pids_file

  rm -rf "${STATE_DIR}"

  if [ "${down_infra}" -eq 1 ]; then
    (cd "${ROOT_DIR}" && pnpm run infra:down >/dev/null 2>&1 || true)
  fi

  echo "[ok]   Cleaned up RUN_ID=${RUN_ID} (artifacts preserved at ${ARTIFACT_DIR})"
}

case "${cmd}" in
  launch) cmd_launch "$@" ;;
  doctor) cmd_doctor "$@" ;;
  cleanup) cmd_cleanup "$@" ;;
  *)
    echo "Usage: $0 <launch|doctor|cleanup [--down-infra]>" >&2
    exit 1
    ;;
esac

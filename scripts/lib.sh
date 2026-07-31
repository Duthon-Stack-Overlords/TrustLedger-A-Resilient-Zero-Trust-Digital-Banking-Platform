#!/bin/sh
# Shared helpers for dev-up.sh / dev-down.sh / dev-status.sh. POSIX sh so it
# runs the same under Git Bash on Windows and real bash/zsh elsewhere.

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
RUNDIR="$ROOT/.trustledger-dev"
mkdir -p "$RUNDIR"

COLOR_GREEN="\033[32m"
COLOR_RED="\033[31m"
COLOR_YELLOW="\033[33m"
COLOR_RESET="\033[0m"

log() {
  printf '%s\n' "$1"
}

# wait_for_http <url> <label> <timeout_seconds>
# Polls a URL until it returns any HTTP response (2xx-4xx all count as "the
# server is up"; we're checking reachability, not authorization).
wait_for_http() {
  url="$1"
  label="$2"
  timeout="${3:-60}"
  elapsed=0
  printf '  waiting for %s (%s)' "$label" "$url"
  while [ "$elapsed" -lt "$timeout" ]; do
    code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 2 "$url" 2>/dev/null)
    [ -z "$code" ] && code="000"
    if [ "$code" != "000" ]; then
      printf ' ... up (HTTP %s)\n' "$code"
      return 0
    fi
    printf '.'
    sleep 2
    elapsed=$((elapsed + 2))
  done
  printf ' ... TIMED OUT\n'
  return 1
}

# wait_for_container_health <container_name> <timeout_seconds>
# Uses the container's own healthcheck if it has one; otherwise just waits
# for it to be Running (no healthcheck defined means nothing else to wait on).
wait_for_container_health() {
  container="$1"
  timeout="${2:-60}"
  elapsed=0
  printf '  waiting for container %s' "$container"
  while [ "$elapsed" -lt "$timeout" ]; do
    if ! docker inspect "$container" >/dev/null 2>&1; then
      printf '.'
      sleep 2
      elapsed=$((elapsed + 2))
      continue
    fi
    has_health=$(docker inspect -f '{{if .State.Health}}yes{{end}}' "$container" 2>/dev/null)
    if [ "$has_health" = "yes" ]; then
      status=$(docker inspect -f '{{.State.Health.Status}}' "$container" 2>/dev/null)
      if [ "$status" = "healthy" ]; then
        printf ' ... healthy\n'
        return 0
      fi
    else
      running=$(docker inspect -f '{{.State.Running}}' "$container" 2>/dev/null)
      if [ "$running" = "true" ]; then
        printf ' ... running\n'
        return 0
      fi
    fi
    printf '.'
    sleep 2
    elapsed=$((elapsed + 2))
  done
  printf ' ... TIMED OUT\n'
  return 1
}

container_state() {
  container="$1"
  if ! docker inspect "$container" >/dev/null 2>&1; then
    echo "absent"
    return
  fi
  has_health=$(docker inspect -f '{{if .State.Health}}yes{{end}}' "$container" 2>/dev/null)
  if [ "$has_health" = "yes" ]; then
    docker inspect -f '{{.State.Health.Status}}' "$container" 2>/dev/null
    return
  fi
  running=$(docker inspect -f '{{.State.Running}}' "$container" 2>/dev/null)
  if [ "$running" = "true" ]; then
    echo "running"
    return
  fi
  # Not running — distinguish a one-shot container that finished
  # successfully (e.g. vault-seed) from one that actually failed/stopped.
  exit_code=$(docker inspect -f '{{.State.ExitCode}}' "$container" 2>/dev/null)
  if [ "$exit_code" = "0" ]; then echo "exited-ok"; else echo "stopped"; fi
}

http_state() {
  url="$1"
  # A couple of retries with a generous per-attempt timeout: Kong's very
  # first proxied request after container start can take several seconds
  # (Lua VM / plugin cache warm-up), which would otherwise false-negative.
  for _ in 1 2 3; do
    code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 6 "$url" 2>/dev/null)
    [ -z "$code" ] && code="000"
    [ "$code" != "000" ] && break
    sleep 1
  done
  if [ "$code" = "000" ]; then echo "unreachable"; else echo "up (HTTP $code)"; fi
}

# Native Windows processes (node.exe launched via `nohup ... &` from Git
# Bash) get a Windows PID that `ps -W` can list but that POSIX `kill`/
# `kill -0` can't act on (they expect an MSYS-space PID) — so PID-based
# lifecycle tracking for the web dev server is unreliable on this platform.
# Use port reachability instead; it's honest cross-platform and doesn't
# depend on PID-space translation at all.
web_running() {
  code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 2 "http://localhost:3000" 2>/dev/null)
  [ -n "$code" ] && [ "$code" != "000" ]
}

# stop_web: best-effort. Tries the tracked PID (works if `kill` and the pid
# share the same PID space, e.g. plain Linux/Mac); if that doesn't work,
# falls back to finding whatever process has :3000 open via netstat and
# killing it with taskkill (Windows) or lsof+kill (Mac/Linux).
stop_web() {
  pidfile="$RUNDIR/web.pid"
  if [ -f "$pidfile" ]; then
    pid=$(cat "$pidfile")
    if kill -0 "$pid" 2>/dev/null; then
      kill "$pid" 2>/dev/null
      rm -f "$pidfile"
      echo "stopped pid $pid"
      return 0
    fi
  fi
  if command -v taskkill >/dev/null 2>&1 && command -v netstat >/dev/null 2>&1; then
    win_pid=$(netstat -ano 2>/dev/null | grep ':3000 ' | grep LISTENING | awk '{print $NF}' | head -1)
    if [ -n "$win_pid" ]; then
      taskkill //PID "$win_pid" //F >/dev/null 2>&1
      rm -f "$pidfile"
      echo "stopped (taskkill pid $win_pid)"
      return 0
    fi
  elif command -v lsof >/dev/null 2>&1; then
    unix_pid=$(lsof -ti tcp:3000 2>/dev/null | head -1)
    if [ -n "$unix_pid" ]; then
      kill "$unix_pid" 2>/dev/null
      rm -f "$pidfile"
      echo "stopped pid $unix_pid"
      return 0
    fi
  fi
  rm -f "$pidfile"
  if web_running; then
    echo "could not stop it automatically — nothing matched on :3000; stop it by hand"
    return 1
  fi
  echo "not running"
  return 0
}

status_badge() {
  case "$1" in
    healthy|running|up*|exited-ok) printf "${COLOR_GREEN}%s${COLOR_RESET}" "$1" ;;
    starting|unhealthy|stopped) printf "${COLOR_YELLOW}%s${COLOR_RESET}" "$1" ;;
    *) printf "${COLOR_RED}%s${COLOR_RESET}" "$1" ;;
  esac
}

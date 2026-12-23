#!/usr/bin/env bash
# verify-devcheck helper. Usage: verify.sh build|launch [--key=value ...]|doctor|drive [feature]|stop|clean
# Env: VERIFY_WORK (instance dir), VERIFY_EVIDENCE (proof root, survives clean).
set -Eeuo pipefail
trap 'echo "FAIL: line $LINENO: $BASH_COMMAND" >&2' ERR   # never exit without a reason

SKILL_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$SKILL_DIR/../../.." && pwd)"
WORK="${VERIFY_WORK:-$HOME/.bluesky-qa/verify-devcheck/work}"
EVIDENCE_ROOT="${VERIFY_EVIDENCE:-$HOME/.bluesky-qa/verify-devcheck/evidence}"
MVN_REPO=(-Dmaven.repo.local="$WORK/m2" -Dmaven.repo.local.tail="$HOME/.m2/repository")
JAR="$WORK/app/target/verify-devcheck-app-0.0.1-SNAPSHOT.jar"

die() { echo "FAIL: $*" >&2; exit 1; }
alive() { [[ -f "$WORK/pid" ]] && kill -0 "$(cat "$WORK/pid")" 2>/dev/null; }
base_url() { echo "http://127.0.0.1:$(cat "$WORK/port")$(cat "$WORK/prefix")"; }
evidence_dir() { echo "$EVIDENCE_ROOT/$(cat "$WORK/run-id")"; }

cmd_build() {
  alive && die "instance running (pid $(cat "$WORK/pid")); stop it first, it locks the jar"
  mkdir -p "$WORK"; touch "$WORK/built"   # before the build: an edit made while it runs counts as newer
  echo "== install devcheck working tree into $WORK/m2 (never ~/.m2)"
  (cd "$REPO" && mvn -o -q "${MVN_REPO[@]}" install -DskipTests -Dspotless.check.skip=true) \
    || die "devcheck install failed (offline). Retry without -o only if a dependency is missing."
  rm -rf "$WORK/app"; cp -r "$SKILL_DIR/app" "$WORK/app"
  echo "== package consumer app"
  (cd "$WORK/app" && mvn -o -q "${MVN_REPO[@]}" package) || die "app package failed"
  ls -l "$JAR"
}

cmd_launch() {
  [[ -f "$JAR" ]] || die "no jar; run build first"
  alive && die "instance already running (pid $(cat "$WORK/pid")); stop it first"
  rm -f "$WORK/port"; date +%Y%m%d-%H%M%S > "$WORK/run-id"
  # the address a user opens for these arguments: first prefix, leading slash added, trailing slash dropped, {x} filled in
  local a context="" servlet="" prefix=/_check
  for a in "$@"; do case "$a" in
    --server.servlet.context-path=*) context="${a#*=}" ;;
    --spring.mvc.servlet.path=*) servlet="${a#*=}" ;;
    --bluesky-boot.dev-check.path-prefixes=*) prefix="$(sed 's/,.*//; s/{[^}]*}/any/g; s#^/*#/#; s#/*$##' <<< "${a#*=}")" ;;
  esac; done
  echo "$context$servlet$prefix" > "$WORK/prefix"
  mkdir -p "$(evidence_dir)"; echo "launch $*" > "$(evidence_dir)/result.txt"
  # Git Bash would turn an argument such as --x=/info/_check into a Windows path
  MSYS_NO_PATHCONV=1 MSYS2_ARG_CONV_EXCL='*' java -jar "$(cygpath -w "$JAR" 2>/dev/null || echo "$JAR")" "$@" \
    > "$WORK/app.log" 2>&1 < /dev/null &
  echo $! > "$WORK/pid"
  for _ in $(seq 1 60); do
    if grep -q "Started VerifyApplication" "$WORK/app.log"; then
      grep -o "Tomcat started on port [0-9]*" "$WORK/app.log" | grep -o "[0-9]*$" | head -1 > "$WORK/port"
      echo "READY pid=$(cat "$WORK/pid") url=$(base_url)/index evidence=$(evidence_dir)"; return
    fi
    alive || { tail -30 "$WORK/app.log"; die "app exited during startup"; }
    sleep 1
  done
  tail -30 "$WORK/app.log"; die "not ready after 60s; run stop"
}

cmd_doctor() {
  local ok=1
  alive && echo "ok   process pid=$(cat "$WORK/pid")" || { echo "bad  process not running; run launch"; exit 1; }
  # fruit is our own controller, so a 200 also proves the port is ours. It is 404 when launched with enabled=false.
  local s; s="$(curl -s -o /dev/null -w '%{http_code}' "$(base_url)/verify/fruit" || true)"
  [[ "$s" == 200 ]] && echo "ok   $(base_url)/verify/fruit answers 200" || { echo "bad  $(base_url)/verify/fruit -> $s"; ok=0; }
  # The app must carry the pages of this working tree, not of an earlier build.
  local lib; lib="$(mktemp)"; unzip -p "$JAR" BOOT-INF/lib/bluesky-boot-devcheck-4.2.0-SNAPSHOT.jar > "$lib"
  local f; for f in "$REPO"/bluesky-boot-devcheck/src/main/resources/META-INF/devcheck/*; do
    unzip -p "$lib" "META-INF/devcheck/$(basename "$f")" 2>/dev/null | cmp -s - "$f" \
      || { echo "bad  $(basename "$f") in the app differs from the working tree; run stop, build, launch"; ok=0; }
  done
  rm -f "$lib"
  local newer; newer="$(find "$REPO"/bluesky-boot-devcheck/src/main "$REPO"/bluesky-boot-autoconfigure-devcheck/src/main "$SKILL_DIR/app" -type f -newer "$WORK/built")"
  [[ -z "$newer" ]] && echo "ok   no source file changed since build" || { echo "bad  changed after build: $newer"; ok=0; }
  [[ $ok == 1 ]] || exit 1
}

cmd_drive() {
  alive || die "no instance; run launch first"
  MSYS_NO_PATHCONV=1 exec node "$(cygpath -w "$SKILL_DIR/drive.cjs" 2>/dev/null || echo "$SKILL_DIR/drive.cjs")" \
    "${1:-}" "$(base_url)" "$(cygpath -w "$(evidence_dir)" 2>/dev/null || evidence_dir)"
}

cmd_stop() {
  if alive; then
    local pid; pid="$(cat "$WORK/pid")"; kill "$pid"
    for _ in $(seq 1 15); do kill -0 "$pid" 2>/dev/null || break; sleep 1; done
    kill -0 "$pid" 2>/dev/null && die "pid $pid still alive"
    echo "stopped pid $pid"
  else echo "nothing running"; fi
  [[ -f "$WORK/app.log" && -f "$WORK/run-id" ]] && cp "$WORK/app.log" "$(evidence_dir)/app.log"
  rm -f "$WORK/pid" "$WORK/port"
}

cmd_clean() { cmd_stop; rm -rf "$WORK"; echo "removed $WORK (evidence kept in $EVIDENCE_ROOT)"; }

case "${1:-}" in
  build|doctor|stop|clean) "cmd_$1" ;;
  launch|drive) c="$1"; shift; "cmd_$c" "$@" ;;
  *) sed -n 2,3p "$0"; exit 2 ;;
esac

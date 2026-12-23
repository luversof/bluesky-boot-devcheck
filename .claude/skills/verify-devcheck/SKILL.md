---
name: verify-devcheck
description: Prove a bluesky-boot-devcheck change works in the pages a developer opens. Builds the working tree into a private Maven repo, runs a throwaway Spring Boot consumer app with it, and drives /_check (controller list, util list, favorites, JSON viewer, Properties Viewer) in headless Chrome, saving screenshots and PASS/FAIL lines. Use after changing the dev-check HTML/JS, controllers, path prefixes or the enabled switch, before saying "it works". The pages' JavaScript has no unit tests, so this is its only check.
---

# verify-devcheck

bluesky-boot-devcheck is a library. Its user is a developer who opens `/_check` in a Spring Boot app that depends on it. This skill builds that app (`app/` here), runs it on the working tree, and acts on the pages in a real browser.

Run everything through `verify.sh` in Git Bash, from the repo root:

```bash
S=.claude/skills/verify-devcheck
$S/verify.sh build                # install working tree + package app (about 25 s)
$S/verify.sh launch               # start, wait until ready, print the URL
$S/verify.sh doctor               # is this instance worth driving?
$S/verify.sh drive                # every baseline feature side by side (about 20 s)
$S/verify.sh drive list           # one feature, see features/README.md
$S/verify.sh stop                 # stop the app; evidence is kept
$S/verify.sh clean                # stop + delete the work dir; evidence is kept
```

Needs JDK 25, Maven, Node, Chrome, and Playwright once: `mkdir -p ~/.bluesky-qa && cd ~/.bluesky-qa && npm i playwright`.

## Launch

- `build` installs the working tree offline into `$WORK/m2`, with `~/.m2/repository` as a read-only fallback. Never install into `~/.m2`: other repos would pick up the unfinished SNAPSHOT. `bluesky-boot-autoconfigure` comes from `~/.m2`; it gives the Properties Viewer real module metadata.
- The pages are inside the jar. After any source change run `stop`, `build`, `launch`.
- `launch [--key=value ...]` passes its arguments to Spring. The port is random. Ready = the log line `Started VerifyApplication`; the script then prints `READY pid=… url=… evidence=…`. No database or login is needed.
- `$WORK` is `~/.bluesky-qa/verify-devcheck/work`. Set `VERIFY_WORK` (and `VERIFY_EVIDENCE`) for a second instance. Do not run two `build`s in one checkout at the same time, because both write its `target/`.

## Doctor

`doctor` is read-only and exits 1 when a line says `bad`. It checks that the process is alive, that the app's own endpoint `/verify/fruit` answers 200 under the launched prefix, that every page file in the app equals the working tree, and that no source file changed since `build`. With `enabled=false` the 404 on `/verify/fruit` is expected.

## Drive

`drive` runs the features in `drive.cjs` with real clicks and typing. It exits 1 on any FAIL. An uncaught page error or a console error is a FAIL too. The clipboard steps use a clipboard inside the headless browser, not the user's.

To check a new behavior, add steps to the matching feature in `drive.cjs`, using `expect(label, actual, wanted)` and `shot(step)`, and describe them in `features/`. Use the element ids of the pages (`#devCheckSearchInput`, `#jvSearch`, `#pvEditor`) as handles. Put data the step needs in `app/`. The search and filter boxes react to key presses, so use `page.keyboard.type`; `page.fill` alone does nothing there.

To judge looks, read the `.png` files, or open the READY url in a browser.

## Evidence

- `~/.bluesky-qa/verify-devcheck/evidence/<run-id>/`, one per `launch`: `result.txt` (launch arguments, PASS/FAIL with the actual value), `<feature>-<step>.png` and `.txt` (address + visible text), and `app.log` after `stop`.
- Act as the user does: click, type, reload. Do not call page functions or write localStorage to reach a state.
- Check the resulting state, not only that the page opened.
- For a bug fix, show that the same step fails on the old code. Copy this skill folder into a `git worktree` of the old commit and run it there with its own `VERIFY_WORK` and `VERIFY_EVIDENCE`.

## Cleanup

- `stop` kills only the pid that `launch` recorded. Run it after a failed run too.
- `clean` also deletes `$WORK`. Evidence is never deleted; remove old runs by hand.

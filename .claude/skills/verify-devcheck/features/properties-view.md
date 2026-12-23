# Properties Viewer

An editor for properties with completion from the app's real configuration metadata. The right side shows, for each module, the value the app has now, the value the typed lines give, and which line decides it. It works for prefixes that have modules or groups.

## Sub-features

- `props-modules`: after `<prefix>.modules.` the app's module names are suggested.
- `props-inherit`: after `<prefix>.modules.alpha.` the parent's keys are suggested. They are not in the metadata; the page derives them.
- `props-no-parent`: `<prefix>.parent` is never suggested.
- `props-accept`: Enter takes the suggestion and adds the value the app has configured.
- `props-load`: "프로젝트 설정 불러오기" fills the editor with the app's settings under the root names of those prefixes, here `bluesky-boot.*`. System properties, environment variables and command line arguments are left out while "시스템/환경변수 제외" is on.
- `props-mask`: a value whose key looks secret, such as `api-key`, loads as `****`.
- `props-resolve`: `alpha` shows `ko_KR` from parent, and `beta` shows `en_US` from `module:beta`.
- `props-groups`: a group value beats the parent, and a module value beats the group.
- `props-declare`: a module that appears only in the typed lines gets its own rows.
- `props-problems`: under the editor, "문제 없음" or each bad line with its number.
- `props-find`: the find box counts the matches, and Enter steps through them.
- `props-copy`: "모듈 복사" puts a module's settings on the clipboard under a new module name. The editor does not change.
- Not driven: "미설정 값도 포함", "입력한 키만", the module filter, and the message when metadata cannot load.

## How to get to it (user POV)

- Click "Properties Viewer" on `/_check/index`, or open `/_check/propertiesView`.

## Driving it with verify.sh

Preconditions: baseline launch.

- **All steps.** `verify.sh drive properties-view`.
- **Proof.** `properties-view-completion.png`, `properties-view-loaded.png`, `properties-view-groups.png`.

## Gotchas

- The page loads metadata, modules and settings after it opens. It is ready when the editor's placeholder starts with `예)`. If that never comes, look at the page: a message means the metadata did not load, and `0 prefix` without a message means no prefix has modules.
- The parent level is `bluesky-boot.locale.enabled-locales`, not `bluesky-boot.locale.parent.enabled-locales`.
- The module count in the status line comes from bluesky-boot's own dev-check endpoints. "module 목록 없음" means these did not answer, or the app has no modules.
- Known product gaps (2026-12-23):
  - `bluesky-boot.core.module-names=…` does not declare modules. Only the deprecated `module-name-set` does. The table shows it as rows such as `core.modules.alpha.module-names` instead.
  - `bluesky-boot.locale.parent.enabled-locales=x` is reported as valid and adds rows such as `locale.modules.alpha.parent.enabled-locales`.
  - A key given on the command line hides its line in `application.properties` too, so with "시스템/환경변수 제외" on it does not load at all.
  - Valid `bluesky-boot.dev-check.*` lines are reported as "메타데이터에 없는 prefix", also right after loading the project settings.
  - A list written as `enabled-locales[0]=ko_KR` is reported as an unknown key.
  - Accepting a suggestion with the caret inside a key keeps the rest of the old key: `enab|led-locales` becomes `enabled-localesled-locales`.
  - "비우기" leaves the old match count in the find box.
  - With a path pattern prefix no modules are found. See [Switch and path prefix](./access.md).

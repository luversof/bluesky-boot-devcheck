# Properties Viewer

An editor for properties with completion from the app's real configuration metadata. The right side shows which value each module ends up with and which line decides it.

## Sub-features

- `props-modules`: after `<prefix>.modules.` the app's module names are suggested.
- `props-inherit`: after `<prefix>.modules.alpha.` the parent's keys are suggested. They are not in the metadata; the page derives them.
- `props-no-parent`: `<prefix>.parent` is never suggested.
- `props-load`: "프로젝트 설정 불러오기" fills the editor with the app's own settings.
- `props-resolve`: `alpha` shows `ko_KR` from parent, and `beta` shows `en_US` from `module:beta`.
- Not driven: groups, module copy, find in the editor, and accepting a suggestion with Enter or Tab.

## How to get to it (user POV)

- Click "Properties Viewer" on `/_check/index`, or open `/_check/propertiesView`.

## Driving it with verify.sh

Preconditions: baseline launch.

- **All steps.** `verify.sh drive properties-view`.
- **Proof.** `properties-view-completion.png`, `properties-view-loaded.png`.

## Gotchas

- The page loads metadata, modules and settings after it opens. It is ready when the editor's placeholder starts with `예)`.
- The parent level is `bluesky-boot.locale.enabled-locales`, not `bluesky-boot.locale.parent.enabled-locales`.
- The module names come from bluesky-boot's own dev-check endpoints. When they are missing from the status line at the top right ("module 목록 없음"), check those endpoints first.
- With a path pattern prefix `props-modules` fails. See [Switch and path prefix](./access.md).

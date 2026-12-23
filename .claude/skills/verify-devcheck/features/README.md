# dev-check verification map

The maintained list of what a developer can do on the dev-check pages, and how to prove it. Read this first, then the file that matches the change.

## Baseline preconditions

- `verify.sh build` ran after the last source change, `verify.sh launch` ran without arguments, and `verify.sh doctor` shows no `bad`.
- The app has one dev-check controller (`/verify/fruit`, `/verify/fruit/{id}`, and a hidden one), one util class (`VerifyUtil`), and two modules `alpha` and `beta`. The parent locale is `ko_KR`, and `beta` overrides it with `en_US`.
- Never drive an instance this run did not start.

## Proof and skip reporting

- A proof is the PASS lines in `result.txt` plus the screenshot of that step. Name the feature and the launch arguments.
- A sub-feature marked "not driven" is unverified even when the rest of its feature passes. Say so.

## Features

- [Lists](./list.md): controller list, util list, search.
- [Favorites](./favorites.md): star, bar, delete.
- [JSON viewer](./json-view.md): tree, search, raw, table, refused addresses.
- [Properties Viewer](./properties-view.md): completion, project settings, resolved values.
- [Switch and path prefix](./access.md): `enabled=false`, `path-prefixes`.

Each file has an H1 and one paragraph, then `Sub-features`, `How to get to it (user POV)`, `Driving it with verify.sh`, `Gotchas`.

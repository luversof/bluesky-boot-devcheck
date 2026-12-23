# dev-check verification map

The maintained list of what a developer can do on the dev-check pages, and how to prove it. Read this first, then the file that matches the change.

## Baseline preconditions

- `verify.sh build` ran after the last source change, `verify.sh launch` ran without arguments, and `verify.sh doctor` shows no `bad`.
- The app has one dev-check controller (`/verify/fruit`, `/verify/fruit/{id}`, `/verify/basket/a|b|c`, and a hidden one), one util class (`VerifyUtil`), and two modules `alpha` and `beta`. The parent locale is `ko_KR`, and `beta` overrides it with `en_US`.
- Never drive an instance this run did not start.

## Proof and skip reporting

- A proof is the PASS lines in `result.txt` plus the screenshot of that step. Name the feature and the launch arguments.
- A sub-feature marked "not driven" is unverified even when the rest of its feature passes. Say so.
- "Known product gaps" in a feature file are wrong app behavior, reproduced on the date shown. `drive` does not check them unless the file says so. When one is fixed, remove the line and add a step to `drive.cjs`.

## Features

- [Lists](./list.md): controller list, util list, groups, search.
- [Favorites](./favorites.md): star, bar, reorder, delete, copy and paste.
- [JSON viewer](./json-view.md): tree, search, raw, table, refused addresses.
- [Properties Viewer](./properties-view.md): completion, project settings, resolved values, module copy.
- [Switch and path prefix](./access.md): `enabled`, `path-prefixes`, context path.

Each file has an H1 and one paragraph, then `Sub-features`, `How to get to it (user POV)`, `Driving it with verify.sh`, `Gotchas`.

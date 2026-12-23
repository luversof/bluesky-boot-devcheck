# Switch and path prefix

The pages show settings and logs, so they exist only when `bluesky-boot.dev-check.enabled=true`. `bluesky-boot.dev-check.path-prefixes` moves all of them, including the app's own dev-check controllers.

## Sub-features

- `access-off`: when disabled, every page, script and API answers 404, and the app's own controller is not opened without the prefix either.
- `access-prefix`: with another prefix every baseline feature works under it.
- `access-pattern`: with a path pattern such as `/{somePath}/_check` the same is expected. Fails today, see Gotchas.
- `access-slash`: with a trailing slash such as `/_check/` the same is expected. Fails today, see Gotchas.

## How to get to it (user POV)

- Set the property in the app and open the pages.

## Driving it with verify.sh

Preconditions: `verify.sh build`. Run `verify.sh stop` between launches.

- **Off.** `verify.sh launch --bluesky-boot.dev-check.enabled=false`, then `verify.sh drive disabled`.
- **Prefix.** `verify.sh launch --bluesky-boot.dev-check.path-prefixes=/info/_check`, then `verify.sh drive`.
- **Pattern.** `verify.sh launch '--bluesky-boot.dev-check.path-prefixes=/{somePath}/_check'`, then `verify.sh drive`. The driver opens `/any/_check`.
- **Proof.** `result.txt` starts with the launch arguments.

## Gotchas

- Pattern, seen 2026-12-23: the list shows URLs as `/{somePath}/_check/…`, so each link asks for a value instead of opening, and the Properties Viewer skips these URLs and finds no modules. `json-view` and `properties-view` FAIL; `list` and `favorites` pass.
- Trailing slash, seen 2026-12-23: `/_check/` redirects to `/_check//index`, which is 404, and `/_check` is 404. `/_check/index` works.

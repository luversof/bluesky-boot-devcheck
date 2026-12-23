# Switch and path prefix

The pages show settings and logs, so they exist only when `bluesky-boot.dev-check.enabled=true`. `bluesky-boot.dev-check.path-prefixes` moves all of them, including the app's own dev-check controllers. It takes several prefixes, and a missing leading slash is added.

## Sub-features

- `access-off`: when disabled, every page, script and API answers 404, and the app's own controller is not opened without the prefix either.
- `access-prefix`: with another prefix every baseline feature works under it.
- `access-several`: with several prefixes the pages open under each one.
- `access-context`: with a servlet context path every baseline feature works under it.
- `access-pattern`: with a path pattern such as `/{somePath}/_check` the same is expected. Fails today, see Gotchas.
- `access-slash`: with a trailing slash such as `/_check/` the same is expected. Fails today, see Gotchas.
- `access-spelling`: `enabled=on` either switches everything on or leaves everything off. Fails today, see Gotchas.
- Not driven: the startup failure when another `WebMvcRegistrations` bean or `@EnableWebMvc` removes the prefix.

## How to get to it (user POV)

- Set the property in the app and open the pages.

## Driving it with verify.sh

Preconditions: `verify.sh build`. Run `verify.sh stop` between launches. `P` stands for `--bluesky-boot.dev-check.path-prefixes`.

- **Off.** `verify.sh launch --bluesky-boot.dev-check.enabled=false`, then `verify.sh drive disabled`.
- **Prefix.** `verify.sh launch P=/info/_check`, then `verify.sh drive`.
- **Several.** `verify.sh launch P=info/_check,/b/_check`, then `verify.sh drive` with `favorites`, `json-view` and `properties-view`, one call each. The driver opens the first prefix. Check the second with `curl`: `/b/_check/index` answers 200.
- **Context path.** `verify.sh launch --server.servlet.context-path=/app`, then `verify.sh drive`.
- **Pattern.** `verify.sh launch 'P=/{somePath}/_check'`, then `verify.sh drive`. The driver opens `/any/_check`.
- **Trailing slash.** `verify.sh launch P=/_check/`, then `verify.sh drive`. The driver opens `/_check`.
- **Spelling.** `verify.sh launch --bluesky-boot.dev-check.enabled=on`, then `verify.sh drive disabled`.
- **Proof.** `result.txt` starts with the launch arguments.

## Gotchas

- In Git Bash `curl` with a path in a variable of its own turns `/b/_check` into a Windows path. Write the whole `http://…` address in one word.
- `doctor` reports `bad` for `/verify/fruit` when dev-check is off. That is expected.
- Known product gaps (2026-12-23). The recipes above show the first three as FAIL:
  - Spelling: with `enabled=on` (also `yes` or `1` by the source) the pages stay off, but the app's own dev-check controllers open without the prefix: `/verify/fruit` answers 200.
  - Pattern: the list shows URLs as `/{somePath}/_check/…`, so each link asks for a value instead of opening, and the Properties Viewer finds no modules. `list` and `favorites` pass.
  - Trailing slash: `/_check` is 404, and `/_check/` redirects to `/_check//index`, which is 404. `/_check/index` and the other features work.
  - `spring.mvc.servlet.path=/api`: `/api/_check/index` opens, but the redirect from `/api/_check` and the URLs in the list lack `/api`.

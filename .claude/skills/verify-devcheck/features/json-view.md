# JSON viewer

A URL in the list opens here. The response shows as a searchable tree, as raw JSON, and as a table when it is a map of modules.

## Sub-features

- `json-tree`: a list link opens the response as a tree.
- `json-search`: `key:value` keeps only the matching nodes.
- `json-raw`: the Raw JSON tab holds the parsed response.
- `json-param`: a URL with `{id}` asks for a value and sends no request.
- `json-origin`: an address of another site is refused, and it does not become the "원본 새 탭" link.
- `json-table`: the Table tab appears for `blueskyModulePropertiesMap` and lists `parent`, `alpha`, `beta`.
- Not driven: `A > B` and `A >> B` search, copy buttons, column resize, and back to the list.

## How to get to it (user POV)

- Click a URL on `/_check/index`.
- Open `/_check/jsonView?url=<path>`, or type a path in its address box and press Enter.

## Driving it with verify.sh

Preconditions: baseline launch.

- **All steps.** `verify.sh drive json-view`.
- **Proof.** `json-view-tree.png`, `json-view-table.png`.

## Gotchas

- Search waits 180 ms after typing. Wait for "검색 결과" in the summary.
- The tree draws only the rows in view, so text far down a long response is not in the page.
- With a path pattern prefix the first step fails. See [Switch and path prefix](./access.md).

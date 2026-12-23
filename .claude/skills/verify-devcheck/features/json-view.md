# JSON viewer

A URL in the list opens here, in the same window. The response shows as a searchable tree, as raw JSON, and as a table when it is a map of modules. The address keeps the URL and the search, so it can be shared.

## Sub-features

- `json-tree`: a list link opens the response as a tree. Numbers above 2^53 keep every digit.
- `json-back`: "⬅ Controller List" returns to the list with its search.
- `json-path`: a click on a node shows its path, and "경로 복사" copies it.
- `json-search`: `key:value` hides nodes that do not match. Parents of a match stay, and a matching container shows all its children.
- `json-scope`: `A > B` looks at every depth under A, and `A >> B` only at its direct children.
- `json-share`: a reload keeps the search from the address.
- `json-raw`: the Raw JSON tab holds the response.
- `json-table`: the Table tab appears for `blueskyModulePropertiesMap`. It lists `parent`, `alpha`, `beta`, filters by module or value, and copies TSV.
- `json-param`: a URL with `{id}` asks for a value and sends no request.
- `json-origin`: an address of another site is refused, and it does not become the "원본 새 탭" link.
- `json-error`: an HTTP error shows its status, and a response that is not JSON is shown as text.
- Not driven: "차이나는 열만", column resize, "⊞ 상위 항목 전체", "JSON 복사", "⊟ 매칭만 보기", the bean select and "parent 행" of the table, expand and collapse, and the help panel.

## How to get to it (user POV)

- Click a URL on `/_check/index`.
- Open `/_check/jsonView?url=<path>`, or type a path in its address box and press Enter.

## Driving it with verify.sh

Preconditions: baseline launch.

- **All steps.** `verify.sh drive json-view`.
- **Proof.** `json-view-tree.png`, `json-view-table.png`.

## Gotchas

- Search waits 180 ms after typing. Enter searches at once.
- The tree draws only the rows in view, so text far down a long response is not in the page.
- `json-error` loads a missing URL on purpose. The driver allows that one console error.
- Known product gaps (2026-12-23):
  - With the Table tab open, loading a response without modules hides the tab but leaves the old empty panel, so the new response is not visible.
  - An address with a broken `q`, such as `&q=50%`, leaves the page empty (`URI malformed`).
  - On the Raw and Table tabs Ctrl+F does nothing: the browser's own find is blocked, and the search box is hidden.
  - A key in quotes, `"name":"apple"`, finds nothing. `name:"apple"` works.
  - `A >> B` finds nothing when a key above A also contains A: `modules >> alpha` matches, `module >> alpha` does not, because `blueskyCoreModuleProperties` takes the `module`.
  - Text pasted with the mouse searches only after Enter or another key.
  - With a path pattern prefix list links do not open. See [Switch and path prefix](./access.md).

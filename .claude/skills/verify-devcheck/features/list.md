# Lists

Two pages list what the app offers for checking: the dev-check controller methods with their URLs, grouped by controller, and the static methods of util classes. Groups start closed. One search box filters each list as you type and opens the groups that match.

## Sub-features

- `list-open`: the bare prefix `/_check` redirects to the list, and the summary shows the counts.
- `list-groups`: a click on a controller opens it. "▶ 모두 펼치기" opens all and becomes "▼ 모두 접기".
- `list-search`: matches the method, its description, URL or controller name, and puts the text in the address (`#…`).
- `list-empty`: no match shows "검색 결과가 없습니다".
- `list-hash`: an address with `#text` opens already filtered. A broken one such as `#50%` is searched as written.
- `list-focus`: Ctrl+F goes to the search box.
- `list-raw`: "원본 ↗" opens the plain JSON in a new tab.
- `list-more`: a method with more than two URLs shows two and "+N개 더보기".
- `list-log`: the library's own checks are listed too. `logView` returns the app's recent log lines.
- `list-util`: the util page shows each static method with its description.
- `list-hidden`: `@DevCheckDescription(displayable = false)` is on neither page.
- Not driven: the alert when the list request fails, and "Go to DevCheck List" on the util page.

## How to get to it (user POV)

- Open `/_check` or `/_check/index`.
- Click "Go to Util static method List", or open `/_check/util`.

## Driving it with verify.sh

Preconditions: baseline launch. With several prefixes the URL counts differ and this feature fails.

- **All steps.** `verify.sh drive list`. Typing `verify fruit` gives `검색 결과: 1개 Controller / 1개 Method / 1개 URL`.
- **Proof.** `list-search.png`, `list-util.png`.

## Gotchas

- Another `#…` on the open page filters again without a reload. The driver goes through `about:blank` to test a fresh open.
- Only methods with `produces = application/json` are listed. A missing method is usually this, not a bug.
- The total counts change with the bluesky-boot version. Assert a search result, not the totals.
- Known product gaps (2026-12-23):
  - With an empty search box any key press in it closes the opened groups, and Ctrl+F does that too.
  - Search also matches texts of the page itself: `원본` matches every method, and `2` matches a controller whose count is 2.
  - Clearing `#…` in the address does not clear the filter: the search box keeps its text and puts the `#…` back.
  - Text pasted with the mouse filters only after Enter or another key.
  - The util page also lists public instance methods of a `@DevCheckUtil` class, though it promises static ones. The app here has none.
  - "원본 ↗" of a URL with `{…}` sends the braces. With a query parameter the answer is 400.

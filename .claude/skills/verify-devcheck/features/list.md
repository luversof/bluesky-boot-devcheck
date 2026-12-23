# Lists

Two pages list what the app offers for checking: the dev-check controller methods with their URLs, and the static methods of util classes. One search box filters each list as you type.

## Sub-features

- `list-open`: the bare prefix `/_check` redirects to the list, and the summary shows the counts.
- `list-search`: matches the method, its description, URL or controller name, and puts the text in the address (`#…`).
- `list-empty`: no match shows "검색 결과가 없습니다".
- `list-hash`: an address with `#text` opens already filtered. A broken one such as `#50%` is searched as written.
- `list-util`: the util page shows each static method with its description.
- `list-hidden`: `@DevCheckDescription(displayable = false)` is on neither page.
- Not driven: "+N개 더보기" for a method with more than two URLs, Ctrl+F focus, and the 원본 link.

## How to get to it (user POV)

- Open `/_check` or `/_check/index`.
- Click "Go to Util static method List", or open `/_check/util`.

## Driving it with verify.sh

Preconditions: baseline launch.

- **All steps.** `verify.sh drive list`. Typing `verify fruit` gives `검색 결과: 1개 Controller / 1개 Method / 1개 URL`.
- **Proof.** `list-search.png`, `list-util.png`.

## Gotchas

- Opening another `#…` on the same page does not reload it. The driver goes through `about:blank` first.
- The total counts change with the bluesky-boot version. Assert a search result, not the totals.

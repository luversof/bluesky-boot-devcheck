# Favorites

A star next to a method keeps it in a bar at the top of the list. The browser remembers it, and a click on it searches for that method.

## Sub-features

- `fav-add`: the star puts the method in the bar.
- `fav-persist`: the bar is still there after a reload.
- `fav-use`: a click on the bar item fills the search box and filters the list.
- `fav-delete`: Edit Favorites, ✖, confirm removes it, and an empty bar disappears.
- Not driven: Copy/Paste Favorites (clipboard), drag to reorder, and stars on the util page.

## How to get to it (user POV)

- Click ☆ in front of a method name on `/_check/index` or `/_check/util`.
- Click "Edit Favorites" to delete or reorder.

## Driving it with verify.sh

Preconditions: baseline launch.

- **All steps.** `verify.sh drive favorites`.
- **Proof.** `favorites-bar.png` shows the bar and the filtered list.

## Gotchas

- Favorites are in localStorage, which belongs to one origin. Each drive starts with an empty one.
- Delete asks with a browser `confirm`. Without a dialog handler Playwright dismisses it, and nothing is deleted.
- `fav-use` searches the method name, so `fruit` also matches `fruitById`.

# Favorites

A star next to a method keeps it in a bar at the top of the list. The controller list and the util list each have their own bar. The browser remembers both, a click on a favorite searches for that method, and both can be moved to another browser through the clipboard.

## Sub-features

- `fav-add`: ☆ puts the method in the bar.
- `fav-remove`: a second click on the star removes it without asking. An empty bar disappears.
- `fav-persist`: the bar is still there after a reload.
- `fav-use`: a click on the bar item fills the search box and filters the list.
- `fav-order`: in Edit Favorites, dragging ☰ changes the order, and the order survives a reload.
- `fav-delete`: in Edit Favorites, ✖ asks and then removes it.
- `fav-util`: the util page keeps its own favorites.
- `fav-copy`: Copy Favorites takes both pages' favorites, and Paste Favorites adds them to what is there. Both report the count.

## How to get to it (user POV)

- Open a group or search on `/_check/index` or `/_check/util`, then click ☆ in front of a method name.
- Click "Edit Favorites" to delete or reorder, and "Done" to finish.
- Click "Copy Favorites" in one browser and "Paste Favorites" in another.

## Driving it with verify.sh

Preconditions: baseline launch.

- **All steps.** `verify.sh drive favorites`. The driver clears localStorage once, between copy and paste, to stand for the other browser.
- **Proof.** `favorites-bar.png` shows the bar and the filtered list.

## Gotchas

- Favorites are in localStorage, which belongs to one origin. Each drive starts with an empty one.
- Delete asks with a browser `confirm`. Without a dialog handler Playwright dismisses it, and nothing is deleted.
- A click on a favorite does nothing while Edit Favorites is on.
- `fav-use` searches the method name, so `fruit` also matches `fruitById`.
- The browser allows clipboard reading only on https or localhost. On a plain http host name Paste cannot work.
- Known product gaps (2026-12-23):
  - Dropping a dragged favorite outside the bar shows the new order but does not save it.
  - Pasting JSON whose `id` is a number is saved, and then the bar fails on every load with `item.id.indexOf is not a function`.
  - Pasting a plain array imports it but reports "Imported 0 items".

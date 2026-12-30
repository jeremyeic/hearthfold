# Hearthfold

A farming game for one to six players, on phones, tablets and computers. You are given a bare hillside croft, two people and
twelve moons. Send your people out into the valley for timber, clay and beasts, plough the ground, wall in your pens, raise a
family, and get everybody fed when the hearth-nights come.

**Play:** https://jeremyeic.github.io/hearthfold/

A game of a familiar kind, with a world, places, cards, numbers, words, pictures, sounds and music made for it.

## A moon
At the start of each moon a new place opens in the valley, and goods gather at the places that keep them. Then everybody in turn
sends one person somewhere, until all are out. Each place has room for one, so what a neighbour takes this moon you can't.
Some moons end with a **hearth-night**: you reap your fields, everybody eats, and beasts have young. A meal missing is a debt,
and every debt costs more than the one before.

After the last moon the ledger is counted: stars for fields, crops, beasts and the rest, with your weakest line counting
twice more. A croft with some of everything beats one that is wonderful at one thing.

## The Small Fold
A shorter game for two with only creatures: walls, byres, geese, goats, cows and ponies. Eight moons, nobody to feed, and a Show
at the end where the bigger herd of each kind takes the rosette. More Barns adds a second set of buildings.

## What’s in it
- One to six players. Alone, you try to beat your best score, or play **The Long Lease**: seven crofts in a row, each with a
  higher mark to reach, and one of the folk who helped you comes along to the next.
- 232 folk and fittings to play from your hand, each with a painted picture. Pick and pass lets you choose your first hand.
  Leave the cards out for a first game.
- Six expansions, each with a switch, in any mix: Orchard and Hives, The Weathervane, The Market Road, The Long Winter,
  Wild Ground, Good Neighbours.
- A 3D valley that turns with the year and is itself the board, and a simple view that shows the same game flat.
- Computer players in three levels, which only know what a player in their seat would know.
- One device passed around, several devices online with a code, nearby in the Pocket Table app, by sound for two, and a spare device as the table
  that never shows a hand. Turn alerts, rematch, and it works without internet.
- “Report a problem” in the menu and on the home screen sends what you write, and the game if you leave that ticked, to the makers.
- Seven short lessons on a real croft, a guide that follows the options you chose, and a page for every card.
- Every touch first shows what it would do, and only its button does it. Undo takes back your own steps until something hidden
  comes to light or your turn ends. A light bulb offers up to three ideas with their reasons, and leaves the doing to you.

## Work on it
`src/` is the source. `python3 build.py` (needs Pillow) writes `index.html`, `sw.js`, the manifest and the icons at the root, which
GitHub Pages serves. Don’t edit those by hand. `DESIGN.md` has the rules in short, the look, and what each file promises the others.

| File | What it is |
|---|---|
| `src/engine.js`, `src/places.js`, `src/cards.js` | the rules; places, works and weather; the cards, all as data |
| `src/ai.js` | the computer players and the ideas |
| `src/hearthfold.src.html`, `src/proto.js`, `src/link.js` | the page, move codes, everything between devices |
| `src/world.js` | the 3D valley |
| `src/paint.js`, `src/pics.js` | how a card picture is painted, and what is in each |
| `src/sfx.js` | sounds and music, all made in code |
| `src/deep.js`, `src/guide.js`, `src/lessons.js`, `src/learn.js` | words made from the rules’ own data, the guide, the lessons |
| `src/lease.js` | the Long Lease and best scores alone |
| `src/ui1.js` to `src/ui5.js`, `src/style.css` | everything you tap |

Tests: `python3 tests/jsc.py tests/rules_test.js` and its neighbours `words_test.js`, `lessons_test.js`, `guide_test.js`, `ai_test.js`,
`cards_test.js` run in macOS’s own `jsc`. `tests/e2e.py` plays on several devices at once, `tests/hand.py` plays whole games by
touch, `tests/lease.py` and `tests/ideas.py` do the same for those two, `tests/sizes.py` looks at every screen size and `tests/plates.py`
at the labels in the valley.
NET, NEAR, SYNC and REPORT are shared with the other games: change their masters, not this copy.

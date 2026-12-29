# Hearthfold: design brief

A farming game for one to six players on phones, tablets and computers. Your family has taken over an empty croft on a steep green
hillside, with a crag above it and a beck (a stream) below. There are twelve moons to make it a home. Every moon you send your people out to
places in the valley, one at a time, and a place somebody is standing on is taken. Five times, on a hearth-night, everyone has to be fed.

**Numbers**: every value was chosen for this game and measured with its computer players; the reasons are in the maker’s own notes.

**Everything here is ours**: name, world, places, numbers, cards, words, drawings, sound. The kind of game (send people to places, farm, feed the
family) is a familiar one; the content is not taken from any published game. Don't look up or copy another game's cards, tables of values, board,
icons, art or wording. If a card or a number feels like one you remember from somewhere, change it.

**The feel we want**: never enough time or food; every place you take is one somebody else wanted; a croft with a bit of everything beats a
lopsided one; a hand of cards that suggests a plan; watching a bare hillside turn into a farm.

## The rules
### Time
- 12 moons. **Hearth-nights** come after moons **3, 6, 8, 10 and 12**. The five stretches between them are chapters (3, 3, 2, 2, 2 moons).
- Each moon one new place opens in the valley. The twelve belong to chapters and are shuffled within their chapter.
- A moon: (1) a place opens, (2) goods gather at the gathering places, (3) people go out one at a time in turn order until all are out, (4) all come home.
### The croft
- 4 x 4 plots, numbered `r*4+c`, row 0 under the **crag**, row 3 along the **beck**. The cottage begins with two rooms on plots 4 and 8.
- **Crag and beck are walls already**: the top edge of row 0 and the bottom edge of row 3 never need one.
- **Fields**: broken ground. Each new field must touch another field (the first may be anywhere free). **Oats like water**: sown with 1 oats a field
  holds 4 by the beck (row 3) and 2 on the hill. **Roots like it dry**: 3 on the hill, 2 by the beck (`CROP`).
- **Walls**: up to 16 pieces, each paid with 1 timber or 1 stone. A set of plots closed off by walls (with crag and beck) is a **pen**. Every wall must
  be part of a closed pen when the building is done; new pens must touch older ones. Cottage and fields can't be inside a pen.
- **Pens** hold 2 beasts a plot, all of one kind. A **byre** (1 timber and 1 heather, at most 4, one a plot) makes room for 3 more in its pen. A byre in the open shelters 1.
- **The dog** minds 1 beast of any kind, anywhere. Every family has one.
- **Beasts**: geese (g), goats (t), cows (c). They sort themselves: the state only keeps how many of each; `E.house(S,w)` works out who stands where.
  When there is no room for all, the owner chooses which to keep; the rest are cooked if there is a fire, or let go.
- **The cottage**: wattle, then cob, then stone. A room costs 4 of what the cottage is made of (timber, clay, stone) and 2 heather, and must touch the cottage.
  Making the whole cottage better costs 1 of the new material a room and one more.
### People
- Two to begin with, at most five. A baby needs a free room (at the Full House place it doesn't), eats 1 at the first hearth-night if it was born this moon, and works from the next moon on.
### Goods
timber `w`, clay `l`, heather `h`, stone `s`, oats `o`, roots `r`, meals `m`, and beasts `g t c`. (Orchard adds plums `p` and honey `y`, Long Winter adds peat `q` and ponies `n`.)
### Hearth-night, in this order
1. **Reap**: one crop from every sown field.
2. **Feed**: 2 meals a person. Meals come from the store, raw oats or roots (1 each), baking, cooking and crafts. **Ovens bake only on hearth-nights**, each up to
   its number of oats. A fire cooks roots and beasts at any time. What is missing is owed to the neighbours: **a debt**. The first costs 1 point, the second 2 more, the
   third 3 more and so on (`owed`). Once everybody is fed, a debt can be paid back for 3 meals.
3. **Young**: two or more of a kind have one more, if there is room.
### Works (one of each, shared; whoever builds one owns it)
See `WORKS` in `cards.js`. Fires cook and bake a little, ovens bake a lot, the others turn goods into meals or points.
### Folk and fittings
Each player starts with 6 **folk** (people of the valley who help you) and 6 **fittings** (things for the croft). Folk are played at the Lane (the first is
free, then 1 meal each), fittings where a place says so. Everything a card does is data (see "Cards").
### The ledger (scoring)
- Seven lines: fields, plots inside pens, oats, roots, geese, goats, cows. Each earns 0 to 4 stars (`LEDGER` in `engine.js`). A star is a point, and
  **your weakest line counts again, twice**. So a croft with something of everything does well.
- 4 for each child born here; 1 a room, and 3 for a cob cottage or 7 for a stone one; **2 for each row of four plots with nothing unused**; debts as above; points on works and cards.
- Ties: most building goods left, then shared.
### Alone
The wood gathers less, and the score is set against a mark that rises: `The Long Lease`, seven crofts in a row, one folk card staying with you each time.

## Options (bits of `x`, any mix must work)
| Bit | Name | What it does |
|---|---|---|
| 1 | Orchard and Hives | Plum trees and beehives. A tree bears a plum every hearth-night from the second after planting; a hive gives honey and helps the fields beside it. An eighth ledger line. |
| 2 | The Weathervane | Every moon has its weather, and next moon's is already on the vane. |
| 4 | The Market Road | A place always open where orders are filled, and a pedlar whose prices move. |
| 8 | The Long Winter | Peat to cut and burn: a cold cottage costs you. Bog plots, and ponies. |
| 16 | Wild Ground | Boulders, trees and a spring lie on every croft to begin with. Clearing them pays. |
| 32 | Good Neighbours | Once a moon you may join somebody at a taken place, for 2 meals to them. |
| 64 | First Croft | No folk or fittings. For learning. |
| 128 | Pick and Pass | The first cards are chosen one at a time and the rest passed on. |
| 256 | The Small Fold | A game of its own for two: creatures only (see below). |
| 512 | More Barns | For the Small Fold: another set of buildings. |

Set letters on the wire: `a` the full game, `t` the Small Fold. A copy that doesn't know a letter says "Update needed".

## The Small Fold (option 256, in `src/engine.js`; no file of its own since 2026-12-28)

For two, about 20 minutes. The same croft, engine and move codes; `E.small(S)` tells them apart. Eight moons (`E.moonsOf`), two people each and a third from moon 4, nobody to feed, no cards, no crops, no weather. Its own fifteen
places (`sf:1` in places.js) are all open from the start; its own barns (works with `sf`) are built at Barn Raising: eight, or eight drawn from eighteen with More Barns (512). Wild ground on both crofts, the same.
At the end of every moon pairs have young if there's room. Score: a point a beast, stars for each kind (`E.ledgerOf`), the weakest kind three times more, 3 for each kind you have more of
than your neighbour (the Show), barns, 2 for each full row. Pictures for its barns are `work-<id>.webp` with ids `c`..`t`. In 3D it is the same valley with its own fifteen landmarks.

## Rules for the code
- **One decider at a time** (`S.cur`), every choice one move code, **one code for a whole plan**: all walls, all sowing, a whole meal. A six-player game must
  stay well below 1,295 moves, undos included.
- **Pure**: `E.apply(S, code)` returns a new state and never changes the old one. Everything random comes from the seed.
- **Cards are data**: triggers and effects from one vocabulary. No code for a single card. Words on cards are made from the data.
- **One copy of the rules.** Computer players call the engine through a view of what their seat may know.
- **Frozen once live**: card, work, place and option ids are append-only.
- Guidance points; it never plays for anybody. A touch shows what a move would do, only a button does it.

## Look
A storybook hillside in late light: soft painterly 3D, rounded shapes, thick grass, drystone walls, smoke from the chimney, a clear beck. The year moves with the
moons: spring green, high summer, gold, first frost. On a hearth-night it is dark, every window is lit and the valley glows. Warm and hand-made, never
plastic, never pixel-perfect. Palette: moss `#5d7a3a`, bracken `#b8742f`, beck `#5fa3a8`, dusk `#2b2f4a`, hearth `#f2a541`, cream `#f6ecd6`, ink `#2a2118`.
Titles in "Young Serif", everything else in "Nunito Sans". Touch targets 44 px or more. Say "device", not "phone". Text is short, plain and says what to do.
Seat colours: A `#c8553d` rust, B `#3f7cac` slate blue, C `#7a9e3b` moss, D `#d9a02b` honey, E `#8a5a9e` heather, F `#3b8f83` teal.
Sizes to check: 393x852, 360x640, 852x393, 820x1180, 1180x820, and those in `../games-ios/tests/desktop/screens.py`. Follow `../games-ios/docs/LAYOUT.md`.

## Files and who owns them
| File | What | Owner |
|---|---|---|
| `src/engine.js`, `src/places.js`, `src/proto.js`, `src/hearthfold.src.html`, `src/link.js`, `src/ui*.js`, `src/style.css`, `build.py` | rules, links, page | main session |
| `src/cards.js`, `tests/cards_test.js` | the whole deck as data | cards helper |
| `src/world.js`, `tests/world*.{html,py}` | the valley and the crofts in 3D | world helper |
| `src/paint.js`, `tools/paint.py`, `card-*.webp`, `src/pics.js` | card pictures, painted ahead | art helper |
| `src/sfx.js`, `tests/sfx*` | sounds and music, made in code | sound helper |
| `src/ai.js`, `tests/ai_test.js`, `tests/run_ai.py`, `tests/balance.js` | computer players, advice, balance runs | computer helper |
| `src/deep.js`, `src/guide.js`, `src/lessons.js` | words from data, guide, lessons | words helper |

Plain scripts sharing one scope, no imports, no network, never the text `</script`. Names taken: PLACES, WORKS, W, ORDERS, WEATHER, GOODSOLD, CARDS, C, E, P, AI, NET, NEAR,
SYNC, ALERT, THREE (r170, a global), WORLD, ART, PICS, SFX, DEEP, GUIDE, LESSONS, $, esc, ic, ui, G, S, V. Wrap each file as `const NAME = (() => {...})();`.

## Contracts
### State (`src/engine.js`), as the others read it
`S = {n, x, moon 0-12, phase 'setup'|'turn'|'night'|'over', first, on (whose turn), cur (who decides), ask {k, w, opt, ...}, P:{A:q}, at:{placeId:{g:{goods waiting}, who:[seats]}}, open:[place ids],
next:[places still to open, secret], works:[ids left], deckF, deckT, wind:[now, next]|undefined, market|undefined, fx[], over}`.
`q = {g:{w,l,h,s,o,r,m,g,t,c,(p,y,q,n)}, people, baby, out, rooms:[plots], mat 0-2, fields:[{p,k:'o'|'r'|'',n}], h, v (wall bits), byres:[plots], folk:[hand], fits:[hand], done:[{c,u}], works:[ids], debt, later, last, trees, bog, wild, orders, cold}`.
Plot `p = row*4+col`. Wall bits: `h` bit `row*4+col` is the edge above a plot (row 4 = below row 3), `v` bit `row*5+col` the edge left of a plot (col 4 = right side).
`E.legal(S)` lists codes, `E.ok(S,code)` judges any code, `E.apply(S,code)` returns a new state, `E.score(S,w)`, `E.count(S,w,what)`, `E.pens(S,w)`, `E.house(S,w)` who stands where: `[{k,n,pen|byre|dog}]`.
`S.fx`, in order, each `{k, w, ...}`: `moon{m,open,wx} gather{got} go{to} get{g,from} pay{g,why} plough{p} sow{o,r} wall{h,v} room{p} byre{p} renew{mat} grow card{c} work{c} wake{c} draw{t} later{n,g} first skip rest home
night{m} reap feed{want,made,short,back} young{g} lost{g,cooked,young} burn{n,cold} tree{p} hive{p} drain{p} clear{p,t} order{c} owe{n} repay{n} keep over undo`.
### Move codes
`p`/`P`+place go there (P: join somebody) · `z` rest · `x`+good+n cook now · `X`+i+n use a card's swap · `g`+plot plough · `s`+oats mask(4)+roots mask(4) · `w`+h(4)+v(4)+timber paid(1) · `b`+rooms mask(4)+byres mask(4) ·
`r` renew · `m`+work+0|1 (1: hand in a fire pit) · `h`/`f`+card+cost choice play folk/fitting · `c`+i pick · `y`/`n` · `a`+g t c n kept · `e`+a digit per dish (`E.DISH`, then night swaps) · `d`+folk+fitting draft ·
`t`/`v`+plot tree/hive · `o`/`B`/`V` order, buy, sell · `q` drain · `l` clear · `k`+peat+timber burn · `u` undo. Masks are base 36.
### CARDS (`src/cards.js`)
`{id, k:'f'|'t', name, cost, alt, req, pts, np, x, pow}`; ids two characters `[0-9a-z]`. `req`: `[count, at least]` or `[count, 0, at most]`. Counts are the names in `E.count`.
Powers `{on, at, if, from, to, once, opt, do}`: `now` when played · `use` you went to a place with tag `at` · `they` somebody else did (gifts only) · `moon` as a moon begins · `night` before feeding · `young` after the young ·
`did` after you `plough sow walls byre room renew grow work folk fit reap feed tree hive order clear drain` · `swap {when:'any'|'moon'|'night', give, get, max}` · `always {is:{less:{room|renew|byre|wall|work|fit|folk:{good:n}}, hardy (meals less for going out in foul weather), dog, pen, byre, beds, cook, bake, sown}}` ·
`end {n, per, pts, max}` or `{n, have:[[n,pts],...]}`.
Effects in `do`: `['get',{..}] ['later',moons,{..}] ['pay',{..}]` (the rest only if paid) `['plough',n] ['sow',n] ['walls',free pieces] ['byre'] ['build'] ['renew'] ['grow'] ['folk',first fee,later fee] ['fit'] ['work'] ['draw','f'|'t',n] ['pick',[{..}|'effect'|[effect],...]] ['first'] ['owe',n] ['repay',n]`.
Counts for this moon's weather, 1 or 0: `wet wind cold fair`.
Something missing? Ask the main session for it; don't edit the engine.
### WORLD (`src/world.js`)
A full-screen canvas behind the page and the board itself: it shows the valley and every croft, says what a finger is on, and acts out what happened. It knows no rules and is never handed anything private.
- `init(canvas, {gfx:'auto'|'low'|'high', still})`, `gfx(level)`, `resize()`, `pause(bool)`, `frame({x,y,w,h})` the part of the page left free for it, `ready` a promise
- `sync(model, {quiet})`. model = `{seat, colours:{A:'#..'}, moon, night, first, x, wx, places:[{id, g, who:[seats], fresh}], crofts:{A:{name, mat, rooms, fields:[{p,k,n}], h, v, byres, pens:[[plots]], beasts:[{k,n,pen|byre|dog}], trees, bog, wild, people, baby, out:[placeIds], works:[ids], goods}}}`
- `offer(list)`: what can be touched now, `[{kind, id|p|e|w}]`; only these glow. Kinds: `place`(id) `plot`(p) `edge`(e: 'h5'|'v7') `house` `beast`(k) `croft`(w) `work`(id) `folk`(w)
- `plan(list)`: ghosts of what is being considered: `[{kind:'room'|'byre'|'field'|'wall'|'oats'|'roots'|'tree', p|e}]`; `[]` clears
- `pick(x,y) -> {kind,...}|null`, `at(kind,key,w) -> {x,y,r}` in page pixels (nothing on offer may have r under 22; what is on offer wins)
- `play(fx, {code}) -> Promise`: act one fx out, at most 1.1 s, 3 s for `moon night over`; `rush()` finishes at once
- `look('valley'|'croft'|{place:id}|{croft:w}|'home', ms)`, `drag(dx,dy)`, `zoom(k,x,y)`, `release()`, `where() -> 'valley'|'croft'`, `touch(x,y)` the place answers a finger, `seen()` every id it was ever handed
### ART (`tools/paint.py`, `src/paint.js`, `src/pics.js`)
Pictures are painted ahead in headless Chrome, never on the device: `card-<id>.webp` for every card, `work-<id>.webp` (the Small Fold’s barns are works too, ids `c`..`t`), 480x320, about 12 KB each. `PICS` maps ids to what is in the picture (folk: face, hair, dress, tool, setting; fittings: the object and where it stands).
### SFX (`src/sfx.js`)
`init() unlock() play(name,{v,pan}) music('home'|'spring'|'summer'|'autumn'|'winter'|'night'|'over'|null) on(bool) musicOn(bool) hold(bool)`. Names: `tap no turn join go wood clay heather stone fish meal oats roots geese goats cows ponies plough sow wall room byre renew baby card work wake pay cook feed debt young lost moon night home bell undo order tree hive burn star over page`.
### AI (`src/ai.js`)
`AI.view(S,w)` what that seat may know (others' hands, decks and `S.next` hidden and reshuffled from a seed that depends only on the view) · `AI.move(view, level 0-2, budgetMs|null) -> code`, always legal, the same for the same view when the budget is null · `AI.advice(view) -> [{code, why}]` up to three. It plays by calling E.
### DEEP, GUIDE, LESSONS
`DEEP.card(id)` a card's words from its data, `DEEP.power(pw)`, `DEEP.goods(g)`, `DEEP.place(S,id)` what it gives now, `DEEP.can(S,w)`, `DEEP.why(S,code)` why something isn't possible, `DEEP.did(S,fx,names)`, `DEEP.about(S,code) -> {title, lines:[[what, before, after]]}` for the look before a move.
`GUIDE.html({x,n})`, `GUIDE.toc({x})`, `GUIDE.card(id)`. `LESSONS = [{id,title,gid,n,x,steps:[{say, at, want, reply}]}]`.

## Working together
Edit only the files you own. Keep `notes/<name>.md` up to date (done, next, open questions) so work can be picked up again. Commit only your own files, by name; never `git stash`, `checkout`, `reset` or `add -A`. Don't push.
Python with Pillow and Playwright: `../games-ios/.venv/bin/python`, `channel='chrome'`, headless. Don't use the Browser pane or the simulator. Look at your own pictures in `shots/` and keep that folder under 60 MB: this Mac has about 7 GB free.
Anything over a minute goes through `python3 ../games-ios/tools/slot.py <command>`: other sessions share this Mac. Stop only processes you started.

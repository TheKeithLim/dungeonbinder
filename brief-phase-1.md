You build phase 1 of the Campaign in Dungeonbinder. The owner approved it and the drawings. I coordinate and review.

RULES
- Work on branch `preview` (now equal to `main`, 25965cf). Never push to `main`, open no pull request, touch no other branch or repo. I review, then put it live.
- The app is one ~3 MB `index.html`: never print it whole; grep with `cut`. Read AGENTS.md first. Tests: `qa/harness` (`NODE_PATH=/opt/node-tools/node_modules`, `./run-all.sh <names>`).
- The repo is public: no secrets, personal details or AI model names. Keep your own conversation short: few screenshots, only affected tests while building, one full run at the end.
- Drawings: `git show origin/campaign-drawings:<file>`: `1-campaign.jpg` (desktop), `10-campaign-phones.jpg` (list, getting ready, older copy), `3-quick-deploy.jpg` (only for the Campaign button in the tool bar), `campaign-styles.py` (how they were drawn). Use the app's own classes and textures. The dividers of the binder are the navigation: down the left side on a computer, across the top on a phone.

WHAT IT IS
A DM can have several campaigns side by side. A campaign holds maps, the party, notes for the next session, and later monsters, items, handouts and a journal. Somebody who only wants a map sees one extra choice on the start screen and nothing else changes.

SCREENS
1. Your Campaigns: a list (picture of a map, name, number of maps, when changed or played), Open, New Campaign, Open a File, Rename, Delete (asks first, offers Save Campaign), and "Just Use a Map". Reached from the start screen and from More Tools.
2. The prep screen, a full page over the map with only the dividers that work now: Next Session, Maps, Party. No empty Monsters, Items or Journal pages.
 - Next Session: maps picked for next time, with how many monsters stand on each; "To Remember", a free text for the DM; Start the Session, which opens the first picked map; the sign when it was last saved to a file.
 - Maps: all maps of the campaign: open, add, rename, pick for next time, delete with the app's existing question.
 - Party: the heroes standing on the campaign's maps, each once, with picture and name. Read only, plus a text for the DM per hero.
3. A Campaign button in the tool bar, only while a campaign is open: it goes to the prep screen. Go to the Map comes back to the same map and view.
4. "Make This Table a Campaign" for a table that is open without one. It copies, it never moves.

KEEPING IT SAFE. This is the part I review hardest.
- Today there is ONE autosave slot (`AutosaveManager`, key "latest") and the next table overwrites it. Leave that as it is for tables without a campaign, "Carry On from Last Time?" included.
- Campaigns get their own IndexedDB, named through `StorageScope`, one record per campaign plus one per map and per video, so a small change doesn't rewrite 100 MB. Save shortly after a change, with the same care as the autosave (not in the middle of a drag, a map switch or an import), and before switching or closing a campaign. A write that fails half way must leave the previous version readable.
- While a campaign is open its changes go to the campaign, not to "latest". Opening one while a table without a campaign has unsaved work asks first. A reload offers to carry on with the campaign.
- Same campaign open in two tabs: a late save must never silently overwrite a newer one. Tell the DM in the second tab, and if both changed, keep both.
- Browser full or storage refused: say so plainly, keep working in memory, offer Save Campaign. Ask for `navigator.storage.persist()` when the first campaign is made.
- The tutorial's map (`practice`) is never part of a campaign.

THE FILE
- One file per campaign: name and date in the file name; a format name and version, campaign id, name, a counter that rises with changes, saved date, `scenes`, `monsterSets` as today, and room for `monsters`, `items`, `handouts`, `journal`. Videos inside as today; if that makes it very big, offer to leave them out and say which maps then need theirs again.
- Unknown fields survive opening and saving. A newer format than this app knows is refused with a clear message, not half read.
- Table files and session files made before this open exactly as they do today, by every route (button, drop, folder). A campaign file should also open as a plain table in the app as it is live now, if that costs nothing.
- Opening a file of a campaign that is already here: same version: just open it. File older than the browser's: the page in the drawing, Keep Both or Cancel. File newer and the browser's copy unchanged since they last matched: use the file. Both changed: Keep Both or Cancel. Work out "older" from the counter and the last match, not from clocks alone.
- Never in a file: room codes, table keys, Co-DM secrets, Player links or anything else that opens a room or a hero. Check what snapshots hold.
- Treat a file as hostile: sizes, types, ids, and every text escaped.
- Reminder: the sign turns amber when there are changes since the last file. After a session (a room was open, or a fight was run) one closable reminder. No nagging.

PRIVACY
Nothing about campaigns is ever sent: not to Players, the TV, Co-DMs or a room; not names, notes, or that one is open. Players keep seeing the live map while the DM is on the prep screen. A Player's page has none of this. Prove it by searching every message in a real two-page room and the Player TV.

LOOK AND WORDS
Beginner friendly, plain words, US spelling. Buttons and headings capitalise each main word, sentences stay sentences. Targets at least 44 px. Everything that opens can be closed by a button, Esc and, for prompts, as today. 390x844, 390x640, 1280 and a tablet. `MoreBelow` where a panel can scroll. Keyboard and focus as in the app's other pages. Add help topics, and the controls list if a test needs it.

CODE
One object `Campaign` (split if it grows) with few, small hooks. Keep reading and writing campaigns apart from the screens and from the map, so it could later be saved online.

TESTS
`qa/harness/campaign.js`: every rule above, among them: two campaigns that never mix (maps, notes, party, undo, fight, fog); reload in the middle; a failed write; two tabs; each way of opening a file; old table, session and autosave files from before (make them with `git show 25965cf:index.html`, so they are real) giving the same scenes as the live app gives; a video map; hostile files; nothing sent; delete one campaign and the other is whole. Then the full suite. Expected leftovers: pass7 1 Unknown, pass1 2 Unknown, pass2 1 Unknown, pass8 1 Blocked, no Fail.

Update AGENTS.md. When done push to `preview` and end with a short report: what works, what differs from this brief and why, what you did not test, and what worries you. If something in the brief would risk existing saved tables, stop and say so instead of building it. Small unclear points: choose the simplest and note it.

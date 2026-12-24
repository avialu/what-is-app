# Improvement round: UI, phone use and code

What was found, what was decided and what was done, stage by stage. The goal was a better and safer game on the phone without changing what the game does. Line numbers are of commit `f95aa19`.

## 1. Audit
How: every screen as host and as player at 320, 390 and 1280 px (`test/screens.mjs`, with axe-core), a reading of all the code against the interface, accessibility, security and review skills, and speed measured with a slowed processor and network.

What was already good, and stays: the look (dark green, yellow, Karantina headings, chat bubbles), no sideways scrolling at any size, page text escaped everywhere, secrets sent only at the reveal, first paint around half a second.

| Severity | Finding | Where |
|---|---|---|
| High | "Close the room and delete everything" acts on the first tap, next to another button, and can't be undone | `src/app.js:569` |
| High | Every tap on a person or a name in the setup freezes the screen: 5.4 s with 60,000 messages on a slowed processor. For each question the whole chat is scanned to find wrong answers | `src/chat.js:271` |
| High | No way back from the setup, join, lobby and results screens. Opened from the home screen there is no browser back button either | `src/app.js:97`, `:331`, `:418`, `:543` |
| Medium | Every redraw throws away the focus. If the host drops while someone is typing, the phone's keyboard closes; a screen reader is not told that the question changed | `src/app.js:396` |
| Medium | "Entering…" stays forever, with no explanation, when there is no connection | `src/app.js:317` |
| Medium | Starting a game means scrolling past the whole setup, about four screens on a phone | `src/app.js:120` |
| Medium | A picture upload is read whole before its size is checked, so one player could fill the room's memory | `src/index.js:142`, `:176` |
| Medium | The fonts come from Google: every player's address goes to a third party, and the page waits for another server | `build.mjs:4` |
| Low | Text that is too faint: your own option (2.9:1), small text on the right answer (3.6:1), the reason a category is unavailable | `src/style.css:34`, `:80`, `:81` |
| Low | The right answer is marked by colour alone | `src/style.css:60` |
| Low | Small touch targets: remove a player, the "Adjustments" line | `src/style.css:37`, `:41` |
| Low | The room code is set in Karantina, where 3, 5 and S are hard to tell apart when read aloud | `src/style.css:8` |
| Low | Smooth scrolling ignores the phone's "reduce motion" setting | `src/app.js:177` |
| Low | The line that says how you did is one expression with about twenty nested conditions | `src/app.js:533` |

Top five by value for the risk: confirm the deletion, stop the freeze, a way back from every screen, keep the focus, the Start button always in reach.

## 2. Plan
Small slices, each one commit, checked before the next:
1. **Safe and never stuck**: a second tap to delete, a way back from every screen, a message when there is no connection.
2. **Setup on the phone**: no freeze, and the main button always in reach.
3. **Accessibility**: focus, contrast, marks that aren't only colour, touch targets, a readable code.
4. **Fonts from our own server**.
5. **Upload size** checked before reading.
6. **Clearer code** for the answer line, with a test.

## 3. What was done
| Slice | Result |
|---|---|
| Safe and never stuck | Deleting a room and ending a game take two separate taps. Setup, join, lobby and results lead back. The entry screen says when there is no connection |
| Setup on the phone | A tap shows in about 20 ms instead of 5.4 s (60,000 messages, processor slowed four times). The questions are rebuilt once the tapping stops. "Open a room" and "Start" stay at the bottom of the screen |
| Accessibility | A new screen starts at its heading, typing survives the host dropping, a check mark on the right answer, readable faint texts, touch targets of 44 px, a readable room code |
| Fonts | Served by the Worker. First paint went from about 500 to 410 ms on a slowed phone, and nothing goes to Google |
| Upload size | A body over the limit is dropped while it is read, also when its size isn't declared |
| Clearer code | `verdict` in app.js replaces the nested expression. Old and new were compared on 258,048 combinations, with no difference |

Found on the way and fixed: after a room was deleted, a phone that came back from another app reconnected to it and was thrown out of the setup screen, right when the host was exporting a new chat.

## 4. Checks
All screens at 320, 390 and 1280 px as host and as player, in Hebrew (the only language): no layout, touch target or axe-core problems. Before, there were six. The host's path with two games in real browsers, a couple's game, 30 players with 267 disconnections, the room limits and deletion, and `npm test` all pass.

Not checked: a real phone, a real screen reader, and the older Python tests (`again.py`, `duo_ui.py`, `ui.py`, `photo.py`), because Python Playwright wasn't available. They were replaced in the second round, below.

## 5. Review
The changes were reviewed for correctness, security and speed. Fixed because of it: an accidental double tap counted as a confirmation, leaving and entering the same room quickly could start two connections, and your own choice wasn't marked among pictures. The page's security policy now allows only the page's own script instead of any inline script.

Tried and dropped, because it didn't help:
| Idea | Measured | Verdict |
|---|---|---|
| Shuffle only part of the list when choosing a few messages | No difference | Dropped. The time went to comparing every message, so that was changed instead: building the questions takes about a fifth less |
| Remember the word count of each message | About 5% | Dropped, not worth the code |
| Load the fonts ahead of the page | No difference in first paint | Dropped |

## Decisions
- The look stays (replaced in the third round, at Avia's request). It is distinct and already fits the game, so the work went into use and reliability.
- One branch and one PR with a commit for each slice, instead of a PR for each, because the round ran without stops for approval.
- The host can delete the room from the lobby too. Until now a room opened by mistake could only be left behind.
- No "leave" button in the middle of a question, where a wrong tap would cost the game. Closing the app is enough.
- The skills were read and used from their sources and not copied into this repository.
- The room code uses Rubik instead of Karantina. The podium and headings keep Karantina (until the third round).

## Left for later
- Anyone with a room's code can see its name and the names in it before joining. The join screen needs them.
- `src/app.js` is one file of about 700 lines. Splitting it is possible, but gives players nothing.

# Second round: what was left

| Slice | Result |
|---|---|
| Questions in the background | From 4,000 messages, a Web Worker builds the questions. With 30,000 messages and the processor slowed four times, the setup screen is never stuck for more than about 55 ms after a tap |
| Browser tests | The five Python files became `again.mjs`, `couple.mjs` and `long.mjs`, with `flow.mjs` on the same helpers (`browser.mjs`). They run with the Playwright the other tests already use |
| Long chats on a phone | The number of messages next to a name broke into two lines from 10,000 up. It stays on one |

Decisions:
- The worker's script has its own address with a policy that allows it no network at all, since it holds the whole chat. The page's policy gained only `worker-src 'self'`.
- Short chats are still built on the page: it is instant, and there is nothing to wait for.
- If the worker can't start (an old phone, or a page left open across a deploy), the page builds the questions itself, as before.
- "Open a room" waits for the questions of the last change, so what is on the screen is what is played.
- The worker is closed once a room is open, to give the phone its memory back.

`guard.mjs` failed once in this round: `wrangler dev` lost its connection right after the upload that is cut off, and the next request never arrived. 60 more tries of the same two requests all got the right answer, so the test now sends that request again if it was lost. It must still be refused.

Not checked: a real phone and a real screen reader.

# Third round: a look that answers back

Avia first asked for an interface that looks innovative and technological, and a dark one made of points of light was built. Avia then saw nine options (three designs, three kinds of movement) on a page that can be played with, and chose gel shapes with springy movement. The aim, in Avia's words: not a look that is technological, but cool things that happen when you press, percentages that move, numbers that go up, and an app that is very intuitive. So the dark look was dropped before it went live. The rules, the texts and the order of the screens stay as they were.

| Moment | What happens |
|---|---|
| Any press | The button squashes under the finger and springs back. The eyes on the message look at what was pressed |
| A new screen | Its colour spreads from where the finger was, and its parts pop in one after the other |
| Time | The screen is full of colour and it drains. The clock beats in the last five seconds |
| Waiting for the others | One drop for each player, filled when they have answered. It doesn't say who |
| The answer | Bars and percentages rise together, a short hold, the right answer jumps, the points count up, then the piece of the chat |
| Room | A new player pops in |
| End | Third place, second, a breath, and first. The list below waits, so it doesn't give the winner away |

Decisions:
- The results of a group show the share of the players who answered, in percent, instead of a count. A game for two still shows faces.
- Each colour has one job. White is for pressing, ink is you, aqua is right. Questions are yellow, lilac or coral, never aqua.
- Four or more short names stand two in a row, so all the answers fit on a small screen.
- The host can press "next" at any moment, also in the middle of the movement.
- GSAP is built into the page: about 28 KB more to download, once, and no other site is contacted. It is free to use under its own license.
- One font for everything, Fredoka, and Rubik only for names and messages in other alphabets.
- Nothing moves for someone who asked their phone for less motion, or when the same screen is redrawn.
- Someone who already added the game to the home screen may keep the old icon until they add it again.

Checked: `npm test`, `flow`, `again`, `couple`, `long`, `guard`, `limits`, `load`, every screen at 320, 390 and 1280 px as host and as player, a film of a whole game looked at frame by frame, and a room with a dark background photo. With the processor slowed four times the frames stay at 16 ms, with single ones of up to 116 ms when an answer or the podium first appears, and the first paint of the home screen is at about 0.3 seconds. `screens.mjs` now waits for the movement to end before it measures. Not checked: a real phone and a real screen reader.

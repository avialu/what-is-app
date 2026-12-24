# Improvement round: UI, phone use and code

What was found, what was decided and what was done, stage by stage. The goal was a better and safer game on the phone without changing what the game does. Line numbers are of commit `f95aa19`.

## 1. Audit
How: every screen as host and as player at 320, 390 and 1280 px (`test/screens.mjs`, with axe-core), a reading of all the code against the interface, accessibility, security and review skills, and speed measured with a slowed processor and network.

What was already good, and stays: the look (dark green, yellow, Karantina headings, chat bubbles), no sideways scrolling at any size, page text escaped everywhere, secrets sent only at the reveal, first paint around half a second.

| Severity | Finding | Where |
|---|---|---|
| High | "Close the room and delete everything" acts on the first tap, next to another button, and can't be undone | `src/app.js:569` |
| High | Every tap on a person or a name in the setup freezes the screen: 5.4 s with 60,000 messages on a slowed processor. Picking 6 random messages shuffles the whole chat | `src/chat.js:112`, used at `:273` |
| High | No way back from the setup, join, lobby and results screens. Opened from the home screen there is no browser back button either | `src/app.js:103`, `:331`, `:419`, `:542` |
| Medium | Every redraw throws away the focus. If the host drops while someone is typing, the phone's keyboard closes; a screen reader is not told that the question changed | `src/app.js:387` |
| Medium | "Entering…" stays forever, with no explanation, when there is no connection | `src/app.js:317` |
| Medium | Starting a game means scrolling past the whole setup, about four screens on a phone | `src/app.js:135` |
| Medium | A picture upload is read whole before its size is checked, so one player could fill the room's memory | `src/index.js:142`, `:176` |
| Medium | The fonts come from Google: every player's address goes to a third party, and the page waits for another server | `build.mjs:4` |
| Low | Text that is too faint: your own option (2.9:1), small text on the right answer (3.6:1), the reason a category is unavailable | `src/style.css:34`, `:60`, `:80` |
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

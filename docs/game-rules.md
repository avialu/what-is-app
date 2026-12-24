# Game rules and design notes

How the game decides what to ask, how it scores and what it filters. Each of the 14 categories is a `k` in `CATS` (app.js), in `buildPools` (chat.js) and in `KINDS` (index.js).

## Group, couple, two friends
The file decides (`autoMode` in app.js): two people is a game for two, otherwise a group. Without a file, the number of names decides. With two, the host only chooses whether they are a couple (`couple`) or not (`two`), because the file doesn't know that.
`SHARE` in chat.js sets how much of each category by size: two, up to 5, up to 12, more. During the game the server replaces a question that doesn't suit the number of connected players (`fits`) with one from `spare`.
For two there are no categories that need a group (`CROWD`), "who knows me" appears more than the other general ones, and questions with only two answers are at most a fifth of the game as long as there is other material from the chat. The reveal shows who chose what, without numbers.
Tests: `node test/duo.mjs`, and `python3 test/duo_ui.py` against `npm run dev`.

## Two groups of mini-games
- Based on the chat, on by default: only what has one correct answer in the history (`quote`, `pair`, `most`, `word`, `photo`, `pic`, `next`).
- Unrelated to the chat, off until the host turns them on (`GENERAL` in chat.js): `cap`, `fake`, `vote`, `me`, `same`, `act`, `imp`. In a game without a file they are on.
- Questions the host wrote go in even when `vote` is off.
- Things that aren't in the export (description, statuses) are not added by hand. Each player adds their own profile picture in the lobby.

## Scoring
- Same answer (`same`): 500 for whoever chose like the majority (at least 2 votes)
- Correct answer: 500 to 1,000, by speed
- Vote about the group: 500 for whoever chose like the majority (at least 2 votes). Caption: 300 per vote
- Impersonator and whoever answers in secret: 250 per correct guess. Faker and imposter: 250 for each person who got it wrong. Up to 1,000

## What is taken from the export
The export arrives with everything. `readExport` keeps only text and photos; videos, voice notes, stickers and documents are counted from the text and not opened.
On Android, a file that wasn't included appears without its type (`unknown`), so a question about photos or voice notes is asked only if the answer is correct either way.

## Content selection (`buildPools` in chat.js)
Every message gets a score: how many different people laughed or reacted after it, length, rare words, a story; it goes down for scheduling, greetings and copied messages.
`mix` takes the best of each category without repeating a message or photo, and what was already played comes back only when the material runs out.

The general questions (`GENERAL`), if turned on, are up to a quarter of the game, spread along it. More than that only when the chat material runs out or nothing else was selected. Questions the host wrote don't count towards the limit. When there isn't enough material the game gets shorter, and the host sees this before opening a room.
"What's the picture" takes only a caption that was sent with the photo itself.

## Answer screen
- `c`: a piece of the chat (`convo` in chat.js), shown right away with the answer, only when there is something to show. In "who's the most", each question has a function that finds the winner's message.
- `st`: a table of numbers. `f`: a fact line.
- All three are sent to the phones only in the `reveal` stage. A message that was shown (`v`) won't appear later as a question.
- Each player sees only how many points they got. The server doesn't send the others' scores until the end of the game.

## Filtering
Links, phone numbers and passwords (`SECRET`) are hidden by default, and the host can turn this off in "Adjustments" ("התאמות"). Blocked words are added there too. There is no filtering of sad topics.

## Group picture
The host picks it on the opening screen (the export doesn't include it). It is the background, and also the preview of the invitation link: `preview` in index.js adds `og:` tags to the room's page, and the picture comes from `/api/room/CODE/cover`.

## Another game
`POST /api/room/CODE/again` replaces the questions and resets the score. The players, profile pictures and wins (`wins`, `past`) stay.

## Leaving and deleting
Every screen outside a question has a way back to the home screen, because the installed app has no browser button. A player who leaves the lobby is taken off the list; whoever leaves the results can come back with the room's code. Only the host can delete the room, from the lobby or the results, and that takes two separate taps, like ending a game early.

## Home screen
The site can be added to the phone's home screen as an app. The Worker serves `/manifest.webmanifest` and `/icons/*.png` (from `src/icons/`, source `icon.svg`).

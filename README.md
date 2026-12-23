# JLPT Japanese Study (N5–N1)

Simple static study lists: vocabulary, kanji and grammar for JLPT N5, N4, N3, N2 and N1,
plus a Game Mode to guess vocabulary and kanji. No accounts — open a level, study the
lists, tick items as learned, then play.

Each vocabulary/kanji list has a **Core** set (curated JLPT estimate — study first) and an
**Extended** set (more real dictionary entries, level estimated by frequency/kanji difficulty).
Use the source filter on each list (Core / Extended / OpenJLPT). OpenJLPT items
load live from its public repo (see Sources) and are de-duplicated against local lists.

## Contents (verified counts)
| Level | Vocabulary (core + extended) | with example | Kanji (core + extended) | Grammar |
|---|---|---|---|---|
| N5 | 1,500 (800 + 700) | 672 | 102 (100 + 2) | 85 |
| N4 | 1,900 (700 + 1,200) | 590 | 202 (200 + 2) | 133 |
| N3 | 5,050 (2,250 + 2,800) | 1,395 | 358 (350 + 8) | 182 |
| N2 | 5,450 (2,250 + 3,200) | 972 | 435 (350 + 85) | 198 |
| N1 | 7,575 (4,000 + 3,575) | 1,279 | 5,306 (1,000 + 4,306) | 254 |
| **Total** | **21,475 (10,000 + 11,475)** | **4,908** | **6,403 (2,000 + 4,403)** | **852** |

JLPT does not publish a complete official list; level lists are community estimates.
Extended kanji are few at N5–N3 because Core already contains almost all jōyō kanji;
the large N1 extended set is a jinmeiyō/hyōgai reference set with stroke order.
Grammar has no invented additions (852 verified patterns); each point includes
common-mistake notes and 216 points also have a real Tatoeba example sentence.

## Features
- Level pages with Vocabulary / Kanji / Grammar tabs, tables, 100 items per page
- 🙈 Hide-meanings study mode (ON by default, preference saved in localStorage):
  lists first show only the vocabulary word / kanji / grammar pattern; tap the
  item or its Show button to reveal reading, meaning and examples, Hide to
  collapse again. Global Hide meanings ON/OFF toggle plus Show all / Hide all
  for the current page. Learned checkboxes work without expanding, and list
  search still searches the hidden readings/meanings.
- Core / Extended filter, learned filter, search within a list, sorting
- Vocabulary: Japanese, hiragana, romaji (Hepburn, generated), English, tags
  (expression/counter/keigo/proverb/domain), example sentence where available
- Kanji: meaning, onyomi, kunyomi, example words; tap a kanji for detail +
  animated stroke order (N1 extended strokes lazy-load in chunks)
- Grammar: pattern, meaning, formation, explanation, examples, common mistakes
- Global search (core + extended) with level/category filters
- Learned checkbox on every item, saved in browser localStorage (existing
  progress IDs unchanged); progress counts, export/import, reset with confirmation
- Data split per level/category in `data/*.json`, lazy-loaded; search index
  loads on first search
- 🎮 Game Mode (`#/game`): guess vocabulary/kanji meanings and readings (4 choices)
  for N5, N4, N3, N2, N1 or Mixed; Vocab / Kanji / both; 10, 20, 50 or 100 questions (max 100);
  optional 15-second timer. Single player (score + streak) or two players
  pass-and-play on the same phone (enter names, alternate turns, winner at the
  end, rematch). Questions use the local Core lists only, so the game works
  offline; best score / best streak / games played are saved in localStorage.
  Learned-checkbox progress is unaffected.

## Sources & attribution
- JMdict (EDRDG), CC BY-SA 4.0 — vocabulary; Core level tags curated estimates
  (Waller/tanos CC BY via open-anki-jlpt-decks MIT); Extended = remaining JMdict
  "common" entries (+ all counters, keigo/proverb-tagged), level estimated by
  frequency band + hardest-kanji difficulty + length (heuristic, see Sources page)
- JMdict-derived packs (phrases/expressions, counters, keigo & proverb gloss tags,
  domain vocabulary), CC BY-SA 4.0 — tags on extended vocabulary; heuristic, not human-reviewed
- KANJIDIC2 + KRADFILE (EDRDG), CC BY-SA 4.0/3.0 — kanji, components;
  Extended = remaining kanji with meaning+reading (N1 set requires stroke order)
- Tatoeba, CC BY 2.0 FR per sentence — example sentences
- KanjiVG, CC BY-SA 3.0 — stroke order
- Grammar lessons: original project content, CC BY 4.0, AI-assisted, not human-reviewed
- OpenJLPT (https://github.com/evanclan/OpenJLPT), CC BY-SA 4.0 — loaded live at
  runtime via jsDelivr (`cdn.jsdelivr.net/gh/evanclan/OpenJLPT@main/data/json/{vocab,kanji,grammar}/n{5..1}.json`)
  with raw.githubusercontent.com fallback; dataset files are NOT bundled in this site.
  Upstream v0.3.0 counts: vocab 7,811 (N5 674/N4 630/N3 1,659/N2 1,778/N1 3,070),
  kanji 2,383 (84/169/387/398/1,345), grammar 526 (81/98/101/123/123).
  Merged de-duplicated against Core/Extended, badged "OpenJLPT", stable checkbox
  IDs `openjlpt-{category}-{level}-{id}`; offline = local lists still work

## Deploy (GitHub Pages)
Upload all files preserving structure (`index.html`, `assets/`, `data/`,
`favicon.svg`, `manifest.webmanifest`, `sw.js`, `README.md`), then
Settings → Pages → Deploy from a branch → `main` / (root).

## Rebuild data
`python3 scripts/build_data.py` (core, reads `~/workspace/sachin-language-world-v4/`),
then `python3 scripts/build_expansion.py` (extended + grammar deepening).

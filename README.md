# JLPT Japanese Study (N5–N1)

Simple static study lists: vocabulary, kanji and grammar for JLPT N5, N4, N3, N2 and N1.
No flashcards, quizzes, AI, dashboards or accounts — open a level, study the lists, tick items as learned.

## Contents (verified counts)
| Level | Vocabulary | with example | Kanji | Grammar |
|---|---|---|---|---|
| N5 | 800 | 477 | 100 | 85 |
| N4 | 700 | 394 | 200 | 133 |
| N3 | 2,250 | 1,149 | 350 | 182 |
| N2 | 2,250 | 534 | 350 | 198 |
| N1 | 4,000 | 885 | 1,000 | 254 |
| **Total** | **10,000** | **3,439** | **2,000** | **852** |

JLPT does not publish a complete official list; level lists are community estimates.

## Features
- Level pages with Vocabulary / Kanji / Grammar tabs, tables, 100 items per page
- Vocabulary: Japanese, hiragana, romaji (Hepburn, generated from reading), English, example sentence where available
- Kanji: meaning, onyomi, kunyomi, example words; tap a kanji for detail + animated stroke order
- Grammar: pattern, meaning, formation, simple explanation, examples with furigana (partial, matched from JMdict readings) and translation
- Search within a list (sorting by romaji/hiragana/English) and global search with level/category filters
- Learned checkbox on every item, saved in browser localStorage; progress counts, export/import, reset with confirmation
- Data split per level/category in `data/*.json`, lazy-loaded; search index loads on first search

## Sources & attribution
- JMdict (EDRDG), CC BY-SA 4.0 — vocabulary; level tags curated estimates (Waller/tanos CC BY via open-anki-jlpt-decks MIT)
- KANJIDIC2 + KRADFILE (EDRDG), CC BY-SA 4.0/3.0 — kanji
- Tatoeba, CC BY 2.0 FR per sentence — example sentences
- KanjiVG, CC BY-SA 3.0 — stroke order
- Grammar lessons: original project content, CC BY 4.0, AI-assisted, not human-reviewed
- OpenJLPT: documented, not imported in this version

## Deploy (GitHub Pages)
Upload all files preserving structure (`index.html`, `assets/`, `data/`, `favicon.svg`, `manifest.webmanifest`, `sw.js`, `README.md`), then Settings → Pages → Deploy from a branch → `main` / (root).

## Rebuild data
`python3 scripts/build_data.py` (reads the verified datasets in `~/workspace/sachin-language-world-v4/`).

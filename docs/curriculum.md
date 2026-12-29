# Cambridge Primary: what we know so far

**Status (2026-12-30):** all objectives for Maths (288), English (581), Science (311) and Computing (215) are recorded and checked. Maths, English and Science are switched on. Computing is off, because the owner doesn't need it now. Humanities has no list, and the owner dropped it (D-30).

## Confirmed on Cambridge's website

- Cambridge Primary offers [13 subjects](https://www.cambridgeinternational.org/programmes-and-qualifications/cambridge-primary/curriculum/).
- For Maths, Science and English, the objectives are in a document called a *curriculum framework*, which Cambridge lists as support material on its School Support Hub.

| Subject | Code | Main areas, as Cambridge lists them |
|---|---|---|
| [Mathematics](https://www.cambridgeinternational.org/programmes-and-qualifications/cambridge-primary/curriculum/mathematics/) | 0096 | Number; Geometry and Measure; Statistics and Probability; plus *Thinking and working mathematically* |
| [Science](https://www.cambridgeinternational.org/programmes-and-qualifications/cambridge-primary/curriculum/science/) | 0097 | Biology; Chemistry; Physics; Earth and Space; Thinking and Working Scientifically; Science in Context |
| [English](https://www.cambridgeinternational.org/programmes-and-qualifications/cambridge-primary/curriculum/english/) | 0058 | Reading; writing; speaking; listening |
| [Computing](https://cambridge-community.org.uk/guide-to/cambridge-primary/computing/) | 0059 | Five areas: Computational Thinking; Programming; Managing Data; Networks and Digital Communication; Computer Systems |
| [Humanities](https://cambridge-community.org.uk/guide-to/cambridge-primary/humanities/) | 0065 | People; Past (history); Places (geography) |

English (0058) is for children who have English as a first language. Cambridge has a separate subject, [English as a Second Language (0057)](https://www.cambridgeinternational.org/programmes-and-qualifications/cambridge-primary/curriculum/english-as-a-second-language/). Version 1 uses 0058 only (CURR-9).

## Where we get the syllabus

Cambridge keeps the official documents behind a school login. The owner decided on 2026-12-27 to use the latest public copies instead (D-12). For each copy, check the edition printed inside it, not what a search result says.

| Subject | Best copy found | Objectives, Years 1 to 6 | State |
|---|---|---|---|
| Maths | [Version 2.1, June 2025](https://resources.pastpapersacademy.com/resources/curriculum/cambridge/0096-Mathematics-Curriculum-Framework.pdf) | 36, 48, 53, 46, 51, 54 | **Recorded on 2026-12-28.** See [Maths](#maths-what-we-recorded) |
| English | [Version 2.1, June 2025](https://resources.pastpapersacademy.com/resources/curriculum/cambridge/0058-English-Curriculum-Framework.pdf) | 90, 99, 102, 106, 92, 92 | **Recorded on 2026-12-28.** See [English](#english-what-we-recorded) |
| Science | [Version 1, September 2020](https://www.pea.ae/linkfiles/Science-Curriculum-Framework0097_tcm142-592534.pdf) | 35, 44, 51, 63, 59, 59 | **Recorded on 2026-12-29.** See [Science](#science-what-we-recorded). Not the newest edition. Searched again on 2026-12-28: no public copy of a newer one. Version 3.0 (February 2023) reportedly changes only guidance on human reproduction. A [second copy](https://aiisgambia.org/assets/curriculum/Year1science.pdf) lists the same objective codes for Years 1 and 6 |
| Computing | [Version 1.0, September 2021](https://pdfcoffee.com/0059-primary-computing-curriculum-framework-2021-tcm142-635600-pdf-free.html) | 28, 31, 36, 39, 41, 40 | **Recorded on 2026-12-29.** See [Computing](#computing-what-we-recorded). No newer edition found |
| Humanities | [2024 copy on Scribd](https://www.scribd.com/document/823226246/793773480-0065-Primary-Humanities-Curriculum-Framework-2024-Tcm142-3) | Unknown | **Still missing.** Couldn't open it: Scribd wants an account. Searched again on 2026-12-28, no other copy found. Any Cambridge school can download it from the School Support Hub, so the owner may know someone who can. Cambridge lists this subject as new, for teaching from 2025 |

The counts come from a quick scan for objective codes. Check them again when the objectives are recorded. For Maths they were right. For English, Year 5 has one less: the document also uses 5Rw.01 as an example of how its codes work, but there's no such objective. Version 2.1 of Maths and English says it changed accessibility, not teaching content.

## Maths: what we recorded

The file is `backend/app/syllabus/data/cambridge-primary-maths-0096.json`. It has the codes from the document and **our own words**. Cambridge's sentences aren't in this repo, and neither is the document.

| | Year 1 | Year 2 | Year 3 | Year 4 | Year 5 | Year 6 | All |
|---|---|---|---|---|---|---|---|
| Objectives | 36 | 48 | 53 | 46 | 51 | 54 | 288 |
| Marked `together` | 9 | 15 | 10 | 10 | 11 | 11 | 66 |

- **The document:** 49 pages, "Version 2.1" on the cover, published June 2025. Downloaded on 2026-12-28 from the address in the table above. SHA-256 `1613b407ae50aeb4663f3a53bacd949ea6c7d6597113e34ac3285f2991cbbc84`, so anyone can check they have the same file.
- **`game` or `together` (CURR-8):** our games show only words and numbers. An objective is `together` when most of it needs hands, real things, drawing, a survey or a picture. When a game can practise the main part, such as the area of a triangle, it's `game`, even if the document also asks for a drawing. Recognising your own country's money is `together`, because we don't know where a family lives.
- **Areas and topics** have plainer names than in the document: "Integers and powers" is "Whole numbers and calculating".
- **"Thinking and working mathematically" is left out.** It's eight ways of thinking, such as finding a rule or explaining why, that belong to every topic in every year. It has no objectives of its own to tick off. The AI can use it in Phase 4, for questions such as "Which one is wrong?".
- **Checked by `qa` on 2026-12-28,** all 288 against the document. The codes were right. 24 wordings changed: 6 said something different (such as "matching halves" for a mirror line), and 18 weren't clear to a parent.
- **To change a wording,** edit the file and start the server again. Never change or remove a code: games will be linked to it.

## English: what we recorded

The file is `backend/app/syllabus/data/cambridge-primary-english-0058.json`, in the same way as Maths. It's been offered since 2026-12-29, after its trial (D-30).

| | Year 1 | Year 2 | Year 3 | Year 4 | Year 5 | Year 6 | All |
|---|---|---|---|---|---|---|---|
| Objectives | 90 | 99 | 102 | 106 | 92 | 92 | 581 |
| Marked `together` | 53 | 54 | 51 | 56 | 53 | 55 | 322 |

- **The document:** "Version 2.1", published June 2025. Downloaded on 2026-12-28 from the address in the table above. SHA-256 `dd7f86fe98586fd7676939b67b59b82e989f1124dd40603ec44fbb552804082c`.
- **`game` or `together` (CURR-8):** speaking and listening to each other, handwriting, and writing or reading a whole text are `together`. A game can practise spelling, word meanings, grammar, putting events in order, and what one line of a text shows. Writing a short sentence is `game` too, because a child can put its words in order.
- **Checked by a second `qa` on 2026-12-28,** all 581 against the document. No code was missing or invented. 16 wordings changed: 7 said something a little different (such as "without mistakes" where the document asks for "accurately"), 5 were too close to Cambridge's sentence, and the rest weren't clear to a parent.
- **To try first in the trial for English:** 2Ra.05 and 6Ri.17 may not fit in one line. If the checkers often disagree about them, make them `together`.
- **In Years 1 and 2 the voice reads every card,** so a game for reading words would practise listening instead. That's why 1Rw.03, 1Rw.05, 1Rw.06, 1Rw.07, 2Rw.04, 2Rw.05 and 2Rw.07 are `together`: a parent listens while the child reads.

## Science: what we recorded

The file is `backend/app/syllabus/data/cambridge-primary-science-0097.json`, in the same way as Maths.

| | Year 1 | Year 2 | Year 3 | Year 4 | Year 5 | Year 6 | All |
|---|---|---|---|---|---|---|---|
| Objectives | 35 | 44 | 51 | 63 | 59 | 59 | 311 |
| Marked `together` | 17 | 19 | 16 | 15 | 18 | 21 | 106 |

- **The document:** "Version 1", published September 2020. Downloaded on 2026-12-29 from the address in the table above, after the owner said yes. SHA-256 `843b3e3988c549068b09e424f615162b0b1ed6fa5492999a8d02378f0757b85e`. The second copy has the same codes for Years 1 and 6.
- **Not the latest edition (CURR-1).** Version 2.0 (August 2021) reportedly changes only 5Cm.02, which then also has the words "water vapour". Version 3.0 (February 2023) reportedly changes only the guidance on human reproduction. Our two objectives about that, 6Bs.03 and 6Bp.01, are `together`, so no game is ever made from them. Replace the list when somebody can give us the newer one.
- **`game` or `together` (CURR-8):** experiments, measuring, drawing, looking at real things, puberty and reproduction are `together`. Knowing facts, sorting, matching and putting steps in order are `game`. After `qa` read the list on 2026-12-29, nine more became `together`: saying what you think will happen, because no prediction is right or wrong before you try (Years 1 to 4), keys and food webs, because they're drawn, and testing which materials let light through. Predicting with what you know (Years 5 and 6) stays `game`.
- **47 sentences come back in later years** under another code, in "Working like a scientist" and "Science in everyday life". Cambridge expects more of an older child, so each code is an objective of its own, with its own progress. English does the same.
- **"Science in everyday life"** is our own name for a group that has no topics in the document.
- **Checked by a `qa` on 2026-12-29,** all 311 against the document. The codes were right. 22 wordings changed: 9 said something a little different (such as "melting point of water" instead of ice), 9 were too close to Cambridge's sentence, and 4 weren't clear.

## Computing: what we recorded

The file is `backend/app/syllabus/data/cambridge-primary-computing-0059.json`, in the same way as Maths.

| | Year 1 | Year 2 | Year 3 | Year 4 | Year 5 | Year 6 | All |
|---|---|---|---|---|---|---|---|
| Objectives | 28 | 31 | 36 | 39 | 41 | 40 | 215 |
| Marked `together` | 4 | 8 | 9 | 9 | 12 | 15 | 57 |

- **The document:** "Version 1.0", published September 2021 for first teaching in September 2022. Its text was read on 2026-12-29 on the page in the table above. No file was downloaded, so there's no checksum.
- **`game` or `together` (CURR-8):** making or running a program, using a real device, making forms or charts, and drawing flowcharts are `together`. Following steps, finding a mistake in them, and knowing what things do are `game`. After `qa` read the list on 2026-12-29, seven more became `together`, all of which need a real program or a talk, and 6CT.02 became `game`: which shape means what can be asked in words. In 4DC.06 a game can only do the Caesar Cipher, because Pigpen is drawn.
- **The document has five groups and no topics,** so each area has one topic with the same goals.
- **Checked by a `qa` on 2026-12-29,** all 215 against the document. The codes were right. 21 wordings changed: 3 said something a little different (such as "safety" for security), 9 were too close to Cambridge's sentence, and 9 weren't clear.

## Loading it, and going back

The server loads the files each time it starts (`python -m app.syllabus.load`). If a file is wrong, the server doesn't start, and the message says where the mistake is.

- **Renaming a code or an edition** needs a migration too. The loader sees a new name as something new, and the old one as missing.
- **To switch a subject on or off,** change `offered` in its file and restart the server (`docker compose restart api`). A subject that's off is refused everywhere, not only hidden: its goals, making a game, suggestions and progress.
- **A new edition** gets its own file with `"offered": true`, and the old file gets `false`. Both stay, because older games are linked to the old one. What a child has learnt follows the code, so a code has to keep its meaning. A goal that's missing from the new edition isn't shown any more, but its results aren't deleted.
- **An edition that was only a trial** (`"offered": false`) can simply be removed from the folder.
- **Going back to code from before a new edition** stops with "No file has this edition any more". First tell the database that it isn't offered, then start again (tried on 2026-12-28):

```bash
docker compose exec db psql -U learnosaur -d learnosaur \
  -c "update syllabus_editions set offered = false where edition = 'the new edition'"
```

## What this means for the app

- **Humanities isn't set out year by year.** Its objectives come in two groups, Years 1–3 and Years 4–6. Children in the same group share a list, so the game's wording and difficulty must fit the child's year.
- **Objectives have codes**, such as 4Np.02: the first digit is the year.
- **An objective can be for several years.** Its `years` in the file has all of them, and a child has one state for it. No list needs that yet: the Science document gives each year a code of its own.

## Not confirmed

- **Latest editions** of Science and Humanities. See the table above.
- **Permission.** We found no public rule on using the objectives in a commercial app. Cambridge does [review and endorse digital resources](https://www.cambridgeinternational.org/Images/748803-a-guide-to-the-cambridge-international-education-endorsement-process.pdf), and gives publisher.relations@cambridge.org as the contact for providers.
- **Public copies are unofficial.** They could be altered or replaced, so record where each one came from and compare it with a second copy where possible.

## Before any game is built

1. Find the latest edition for all 5 subjects. Only Humanities is still open, and Science has a newer edition that isn't public.
2. Confirm what we may use, and how. The suggested approach is to write objectives in our own words, keep Cambridge's reference codes, and use no Cambridge logo or hint of endorsement.
3. Record every objective for Years 1–6 with its subject, year, area, reference code, edition and source. Done, except for Humanities.
4. Mark each objective as "game" or "do together" (CURR-8). Done, except for Humanities.
5. Have a second check compare the full list with the source, so nothing is missing or invented. For each subject, `qa` does this before the list is used.

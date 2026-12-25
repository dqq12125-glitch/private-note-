# For authors: what to write, how to check it

The contract is `TEACH.md` (§7 has the shape of every entry with examples). This page is the short way through it.
You write text. Scripts do the rest: they cut the word blocks, add the readings, pack the files. Run everything from the top folder of the repository.

## 1. Get your plan

```
node tools/teach/check.js ja 0 --plan        the whole island: echoes, talks, errands, notes for this language, the words own.json needs
node tools/teach/check.js ja 0.3 --plan      one lesson
```
The plan says what people do and say, in English. It is not a text to translate: write what people in that situation really say in your language, at the polite level fixed in §7. `local` places and `skip` are there so that you never have to teach an unnatural sentence.

## 2. Write these files (`tools/teach/lang/<en|es|ja|zh>/`)

| file | what is in it |
|---|---|
| `own.json` | the words of one's own, by class: `{ "country": { "country.brazil": { "t": … } }, "lang": …, "name": …, "who": …, "n": …, "thing": … }`. The ids are given (`--plan` prints them). Write it first. |
| `glue.json` | the small words: `"ja.g.wa": { "t", "r", "g", "from", "stick"?, "as"?, "only"? }`. `from` = the first lesson that may use it. |
| `u00.json` … | one island: `unit lang items lines look talks hear`, and if needed `skip same probe` |
| `u00.test.json` | `"ja.x_desu": { "yes": ["what a phone may write down"], "no": ["sounds alike, is wrong"] }` and `"both": { "echo id": ["ids whose text really is a right answer too"] }` |

One lesson = 6 echoes (`n` 1–6, the first three make the short lesson) + at least 14 lines (3 `swap`, 1 `look`, 4 `new`, 6 `extra`) + 1 `look` + the talk `en.0.1.talk` + the talk `en.0.1.use` (the errand). One island = 5 lessons + `en.0.big` + `en.0.again` (both with `"lesson": 5`).

You write only `t` (the text) and `p` (the pieces: `[text, id]`, in Japanese and Chinese `[text, id, reading]`). Never write `seg` or `r` in an entry.
- The id of a piece is an echo, a small word, a word of one's own, or the gap itself (`["{COUNTRY}.","{COUNTRY}"]`).
- `want` and `take` are **concept** ids (`tell.name`). `uses`, `show`, `you`, `reply` are **echo** ids (`en.im_x`); `you` may also be a line.
- `want` is one concept. Two things in one breath (give a name, ask for the other one) are two steps; the second has an empty `say`.
- People in example sentences: `name.` + ana emma sofia sara mei yuki aisha (women), leo lucas marco david omar ken ravi (men). Write each name the way a phone writes it (ana: Ana / Ana / アナ / 安娜; other spellings go into `ok`). Islanders: `who.sam`. Island names: `isle.0`.

## 3. Check

```
node tools/teach/check.js ja 0.1 --quick     rules only, under a second
node tools/teach/check.js ja 0.1             rules + every sentence judged by our own listening module
node tools/teach/check.js ja 0               the whole island (must end with "no errors" before you hand it in)
node tools/teach/build.js ja                 packs it into teach/data/ (unfinished lessons are left out)
```
Every message says where, what is wrong and, after the arrow, how to repair it. `warn` does not stop anything, but read it. Add `--src <folder>` to check files somewhere else (`<folder>/lang/ja/…`).
A `[match]` or `[yes]` message about a sentence that is right may be the fault of the listening module. Do not bend the language for it: leave it and report it.

## 4. Meanings (`tools/teach/mean/<zh|es|pt|ja|zh-Hant|id>/`)

`node tools/teach/check.js ja 0 --mean pt --todo` prints everything that is missing, file by file, with the sentence and the English draft: replace each value by the meaning. Then `node tools/teach/check.js ja 0 --mean pt`.
Files: `<course>/u00.json`, `<course>/glue.json`; once for all courses: `spine.json` (`want.` `title.` `can.`) and `own.json` (pt, zh-Hant, id; the other languages take these words from their own course). Translate the sentence, not the English draft, above all in the English course, where the draft is an explanation. Keep `{NAME}`; write `___` for any other gap. Natural speech, the same words for the same echo everywhere.
Portuguese and Spanish: a word that can go into a gap also needs its kind in `mean/<pt|es>/forms.json` (`"place.beach": "a"`, `"food.rice": "o-"` when one does not say *um*, a verb as `inf|eu|você|past|neg|inf`), so the article and the preposition come out right (`na praia`). Spanish takes the nouns from `lang/es/own.json`. Then read `node tools/teach/mean-check.js en pt --fill`.
English meanings (Spanish, Japanese, Chinese courses) are filled the same way: *a/an*, plurals and *-ing* come from `lang/en/own.json`, exceptions go into `mean/en/forms.json`. Write the frame with the article it needs only when it never changes (`the ___`); read `node tools/teach/mean-check.js es en --fill`.

## 5. The five mistakes people make

1. **Two meanings that are the same.** Learners choose between meanings. What differs only in brackets or marks counts as the same, within a lesson and the next one. In the English course the explanation must not repeat a word of the sentence (`What's your name?` → not "tell me your *name*").
2. **A word nobody has taught.** This holds for islanders too. Use `--plan` to see what is known; set `from` of a small word to the lesson whose echo brings it. Only two small words per lesson may come from nowhere; `"only": "islander"` is for exclamations.
3. **Pieces that do not fit their id.** One small word = one id everywhere. Another form (`are` / `Are you`, `y` / `e`, `cansado` / `cansada`) goes into `as`. Japanese: は を か さん お are pieces of their own, with `stick`; the reading of は stays は. Chinese: one syllable per character with a space between, tones as really spoken (`bú shì`, `yí biàn`).
4. **`uses` that does not match.** List exactly the echoes the sentence contains. Over the four `new` lines and the talk, all six echoes of the lesson must come up. The check without `--quick` also plays the lesson through (`[count]`): every echo has to come up 5 times and be spoken 3 times.
5. **Too much in `ok`.** Only what is right everywhere, at most 6. Right in one talk only → `plus` of that step. If it lets another sentence of the island pass, the check says so (`[passes]`): take it out, or write the pair into `both` if it truly is right.

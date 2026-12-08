You are reviewing the picture (one emoji) attached to each English vocabulary word in a language-learning game. Read two files, write one file. Nothing else.

FILES (all in the folder DIR given in your task line)
- Words: `in-NN.json` — a JSON array of units: `{ unit, topic, words: [[english, chinese meaning, current emoji], ...] }`.
- Allowed pictures: `palette.txt` — emoji separated by spaces. You may ONLY use emoji that appear in this list (they are known to display on every phone).
- Output: `out-NN.json` (you create it with the Write tool).

TASK — for every word decide two things

1. `emoji`: the best single emoji for this word. KEEP the current emoji unless another emoji from the palette is clearly a better picture of the word. Exactly one emoji; never empty; never text.

2. `strong`: 1 or 0.
   - 1 (strong) = the emoji is a direct picture of the word itself: the thing, the action, the feeling, the place. A learner who has just studied this unit's word list and now sees ONLY the emoji (no word, no translation) would say this word, and would not hesitate between it and another word of the same unit.
     Examples of strong: guitar 🎸, apple 🍎, swim 🏊, sleep 😴, angry 😠, rain 🌧️, hospital 🏥, bicycle 🚲, cake 🎂, dog 🐶.
   - 0 (weak) = everything else:
     * abstract or grammar words: just, although, exactly, perhaps, instead of, in fact, seem, ability, situation, improve, mind, realize, already, possible;
     * phrases whose meaning cannot be drawn: take part in, be willing to do something, make a difference, depend on;
     * words where the emoji is only a metaphor or a loose association: 🎯 achieve, ⚖️ although, 🧩 situation, 💡 suggestion, ⏳ patient, 🦁 courage, 📈 improve, 😎 confident.
   - Inside ONE unit, two words must never both be strong with the same emoji. If several words of the unit fit the same picture about equally well (watch / notice / sight → 👀; doctor / nurse / medical → 🏥), then only a word that literally IS the picture may be strong; the others are 0, unless you can give them clearly different emoji that are direct pictures.
   - When in doubt: 0. Being too strict is fine. Being too generous is exactly the mistake we are removing.

3. Weak words still keep an emoji as decoration: keep the current one, unless it is misleading or plainly unrelated and the palette has something closer.

OUTPUT FORMAT — `out-NN.json` is one JSON object: one key per unit id, value = an array with one entry per word IN THE SAME ORDER as the input, each entry `[english copied exactly, emoji, strong]`.
Example: `{ "hj7a-1": [["guitar","🎸",1],["honest","😇",0],["patient","⏳",0]] }`
Every unit and every word of the input must be present. Do not add, drop, reorder, merge or respell words (copy the English text character for character, including dots and spaces).

RULES
- Use only the Read and Write tools. Do not run shell commands or scripts. Do not read or change any other file.
- Go unit by unit and judge every word yourself; do not skip or batch-default.
- When the file is written, reply with ONE line: total words, how many strong, how many emoji you changed. Do not paste the JSON into your reply.

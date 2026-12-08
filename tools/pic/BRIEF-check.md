You are testing whether pictures (emoji) can be recognised without any hint. Read one file, write one file. Nothing else.

FILES (in the folder DIR given in your task line)
- Input: `chk-NN.json` — a JSON array of units: `{ unit, topic, words: [[english, chinese meaning], ...], pictures: [emoji, ...] }`.
- Output: `chkout-NN.json` (you create it with the Write tool).

TASK
For each unit, look at every emoji in `pictures`. Imagine a learner who has studied this unit's `words` list and is now shown ONLY that emoji — no word, no translation — and must say one word from the list.
For each emoji give:
- `word`: the ONE word from THIS unit's `words` list that the emoji most directly shows. Copy the English text exactly as it is written in the list.
- `sure`: 1 or 0.
  1 = the emoji is a direct picture of that word, and no other word in the same list fits the emoji nearly as well.
  0 = you hesitated between two or more words of the list, OR the emoji is only loosely connected to the word you picked (a metaphor, a symbol, an association).
- `also`: when sure is 0, the other word from the list you hesitated with ("" if there is none).

You do not know which word each emoji was meant for. Do not try to be generous and do not try to guess the author's intention; answer what a learner would honestly say. The emoji are in random order and do not line up with the word list.

OUTPUT FORMAT — `chkout-NN.json` is one JSON object: one key per unit id, value = an array with one entry per emoji IN THE SAME ORDER as `pictures`: `[emoji copied exactly, word, sure, also]`.
Example: `{ "hj7a-1": [["🎸","guitar",1,""],["😇","honest",0,"kind"]] }`
Every unit and every emoji of the input must be present, same count, same order.

RULES
- Use only the Read and Write tools. Do not run shell commands or scripts. Do not read or change any other file (in particular do not read any `out-*.json`, `in-*.json` or `stage*.json` file — that would spoil the test).
- When the file is written, reply with ONE line: number of emoji, how many sure=1. Do not paste the JSON into your reply.

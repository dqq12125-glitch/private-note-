# Echo Island cloud API — v1

回声岛公开版服务器的接口合同（App 照这个写）。实现在 `cloud/src/`，部署和配置见 `cloud/README.md`。

This file is the contract the iPhone and Android apps code against. Paths, field names, status codes and
message types here are exact. Anything not written here is not part of the contract.

- Base URL: `https://<worker host>` (the owner picks the host; see README). Every path starts with `/v1/`.
- Bodies are JSON (`Content-Type: application/json`, UTF-8) unless stated. Field names are camelCase.
- Times: `...At` fields are ISO 8601 strings in UTC (`2026-11-19T13:00:00.000Z`); `...Sec` / `...Min` are numbers.
- Unknown request fields are ignored. Clients must ignore unknown response fields (we may add some).

## 1. Authentication

All endpoints except `auth/*`, `consent/c/*`, `consent/r/*`, `iap/apple/notifications`, `admin/*` and `health`
need a session:

```
Authorization: Bearer <token>
```

A token is an opaque string (`eis_` + 43 characters). It is long-lived: it stays valid for `SESSION_DAYS`
(default 180) days **after its last use** (each day of use pushes the expiry forward). There are no passwords
and no refresh tokens. A token stops working on sign-out, on account deletion, or after 180 unused days; the
app then gets `401 auth` and signs in again.

### WebSockets

The browser `WebSocket` API cannot set headers, so a WebSocket authenticates **one** of two ways:

1. **First message (recommended):** open the socket without a token and send, as the very first message,
   `{"type":"auth","token":"<token>"}`. The server waits up to 10 seconds for it; anything sent before it
   is dropped. Keeps the token out of URLs and logs.
2. **Query parameter:** `?token=<token>` on the URL. Accepted for simplicity; then do not send an `auth` message.

If the token is missing or wrong the server sends an `error` message and closes the socket (see §8).

## 2. Errors

Every error response has a JSON body:

```json
{ "error": "quota", "message": "Daily allowance used up", "...": "extra fields per error" }
```

| HTTP | `error` | When | Extra fields |
| --- | --- | --- | --- |
| 400 | `bad_request` | Missing or malformed field | `field` |
| 401 | `auth` | No token, unknown / expired / signed-out token; wrong or expired email code; bad Apple identity token | `reason`: `token` · `code` · `expired` · `apple` |
| 402 | `quota` | Today's allowance for this meter is used up (for `talk`: and the time-pack balance too, §6) | `meter`: `talk` · `asr` · `aux`; `limit`, `used`, `resetsAt`; for `talk` also `bankSec` (time-pack seconds left, `0`) |
| 403 | `closed` | This AI feature is not open here or for this age (§8 **Where, how old, what is open**); also the three sign-in endpoints for a child | `why`: always `closed`; `place`: `age` · `ny` · `state` (which sentence to show); `feature`: `talk` · `steps` · `place` · `tip` · `gen` · `asr` · `tts` · `zh` · `report` · `signin` |
| 403 | `paused` | Sign-in to an account that is paused, or a chat whose account was paused meanwhile (§4 **Paused accounts**) | `reason`: `store_child` · `rescind` · `old` · `gone`; `deleteAt` |
| 403 | `consent` | A voice-AI feature for an account that may not use it yet | `need`: `age` (age group not set) · `parent` (child without parent consent) · `who` (a child holds the phone but the account is 13 or older, §8 **Who is playing**); `feature` |
| 403 | `persona` | An adult asked for an islander who is a child (§8 **Who is playing**) | `field`: `npc` · `quest`; `reason`: `child_persona` |
| 403 / 400 | `scene` | An everyday scene that may not be opened (§8 **Everyday scenes**) | `field`: `scene`; `reason`: `who` · `age` · `off` (403), `unknown` · `lang` (400) |
| 404 | `not_found` | Unknown path or id | |
| 405 | `method` | Wrong HTTP method | |
| 409 | `conflict` | State conflict | `reason` (see each endpoint) |
| 413 | `too_large` | Body or message over the size limit | `limit` (bytes) |
| 429 | `rate` | Too many requests | `retryAfter` (seconds); header `Retry-After` |
| 500 | `server` | Bug on our side | |
| 503 | `provider` | The AI provider failed or timed out (the call is **not** counted) | `up`: provider error code, may be `""` |
| 503 | `unavailable` | A part of the server is not configured yet (e.g. email sending) | `what` |

Metered calls that fail with `503 provider` are refunded (not counted).

## 3. Accounts and sign-in

**Age first.** All three sign-in endpoints (`email/start`, `email/verify`, `apple`) take `who` and `sf` like every AI call (§8
**Where, how old, what is open**). `who: "child"`, or no `who` at all → `403 closed` with `place: "age"`, `feature: "signin"`,
**before anything is stored**: no code, no account, no mail. The app must therefore ask the age before it shows an e-mail field.
Two more optional fields, both ignored when missing:

- `how`: `"apple"` when the phone's `ageRange()` answered on this very screen that the person is an adult, else leave it out.
  Only used to give a paused account back (§4).
- `appTx`: Apple's signed app transaction (`appTransaction()` → `jws`), so that a parent's withdrawal at Apple finds this account
  (§7 `RESCIND_CONSENT`). The server keeps each verified `appTransactionId` for the account and the receipt environment for this session.
  An invalid receipt is ignored. If the app cannot get a receipt, it retries via `PATCH /v1/me` on the next launch.
  Account reads, sign-in and PATCH responses include `me.appReceipt` (or `appReceipt` at the top level for PATCH) to confirm verification.

A **new** account gets `ageGroup` = `who` at once (`teen` or `adult`). Signing in never changes the age group of an existing account.
An existing account whose stored age group is `child` or empty cannot sign in any more (`403 closed`, `place: "age"`), whatever `who` says.
Birth dates and exact ages are never sent, stored or logged.

### `POST /v1/auth/email/start`

Request: `{ "email": "me@example.com", "ui": "zh", "who": "adult", "sf": "AUS" }` (`ui` optional: language of the email, `zh` or `en`, default `en`).

Response `200`: `{ "ok": true, "expiresInSec": 600 }` — always the same answer whether or not the address
has an account. A 6-digit code is valid for 10 minutes and 5 wrong tries. Only the request that consumes it can start a session.
Missing mail configuration returns `503 unavailable` with `what: "email"` before reserving a code or a send attempt.
Errors: `403 closed`, `400 bad_request` (`field: "email"`), `429 rate` (per address and per IP), `503 unavailable` (`what: "email"`).

### `POST /v1/auth/email/verify`

Request: `{ "email": "me@example.com", "code": "123456", "tzOffsetMin": 600, "ui": "zh", "who": "adult", "sf": "AUS", "how": "apple", "appTx": "<jws>" }`

- `tzOffsetMin` (optional, default 0): the device's offset from UTC in minutes, **east positive**
  (JavaScript: `-new Date().getTimezoneOffset()`; Swift: `TimeZone.current.secondsFromGMT() / 60`). See §6.
- `ui` (optional): stored as the interface language if the account has none.

Response `200` — the session:

```json
{ "token": "eis_…", "expiresAt": "2027-05-18T13:00:00.000Z", "created": true, "me": { …see §4… } }
```

`created` is `true` when this sign-in made a new account.
Errors: `403 closed`, `403 paused`, `401 auth` (`reason: "code"` wrong code, `reason: "expired"` no live code), `429 rate`.
A refusal for age does not use up the code.

**Review demo account** (server secret `REVIEW_LOGIN = "<email>:<6 digits>"`; absent = this path does not exist).
For that one address only: `start` answers the same `200` but mails nothing and stores no code; `verify` accepts the
fixed code any number of times (a deleted account is simply created again). Wrong codes for it are counted across all
IPs (`RATE.reviewBadPerHour`, default 10 an hour); once the count is reached, every `verify` for that address answers
`429 rate` (`what: "tries"`) until the hour is over, right code or not. The app needs no change. The account's
plan is `"tester"` (same limits as `TESTERS`), so a reviewer does not run out of minutes mid-review. It counts as a confirmed
adult and is open in every place (also in New York), it cannot be paused and its age group cannot be changed; only `who: "child"` or no
`who` is refused, as for everyone.

### `POST /v1/auth/apple`

Sign in with Apple (iPhone). Request:

```json
{ "identityToken": "<JWT from ASAuthorizationAppleIDCredential>", "nonce": "<raw nonce>",
  "authorizationCode": "<optional, from the same credential>", "tzOffsetMin": 600, "ui": "en",
  "who": "teen", "sf": "USA", "appTx": "<jws>" }
```

- The app makes a random raw nonce (at least 16 characters), puts **SHA-256(raw nonce) as lowercase hex** into
  `ASAuthorizationAppleIDRequest.nonce`, and sends the **raw** nonce here. Each nonce works once.
- The server checks the token's signature against Apple's keys, `iss = https://appleid.apple.com`,
  `aud` = our bundle id, `exp`, and the nonce.
- `authorizationCode` lets the server revoke the Apple sign-in when the account is deleted (§4).
  Send it at sign-in when you have it.
- If Apple gives a verified e-mail that already belongs to an e-mail account, the Apple ID is linked to that account.

Response `200`: same shape as email verify. Errors: `403 closed`, `403 paused`, `401 auth` (`reason: "apple"`), `429 rate`, `503 unavailable` (`what: "apple"`, server not configured).

### `POST /v1/auth/signout`

Request: `{}` or `{ "all": true }` (sign out every device of this account). Response `200`: `{ "ok": true }`.

## 4. The account: `/v1/me`

### `GET /v1/me`

Response `200`:

```json
{
  "id": "u_8Xc…",
  "email": "kid@example.com",
  "apple": false,
  "ageGroup": "adult",
  "ui": "zh",
  "level": 2,
  "tzOffsetMin": 600,
  "iapToken": "3f1d2c4e-…-…",
  "createdAt": "2026-11-19T13:00:00.000Z",
  "consent": { "required": false, "state": "none", "parentEmail": null, "requestedAt": null, "grantedAt": null },
  "features": { "talk": true, "steps": true, "place": true, "tip": true, "gen": true, "asr": true, "tts": true, "zh": true, "report": true },
  "speechLangs": ["en", "es", "ja", "zh"],
  "talkLangs": ["en", "es", "ja", "zh"],
  "questLangs": ["en", "es", "ja", "zh"],
  "tipLangs": ["en", "es", "ja", "zh"],
  "genLangs": ["en", "es", "ja", "zh"],
  "talkWho": true,
  "scenes": [],
  "ai": "gemini",
  "plan": "free",
  "subscription": { "state": "none", "plan": null, "productId": null, "expiresAt": null, "graceUntil": null, "environment": null },
  "quota": {
    "day": "2026-11-19",
    "tzOffsetMin": 600,
    "resetsAt": "2026-11-19T14:00:00.000Z",
    "talk": { "limitSec": 300, "usedSec": 0, "leftSec": 300 },
    "asr":  { "limit": 600, "used": 0, "left": 600 },
    "aux":  { "limit": 600, "used": 0, "left": 600 },
    "bank": { "leftSec": 0, "leftMin": 0, "owedSec": 0 }
  },
  "plans": { "free": { "talkMin": 5 }, "monthly": { "talkMin": 15 }, "yearly": { "talkMin": 20 } },
  "packs": [{ "productId": "com.echoisland.app.time60", "min": 60 }, { "productId": "com.echoisland.app.time200", "min": 200 }]
}
```

- `email` is `null` for an Apple account without a shared e-mail. `apple` tells whether Sign in with Apple is linked.
- `ageGroup`: `"child"` (under 13), `"teen"` (13–17), `"adult"`, or `null` (not asked yet). No birth date is stored.
- `level`: placement level `0`–`5` or `null`. `ui`: `"zh"`, `"en"` or `null`.
- `iapToken`: a UUID. **Pass it as `appAccountToken` when buying** (StoreKit 2 `Product.PurchaseOption.appAccountToken`),
  so Apple's server notifications reach the right account.
- `consent.state`: `"none"` · `"pending"` (mail sent, parent has not agreed) · `"granted"` · `"revoked"`.
  `consent.required` is `true` when `ageGroup` is `"child"` or `null`.
- `GET /v1/me?who=<…>&sf=<…>`: send both. `features`, `packs` and `scenes` are for the younger of `who` and `ageGroup`, in the place the
  request comes from. Without `who`, every feature is off, `packs` and `scenes` are empty and `updateRequired: true` asks the user to update.
- `features.<name>` is `true` when that AI feature may be used now, here, by this person: open in the table of §8 **Where, how old,
  what is open** and not waiting for a parent (§5). An AI call is refused in exactly the cases where this says `false`, provided it carries the same
  `who` and `sf`.
- `speechLangs`: the languages this server accepts as `lang` on `/v1/asr`, `/v1/asr-rt` and `/v1/tts` (§8), always starting
  with `"en"`. A server without this field (older version) only does English: the app must then not send `lang` and must not use
  server recognition / synthesis for other courses.
- `talkLangs`: the languages this server can hold a voice chat in (`WS /v1/talk`, §8 **Chat language**), always starting with
  `"en"` (server config `TALK_LANGS`). A server without this field (older version) only chats in English: the app must then keep
  chat switched off in other courses.
- `questLangs`: the languages in which this server can run side quests (`WS /v1/talk?quest=…&lang=…`, `POST /v1/steps` with
  `q` + `lang`; §8 **Quests and pronunciation tips in other languages**), always starting with `"en"`. A language is listed only
  when it is allowed by config (`QUEST_LANGS`, default: the same as `talkLangs`), is one of `talkLangs`, **and the server really
  has the quest translations for it** (`talk-courses.js` → `quests`). A server without this field only has the English quests:
  the app must then not offer quests in other courses.
- `tipLangs`: the languages `POST /v1/tip` can comment on (`lang`), always starting with `"en"` (server config `TIP_LANGS`,
  default: the same as `talkLangs`). A server without this field only comments on English.
- `genLangs`: the languages `POST /v1/gen` can write practice sentences in (`lang`), always starting with `"en"` (server config
  `GEN_LANGS`, default: the same as `talkLangs`). A server without this field (older version) **cannot generate**: the app must
  not call `/v1/gen` and keeps using the course's own sentences.
- `talkWho`: `true` when this server reads `who` (§8 **Who is playing**). A server without it (older version) ignores `who`.
- `scenes`: ids of the everyday scenes (`talk-scenes.js`) this account's age group may open, without the ones switched off by the
  server config `SCENES_OFF`. Empty for `"child"` and `null`. A server without this field has no scenes: the app then shows no
  scene cards. The app still checks who holds the phone itself.
- `ai`: who processes this account's voice and text: `"dashscope"` (Alibaba Cloud) or `"gemini"` (Google, Gemini API) — server
  config `AI_PROVIDER` / `AI_PROVIDER_UNDER18`. The app names this company in its privacy points and consent text. A server
  without this field (older version) uses Alibaba Cloud.
- `plan`: the plan in effect now: `"free"`, `"monthly"` or `"yearly"`; `"tester"` for accounts listed in the server's `TESTERS` secret (our own test accounts: effectively unlimited — 1440 chat minutes a day and a million of each count — still counted; the app shows it like the free plan's name but with the server's numbers). `subscription`: see §7.
- `quota`: see §6. `quota.bank` is the AI time-pack balance (§6 **Time packs**).
- `plans`: daily chat minutes of each plan (server config `PLANS`), for the membership page's "N chat minutes a day" lines.
  `packs`: the time packs this server sells (server config `APPLE_PACKS`), fewest minutes first; the price comes from StoreKit.
  **Adults only**: `[]` for `child` / `teen` (account or `who`) and where `talk` is closed. The app shows no time-pack block then.
  A server without these fields (older version) sells no time packs: the app then shows no time-pack block.
- `talkUse`: `true` when this server understands a chat person's `use` and `topic` (§8 **Using a lesson, today's topic**; also in
  `GET /v1/health`). A server without it (older version) gets neither: the app then opens an ordinary chat with the same word cards.

### `PATCH /v1/me`

Request: any of `{ "ageGroup": "teen", "ui": "en", "level": 3, "tzOffsetMin": 660 }` (`level: null` clears it).
Response `200`: the new `me`.

- `ageGroup` may always be **lowered** (adult → teen → child). It can be raised in **one** way only: `teen` → `adult`, with
  `"how": "apple"` in the same request, sent right after the phone's `ageRange()` said adult (and with `who` left out or `"adult"`).
  Everything else (`child` or empty → anything, `teen` → `adult` without `how`) → `409 conflict`, `reason: "age_locked"`.
  Do not send `ageGroup: "child"` when Apple says the person is a child: call `POST /v1/me/pause` (below).
- `appTx`: hands in the app transaction later, for a phone that was signed in before the app sent it (§3).
- `tzOffsetMin`: see §6 (a change may be ignored; the response shows the value in effect).

### `DELETE /v1/me`

Deletes the account and everything stored for it **immediately**: sessions, usage, consent records, reports,
receipt links, entitlements and time-pack balance. Time-pack purchase and subscription refund identifiers remain without
account or token so old receipts cannot restore refunded periods. A later `REFUND_REVERSED` can undo the corresponding refund.
Only `deleted: true` confirms deletion for local recordings. On 401 keep them and sign in again. Request body optional: `{ "appleAuthorizationCode": "<fresh code>" }` — if the account
uses Sign in with Apple, the server revokes the Apple tokens (with this fresh code, or with the token saved
at sign-in).

Response `200`: `{ "deleted": true, "apple": "revoked" }` — `apple` is `"none"` (not an Apple account),
`"revoked"`, `"skipped"` (revocation not configured on the server) or `"failed"`. The account is deleted in all cases.
Works for every account that still has a session, also when all AI is closed for it.
数据库备份（Cloudflare D1 Time Travel）里的旧内容最多 30 天后被盖掉 (copies in database backups are overwritten within at most 30 days; nobody restores single accounts from them).
An App Store subscription is **not** cancelled by this: the app must tell the user to cancel it in the
App Store settings.

### `POST /v1/me/pause` and paused accounts （停住的账号）

Call it when Apple says that the person using this signed-in phone is under 13 (`ageRange()` → `cls: "child"`).

Request: `{ "why": "store_child" }`. Response `200`: `{ "paused": true, "deleteAt": "2027-01-01T03:20:00.000Z" }`. Other `why` → `400`, `field: "why"`.
The demo account answers `{ "paused": false, "deleteAt": null }` and stays as it is.

What happens: every session of the account ends at once (the token just used is dead: the next call gets `401`), a running chat stops within
`TALK_BEAT_SEC`, the account's e-mail address gets one mail that says why and until when, and the account is deleted by the nightly job after
`deleteAt`. The app forgets the token, shows the sentence `paused` and goes on without AI. Progress on the phone is not touched.

| `reason` | Why | Deleted after | How to get it back |
| --- | --- | --- | --- |
| `store_child` | Apple said the user is under 13 | 7 days (`PAUSE_CHILD_DAYS`) | sign in again with `who: "adult"` **and** `how: "apple"`; an empty age group becomes `adult`, `teen` stays `teen` |
| `rescind` | A parent withdrew the permission at Apple (§7) | 30 days (`PAUSE_RESCIND_DAYS`) | not by signing in; write to us |
| `old` | Accounts from before the age rules, cleaned up before the launch (README) | the next nightly run | — |

If two reasons meet, the earlier date and the stricter reason win. Signing in to a paused account in any other way → `403 paused` with `reason` and
`deleteAt`. After the deletion the same address makes a new, empty account.

## 5. Children and parent consent

> **Not used at present.** All AI is closed for children under 13 in every place (`CLOSED`, §8), and they cannot sign in, so nobody gets as
> far as this section. The code stays and is tested on a server whose table opens the child column; the app shows none of these screens.

Voice-AI features that send free speech to the AI are **consent-gated**: `talk` (`WS /v1/talk`),
`place` (`POST /v1/place`), `steps` (`POST /v1/steps`). (The list is server config `CONSENT_GATED`.)
They answer `403 consent` when

- `ageGroup` is `null` → `need: "age"` (ask the age group first, then `PATCH /v1/me`), or
- `ageGroup` is `"child"` and consent is not `"granted"` → `need: "parent"`, or
- the request says `who: "child"` but `ageGroup` is `"teen"` or `"adult"` → `need: "who"`: consent belongs to the child's own
  account, a grown-up's account is no way around it. The app asks to use the child's own account.

Reading-aloud scoring (`asr`, `asr-rt`, `tip`), `tts` and `zh` are not gated (the recognised text is only
compared with the target sentence and nothing is kept).

### `POST /v1/consent/request`

Child accounts only. Request: `{ "parentEmail": "parent@example.com", "ui": "zh" }`.
Mails the parent a link (valid 7 days) to a page that explains what the app does and asks for consent.
Asking again replaces the earlier request (and its link).
Response `200`: `{ "consent": { …as in me.consent… } }`.
Errors: `400 bad_request` (`field: "parentEmail"`, also when it is the account's own e-mail),
`409 conflict` (`reason: "not_child"` or `reason: "granted"`), `429 rate`.

### `GET /v1/consent`

Response `200`: `{ "consent": { …as in me.consent… }, "features": { …as in me.features… } }`.

### Consent pages (opened by the parent in a browser, not by the app)

- `GET /v1/consent/c/<token>` — HTML page (English and Chinese) with an "I agree" button. Opening it changes nothing
  (mail scanners open links).
- `POST /v1/consent/c/<token>` — the button. Records the consent time, then mails the parent a confirmation
  with a link to withdraw consent ("email plus").
- `GET /v1/consent/r/<token>` / `POST /v1/consent/r/<token>` — withdraw consent. The account also goes **back to `"child"`** if it had
  been raised, so the voice features are really blocked again; a voice chat that is running ends within `TALK_BEAT_SEC` (20 s)
  with `error` `consent`, `need: "parent"`, close `4403`.
- `GET /v1/consent/n/<token>` / `POST /v1/consent/n/<token>` — the link in the "account is now set to 13 or older" mail: asks
  first, the button does the same as withdrawing. It stays the same link for one consent, and it does not replace the withdraw link.

## 6. Daily quota

Three meters, each counted per user per **quota day**:

| Meter | What counts | Free | Monthly | Yearly |
| --- | --- | --- | --- | --- |
| `talk` | seconds of wall-clock time on `WS /v1/talk` | 5 min | 15 min | 20 min |
| `asr` | each `POST /v1/asr` and each `WS /v1/asr-rt` connection (speech-recognition clips) | 600 | 600 | 600 |
| `aux` | each `POST /v1/tip`, `/v1/gen`, `/v1/tts`, `/v1/zh`, `/v1/steps`, `/v1/place` | 600 | 600 | 600 |

(All numbers are server config `PLANS`; the app shows what `GET /v1/me` says, never its own copy.)

**Quota day and reset:** the day runs from local midnight to local midnight **in the time zone offset the device
reported** (`tzOffsetMin`, from sign-in or `PATCH /v1/me`). The offset is clamped to −720…+840 and rounded to
15 minutes. To stop "time-zone hopping" for extra minutes, a **change takes effect only if the previous change
was at least 7 days ago** (the first value always applies); otherwise the old offset stays and `me.tzOffsetMin`
shows it. Accounts that never sent an offset use UTC. `quota.resetsAt` is the next local midnight as a UTC instant,
`quota.day` is the local date. Display `leftSec` from the server, even when the device clock has passed `resetsAt`.

A talk session that crosses midnight is charged entirely to the day it started.

Metered HTTP responses carry the meter's state: `"quota": { "meter": "asr", "left": 399 }` in the JSON body.

**Time packs (talk only).** AI time packs are consumable in-app purchases (server config `APPLE_PACKS`: product id → minutes;
§7). They never expire. When today's `talk` allowance is used up, a session goes on and the seconds over the allowance come out
of the balance, second by second; only when the balance is also empty does `WS /v1/talk` answer `quota`. `quota.talk` still
shows today's allowance only (`usedSec` never above `limitSec`); `quota.bank` = `{ leftSec, leftMin, owedSec }`. A refund takes
the pack's seconds back even if they were used: the balance may then be negative (`leftSec` `0`, `owedSec` > 0) and the next
pack pays that back first.
**Adults only:** the balance is used only when both the account and `who` are `adult`. For anyone else a chat ends with today's allowance, `bankSec`
in `ready` is `0`, and the balance stays where it is until an adult uses the account.

**One session:** `TALK_SESSION_MAX_SEC` (600 s) for everybody; for 13–17 and adults who are not confirmed also `TALK_MINOR_MAX_SEC` (600 s), so the
former can be raised without raising the latter.

## 7. Subscriptions (Apple In-App Purchase)

Product ids are server config (`APPLE_PRODUCTS`, each mapped to `monthly` or `yearly`). AI time packs (consumable) are
`APPLE_PACKS` (product id → minutes) and use the same two endpoints (see **Time packs** below).

`subscription.state`:

| state | meaning | premium? |
| --- | --- | --- |
| `none` | never subscribed on this account | no |
| `active` | paid up to `expiresAt` | yes |
| `grace` | renewal failed, Apple's billing grace period runs until `graceUntil` | yes |
| `expired` | ended (cancelled, billing retry without grace, grace over) | no |
| `revoked` | refunded or revoked by Apple | no |

`plan` is `"monthly"` / `"yearly"` while premium, else `"free"`. If several subscriptions are active, the one with
the larger talk allowance wins. If the stored period has no purchase date, compare expiry dates. Grace uses Apple's
`gracePeriodExpiresDate`. Its notification time is tracked separately so a later phone signature cannot erase grace
and an earlier notice cannot reopen a period after termination.

TestFlight and review use Sandbox. A normal login may submit a Sandbox purchase only after verifying a signed Sandbox
AppTransaction on **that session**. A missing or Production receipt gives no sandbox access. The demo login is exempt.
Time-pack balances are separate. Production sessions can neither see Sandbox membership nor spend Sandbox seconds.
Sandbox purchase notifications alone cannot grant a new purchase to an ordinary account. Send the purchase from the app.

### `POST /v1/iap/apple`

After a purchase, on "Restore purchases", and whenever `Transaction.updates` delivers a transaction, send the
StoreKit 2 signed transaction (`VerificationResult.jwsRepresentation`):

```json
{ "signedTransaction": "<JWS>" }
```

The server verifies the JWS (certificate chain up to Apple Root CA – G3, signature, `bundleId`, `productId`,
environment) and stores the entitlement keyed by `originalTransactionId` (sending the same one again is safe).

Response `200`: `{ "subscription": { …as in me.subscription… }, "me": { …§4… } }` — also for an expired or refunded
transaction (then `state` says so). One row per subscription holds its **latest billing period** (by `purchaseDate`): a refund
of an earlier period, or one that Apple has reversed since, also gets `200` but changes nothing — `state` is then the current
one. Finish the transaction all the same.
Errors: `400 bad_request` with `field: "signedTransaction"` and `reason`:
`format` · `chain` (certificate chain not from Apple) · `signature` · `bundle` · `product` · `environment`;
`409 conflict` with `reason: "iap_owned"` means another game account owns it. If the signed `appAccountToken`
identifies a current account, both submissions and notifications assign the subscription there, correcting any previous
misassignment. On `assigned: true` tell the sender and finish that transaction. Otherwise keep the existing ownership rule.
Before buying, recheck the signed-in user, age and item eligibility. Restore distinguishes sync failure, another owner and an empty list.

### `POST /v1/iap/apple/notifications`

For **Apple's servers only** (App Store Server Notifications V2 URL). Body `{ "signedPayload": "<JWS>" }`.
`200 {"ok":true}` when handled (also for duplicates and types we ignore); `400` when the payload does not verify.

### Time packs

Buying: send the consumable's signed transaction to `POST /v1/iap/apple` exactly like a subscription, and call
`Transaction.finish()` only after a `200` or a `409 iap_owned` (the purchase is then recorded; finishing on other errors
would lose it — leave it unfinished and send it again from `Transaction.unfinished` on the next start). The transaction must be
`type: "Consumable"` with a product id from `APPLE_PACKS` (else `400`, `reason: "product"`). Each `transactionId` is credited
**once**, whoever sends it first (the app or the `ONE_TIME_CHARGE` notification).

Response `200`: `{ "pack": { "transactionId": "…", "productId": "…", "min": 60, "state": "credited", "added": true }, "me": {…} }`
— `added: false` when this transaction was credited before; `state: "revoked"` when it was refunded (nothing added);
`"credited"` in answer to a refunded transaction means Apple has reversed that refund (nothing taken).
Owner: the account whose `iapToken` is the transaction's `appAccountToken`; if that is another existing account the pack is
credited **there** and the sender gets `409 conflict`, `reason: "iap_owned"`, `pack: true`. Without a token (or with an unknown
one) the sender gets it. Restore does not bring consumables back (Apple does not list them); the balance lives on the server and
follows the account to any device.

Notifications: `ONE_TIME_CHARGE` credits the owner by `appAccountToken` (unknown: kept until an account sends that transaction);
`REFUND` / `REVOKE` take the seconds back (may go negative); `REFUND_REVERSED` gives them back, and that refund no longer counts if it is sent again; others (`CONSUMPTION_REQUEST`, …)
change nothing. A reversal applies only to earlier refunds. Use `pack.added` to suppress duplicate notices
and `me.quota.bank.leftMin` to report usable time after debt.

`RESCIND_CONSENT` (a parent withdrew the permission for this app at Apple): `appData.signedAppTransactionInfo` is verified like every other payload,
then every account that signed in with this `appTransactionId` (`appTx`, §3) is paused with `reason: "rescind"` (§4). Repeated and more than
60 days old notifications change nothing. A missing app transaction is logged without an id and answered `200`.
The demo account is excluded. The receipt stays blocked even after account deletion or a change of email.
For a verified restoration of consent, support must clear that receipt's `rescinded` entry and review the linked pauses.
Another blocked receipt still applies. Apple adult confirmation alone only restores `store_child`, as in §4.

## 8. Voice AI

### Where, how old, what is open （在哪、几岁、能用哪样）

The phone reports Apple's age result, including the checked status. Apple supplies no proof the server can independently verify here.

Every AI request of this section, `/v1/report` and the three sign-in endpoints of §3 say who holds the phone and which App Store the app came from:

| field | values | meaning |
| --- | --- | --- |
| `who` | `child` · `teen` · `adult` | who holds the phone, worked out on the phone: the **youngest** of what Apple says, what the person chose and what the account says. **In the US an adult whom Apple has not confirmed sends `teen`** (in Colorado: whom Apple has not *checked*) |
| `sf` | App Store country, e.g. `USA`, `AUS` | `storefront()` → `code`; leave it out when unknown. A US storefront includes `PRI GUM VIR ASM MNP UMI` |

- **Where:** WebSockets and `GET`: in the URL. `POST`: in the JSON body (the URL works too). **Never in headers** (ignored there).
- **No `who` = child = refused.** An unknown value or a wrong case (`Adult`) counts as child as well. If it is given twice, or differently in the
  URL and the body, the youngest counts. A US `sf` anywhere counts as US.
- The server takes the younger of `who` and the account's `ageGroup` (empty = child), looks up the place the request comes from (Cloudflare's country
  and region; nothing about it is stored with the account) and then the table below. The app cannot send a place.
- Refused: `403 { "error": "closed", "why": "closed", "place": "age", "feature": "talk" }`, before counting, before the AI is contacted. Over a WebSocket:
  `{ "type": "error", "code": "closed", "status": 403, "why": "closed", "place": "ny", "feature": "talk", "zh": "<sentence in the ui language>" }`, close `4403`.

| Place | under 13 (or no `who`) | 13–17, or adult not confirmed | confirmed adult | proof for “adult” |
| --- | --- | --- | --- | --- |
| Outside the US | all closed | all open, minor rules | all open | `self` |
| US states not named here, and PR GU VI AS MP | all closed | all open, minor rules | all open | `apple` |
| California (`ask`), Connecticut | all closed | closed: `talk` `steps` (`age`) | all open | `apple` |
| Colorado | all closed | closed: `talk` `steps` (`age`) | all open | `checked` |
| New York | all closed | closed: `talk` `steps` `place` `tip` `gen` (`ny`) | the same closed | `apple` |
| US, state unknown | all closed | the same five closed (`state`) | the same closed | `apple` |
| Country unknown (also Tor) | all closed | storefront of another country: as outside the US; else as “state unknown” | ditto | ditto |

A US storefront used abroad gets the **stricter** of the two rows: outside the US that only means `apple` instead of `self`.
“Minor rules”: no memory of last time (`m` is dropped), no time packs, at most 10 minutes a session, the daily allowance.
The table is server config `CLOSED` (`wrangler.toml`), so states can be opened and closed without a new app.

**What the phone asks at start:** `GET /v1/health` (no sign-in, §10) returns the row for this place:

```json
{ "here": { "shut": { "child": ["*"], "teen": ["talk", "steps"], "adult": [] }, "why": { "teen": "age", "adult": "" }, "adult": "apple", "ask": true },
  "us":   { "…": "the same shape" } }
```

- `shut.<who>`: closed features, `"*"` = all of them, not listed = open. `why.<who>`: which sentence (`age` · `ny` · `state` · `""` = nothing closed); for
  `child` it is always `age`. `adult`: the proof an adult needs here: `self` (own statement) · `apple` (Apple says 18+) · `checked` (Apple says 18+ **and**
  `checked: true`). `ask`: ask Apple for the age range when the app opens, not only when AI is first used.
- `here` is for a storefront that is not US (or unknown), `us` for a US storefront. `away` (same shape) is there **only** when the server cannot even see the
  country: use it when the storefront is known and not US.
- A new answer is only good for the moment: ask again at every start and after a `403 closed`.

### `WS /v1/talk` — realtime voice chat with an islander

URL: `wss://<host>/v1/talk?npc=<id>&g=<goal>&lv=<0-5>&ui=<zh|en>&m=<memory>&name=<player>` (+ `&token=` if not using the
first-message auth). Same parameters as the family relay:

| param | meaning |
| --- | --- |
| `npc` | islander id from `talk-npcs.js` (English), a course character id from `talk-courses.js` (other courses, e.g. `es1-u1`, `ja1-u3`, `zh1-u8`), or `dyn` for a person on the map (then `p` is required) |
| `p` | `dyn` only: base64url JSON `{name, g, kid, role, island, place, lines, words, lang}` (cleaned and length-limited on the server). `lang` is optional: `"es"` / `"ja"` / `"zh"` makes this person speak that language (see **Chat language**); absent or `"en"` = English, as before |
| `quest` | side-quest id from `quests.js`; when present `npc` and `p` are ignored |
| `lang` | with `quest` only: `"es"` / `"ja"` / `"zh"` = the quest in that course language (see **Quests and pronunciation tips in other languages**); absent or `"en"` = the English quest, as before. Ignored without `quest` (a character's language comes from its id or from `p.lang`) |
| `g` | which goal (0–9) |
| `lv` | placement level 0–5 (omit for book-track saves) |
| `ui` | interface language `zh` / `en` |
| `m` | base64url JSON `{facts:[…], better:"…"}` memory hints (filtered on the server). **Used for confirmed adults only**; for anybody else the server drops it, and the app should not send it |
| `name` | the player's in-game name (letters, digits, spaces; 16 chars) |
| `who`, `sf` | who holds the phone, which App Store (see **Where, how old, what is open**); **no `who` = refused** |
| `scene` | an everyday scene from `talk-scenes.js` (see **Everyday scenes**); when present `npc`, `p`, `quest`, `g` and `m` are ignored. With it `lang` is the course language and `last` = base64url JSON of the `picks` used last time (optional) |

#### Who is playing — `who`

The same `who` as above, the younger of it and the account's `ageGroup`. Once the feature is open it also decides

- the wording of all prompts (`talk-core.js`): `teen` and `adult` have their own, without any age word ("You are an AI playing a character in a
  game…"); the child wording is byte-identical to the family relay's;
- the memory of last time and the time packs: only when both are `adult`;
- which islanders: `who=adult` (and an adult account) may not chat with a child: `403 persona` for a map person with `kid` or a role
  such as "a boy …", for islanders, course characters and quests marked `for: "young"`. Teens are not refused here (the app
  decides from which places they may);
- the AI provider when `AI_PROVIDER_UNDER18` is set, and the provider's safety level.

#### Everyday scenes — `scene`

For 13 and older. The app sends only the id; the server builds the persona from `talk-scenes.js` and picks this session's prices, times and
names itself: `ready` then also has `"scene": "<id>"` and `"picks": { "c": 1, "col": 0 }`. Send both back in `/v1/steps`
(`{ "scene": "…", "picks": { … }, "lang": "zh", "who": "adult", "turns": [ … ] }`; wrong or missing picks → `400`, `field: "picks"`).
Languages: English (absent) and `zh`. Refused with `error` `scene`, `field: "scene"`: no `who` at all (`reason: "who"`), too young
(`age`), switched off (`off`), no such id (`unknown`), not in this language (`lang`).

The server builds the islander's instructions itself (`talk-core.js`, same as the relay). **Any persona,
instructions or goal text sent by the client is ignored.**

Before the session the server checks, in this order, and on failure sends `{"type":"error",...}` then closes:
auth → `closed` → consent → rate → `npc` / `quest` / `p` valid (`bad_request`, `field: "npc"`) → the character's language is one of
`me.talkLangs` — for a quest with `lang`: one of `me.questLangs`, and that quest has a translation —
(`bad_request`, `field: "lang"`, `reason: "unsupported_lang"`, `supported: [...]`, close `4400`) → another live
talk session of this account (`conflict`, `reason: "live_session"`) → daily allowance plus time-pack balance (needs at least `TALK_MIN_START_SEC`,
default 20 seconds, left: `quota`) → provider reachable (`provider`).

Client → server (JSON text messages, same as the relay):

| message | meaning |
| --- | --- |
| `{"type":"auth","token":"…"}` | first message (see §1) |
| `{"type":"audio","data":"<base64 PCM16 16 kHz mono>"}` | microphone chunk (each message ≤ 256 KB) |
| `{"type":"commit"}` | push-to-talk released |
| `{"type":"cancel"}` | interrupt the islander |
| `{"type":"text","text":"…"}` | typed line (≤ 200 chars) |
| `{"type":"help"}` | "help me" button |
| `{"type":"end","steps":[true,false,…]}` | finish and evaluate (`steps` = live ticks) |
| `{"type":"ping"}` | keep-alive, optional (send every 30 s when idle) |

Server → client:

| message | meaning |
| --- | --- |
| `{"type":"ready","npc":"…","goal":0,"leftSec":280,"sessionSec":280,"warnSec":60,"bankSec":0}` | connected; `leftSec` = today's talk allowance left **plus** the time-pack balance, `bankSec` = the time-pack part of it, `sessionSec` = this session's maximum |
| `{"type":"audio","data":"<base64 PCM16 24 kHz mono>"}` | islander voice |
| `{"type":"npc","delta":"…"}` / `{"type":"npc_done","text":"…"}` | islander text |
| `{"type":"you_live","text":"…","item":"…"}` / `{"type":"you_item","item":"…"}` / `{"type":"you","text":"…","item":"…"}` | learner's recognised speech |
| `{"type":"usage","in":…,"out":…,"ain":…,"aout":…}` | provider tokens for one answer (information only) |
| `{"type":"quota","warn":true,"leftSec":60,"why":"daily"}` | **new:** 60 s (`warnSec`) before the session ends; `why` = `daily` (allowance) or `session` (max session length) |
| `{"type":"help","kind":"suicide"}` | the learner said or typed something about `suicide` · `selfharm` · `eating` · `violence` (being hit or bullied, wanting to hurt somebody) · `other` (other worrying words): **show the help card** (numbers for the learner's country) over the chat. The chat goes on, the islander answers kindly |
| `{"type":"help_end","kind":"…","zh":"…"}` | it happened a second time in this chat: show the help card and the sentence `zh` (in the `ui` language); the chat ends now: an `eval` that the server works out by itself (the AI is not asked again, `ai: false`), then close `1000`. A typed second line is not sent to the AI at all |
| `{"type":"limit","zh":"…"}` | time is up (text in the session's `ui` language; field name kept from the relay) |
| `{"type":"eval","eval":{…},"sec":95,"left":185}` | final evaluation; then the server closes with code 1000 |
| `{"type":"error","code":"…","status":402,"zh":"…","message":"…"}` | see below |
| `{"type":"pong"}` | answer to `ping` |

`error.code` is one of the HTTP `error` names (`auth`, `quota`, `closed`, `paused`, `consent`, `conflict`, `rate`, `bad_request`,
`too_large`, `provider`, `unavailable`, `server`) or `timeout` (no `auth` message in time) for problems before or outside
the conversation — then `status` is the matching HTTP status (408 for `timeout`) and the error's extra fields from §2 are
included (e.g. `need`, `meter`, `resetsAt`, `reason`, `field`) — or talk-core's in-session codes `upstream` / `closed`
(the provider reported an error or dropped; **no `status`, no `why`**; the session then ends with an `eval` as usual). So: `closed` **with** `why: "closed"` = not
open here; `closed` without it = the line dropped.
`zh` is a short text for the learner in the session's `ui` language (`ui` query parameter; Chinese if missing).
**Changes from the family relay:** relay `daily` → `quota`; relay `npc` → `bad_request`; relay `code`/`origin`/`busy` do not exist.

Close codes: `1000` normal end; `4400` bad request; `4401` auth; `4402` quota; `4403` closed, paused or consent; `4409` conflict;
`4413` message too large; `4429` rate; `4503` provider; `4408` no `auth` message within 10 s.

Billing starts at provider readiness (`session.updated` or Gemini `setupComplete`), when the server sends `ready`.
Setup has a `TALK_SETUP_SEC` deadline (12 s). Failure before readiness costs zero. The server counts wall-clock seconds
until the session ends, capped by the available time and `TALK_SESSION_MAX_SEC` (600 s). Daily minutes are 5 / 15 / 20 (§6).
One session holds the account lock. Each heartbeat rechecks the session, expiry, account and age. Two consecutive
progress failures (`TALK_BEAT_FAILURES`) end the call. Keep this threshold times the heartbeat interval below
`TALK_STALE_SEC`. Settlement retries once, then retains final progress for the next open. Deleted accounts get no new usage.
Provider error details stay in sanitized server logs. Clients receive an error code and a local message.

**What we keep about help words:** per day, place (`US-CA`, `AU` …) and kind a number, nothing else: no account, no device, no text; also not in the log.
Kept for 3 years (`COUNTS_KEEP_DAYS`). The second time ends the chat because of `HELP_END_AT` (default 2; `1` = the first time).

#### Chat language — `/v1/talk`, `/v1/steps`, `/v1/zh`

For courses in other languages (Spanish, Japanese, Mandarin Chinese). The language of a chat is the language of its character:

- a course character (`npc=es1-u1` …) carries its language in `talk-courses.js` (generated from the course sources by
  `node tools/course/build.js --talk`); the client sends only the id, exactly as for English islanders;
- a person on the map (`npc=dyn`) speaks the language in `p.lang`;
- a quest (`quest=<id>`) is in the language given by `lang` (next section); without `lang` it is English;
- the islanders of `talk-npcs.js` are English.

Everything that depends on the language is decided on the server by `talk-core.js` from that one field: the rules and the
example sentences in the instructions (same safety rules as English), the voice (a native voice of that language;
`TALK_VOICE_MAP` can rename it), the final evaluation (`eval.tips[].better` is in the course language; `praise`, the tip
explanation and `concernWhy` are in the `ui` language; `voice` counts lines spoken in the course language), and the live ticks.
The provider's input transcription is not told a language (as for English). The messages on the socket are the same as for English.

- **A character without a language (every English islander, quest and old `dyn` request) gets byte-for-byte the same provider
  request as before.**
- The language must be one of `me.talkLangs` (§4). Otherwise — a course character whose language is switched off, or a `lang`
  that is not `"en"` / `"es"` / `"ja"` / `"zh"` (another code, wrong case, not a string) — the answer is `400 bad_request` with
  `field: "lang"`, `reason: "unsupported_lang"`, `supported: ["en", …]` (on the socket: an `error` message with these fields,
  then close `4400`). Checked before anything is opened or counted: no allowance is used and the provider is not contacted.
- Allowance, rate limits, consent, reporting and the one-live-session rule are the same for every language.
- `POST /v1/steps`: `npc` may be a course character id; with `npc: "dyn"` send the person's `lang` too (optional, same values
  and the same `400` as above).
- `POST /v1/zh`: `lang` = the language of `text` (optional; absent or `"en"` = English) and `ui` = the language to translate
  into (`"zh"` Chinese, `"en"` English; absent or unknown = Chinese). With neither field the provider request is exactly as
  before (English → Chinese). The answer field is still called `zh`, whatever the target language. When there is nothing to
  translate (the text's language is the `ui` language: Chinese → Chinese, English → English) the answer is `400 bad_request`,
  `field: "ui"`, not counted.

#### Using a lesson, today's topic — `p.use`, `p.topic` (`/v1/talk?npc=dyn`), `u` (`/v1/steps`)

After a lesson the app offers a short chat in which the learner uses the sentences just learned, and every day one chat topic
(what was learned lately, something in the basket, the monster partner). Both are ordinary `dyn` persons with one more field:

- `p.use`: up to 3 sentences from the lesson (strings, 120 characters each; more are dropped). The instructions tell the person to
  give the learner chances to say them (not to say them for the learner to repeat) and to say goodbye after about two or three
  minutes; the goal has one step per sentence (`Say "…"`). `POST /v1/steps` takes the same list as `u` (with `npc: "dyn"`, `nm`),
  so the live ticks match the steps on screen. `u` that is not a list is ignored.
- `p.topic`: one short English phrase (140 characters; `<` `>` removed), e.g. `the shell the learner found on the island`. The
  person brings it up in the first turn and keeps the chat gently on it; the steps are the usual three.
- Neither field = byte-for-byte the same provider request as before. Safety rules, allowance and consent are unchanged.
  The coins for today's topic are the app's (fixed, once a day); the server does not count them.

#### Quests and pronunciation tips in other languages — `/v1/talk?quest=`, `/v1/steps`, `/v1/tip`

Side quests (`quests.js`) are written in English. In another course the client adds `lang`:

- `WS /v1/talk?quest=<id>&lang=<es|ja|zh>` and `POST /v1/steps` with `{ "q": "<id>", "lang": "es", … }`.
  The quest giver's persona, the facts and the goal stay the English originals of `quests.js` (the facts must not change);
  the opening line, the example sentence of each step and the useful words come from the server's translation table
  (`talk-courses.js` → `quests[lang][id]`, generated by `node tools/course/build.js --talk` from
  `tools/course/<lang>/quests.json`). `talk-core.js` (`questNpc(q, lang, loc)`) then gives the character that language, so the
  rules, voice, evaluation and line counting are those of **Chat language** above, with the quest rules (the learner leads,
  the character never says a step for them). Three sentences are added for these quests only: the facts are written in
  English and must be told faithfully in the course language; wherever the original relies on English words or grammar
  ("May I … please", "went", "the English classroom") the equivalents in the course language are used and accepted; and, when
  the translation entry has a `names` list (`[[English name, course-language form], …]`, taken from the course's term table),
  "Names in this chat, written in <Language> (use exactly these forms): …".
- **Without `lang` (or with `"en"`) the quest is the English one and the provider request is byte-for-byte as before.**
- `lang` must be one of `me.questLangs` (§4) and the quest must have a translation in that language; otherwise
  `400 bad_request`, `field: "lang"`, `reason: "unsupported_lang"`, `supported: [questLangs…]` (socket: `error`, then close
  `4400`), before anything is opened or counted. An unknown quest id is still `bad_request` with `field: "npc"`.
- `POST /v1/tip` with `{ "target": "…", "heard": "…", "ui": "zh", "lang": "ja" }`: `lang` = the language of the sentence
  (optional; absent or `"en"` = English, the provider request is exactly as before). The prompt then names that language;
  Japanese and Chinese are compared by reading (kanji / kana spellings or same-sound characters produced by speech
  recognition are not mistakes; no romaji, pinyin or phonetic symbols; no comments on Chinese tones); the comment is written
  in the `ui` language (`"zh"` Chinese — also when absent or unknown —, `"en"` English). `target` / `heard` keep that
  language's punctuation and accents. `lang` must be one of `me.tipLangs`; otherwise the same `400` (`supported: [tipLangs…]`),
  not counted, provider not contacted.
- Test hook (never in production): with `TEST_HOOKS=1`, `TEST_QUESTS` (JSON, the shape of `quests` in `talk-courses.js`:
  `{ "es": { "<id>": { "opener": "…", "steps": ["…"], "words": ["…"], "names": [["Ben", "…"]] } } }`) is merged over the built-in
  table, so tests can use sample translations. The family relay has the same hook.

### `WS /v1/asr-rt` — realtime transcription for speaking questions

URL: `wss://<host>/v1/asr-rt?who=<…>&sf=<…>`, and `&lang=<es|ja|zh|en>` for other courses (see **Speech language** below; absent = English,
the provider request is exactly as before). Any language written by the client inside `session.update` is ignored.
Auth as in §1 (send `auth` first, then the messages below; they are queued until the provider is connected).
Each connection counts 1 on the `asr` meter (refunded if the provider cannot be reached).
Checks in this order: auth → `closed` (`feature: "asr"`) → rate → `lang` (unsupported → `error` `bad_request`, `status` 400, `field: "lang"`,
`reason: "unsupported_lang"`, `supported: [...]`, close `4400`; not counted, provider not contacted) → quota → provider.
Client → server: `session.update` (only `session.turn_detection.silence_duration_ms` is read, 300–1200),
`input_audio_buffer.append` `{audio}` (base64 PCM16 16 kHz), `session.finish`. Everything else is dropped.
Server → client: realtime-ASR results. A provider error returns a local error message, refunds the attempt and closes with 4503. Limits: 15 seconds per connection,
about 15 seconds of audio (700,000 base64 characters). Errors before connecting: same `error` message and close codes as `/v1/talk`.

### HTTP AI calls

Translation has a `TRANSLATE_MS` budget (8000 ms from request start), including the response body, within the phone's 10 s timeout.
A failed usage refund is retried once.

All need a session, are metered (§6) and answer `503 provider` (not counted) when the provider fails. **All need `who`** (and `sf`) in the body and
are refused with `403 closed` where they are closed (see **Where, how old, what is open**). “Gated” below means parent consent (§5), which nobody
can reach at present.

| Endpoint | Request | Response `200` | Meter | Gated |
| --- | --- | --- | --- | --- |
| `POST /v1/asr` | `{ "audio": "<base64 WAV, 16 kHz mono 16-bit>", "lang": "es" }` (≤ 1.5 MB; `lang` optional) | `{ "text": "…" }` | asr | no |
| `POST /v1/tip` | `{ "target": "…", "heard": "…", "ui": "en", "lang": "ja" }` (`lang` optional: see **Quests and pronunciation tips in other languages**) | `{ "tip": "…" }` | aux | no |
| `POST /v1/gen` | `{ "lang": "es", "ui": "zh", "band": 1, "n": 6, "dlg": 1, "focus": [{ "t": "…", "m": "…", "why": "weak" }], "known": ["…"], "avoid": ["…"] }` (only `focus` is required: see **Practice sentences** below) | `{ "s": [{ "t": "…", "m": "…", "f": 0 }], "d": [{ "q": "…", "qm": "…", "a": "…", "am": "…", "x": ["…", "…"], "xm": ["…", "…"], "f": 0 }] }` | aux | no |
| `POST /v1/tts` | `{ "text": "…", "g": "f"\|"m", "lang": "es" }` (`lang` optional) | `{ "url": "https://…" }` (provider's audio URL, expires within hours; when the server uses the Gemini provider it is a `data:audio/wav;base64,…` URL instead — play either with `new Audio(url)`) | aux | no |
| `POST /v1/zh` | `{ "text": "…", "lang": "es", "ui": "zh" }` (`lang`, `ui` optional: see **Chat language**) | `{ "zh": "…" }` | aux | no |
| `POST /v1/steps` | `{ "npc": "…", "nm": "…", "lang": "es", "u": ["…"], "q": "…", "g": 0, "ui": "en", "turns": [{ "who": "you"\|"npc", "text": "…", "typed": false }] }` (`npc`: an islander or course character id, or `"dyn"` with `nm` and optional `lang`; or `q`: a quest id, with optional `lang` for a quest in another course language) | `{ "done": [0, 2] }` | aux | yes |
| `POST /v1/place` | `{ "id": "<placement item id>", "lang": "en", "heard": "…" }` | `{ "score": 0\|1\|2 }` | aux | yes |

Every `200` also has `"quota": { "meter": "…", "left": n }`. Field meanings and limits are the relay's
(`server/relay.js`): texts are cleaned and cut (`target`/`heard` 200, `zh` 400, `place.heard` 500, turns 30 × 300).
`/v1/place` looks the question and rubric up by `id`; unknown id → `400 bad_request` (`field: "id"`).
`/v1/steps` with no spoken (non-typed) learner turn answers `{ "done": [] }` without calling the AI and without counting (as the relay).

### Practice sentences — `POST /v1/gen`

"Made for you": new practice sentences written for the learner's level around the words they need to practise now. The app sends
**data only**; the prompt is built on the server from the cleaned data (`talk-core.js`, `genIn` / `genBody`), so the app cannot
write its own prompt. The model's answer is checked item by item (`parseGen`): a sentence that is not in the course language,
too long for the band, whose meaning is not in the `ui` language or that contains an unsuitable word is dropped.

Request fields (everything is cleaned and cut; unknown fields are ignored):

| Field | Meaning | Limits |
| --- | --- | --- |
| `lang` | the language being learned; absent, `""` or `"en"` = English | must be one of `me.genLangs` |
| `ui` | the language the meanings are written in: `"zh"` or `"en"` (other values → `"zh"`). When it is the same as `lang` the meanings are `""` | |
| `band` | difficulty band `0`–`4` (0 absolute beginner … 4 about CEFR B1) | otherwise `0` |
| `n` | how many practice sentences to write | `3`–`8`, otherwise `6` |
| `dlg` | how many question-and-reply pairs to write besides | `0`–`3`, otherwise `0` |
| `focus` | **required**: the words to practise, each a string or `{ "t": word, "m": meaning, "why": "weak"\|"new"\|"ok" }` | up to 8 (more are ignored), each word ≤ 40 characters after cleaning, duplicates dropped; at least one must survive |
| `known` | other words the learner has learned | up to 50 |
| `avoid` | sentences from the last round, not to be repeated | up to 10, each ≤ 120 characters |

Response `200`: `s` = practice sentences `{ t, m, f }` (`t` the sentence in the course language, `m` its meaning in `ui`, `f` the
index into the cleaned `focus` list of the word it uses, `-1` when it cannot be told); `d` = question-and-reply pairs
`{ q, qm, a, am, x, xm, f }` (`x` = two or three other replies that do not answer the question, `xm` their meanings); `d` is
`[]` when `dlg` is `0` or no pair passed the check. Plus `quota`. Generated sentences may still contain mistakes: the app uses
them for this round only (they do not go into the daily review).

- Costs one `aux`. Closed in the same places as chat for some ages (§8, feature `gen`).
- `lang` not in `me.genLangs` → `400 bad_request` with `field: "lang"`, `reason: "unsupported_lang"`, `supported: [genLangs…]`
  (same shape as `/v1/tip`).
- No usable word in `focus` → `400 bad_request`, `field: "focus"`.
- Both are checked before counting: not counted, the provider is not contacted.
- The provider fails, or none of the model's sentences passes the check (`s` would be empty) → `503 provider`, **not counted**
  (the unit is refunded). Generation takes 4–10 s with the real model; the provider call is allowed up to 25 s, so give the request
  at least 30 s on the client.

### Speech language (`lang`) — `/v1/asr`, `/v1/asr-rt`, `/v1/tts`

For courses in other languages. `lang` is one of the codes in `me.speechLangs` (§4): `"en"` English, `"es"` Spanish,
`"ja"` Japanese, `"zh"` Chinese (server config `SPEECH_LANGS` may switch some off; `"en"` is always on).

- **Absent (or `"en"`) = English, and the request sent to the provider is byte-for-byte the same as before this field existed.**
- `/v1/asr`: the recognition language (`asr_options.language`). `/v1/asr-rt`: query parameter `?lang=`, the realtime
  recognition language (`input_audio_transcription.language`).
- `/v1/tts`: the synthesis language (`language_type` `English` / `Spanish` / `Japanese` / `Chinese`) and a voice for that
  language from server config (English keeps `TTS_VOICE_F` / `TTS_VOICE_M`; others `TTS_VOICES`, by default native voices of
  that language: Spanish `Sonrisa` / `Bodega`, Japanese `Ono Anna` / `Ryan`, Chinese `Serena` / `Ryan`). For compatibility `/v1/tts`
  also accepts the language names `"English"`, `"Spanish"`, `"Japanese"`, `"Chinese"` (the old `"Chinese"` now uses the
  Chinese voice from `TTS_VOICES`).
- Anything else (another code, wrong case, a name on `/v1/asr`) → `400 bad_request` with `field: "lang"`,
  `reason: "unsupported_lang"`, `supported: ["en", …]`. Checked before counting: not counted, the provider is not contacted.
- Metering, rate limits, auth and consent rules are the same for every language (one call = one count on its meter).
- This section is about recognition and synthesis only (`me.speechLangs`). Voice chat in other languages has its own switch
  and rules (`me.talkLangs`, **Chat language** above: `/v1/talk`, `/v1/steps`, `/v1/zh`); quests and `/v1/tip` have theirs
  (`me.questLangs`, `me.tipLangs`, **Quests and pronunciation tips in other languages**). `/v1/place` keeps its own `lang`
  (which question bank), as before.

## 9. Reporting an AI message

### `POST /v1/report`

When the learner presses **Report** on an islander's message. The server keeps no transcripts, so the app sends
the exchange it has (the last few turns, at most 8):

```json
{ "who": "teen", "sf": "USA", "npc": "t0-anna", "quest": null, "reason": "rude", "note": "optional, ≤ 300 chars",
  "turns": [ { "who": "npc", "text": "…" }, { "who": "you", "text": "…" } ] }
```

`reason`: `rude` · `scary` · `wrong` · `personal` · `other`. Response `200`: `{ "ok": true, "id": "r_…" }`.
Kept for review for **90 days**, then deleted automatically. Errors: `403 closed` (`feature: "report"`: under 13 or no `who`), `400`, `429 rate` (20 per account per day).

### `GET /v1/admin/reports` (owner only)

`Authorization: Bearer <ADMIN_TOKEN>`. Query: `limit` (≤ 100, default 50), `before` (a `createdAt` for paging).
Response `200`: `{ "reports": [ { "id", "createdAt", "userId", "ageGroup", "npc", "quest", "reason", "note", "turns" } ], "next": "<before value or null>" }`.
Wrong or missing admin token → `401 auth`.

## 10. Health

`GET /v1/health` → `200 { "ok": true, "version": "…", "time": "…", "speechLangs": ["en", …], "talkLangs": ["en", …], "questLangs": ["en", …], "tipLangs": ["en", …], "genLangs": ["en", …], "ai": "gemini", "talkUse": true, "here": {…}, "us": {…} }`. No authentication. `ai` is the provider for adult accounts (see `GET /v1/me` for the one that applies to a signed-in account).
The language lists are the same as in `GET /v1/me` (§4); they are here so that an app that is not signed in can tell
"the server can do this language, the user only needs to sign in" from "the server cannot do this language".
`here`, `us` and sometimes `away`: what is open in the place this request comes from (§8 **Where, how old, what is open**). `Cache-Control: no-store`:
the answer differs from place to place. When the place cannot be told, a number per day is counted (`state`), nothing about the phone.

## 11. Limits and CORS

- Per IP and per account rate limits on sign-in and AI calls (`429 rate`). Defaults: e-mail codes 5 per address
  and 20 per IP per hour; sign-in attempts 60 per IP per hour; AI calls 60 per account and 240 per IP per minute;
  WebSocket opens 12 per account per minute.
- JSON bodies ≤ 64 KB (`/v1/asr` ≤ 1.5 MB). WebSocket messages ≤ 256 KB.
- Browser origins allowed by CORS: server config `ALLOWED_ORIGINS` (the app's web view origins:
  `echoisland://localhost`, `https://appassets.androidplatform.net`). Native code (no `Origin` header) is not affected.

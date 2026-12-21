-- 回声岛公开版服务器 · 第二版：AI 加时包（2026-12-21 老板定：卖 AI 聊天时间）
-- 加时包是消耗型内购：一次买、不过期。当天的聊天额度用完以后，接着从这里按秒扣；余额也没了才回 quota。
-- 退款（App Store 通知 REFUND）扣回来，余额不够扣就记成负数，下次买先抵。

-- 每人的加时包余额（秒，可以是负数 = 退款时欠下的）
CREATE TABLE talk_bank (
  user_id TEXT PRIMARY KEY,
  sec REAL NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
) WITHOUT ROWID;

-- 买过的加时包：一笔交易（transactionId）一行，同一笔只加一次。
-- state：credited 已经加进余额 / refunded 加过、又退款扣回了 / unclaimed 通知先到、还没认到账号（第一个交上来的账号认领）/
--        void 还没加进余额就退款了（谁交上来都不加）
-- 删号时 user_id、app_token 清空，这一行留着（同一笔交易换个账号再交也不会再加一次）
CREATE TABLE bank_tx (
  tx_id TEXT PRIMARY KEY,              -- transactionId
  user_id TEXT,
  product_id TEXT NOT NULL,
  sec REAL NOT NULL,                   -- 这一包给多少秒（买的时候按 APPLE_PACKS 算好记下，以后改配置不影响退款扣多少）
  state TEXT NOT NULL,
  env TEXT NOT NULL,                   -- 'Production' / 'Sandbox'
  app_token TEXT,                      -- 交易里的 appAccountToken
  bought_at INTEGER,                   -- purchaseDate
  refunded_at INTEGER,
  mark TEXT,                           -- 最后一次改这一行的那个请求的随机记号：余额只跟着「真改了这一行」的那个请求动（同时来两次也只加 / 扣一次）
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX bank_tx_user ON bank_tx(user_id);

-- 正在进行的聊天记下开聊时当天的额度（秒）：断掉的聊天结算时，超出当天额度的那一截从加时包里扣。
-- 老的行（这一版之前开的）没有额度，当成很大：不从加时包里扣
ALTER TABLE talk_live ADD COLUMN cap_sec REAL NOT NULL DEFAULT 1000000000;

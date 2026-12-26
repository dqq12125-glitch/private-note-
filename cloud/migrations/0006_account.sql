-- 保留旧列供旧程序读写，收据的撤回独立于游戏账号存续。
CREATE TABLE app_receipts (
  user_id TEXT NOT NULL,
  app_tx TEXT NOT NULL,
  PRIMARY KEY(user_id, app_tx)
) WITHOUT ROWID;
CREATE INDEX receipts_tx ON app_receipts(app_tx);
INSERT INTO app_receipts SELECT id, app_tx FROM users WHERE app_tx IS NOT NULL;
CREATE TABLE rescinded (app_tx TEXT PRIMARY KEY) WITHOUT ROWID;
INSERT OR IGNORE INTO rescinded SELECT app_tx FROM users WHERE paused_why = 'rescind' AND app_tx IS NOT NULL;

-- 哪次登录交过沙盒收据、哪段聊天用的沙盒余额，不能跟着账号走。
ALTER TABLE sessions ADD COLUMN app_env TEXT;
ALTER TABLE talk_live ADD COLUMN sandbox INTEGER NOT NULL DEFAULT 0;
ALTER TABLE talk_bank ADD COLUMN sandbox_sec REAL NOT NULL DEFAULT 0;
-- 旧账没有逐笔消费记录。纯沙盒整笔移走，混合账优先保留正式购买额度以内的余额。
UPDATE talk_bank SET sandbox_sec = CASE
  WHEN NOT EXISTS (SELECT 1 FROM bank_tx WHERE user_id = talk_bank.user_id AND env = 'Production') THEN sec
  ELSE MAX(0, sec - COALESCE((SELECT SUM(sec) FROM bank_tx WHERE user_id = talk_bank.user_id AND env = 'Production' AND state = 'credited'), 0))
  END WHERE user_id IN (SELECT user_id FROM bank_tx WHERE env = 'Sandbox');
UPDATE talk_bank SET sec = sec - sandbox_sec WHERE sandbox_sec <> 0;

-- 普通补交不代表宽限结束。单独记通知时间，退款按每一期的交易编号留底。
ALTER TABLE entitlements ADD COLUMN grace_at INTEGER;
CREATE TABLE sub_refunds (
  tx_id TEXT PRIMARY KEY,
  refunded_at INTEGER NOT NULL DEFAULT 0,
  reversed_at INTEGER NOT NULL DEFAULT 0
) WITHOUT ROWID;

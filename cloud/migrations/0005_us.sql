-- 回声岛公开版服务器 · 第五版：在美国上架要的（2026-12-25）
-- users 多四列，都可以是空的：
--   app_tx      苹果给「这个 Apple 账号装的这个 App」的编号（登录时手机带来、验过签名）。家长在苹果那里撤回许可时，靠它找到是哪个账号
--   paused_at   账号停住的时间；NULL = 没停
--   paused_why  为什么停：store_child（苹果说是孩子）/ rescind（家长撤回）/ old（上线前清掉的旧账号）/ gone（正在删）
--   delete_at   到这一刻由每天的定时任务删掉
-- counts：只有「哪一天、哪个国家或州、哪一类、几次」，没有账号、没有说了什么（求助卡出现几次、看不出在哪个州几次）
-- 先跑这个、再部署：老代码不认识这几列和这张表，照常用；反过来（先部署）登录、停号、求助卡计数都会报错
ALTER TABLE users ADD COLUMN app_tx TEXT;
ALTER TABLE users ADD COLUMN paused_at INTEGER;
ALTER TABLE users ADD COLUMN paused_why TEXT;
ALTER TABLE users ADD COLUMN delete_at INTEGER;
CREATE INDEX users_app_tx ON users (app_tx) WHERE app_tx IS NOT NULL;
CREATE INDEX users_delete ON users (delete_at) WHERE delete_at IS NOT NULL;
CREATE TABLE counts (
  day   TEXT NOT NULL,      -- 2027-01-31（UTC）
  place TEXT NOT NULL,      -- US-WA / US / AU …；XX = 不知道
  kind  TEXT NOT NULL,      -- suicide / selfharm / eating / violence / other（别的很难过的话）/ state（看不出哪个州）
  n     INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, place, kind)
) WITHOUT ROWID;

-- 回声岛公开版服务器 · 第三版：退款分得清先后（2026-12-22）
-- App 现在会自己补查退款交上来，和 App Store 的通知谁先谁后不一定。没有下面这几列，两种情况会弄错：
--   · 退的是以前的一期、现在这一期还在用：会把现在的会员收掉
--   · 退款后来又撤销了（REFUND_REVERSED），手机还拿着旧的退款来交：加时包的分钟会再扣一遍
-- 先跑这个、再部署：老代码不认识这几列也照常用；反过来（先部署）买东西会报错

-- 现在存的是哪一期：那一期的 purchaseDate。老的行是 NULL（那时没记），比先后时改看到期时间
ALTER TABLE entitlements ADD COLUMN bought_at INTEGER;
-- 这一期的退款什么时候撤销的（通知的 signedDate）：不比它晚的退款不再算数
ALTER TABLE entitlements ADD COLUMN reversed_at INTEGER;
ALTER TABLE bank_tx ADD COLUMN reversed_at INTEGER;

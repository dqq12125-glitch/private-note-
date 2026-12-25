-- 回声岛公开版服务器 · 第四版：家长同意过的账号改大年龄，要告诉家长（2026-12-23）
-- 改大成功时给那位家长发一封信，里面有「改回来」的链接；这里存的是那个链接的 SHA-256（和 token_hash、revoke_hash 一样，不存链接本身）。
-- 单独一列：老的撤回链接（revoke_hash）照样有用，新信不会把它弄坏。没改过的是 NULL
-- 先跑这个、再部署：老代码不认识这一列也照常用；反过来（先部署）改大会报错、「改回来」的链接打不开
ALTER TABLE consents ADD COLUMN notice_hash TEXT;
CREATE UNIQUE INDEX consents_notice ON consents (notice_hash);

-- Enable the verified-user text assistant where no explicit flag exists.
INSERT OR IGNORE INTO feature_flags(key,enabled,mode,notes)
VALUES('user_chat',1,'active','Verified-user text chat; daily AI usage ceiling applies.');
INSERT INTO schema_migrations(version,name)
SELECT 18,'verified_user_text_chat_flag_seed'
WHERE NOT EXISTS (SELECT 1 FROM schema_migrations WHERE version=18);

-- テスト専用のDB。初回起動時だけ実行される
CREATE DATABASE app_test;
GRANT ALL PRIVILEGES ON app_test.* TO 'app'@'%';


CREATE TABLE IF NOT EXISTS users (
 userid BIGSERIAL PRIMARY KEY,
 username VARCHAR(32) NOT NULL,
 password VARCHAR(255) NOT NULL,
 email VARCHAR(254) NOT NULL,
 display_name VARCHAR(80) NOT NULL DEFAULT '',
 bio VARCHAR(500) NOT NULL DEFAULT '',
 role VARCHAR(8) NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
 status VARCHAR(8) NOT NULL DEFAULT 'active' CHECK (status IN ('active','blocked')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS users_username_unique ON users (LOWER(username));
CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique ON users (LOWER(email));
CREATE TABLE IF NOT EXISTS email_challenges (
 challenge_id CHAR(64) PRIMARY KEY,email VARCHAR(254) NOT NULL UNIQUE,
 otp_hash CHAR(64) NOT NULL,expires_at BIGINT NOT NULL,sent_at BIGINT NOT NULL,
 attempts INT NOT NULL DEFAULT 0,proof_hash CHAR(64) UNIQUE,proof_expires_at BIGINT
);
CREATE TABLE IF NOT EXISTS auth_sessions (
 token_hash CHAR(64) PRIMARY KEY,user_id BIGINT NOT NULL,expires_at BIGINT NOT NULL,elevated BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE INDEX IF NOT EXISTS auth_session_user ON auth_sessions(user_id);
CREATE INDEX IF NOT EXISTS auth_session_expiry ON auth_sessions(expires_at);
CREATE TABLE IF NOT EXISTS site_settings (id INT PRIMARY KEY,revision INT NOT NULL DEFAULT 0,settings TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS admin_audit (
 id BIGSERIAL PRIMARY KEY,actor_id BIGINT,action VARCHAR(80) NOT NULL,target_id BIGINT,created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS saved_codes (
 id CHAR(32) PRIMARY KEY,user_id BIGINT NOT NULL,title VARCHAR(80) NOT NULL,kind VARCHAR(12) NOT NULL,
 dynamic BOOLEAN NOT NULL DEFAULT FALSE,enabled BOOLEAN NOT NULL DEFAULT TRUE,revision INT NOT NULL DEFAULT 0,
 payload TEXT NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS saved_codes_owner ON saved_codes(user_id,created_at);
CREATE TABLE IF NOT EXISTS security_counters (id CHAR(64) PRIMARY KEY,hits INT NOT NULL DEFAULT 0,expires_at BIGINT NOT NULL);
CREATE INDEX IF NOT EXISTS security_counter_expiry ON security_counters(expires_at);
CREATE TABLE IF NOT EXISTS admin_login_challenges (
 id CHAR(64) PRIMARY KEY,user_id BIGINT NOT NULL,password_hash VARCHAR(255) NOT NULL,digest CHAR(64) NOT NULL,
 attempts INT NOT NULL DEFAULT 0,expires_at BIGINT NOT NULL
);


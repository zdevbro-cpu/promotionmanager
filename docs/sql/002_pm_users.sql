-- promotionmanager 전용 사용자/역할 스키마

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS pm_role (
  role_code VARCHAR(30) PRIMARY KEY,
  role_name VARCHAR(50) NOT NULL,
  is_system_role BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pm_user (
  user_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  firebase_uid VARCHAR(128) UNIQUE,
  email VARCHAR(255) NOT NULL UNIQUE,
  display_name VARCHAR(120),
  phone_number VARCHAR(30),
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pm_user_role (
  user_id UUID NOT NULL REFERENCES pm_user(user_id) ON DELETE CASCADE,
  role_code VARCHAR(30) NOT NULL REFERENCES pm_role(role_code) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, role_code)
);

INSERT INTO pm_role (role_code, role_name, is_system_role)
VALUES
  ('ADMIN', '시스템관리자', TRUE),
  ('USER', '일반사용자', TRUE)
ON CONFLICT (role_code) DO UPDATE
SET role_name = EXCLUDED.role_name;


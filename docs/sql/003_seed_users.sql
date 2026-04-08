-- promotionmanager 초기 사용자 시드

INSERT INTO pm_user (email, display_name, status)
VALUES
  ('admin@las.com', '시스템관리자', 'ACTIVE'),
  ('user1@las.com', '일반사용자', 'ACTIVE')
ON CONFLICT (email) DO UPDATE
SET display_name = EXCLUDED.display_name,
    status = EXCLUDED.status,
    updated_at = now();

INSERT INTO pm_user_role (user_id, role_code)
SELECT u.user_id, 'ADMIN'
FROM pm_user u
WHERE u.email = 'admin@las.com'
ON CONFLICT DO NOTHING;

INSERT INTO pm_user_role (user_id, role_code)
SELECT u.user_id, 'USER'
FROM pm_user u
WHERE u.email = 'user1@las.com'
ON CONFLICT DO NOTHING;


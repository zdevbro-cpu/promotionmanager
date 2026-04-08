-- promotionmanager 프로모션 저장 구조

ALTER TABLE promotion
  ADD COLUMN IF NOT EXISTS promotion_category VARCHAR(120),
  ADD COLUMN IF NOT EXISTS source_policy_text TEXT,
  ADD COLUMN IF NOT EXISTS description TEXT,
  ADD COLUMN IF NOT EXISTS created_by_user_id UUID,
  ADD COLUMN IF NOT EXISTS target_org VARCHAR(120),
  ADD COLUMN IF NOT EXISTS target_product VARCHAR(120),
  ADD COLUMN IF NOT EXISTS admin_review_required BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS structured_rule_json JSONB,
  ADD COLUMN IF NOT EXISTS reward_rules_json JSONB,
  ADD COLUMN IF NOT EXISTS exclusions_json JSONB,
  ADD COLUMN IF NOT EXISTS timing_rule_json JSONB,
  ADD COLUMN IF NOT EXISTS overlap_policy_json JSONB,
  ADD COLUMN IF NOT EXISTS required_data_fields_json JSONB,
  ADD COLUMN IF NOT EXISTS ambiguities_json JSONB,
  ADD COLUMN IF NOT EXISTS review_checklist_json JSONB,
  ADD COLUMN IF NOT EXISTS data_model_impact_json JSONB,
  ADD COLUMN IF NOT EXISTS implementation_hints_json JSONB;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.table_constraints
    WHERE table_name = 'promotion'
      AND constraint_name = 'promotion_created_by_user_id_fkey'
  ) THEN
    ALTER TABLE promotion
      ADD CONSTRAINT promotion_created_by_user_id_fkey
      FOREIGN KEY (created_by_user_id) REFERENCES pm_user(user_id);
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS promotion_group (
  group_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  promotion_id UUID NOT NULL REFERENCES promotion(promotion_id) ON DELETE CASCADE,
  group_order INTEGER NOT NULL,
  logic_type VARCHAR(10) NOT NULL CHECK (logic_type IN ('AND', 'OR')),
  group_name VARCHAR(120),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS promotion_condition (
  condition_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  group_id UUID NOT NULL REFERENCES promotion_group(group_id) ON DELETE CASCADE,
  condition_order INTEGER NOT NULL,
  field_name VARCHAR(120) NOT NULL,
  operator_code VARCHAR(20) NOT NULL,
  value_text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_promotion_group_promotion_id ON promotion_group(promotion_id);
CREATE INDEX IF NOT EXISTS idx_promotion_condition_group_id ON promotion_condition(group_id);

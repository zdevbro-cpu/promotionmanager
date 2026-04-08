-- promotionmanager 초기 스키마 (MVP)

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS promotion (
  promotion_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(120) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
  priority INTEGER NOT NULL DEFAULT 100,
  overlap_policy VARCHAR(30) NOT NULL DEFAULT 'EXCLUSIVE_GROUP',
  exclusive_group VARCHAR(50),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS performance (
  performance_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  payment_type VARCHAR(10) NOT NULL CHECK (payment_type IN ('CARD', 'CASH')),
  amount NUMERIC(14,2) NOT NULL CHECK (amount >= 0),
  customer_name VARCHAR(120) NOT NULL,
  product_name VARCHAR(120),
  bank_name VARCHAR(80),
  depositor_name VARCHAR(80),
  created_by VARCHAR(128) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS performance_attachment (
  attachment_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  performance_id UUID NOT NULL REFERENCES performance(performance_id) ON DELETE CASCADE,
  file_path TEXT NOT NULL,
  mime_type VARCHAR(80),
  memo TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS incentive_candidate (
  candidate_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  performance_id UUID NOT NULL REFERENCES performance(performance_id) ON DELETE CASCADE,
  promotion_id UUID NOT NULL REFERENCES promotion(promotion_id) ON DELETE CASCADE,
  calculated_amount NUMERIC(14,2) NOT NULL,
  match_yn BOOLEAN NOT NULL,
  exclude_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS incentive_final (
  final_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  performance_id UUID NOT NULL REFERENCES performance(performance_id) ON DELETE CASCADE,
  promotion_id UUID NOT NULL REFERENCES promotion(promotion_id) ON DELETE CASCADE,
  final_amount NUMERIC(14,2) NOT NULL,
  applied_yn BOOLEAN NOT NULL,
  applied_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_performance_created_by ON performance(created_by);
CREATE INDEX IF NOT EXISTS idx_performance_created_at ON performance(created_at);

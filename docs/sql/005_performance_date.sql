-- existing performance table에 실적일자 컬럼 추가

ALTER TABLE performance
  ADD COLUMN IF NOT EXISTS performance_date DATE NOT NULL DEFAULT CURRENT_DATE;

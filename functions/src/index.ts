import * as admin from "firebase-admin";
import { onRequest } from "firebase-functions/v2/https";
import express, { Request, Response } from "express";
import cors from "cors";
import { Pool, PoolClient } from "pg";

admin.initializeApp();

const app = express();
app.use(cors({ origin: true }));
app.use(express.json({ limit: "10mb" }));

const pool = new Pool({
  host: process.env.CLOUD_SQL_HOST,
  port: Number(process.env.CLOUD_SQL_PORT ?? "5432"),
  database: process.env.CLOUD_SQL_DATABASE,
  user: process.env.CLOUD_SQL_USER,
  password: process.env.CLOUD_SQL_PASSWORD,
  max: 10,
});

type AppUserRecord = {
  user_id: string;
  firebase_uid: string | null;
  email: string;
  display_name: string | null;
  status: string;
  roles: string[];
};

type PromotionConditionInput = {
  field: string;
  operator: string;
  value: string;
};

type PromotionConditionGroupInput = {
  logic: "AND" | "OR";
  groupName?: string;
  conditions: PromotionConditionInput[];
};

type PromotionRewardRuleInput = {
  ruleName: string;
  conditionRef: number[];
  rewardType: "FIXED_AMOUNT" | "RATE" | "TIERED_AMOUNT";
  calculationBase: string;
  amount: number | null;
  rate: number | null;
  currency: "KRW";
  description: string;
};

type PromotionExclusionInput = {
  field: string;
  operator: string;
  value: string;
  description: string;
};

type PromotionTimingRuleInput = {
  qualificationEvent: string;
  effectiveDateBasis: string;
  settlementTiming: string;
};

type PromotionOverlapPolicyInput = {
  policyType: "ALLOW_ALL" | "EXCLUSIVE" | "HIGHEST_ONLY" | "PRIORITY_FIRST" | "ALLOW_BASE_PLUS_BONUS" | "CONDITIONAL_COMBINATION";
  exclusiveGroup: string;
  priority: number | null;
  combinableWith: string[];
  resolutionStrategy: string;
};

type PromotionAmbiguityInput = {
  level: "MUST_DECIDE" | "SHOULD_CONFIRM" | "OPTIONAL_ASSUMPTION";
  sourceText: string;
  issue: string;
  recommendation: string;
};

type PromotionReviewChecklistItemInput = {
  category: string;
  item: string;
};

type PromotionDataModelImpactInput = {
  fieldName: string;
  labelKo: string;
  dataType: string;
  nullable: boolean;
  description: string;
  exampleValue: string;
};

type PerformanceListItem = {
  performance_id: string;
  performance_date: string;
  payment_type: "CARD" | "CASH";
  amount: string;
  customer_name: string;
  product_name: string | null;
  bank_name: string | null;
  depositor_name: string | null;
  created_at: string;
};

async function requireAuth(req: Request, res: Response) {
  const header = req.headers.authorization;
  const token = header?.startsWith("Bearer ") ? header.slice(7) : null;

  if (!token) {
    res.status(401).json({ message: "인증 토큰이 필요합니다." });
    return null;
  }

  try {
    return await admin.auth().verifyIdToken(token);
  } catch {
    res.status(401).json({ message: "유효하지 않은 인증 토큰입니다." });
    return null;
  }
}

async function upsertAppUser(decoded: { uid: string; email?: string; name?: string | null }) {
  if (!decoded.email) {
    throw new Error("Firebase 계정에 email이 없습니다.");
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const userResult = await client.query<{
      user_id: string;
      firebase_uid: string | null;
      email: string;
      display_name: string | null;
      status: string;
    }>(
      `
        INSERT INTO pm_user (firebase_uid, email, display_name, status)
        VALUES ($1, $2, $3, 'ACTIVE')
        ON CONFLICT (email)
        DO UPDATE SET
          firebase_uid = EXCLUDED.firebase_uid,
          display_name = COALESCE(EXCLUDED.display_name, pm_user.display_name),
          updated_at = now()
        RETURNING user_id, firebase_uid, email, display_name, status;
      `,
      [decoded.uid, decoded.email, decoded.name ?? decoded.email]
    );

    const roleCode = decoded.email === "admin@las.com" ? "ADMIN" : "USER";
    await client.query(
      `
        INSERT INTO pm_user_role (user_id, role_code)
        SELECT user_id, $2
        FROM pm_user
        WHERE email = $1
        ON CONFLICT DO NOTHING;
      `,
      [decoded.email, roleCode]
    );

    await client.query("COMMIT");

    return userResult.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function getAppUserByFirebaseUid(firebaseUid: string): Promise<AppUserRecord | null> {
  const result = await pool.query<AppUserRecord>(
    `
      SELECT
        u.user_id,
        u.firebase_uid,
        u.email,
        u.display_name,
        u.status,
        COALESCE(
          array_agg(ur.role_code) FILTER (WHERE ur.role_code IS NOT NULL),
          ARRAY[]::varchar[]
        ) AS roles
      FROM pm_user u
      LEFT JOIN pm_user_role ur ON ur.user_id = u.user_id
      WHERE u.firebase_uid = $1
      GROUP BY u.user_id, u.firebase_uid, u.email, u.display_name, u.status;
    `,
    [firebaseUid]
  );

  return result.rows[0] ?? null;
}

app.get("/api/health", (_req: Request, res: Response) => {
  res.json({ ok: true, service: "promotionmanager-functions" });
});

app.get("/api/me", async (req: Request, res: Response) => {
  const decoded = await requireAuth(req, res);
  if (!decoded) {
    return;
  }

  const appUser = await upsertAppUser({
    uid: decoded.uid,
    email: decoded.email ?? undefined,
    name: decoded.name ?? null,
  });
  const fullUser = await getAppUserByFirebaseUid(decoded.uid);

  res.json({
    user: fullUser ?? appUser,
  });
});

app.post("/api/admin/users", async (req: Request, res: Response) => {
  const decoded = await requireAuth(req, res);
  if (!decoded) {
    return;
  }

  const currentUser = await upsertAppUser({
    uid: decoded.uid,
    email: decoded.email ?? undefined,
    name: decoded.name ?? null,
  });

  const roles = await pool.query<{ role_code: string }>(
    `
      SELECT ur.role_code
      FROM pm_user_role ur
      WHERE ur.user_id = $1;
    `,
    [currentUser.user_id]
  );

  if (!roles.rows.some((row) => row.role_code === "ADMIN")) {
    res.status(403).json({ message: "관리자 권한이 필요합니다." });
    return;
  }

  const { email, displayName, roleCode = "USER" } = req.body as {
    email?: string;
    displayName?: string;
    roleCode?: string;
  };

  if (!email) {
    res.status(400).json({ message: "email은 필수입니다." });
    return;
  }

  const result = await pool.query<{
    user_id: string;
    firebase_uid: string | null;
    email: string;
    display_name: string | null;
    status: string;
  }>(
    `
      INSERT INTO pm_user (email, display_name, status)
      VALUES ($1, $2, 'ACTIVE')
      ON CONFLICT (email)
      DO UPDATE SET
        display_name = COALESCE(EXCLUDED.display_name, pm_user.display_name),
        updated_at = now()
      RETURNING user_id, firebase_uid, email, display_name, status;
    `,
    [email, displayName ?? null]
  );

  await pool.query(
    `
      INSERT INTO pm_user_role (user_id, role_code)
      VALUES ($1, $2)
      ON CONFLICT DO NOTHING;
    `,
    [result.rows[0].user_id, roleCode]
  );

  res.status(201).json({ user: result.rows[0] });
});

app.post("/api/ocr/receipt", async (req: Request, res: Response) => {
  try {
    const { imageUrl, paymentType } = req.body as {
      imageUrl?: string;
      paymentType?: "CARD" | "CASH";
    };

    if (!imageUrl || !paymentType) {
      res.status(400).json({ message: "imageUrl, paymentType는 필수입니다." });
      return;
    }

    const geminiApiKey = process.env.GEMINI_API_KEY;
    const geminiModel = process.env.GEMINI_MODEL ?? "gemini-2.0-flash";

    if (!geminiApiKey) {
      res.status(500).json({ message: "GEMINI_API_KEY가 설정되지 않았습니다." });
      return;
    }

    const prompt =
      paymentType === "CARD"
        ? "카드 영수증 이미지 URL을 보고 merchantName, paidAmount, approvedAt, approvalNumber, rawText를 JSON으로만 반환"
        : "현금 입금 증빙 이미지 URL을 보고 bankName, depositorName, paidAmount, approvedAt, rawText를 JSON으로만 반환";

    const geminiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${geminiApiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                { text: `${prompt}\nimageUrl: ${imageUrl}` },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.1,
          },
        }),
      }
    );

    if (!geminiResponse.ok) {
      const failBody = await geminiResponse.text();
      res.status(502).json({ message: "Gemini 호출 실패", detail: failBody });
      return;
    }

    const data = (await geminiResponse.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const text = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";

    let parsed: Record<string, unknown> = {};
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { rawText: text };
    }

    res.json(parsed);
  } catch (error) {
    res.status(500).json({ message: "영수증 추출 처리 중 오류", error: String(error) });
  }
});

app.post("/api/performance", async (req: Request, res: Response) => {
  let client: PoolClient | null = null;
  try {
    const decoded = await requireAuth(req, res);
    if (!decoded) {
      return;
    }

    const appUser = await upsertAppUser({
      uid: decoded.uid,
      email: decoded.email ?? undefined,
      name: decoded.name ?? null,
    });
    client = await pool.connect();

    const {
      performanceDate,
      paymentType,
      amount,
      customerName,
      productName,
      bankName,
      depositorName,
    } = req.body as {
      paymentType: "CARD" | "CASH";
      performanceDate?: string;
      amount: number;
      customerName: string;
      productName: string;
      bankName?: string | null;
      depositorName?: string | null;
    };

    if (!paymentType || !amount || !customerName) {
      res.status(400).json({ message: "필수 입력값이 누락되었습니다." });
      return;
    }

    const query = `
      INSERT INTO performance (
        performance_date, payment_type, amount, customer_name, product_name, bank_name, depositor_name, created_by_user_id
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING performance_id;
    `;

    const result = await client.query(query, [
      performanceDate ?? new Date().toISOString().slice(0, 10),
      paymentType,
      amount,
      customerName,
      productName,
      bankName ?? null,
      depositorName ?? null,
      appUser.user_id,
    ]);

    res.status(201).json({ performanceId: result.rows[0].performance_id });
  } catch (error) {
    res.status(500).json({ message: "실적 저장 오류", error: String(error) });
  } finally {
    client?.release();
  }
});

app.get("/api/performance", async (req: Request, res: Response) => {
  const decoded = await requireAuth(req, res);
  if (!decoded) {
    return;
  }

  const appUser = await upsertAppUser({
    uid: decoded.uid,
    email: decoded.email ?? undefined,
    name: decoded.name ?? null,
  });

  const limit = Math.min(Number(req.query.limit ?? "20"), 100);
  const result = await pool.query<PerformanceListItem>(
    `
      SELECT
        performance_id,
        performance_date::text,
        payment_type,
        amount::text,
        customer_name,
        product_name,
        bank_name,
        depositor_name,
        created_at
      FROM performance
      WHERE created_by_user_id = $1
      ORDER BY created_at DESC
      LIMIT $2;
    `,
    [appUser.user_id, limit]
  );

  res.json({ performances: result.rows });
});

app.post("/api/promotions", async (req: Request, res: Response) => {
  let client: PoolClient | null = null;
  try {
    const decoded = await requireAuth(req, res);
    if (!decoded) {
      return;
    }

    const appUser = await upsertAppUser({
      uid: decoded.uid,
      email: decoded.email ?? undefined,
      name: decoded.name ?? null,
    });

    const body = req.body as {
      name?: string;
      promotionCategory?: string;
      sourcePolicyText?: string;
      description?: string;
      startDate?: string;
      endDate?: string;
      targetOrg?: string;
      targetProduct?: string;
      targets?: Array<Record<string, unknown>>;
      groups?: PromotionConditionGroupInput[];
      exclusions?: PromotionExclusionInput[];
      rewardRules?: PromotionRewardRuleInput[];
      timingRule?: PromotionTimingRuleInput;
      overlapPolicy?: PromotionOverlapPolicyInput;
      requiredDataFields?: string[];
      ambiguities?: PromotionAmbiguityInput[];
      reviewChecklist?: PromotionReviewChecklistItemInput[];
      dataModelImpact?: PromotionDataModelImpactInput[];
      implementationHints?: string[];
      adminReviewRequired?: boolean;
    };

    if (!body.name || !body.startDate || !body.endDate || !Array.isArray(body.groups) || body.groups.length === 0) {
      res.status(400).json({ message: "프로모션 기본정보와 조건 그룹은 필수입니다." });
      return;
    }

    const overlapPolicy = body.overlapPolicy ?? {
      policyType: "EXCLUSIVE" as const,
      exclusiveGroup: "",
      priority: 100,
      combinableWith: [],
      resolutionStrategy: "",
    };

    client = await pool.connect();
    await client.query("BEGIN");

    const structuredRuleJson = JSON.stringify({
      promotion_name: body.name,
      promotion_category: body.promotionCategory ?? "",
      description: body.description ?? "",
      version: "1.0.0",
      status: "draft",
      targets: body.targets ?? [],
      conditions: body.groups.flatMap((group, groupIndex) =>
        group.conditions.map((condition, conditionIndex) => ({
          field: condition.field,
          operator: condition.operator,
          value: condition.value,
          logical_group: group.logic,
          description: `${group.groupName ?? `그룹 ${groupIndex + 1}`} - 조건 ${conditionIndex + 1}`,
          group_index: groupIndex + 1,
        }))
      ),
      exclusions: body.exclusions ?? [],
      reward_rules: body.rewardRules ?? [],
      timing_rule: body.timingRule ?? null,
      overlap_policy: overlapPolicy,
      required_data_fields: body.requiredDataFields ?? [],
      admin_review_required: body.adminReviewRequired ?? true,
      ambiguities: body.ambiguities ?? [],
      review_checklist: body.reviewChecklist ?? [],
      data_model_impact: body.dataModelImpact ?? [],
      implementation_hints: body.implementationHints ?? [],
      audit_fields: ["created_by", "created_at", "reviewed_by", "reviewed_at", "approved_by", "approved_at", "version"],
    });

    const promotionResult = await client.query<{ promotion_id: string }>(
      `
        INSERT INTO promotion (
          name, promotion_category, source_policy_text, description, start_date, end_date, status, priority, overlap_policy, exclusive_group, created_by_user_id, target_org, target_product, admin_review_required, structured_rule_json, reward_rules_json, exclusions_json, timing_rule_json, overlap_policy_json, required_data_fields_json, ambiguities_json, review_checklist_json, data_model_impact_json, implementation_hints_json
        ) VALUES ($1, $2, $3, $4, $5, $6, 'ACTIVE', $7, $8, $9, $10, $11, $12, $13, $14::jsonb, $15::jsonb, $16::jsonb, $17::jsonb, $18::jsonb, $19::jsonb, $20::jsonb, $21::jsonb, $22::jsonb, $23::jsonb)
        RETURNING promotion_id;
      `,
      [
        body.name,
        body.promotionCategory ?? null,
        body.sourcePolicyText ?? null,
        body.description ?? null,
        body.startDate,
        body.endDate,
        overlapPolicy.priority ?? 100,
        overlapPolicy.policyType,
        overlapPolicy.exclusiveGroup ?? null,
        appUser.user_id,
        body.targetOrg ?? null,
        body.targetProduct ?? null,
        body.adminReviewRequired ?? true,
        structuredRuleJson,
        JSON.stringify(body.rewardRules ?? []),
        JSON.stringify(body.exclusions ?? []),
        JSON.stringify(body.timingRule ?? null),
        JSON.stringify(overlapPolicy),
        JSON.stringify(body.requiredDataFields ?? []),
        JSON.stringify(body.ambiguities ?? []),
        JSON.stringify(body.reviewChecklist ?? []),
        JSON.stringify(body.dataModelImpact ?? []),
        JSON.stringify(body.implementationHints ?? []),
      ]
    );

    const promotionId = promotionResult.rows[0].promotion_id;

    for (let groupIndex = 0; groupIndex < body.groups.length; groupIndex += 1) {
      const group = body.groups[groupIndex];
      const groupResult = await client.query<{ group_id: string }>(
        `
          INSERT INTO promotion_group (
            promotion_id, group_order, logic_type, group_name
          ) VALUES ($1, $2, $3, $4)
          RETURNING group_id;
        `,
        [promotionId, groupIndex + 1, group.logic, group.groupName ?? null]
      );

      const groupId = groupResult.rows[0].group_id;

      for (let conditionIndex = 0; conditionIndex < group.conditions.length; conditionIndex += 1) {
        const condition = group.conditions[conditionIndex];
        await client.query(
          `
            INSERT INTO promotion_condition (
              group_id, condition_order, field_name, operator_code, value_text
            ) VALUES ($1, $2, $3, $4, $5);
          `,
          [
            groupId,
            conditionIndex + 1,
            condition.field,
            condition.operator,
            condition.value,
          ]
        );
      }
    }

    await client.query("COMMIT");

    res.status(201).json({ promotionId });
  } catch (error) {
    if (client) {
      await client.query("ROLLBACK");
    }
    res.status(500).json({ message: "프로모션 저장 오류", error: String(error) });
  } finally {
    client?.release();
  }
});

app.get("/api/promotions", async (_req: Request, res: Response) => {
  const result = await pool.query(
    `
      SELECT
        p.promotion_id,
        p.name,
        p.promotion_category,
        p.start_date,
        p.end_date,
        p.status,
        p.priority,
        p.overlap_policy,
        p.exclusive_group,
        p.admin_review_required,
        p.structured_rule_json,
        p.created_at,
        COALESCE(
          json_agg(
            json_build_object(
              'group_id', g.group_id,
              'group_order', g.group_order,
              'logic_type', g.logic_type,
              'group_name', g.group_name,
              'conditions', (
                SELECT COALESCE(
                  json_agg(
                    json_build_object(
                      'condition_id', c.condition_id,
                      'condition_order', c.condition_order,
                      'field_name', c.field_name,
                      'operator_code', c.operator_code,
                      'value_text', c.value_text
                    )
                    ORDER BY c.condition_order
                  ),
                  '[]'::json
                )
                FROM promotion_condition c
                WHERE c.group_id = g.group_id
              )
            )
            ORDER BY g.group_order
          ) FILTER (WHERE g.group_id IS NOT NULL),
          '[]'::json
        ) AS groups
      FROM promotion p
      LEFT JOIN promotion_group g ON g.promotion_id = p.promotion_id
      GROUP BY p.promotion_id;
    `
  );

  res.json({ promotions: result.rows });
});

export const api = onRequest(
  {
    region: "us-central1",
  },
  app
);

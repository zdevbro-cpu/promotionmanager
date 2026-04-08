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
      paymentType,
      amount,
      customerName,
      productName,
      bankName,
      depositorName,
    } = req.body as {
      paymentType: "CARD" | "CASH";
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
        payment_type, amount, customer_name, product_name, bank_name, depositor_name, created_by_user_id
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING performance_id;
    `;

    const result = await client.query(query, [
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

export const api = onRequest(
  {
    region: "asia-northeast3",
  },
  app
);

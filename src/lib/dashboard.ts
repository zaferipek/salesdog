import { query } from "@/db";
import {
  FALLBACK_DEFAULT_LAYOUT,
  sanitizeLayout,
  type DashboardData,
  type DashboardLayout,
  type DashboardMode,
} from "@/lib/dashboard-widgets";

export * from "@/lib/dashboard-widgets";

const DEFAULT_LAYOUT_KEY = "dashboard_default_layout";

export async function getDefaultLayout(): Promise<DashboardLayout> {
  const res = await query<{ value: unknown }>(
    `SELECT value FROM app_settings WHERE key = $1`,
    [DEFAULT_LAYOUT_KEY]
  );
  return sanitizeLayout(parseJson(res.rows[0]?.value)) ?? FALLBACK_DEFAULT_LAYOUT;
}

export async function saveDefaultLayout(layout: DashboardLayout, userId: number) {
  await query(
    `INSERT INTO app_settings (key, value, updated_by, updated_at)
     VALUES ($1, $2::jsonb, $3, NOW())
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = NOW()`,
    [DEFAULT_LAYOUT_KEY, JSON.stringify(layout), userId]
  );
}

export async function getUserPrefs(
  userId: number
): Promise<{ mode: DashboardMode; customLayout: DashboardLayout | null }> {
  const res = await query<{ mode: string; custom_layout: unknown }>(
    `SELECT mode, custom_layout FROM user_dashboard_prefs WHERE user_id = $1`,
    [userId]
  );
  const row = res.rows[0];
  return {
    mode: row?.mode === "custom" ? "custom" : "default",
    customLayout: sanitizeLayout(parseJson(row?.custom_layout)),
  };
}

export async function saveUserPrefs(
  userId: number,
  update: { mode?: DashboardMode; customLayout?: DashboardLayout }
) {
  await query(
    `INSERT INTO user_dashboard_prefs (user_id, mode, custom_layout, updated_at)
     VALUES ($1, COALESCE($2::text, 'default'), $3::jsonb, NOW())
     ON CONFLICT (user_id) DO UPDATE SET
       mode = COALESCE($2::text, user_dashboard_prefs.mode),
       custom_layout = COALESCE($3::jsonb, user_dashboard_prefs.custom_layout),
       updated_at = NOW()`,
    [
      userId,
      update.mode ?? null,
      update.customLayout ? JSON.stringify(update.customLayout) : null,
    ]
  );
}

function parseJson(value: unknown): unknown {
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return null;
    }
  }
  return value;
}

export async function getDashboardData(
  user: { id: number; fullName: string },
  scope: "mine" | "all"
): Promise<DashboardData> {
  const year = new Date().getFullYear();

  // Parametreler her iki kapsamda da sorguda geçmeli; PostgreSQL kullanılmayan parametrenin tipini çözemez.
  const ownerCond =
    scope === "all"
      ? "(TRUE OR c.owner_user_id = $1::int OR c.owner_name = $2::text)"
      : "(c.owner_user_id = $1::int OR LOWER(TRIM(COALESCE(c.owner_name, ''))) = LOWER($2::text))";
  const baseCond = `c.is_test_record = FALSE AND c.is_bucket_record = FALSE AND ${ownerCond}`;
  const ownerParams = [user.id, user.fullName];

  const [
    salesRes,
    probRes,
    customerCountRes,
    visitCountRes,
    taskCountRes,
    tasksRes,
    recentVisitsRes,
    monthlyRes,
    topRes,
    inactiveRes,
  ] = await Promise.all([
    query<{ status: string; total: string }>(
      `SELECT o.status, COALESCE(SUM(o.quantity_kg), 0)::text AS total
       FROM order_entries o JOIN customers c ON c.id = o.customer_id
       WHERE o.year = $3::int AND ${baseCond}
       GROUP BY o.status`,
      [...ownerParams, year]
    ),
    query<{ total: string }>(
      `SELECT COALESCE(SUM(p.quantity_kg), 0)::text AS total
       FROM probability_entries p JOIN customers c ON c.id = p.customer_id
       WHERE p.year = $3::int AND ${baseCond}`,
      [...ownerParams, year]
    ),
    query<{ customer_type: string | null; count: string }>(
      `SELECT c.customer_type, COUNT(*)::text AS count
       FROM customers c WHERE ${baseCond}
       GROUP BY c.customer_type`,
      ownerParams
    ),
    query<{ count: string }>(
      `SELECT COUNT(*)::text AS count
       FROM visit_reports v JOIN customers c ON c.id = v.customer_id
       WHERE v.visit_date >= CURRENT_DATE - INTERVAL '30 days' AND ${baseCond}`,
      ownerParams
    ),
    query<{ open: string; overdue: string }>(
      `SELECT COUNT(*) FILTER (WHERE status = 'acik')::text AS open,
              COUNT(*) FILTER (WHERE status = 'acik' AND due_date < CURRENT_DATE)::text AS overdue
       FROM tasks WHERE assigned_user_id = $1`,
      [user.id]
    ),
    query<DashboardData["tasks"][number]>(
      `SELECT t.id, t.title, t.due_date::text AS due_date, t.priority, t.customer_id,
              c.name AS customer_name,
              (t.due_date IS NOT NULL AND t.due_date < CURRENT_DATE) AS is_overdue
       FROM tasks t LEFT JOIN customers c ON c.id = t.customer_id
       WHERE t.assigned_user_id = $1 AND t.status = 'acik'
       ORDER BY t.due_date ASC NULLS LAST, t.id DESC
       LIMIT 10`,
      [user.id]
    ),
    query<DashboardData["recentVisits"][number]>(
      `SELECT v.id, v.customer_id, c.name AS customer_name, v.visit_date::text AS visit_date,
              v.author_name, v.notes
       FROM visit_reports v JOIN customers c ON c.id = v.customer_id
       WHERE ${baseCond}
       ORDER BY v.visit_date DESC, v.id DESC
       LIMIT 6`,
      ownerParams
    ),
    query<{ month: number; total: string }>(
      `SELECT o.month, COALESCE(SUM(o.quantity_kg), 0)::text AS total
       FROM order_entries o JOIN customers c ON c.id = o.customer_id
       WHERE o.year = $3::int AND o.status = 'satis' AND ${baseCond}
       GROUP BY o.month`,
      [...ownerParams, year]
    ),
    query<{ id: number; name: string; erp_id: string | null; total: string }>(
      `SELECT c.id, c.name, c.erp_id, SUM(o.quantity_kg)::text AS total
       FROM order_entries o JOIN customers c ON c.id = o.customer_id
       WHERE o.year = $3::int AND o.status = 'satis' AND ${baseCond}
       GROUP BY c.id, c.name, c.erp_id
       ORDER BY SUM(o.quantity_kg) DESC
       LIMIT 6`,
      [...ownerParams, year]
    ),
    query<DashboardData["inactiveCustomers"][number]>(
      `SELECT c.id, c.name, c.erp_id, c.country, c.last_activity_date::text AS last_activity_date
       FROM customers c
       WHERE c.customer_type = 'Müşteri'
         AND (c.last_activity_date IS NULL OR c.last_activity_date < CURRENT_DATE - INTERVAL '90 days')
         AND ${baseCond}
       ORDER BY c.last_activity_date ASC NULLS FIRST
       LIMIT 8`,
      ownerParams
    ),
  ]);

  const salesByStatus = new Map(salesRes.rows.map((r) => [r.status, Number(r.total)]));
  const typeCounts = new Map(
    customerCountRes.rows.map((r) => [r.customer_type, Number(r.count)])
  );
  const monthlySales = Array.from({ length: 12 }, () => 0);
  for (const r of monthlyRes.rows) {
    if (r.month >= 1 && r.month <= 12) monthlySales[r.month - 1] = Number(r.total);
  }

  return {
    year,
    scope,
    kpi: {
      totalSalesKg: salesByStatus.get("satis") ?? 0,
      openOrdersKg: salesByStatus.get("acik_siparis") ?? 0,
      probabilityKg: Number(probRes.rows[0]?.total ?? 0),
      activeCustomers: typeCounts.get("Müşteri") ?? 0,
      prospectCustomers: typeCounts.get("Soft Müşteri") ?? 0,
      visitsLast30Days: Number(visitCountRes.rows[0]?.count ?? 0),
      openTasks: Number(taskCountRes.rows[0]?.open ?? 0),
      overdueTasks: Number(taskCountRes.rows[0]?.overdue ?? 0),
    },
    tasks: tasksRes.rows,
    recentVisits: recentVisitsRes.rows,
    monthlySales,
    topCustomers: topRes.rows.map((r) => ({ ...r, total: Number(r.total) })),
    inactiveCustomers: inactiveRes.rows,
  };
}

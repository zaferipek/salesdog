export type WidgetId =
  | "kpi_summary"
  | "my_tasks"
  | "recent_visits"
  | "monthly_sales"
  | "top_customers"
  | "inactive_customers"
  | "quick_actions";

export type WidgetSize = "full" | "half";

export interface LayoutItem {
  id: WidgetId;
  size: WidgetSize;
}

export interface DashboardLayout {
  widgets: LayoutItem[];
}

export type DashboardMode = "default" | "custom";

export const WIDGET_DEFINITIONS: Record<
  WidgetId,
  { title: string; description: string; defaultSize: WidgetSize }
> = {
  kpi_summary: {
    title: "Temel Metrikler",
    description: "Yıllık satış, açık sipariş, ihtimal, müşteri ve görev sayıları",
    defaultSize: "full",
  },
  my_tasks: {
    title: "Görevlerim",
    description: "Gecikmiş, bugünkü ve yaklaşan açık görevler",
    defaultSize: "half",
  },
  recent_visits: {
    title: "Son Ziyaretler",
    description: "Müşterilerinize yapılan son ziyaret raporları",
    defaultSize: "half",
  },
  monthly_sales: {
    title: "Aylık Satış",
    description: "Bu yılın aylara göre gerçekleşen satış miktarı (kg)",
    defaultSize: "full",
  },
  top_customers: {
    title: "En Çok Satış Yapılan Müşteriler",
    description: "Bu yıl en yüksek satış miktarına sahip müşteriler",
    defaultSize: "half",
  },
  inactive_customers: {
    title: "Uzun Süredir Temas Olmayan Müşteriler",
    description: "90 günden uzun süredir aktivitesi olmayan müşteriler",
    defaultSize: "half",
  },
  quick_actions: {
    title: "Hızlı İşlemler",
    description: "Sık kullanılan ekranlara kısayollar",
    defaultSize: "half",
  },
};

export const WIDGET_IDS = Object.keys(WIDGET_DEFINITIONS) as WidgetId[];

export const FALLBACK_DEFAULT_LAYOUT: DashboardLayout = {
  widgets: [
    { id: "kpi_summary", size: "full" },
    { id: "my_tasks", size: "half" },
    { id: "recent_visits", size: "half" },
    { id: "monthly_sales", size: "full" },
    { id: "top_customers", size: "half" },
    { id: "inactive_customers", size: "half" },
  ],
};

export function sanitizeLayout(input: unknown): DashboardLayout | null {
  if (!input || typeof input !== "object") return null;
  const raw = (input as { widgets?: unknown }).widgets;
  if (!Array.isArray(raw)) return null;

  const seen = new Set<WidgetId>();
  const widgets: LayoutItem[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const id = (item as { id?: unknown }).id;
    const size = (item as { size?: unknown }).size;
    if (typeof id !== "string" || !WIDGET_IDS.includes(id as WidgetId)) continue;
    if (seen.has(id as WidgetId)) continue;
    seen.add(id as WidgetId);
    widgets.push({
      id: id as WidgetId,
      size:
        size === "full" || size === "half"
          ? size
          : WIDGET_DEFINITIONS[id as WidgetId].defaultSize,
    });
  }
  return { widgets };
}

export interface DashboardData {
  year: number;
  scope: "mine" | "all";
  kpi: {
    totalSalesKg: number;
    openOrdersKg: number;
    probabilityKg: number;
    activeCustomers: number;
    prospectCustomers: number;
    visitsLast30Days: number;
    openTasks: number;
    overdueTasks: number;
  };
  tasks: Array<{
    id: number;
    title: string;
    due_date: string | null;
    priority: string;
    customer_id: number | null;
    customer_name: string | null;
    is_overdue: boolean;
  }>;
  recentVisits: Array<{
    id: number;
    customer_id: number;
    customer_name: string;
    visit_date: string;
    author_name: string;
    notes: string;
  }>;
  monthlySales: number[];
  topCustomers: Array<{ id: number; name: string; erp_id: string | null; total: number }>;
  inactiveCustomers: Array<{
    id: number;
    name: string;
    erp_id: string | null;
    country: string | null;
    last_activity_date: string | null;
  }>;
}

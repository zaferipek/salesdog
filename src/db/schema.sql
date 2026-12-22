-- SalesDog İlk Sürüm Veritabanı Şeması (PostgreSQL / Neon uyumlu)

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'sales', -- 'admin' | 'sales' | 'rd'
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS customers (
  id SERIAL PRIMARY KEY,
  erp_id TEXT, -- H###### (ihracat), M###### (iç piyasa), GENEL veya NULL
  name TEXT NOT NULL,
  country TEXT,
  main_activity TEXT,
  owner_name TEXT,
  owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  annual_potential_kg NUMERIC(16, 2),
  customer_type TEXT, -- 'Soft Müşteri' | 'Müşteri' | NULL
  last_activity_date DATE,
  distributor TEXT,
  market_type TEXT NOT NULL DEFAULT 'belirsiz', -- 'ihracat' | 'ic_piyasa' | 'genel' | 'belirsiz'
  is_test_record BOOLEAN NOT NULL DEFAULT FALSE,
  is_bucket_record BOOLEAN NOT NULL DEFAULT FALSE,
  has_blank_erp_id BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS customers_erp_id_unique_idx
  ON customers (erp_id)
  WHERE erp_id IS NOT NULL AND erp_id <> '';

CREATE INDEX IF NOT EXISTS customers_name_idx ON customers (name);
CREATE INDEX IF NOT EXISTS customers_owner_idx ON customers (owner_name);
CREATE INDEX IF NOT EXISTS customers_country_idx ON customers (country);
CREATE INDEX IF NOT EXISTS customers_type_idx ON customers (customer_type);

CREATE TABLE IF NOT EXISTS visit_reports (
  id SERIAL PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  author_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL,
  visit_date DATE NOT NULL,
  contact_person TEXT,
  notes TEXT NOT NULL,
  next_follow_up_date DATE,
  ai_summary TEXT,
  ai_topics TEXT[],
  ai_suggested_actions TEXT[],
  ai_approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS visit_reports_customer_idx
  ON visit_reports (customer_id, visit_date DESC);

CREATE TABLE IF NOT EXISTS order_entries (
  id SERIAL PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  erp_id_snapshot TEXT,
  year INTEGER NOT NULL,
  month INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12),
  quantity_kg NUMERIC(16, 2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL CHECK (status IN ('satis', 'acik_siparis')),
  source TEXT NOT NULL DEFAULT 'manuel', -- 'manuel' | 'csv_import'
  note TEXT,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS order_entries_customer_year_idx
  ON order_entries (customer_id, year, month);
CREATE INDEX IF NOT EXISTS order_entries_year_status_idx
  ON order_entries (year, status);

CREATE TABLE IF NOT EXISTS probability_entries (
  id SERIAL PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  year INTEGER NOT NULL,
  month INTEGER NOT NULL DEFAULT 0 CHECK (month BETWEEN 0 AND 12), -- 0 = genel/dönemlik ihtimal
  quantity_kg NUMERIC(16, 2) NOT NULL DEFAULT 0,
  note TEXT,
  updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (customer_id, year, month)
);

CREATE INDEX IF NOT EXISTS probability_entries_year_idx
  ON probability_entries (year, month);

CREATE TABLE IF NOT EXISTS tasks (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
  visit_report_id INTEGER REFERENCES visit_reports(id) ON DELETE SET NULL,
  assigned_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  due_date DATE,
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('dusuk', 'normal', 'yuksek')),
  status TEXT NOT NULL DEFAULT 'acik' CHECK (status IN ('acik', 'tamamlandi')),
  source TEXT NOT NULL DEFAULT 'manuel', -- 'manuel' | 'ziyaret_takip'
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS tasks_assigned_status_idx
  ON tasks (assigned_user_id, status, due_date);
CREATE INDEX IF NOT EXISTS tasks_customer_idx ON tasks (customer_id);

-- Admin tarafından belirlenen genel ayarlar (ör. varsayılan ana sayfa düzeni)
CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Kullanıcının ana sayfa tercihi: varsayılan veya kendi özel düzeni
CREATE TABLE IF NOT EXISTS user_dashboard_prefs (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  mode TEXT NOT NULL DEFAULT 'default' CHECK (mode IN ('default', 'custom')),
  custom_layout JSONB,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

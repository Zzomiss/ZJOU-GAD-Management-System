-- ============================================
-- 综合事务部物资管理系统 — Supabase 建表脚本
-- 在 Supabase SQL Editor 中一次性执行即可
-- ============================================

-- ============================================
-- PART 1: 数据表
-- ============================================

CREATE TABLE IF NOT EXISTS materials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  spec TEXT,
  category TEXT NOT NULL DEFAULT '其他',
  quantity INTEGER NOT NULL DEFAULT 0,
  unit TEXT NOT NULL DEFAULT '个',
  unit_price NUMERIC(10,2),
  supplier TEXT,
  location TEXT,
  min_stock INTEGER NOT NULL DEFAULT 5,
  notes TEXT,
  created_by UUID REFERENCES auth.users,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS inbound_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  material_id UUID REFERENCES materials ON DELETE SET NULL,
  material_name TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  unit_price NUMERIC(10,2),
  total_price NUMERIC(10,2),
  supplier TEXT,
  operator TEXT NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS outbound_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  material_id UUID REFERENCES materials ON DELETE SET NULL,
  material_name TEXT NOT NULL,
  quantity INTEGER NOT NULL,
  recipient TEXT NOT NULL,
  purpose TEXT,
  operator TEXT NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users,
  email TEXT,
  display_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL CHECK (role IN ('member','teacher')) DEFAULT 'member',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================
-- PART 2: 触发器函数
-- ============================================

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_materials_updated_at ON materials;
CREATE TRIGGER trg_materials_updated_at
  BEFORE UPDATE ON materials
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- 新用户注册自动创建 profile
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO profiles (id, email, display_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.email),
    COALESCE(NEW.raw_user_meta_data->>'role', 'member')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_on_auth_user_created ON auth.users;
CREATE TRIGGER trg_on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ============================================
-- PART 3: 查询函数
-- ============================================

-- 合并查询最近出入库记录
CREATE OR REPLACE FUNCTION get_recent_records(limit_count INTEGER DEFAULT 5)
RETURNS TABLE(
  id UUID,
  material_id UUID,
  material_name TEXT,
  quantity INTEGER,
  operator TEXT,
  recipient TEXT,
  created_at TIMESTAMPTZ,
  _type TEXT
)
LANGUAGE sql
AS $$
  SELECT i.id, i.material_id, i.material_name, i.quantity,
         i.operator, NULL::TEXT AS recipient, i.created_at,
         '入库' AS _type
  FROM inbound_records i
  UNION ALL
  SELECT o.id, o.material_id, o.material_name, o.quantity,
         o.operator, o.recipient, o.created_at,
         '出库' AS _type
  FROM outbound_records o
  ORDER BY created_at DESC
  LIMIT limit_count;
$$;

-- ============================================
-- PART 4: 原子库存操作（并发安全）
-- ============================================

-- 原子入库：数据库层面累加库存
CREATE OR REPLACE FUNCTION increment_stock(
  p_material_id UUID,
  p_quantity INTEGER,
  p_unit_price NUMERIC DEFAULT NULL
)
RETURNS SETOF materials
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  UPDATE materials
  SET quantity = quantity + p_quantity,
      unit_price = COALESCE(p_unit_price, unit_price),
      updated_at = now()
  WHERE id = p_material_id
  RETURNING *;
END;
$$;

-- 原子出库：库存不足时直接拒绝
CREATE OR REPLACE FUNCTION decrement_stock(
  p_material_id UUID,
  p_quantity INTEGER
)
RETURNS SETOF materials
LANGUAGE plpgsql
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM materials
    WHERE id = p_material_id AND quantity >= p_quantity
  ) THEN
    RAISE EXCEPTION '库存不足，无法完成出库操作'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN QUERY
  UPDATE materials
  SET quantity = quantity - p_quantity,
      updated_at = now()
  WHERE id = p_material_id
  RETURNING *;
END;
$$;

-- ============================================
-- PART 5: Row Level Security
-- ============================================

ALTER TABLE materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE inbound_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE outbound_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- 清理已有策略（避免重复执行时报错）
DROP POLICY IF EXISTS "登录用户可读物资" ON materials;
DROP POLICY IF EXISTS "登录用户可增物资" ON materials;
DROP POLICY IF EXISTS "登录用户可改物资" ON materials;
DROP POLICY IF EXISTS "登录用户可删物资" ON materials;
DROP POLICY IF EXISTS "登录用户可读入库" ON inbound_records;
DROP POLICY IF EXISTS "登录用户可增入库" ON inbound_records;
DROP POLICY IF EXISTS "登录用户可读出库" ON outbound_records;
DROP POLICY IF EXISTS "登录用户可增出库" ON outbound_records;
DROP POLICY IF EXISTS "登录用户可看资料" ON profiles;
DROP POLICY IF EXISTS "用户可改自己资料" ON profiles;
DROP POLICY IF EXISTS "用户可建自己资料" ON profiles;

CREATE POLICY "登录用户可读物资" ON materials FOR SELECT TO authenticated USING (true);
CREATE POLICY "登录用户可增物资" ON materials FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "登录用户可改物资" ON materials FOR UPDATE TO authenticated USING (true);
CREATE POLICY "登录用户可删物资" ON materials FOR DELETE TO authenticated USING (true);

CREATE POLICY "登录用户可读入库" ON inbound_records FOR SELECT TO authenticated USING (true);
CREATE POLICY "登录用户可增入库" ON inbound_records FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "登录用户可读出库" ON outbound_records FOR SELECT TO authenticated USING (true);
CREATE POLICY "登录用户可增出库" ON outbound_records FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "登录用户可看资料" ON profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "用户可改自己资料" ON profiles FOR UPDATE TO authenticated USING (auth.uid() = id);
CREATE POLICY "用户可建自己资料" ON profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

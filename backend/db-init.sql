-- =====================================================
-- 江苏专转本名词解释智能背诵系统 - 数据库初始化脚本
-- 文件：jiangsu-exam-memory-system-051131/backend/db-init.sql
-- 版本：1.0.2
-- 说明：初始化PostgreSQL数据库表结构（兼容性更新版本）
-- 包含：用户表、订阅订单表、名词库表、学习记录表、掌握程度表、用户设置表、系统配置表
-- By HAISNAP
-- =====================================================

-- 设置时区为东八区
SET timezone = 'Asia/Shanghai';

-- =====================================================
-- 1. 用户表 (users)
-- 存储微信小程序用户基本信息和订阅状态
-- =====================================================
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    openid VARCHAR(64) UNIQUE NOT NULL,
    nickname VARCHAR(100) DEFAULT '用户',
    phone VARCHAR(20),
    avatar_url TEXT,
    subscription_type VARCHAR(20) DEFAULT NULL,
    subscription_expiry TIMESTAMPTZ DEFAULT NULL,
    total_practice_count INTEGER DEFAULT 0,
    total_correct_count INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    last_login_at TIMESTAMPTZ DEFAULT NOW()
);

-- 添加表和字段注释
COMMENT ON TABLE users IS '用户表 - 存储微信小程序用户信息';
COMMENT ON COLUMN users.id IS '用户唯一ID（主键）';
COMMENT ON COLUMN users.openid IS '微信用户唯一标识（openid）';
COMMENT ON COLUMN users.nickname IS '用户昵称';
COMMENT ON COLUMN users.phone IS '手机号（可选）';
COMMENT ON COLUMN users.avatar_url IS '用户头像URL';
COMMENT ON COLUMN users.subscription_type IS '订阅类型：monthly（月卡）、quarterly（季卡）、yearly（年卡）、NULL（未订阅）';
COMMENT ON COLUMN users.subscription_expiry IS '订阅到期时间（UTC+8）';
COMMENT ON COLUMN users.total_practice_count IS '累计练习次数';
COMMENT ON COLUMN users.total_correct_count IS '累计正确次数';
COMMENT ON COLUMN users.created_at IS '账号创建时间';
COMMENT ON COLUMN users.updated_at IS '最后更新时间';
COMMENT ON COLUMN users.last_login_at IS '最后登录时间';

-- 创建索引（如果不存在）
CREATE INDEX IF NOT EXISTS idx_users_openid ON users(openid);
CREATE INDEX IF NOT EXISTS idx_users_subscription_expiry ON users(subscription_expiry);

-- =====================================================
-- 2. 订阅订单表 (orders)
-- 存储用户付费订阅订单记录
-- =====================================================
CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    order_no VARCHAR(64) UNIQUE NOT NULL,
    user_id INTEGER NOT NULL,
    openid VARCHAR(64) NOT NULL,
    plan_type VARCHAR(20) NOT NULL,
    amount DECIMAL(10, 2) NOT NULL,
    status VARCHAR(20) DEFAULT 'pending',
    transaction_id VARCHAR(64),
    prepay_id VARCHAR(64),
    payment_method VARCHAR(20) DEFAULT 'wechat_pay',
    paid_at TIMESTAMPTZ DEFAULT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 添加表和字段注释
COMMENT ON TABLE orders IS '订阅订单表 - 存储用户付费订阅记录';
COMMENT ON COLUMN orders.id IS '订单唯一ID（主键）';
COMMENT ON COLUMN orders.order_no IS '订单编号（唯一）';
COMMENT ON COLUMN orders.user_id IS '用户ID（外键）';
COMMENT ON COLUMN orders.openid IS '微信用户openid';
COMMENT ON COLUMN orders.plan_type IS '订阅类型：monthly（月卡10元）、quarterly（季卡25元）、yearly（年卡50元）';
COMMENT ON COLUMN orders.amount IS '订单金额（单位：元）';
COMMENT ON COLUMN orders.status IS '订单状态：pending（待支付）、paid（已支付）、expired（已过期）、refunded（已退款）';
COMMENT ON COLUMN orders.transaction_id IS '微信支付交易单号';
COMMENT ON COLUMN orders.prepay_id IS '微信预支付交易会话标识';
COMMENT ON COLUMN orders.payment_method IS '支付方式：wechat_pay（微信支付）';
COMMENT ON COLUMN orders.paid_at IS '支付完成时间';
COMMENT ON COLUMN orders.created_at IS '订单创建时间';
COMMENT ON COLUMN orders.updated_at IS '最后更新时间';

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_openid ON orders(openid);
CREATE INDEX IF NOT EXISTS idx_orders_order_no ON orders(order_no);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);

-- =====================================================
-- 3. 名词库表 (terms)
-- 存储用户导入的名词解释数据（云端同步）
-- =====================================================
CREATE TABLE IF NOT EXISTS terms (
    id SERIAL PRIMARY KEY,
    term_id VARCHAR(64) UNIQUE NOT NULL,
    user_id INTEGER NOT NULL,
    term VARCHAR(200) NOT NULL,
    explanation TEXT NOT NULL,
    keywords TEXT[] DEFAULT '{}',
    category VARCHAR(100) DEFAULT '默认分类',
    ai_analysis_status VARCHAR(20) DEFAULT 'pending',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 添加表和字段注释
COMMENT ON TABLE terms IS '名词库表 - 存储用户导入的名词解释数据';
COMMENT ON COLUMN terms.id IS '记录唯一ID（主键）';
COMMENT ON COLUMN terms.term_id IS '名词唯一标识（前端生成的UUID）';
COMMENT ON COLUMN terms.user_id IS '用户ID（外键）';
COMMENT ON COLUMN terms.term IS '名词标题';
COMMENT ON COLUMN terms.explanation IS '名词解释内容';
COMMENT ON COLUMN terms.keywords IS '关键词数组（AI提取）';
COMMENT ON COLUMN terms.category IS '分类名称';
COMMENT ON COLUMN terms.ai_analysis_status IS 'AI分析状态：pending（待处理）、completed（已完成）、failed（失败）';
COMMENT ON COLUMN terms.created_at IS '创建时间';
COMMENT ON COLUMN terms.updated_at IS '最后更新时间';

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_terms_user_id ON terms(user_id);
CREATE INDEX IF NOT EXISTS idx_terms_term_id ON terms(term_id);
CREATE INDEX IF NOT EXISTS idx_terms_category ON terms(category);

-- =====================================================
-- 4. 学习记录表 (study_records)
-- 存储用户练习历史记录（云端同步）
-- =====================================================
CREATE TABLE IF NOT EXISTS study_records (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL,
    term_id VARCHAR(64) NOT NULL,
    level VARCHAR(20) NOT NULL,
    score DECIMAL(4, 2) NOT NULL,
    similarity DECIMAL(4, 2) DEFAULT 0,
    is_correct BOOLEAN DEFAULT FALSE,
    matched_keywords TEXT[] DEFAULT '{}',
    missed_keywords TEXT[] DEFAULT '{}',
    practice_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 添加表和字段注释
COMMENT ON TABLE study_records IS '学习记录表 - 存储用户练习历史';
COMMENT ON COLUMN study_records.id IS '记录唯一ID（主键）';
COMMENT ON COLUMN study_records.user_id IS '用户ID（外键）';
COMMENT ON COLUMN study_records.term_id IS '名词唯一标识';
COMMENT ON COLUMN study_records.level IS '练习档位：easy（简单）、medium（中等）、hard（困难）';
COMMENT ON COLUMN study_records.score IS '练习得分（0-1）';
COMMENT ON COLUMN study_records.similarity IS '文本相似度（0-1）';
COMMENT ON COLUMN study_records.is_correct IS '是否正确';
COMMENT ON COLUMN study_records.matched_keywords IS '命中的关键词数组';
COMMENT ON COLUMN study_records.missed_keywords IS '遗漏的关键词数组';
COMMENT ON COLUMN study_records.practice_at IS '练习时间';
COMMENT ON COLUMN study_records.created_at IS '记录创建时间';

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_study_records_user_id ON study_records(user_id);
CREATE INDEX IF NOT EXISTS idx_study_records_term_id ON study_records(term_id);
CREATE INDEX IF NOT EXISTS idx_study_records_practice_at ON study_records(practice_at DESC);

-- =====================================================
-- 5. 掌握程度表 (mastery_scores)
-- 存储用户对每个名词的掌握程度评分（云端同步）
-- =====================================================
CREATE TABLE IF NOT EXISTS mastery_scores (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL,
    term_id VARCHAR(64) NOT NULL,
    score INTEGER DEFAULT 0,
    level VARCHAR(20) DEFAULT 'unknown',
    practice_count INTEGER DEFAULT 0,
    correct_count INTEGER DEFAULT 0,
    wrong_count INTEGER DEFAULT 0,
    last_update TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, term_id)
);

-- 添加表和字段注释
COMMENT ON TABLE mastery_scores IS '掌握程度表 - 存储用户对名词的掌握评分';
COMMENT ON COLUMN mastery_scores.id IS '记录唯一ID（主键）';
COMMENT ON COLUMN mastery_scores.user_id IS '用户ID（外键）';
COMMENT ON COLUMN mastery_scores.term_id IS '名词唯一标识';
COMMENT ON COLUMN mastery_scores.score IS '掌握评分（0-100）';
COMMENT ON COLUMN mastery_scores.level IS '掌握等级：unknown（未知）、learning（学习中）、familiar（熟悉）、mastered（已掌握）';
COMMENT ON COLUMN mastery_scores.practice_count IS '练习次数';
COMMENT ON COLUMN mastery_scores.correct_count IS '正确次数';
COMMENT ON COLUMN mastery_scores.wrong_count IS '错误次数';
COMMENT ON COLUMN mastery_scores.last_update IS '最后更新时间';
COMMENT ON COLUMN mastery_scores.created_at IS '创建时间';

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_mastery_scores_user_id ON mastery_scores(user_id);
CREATE INDEX IF NOT EXISTS idx_mastery_scores_term_id ON mastery_scores(term_id);
CREATE INDEX IF NOT EXISTS idx_mastery_scores_level ON mastery_scores(level);

-- =====================================================
-- 6. 用户设置表 (user_settings)
-- 存储用户个性化设置（云端同步）
-- =====================================================
CREATE TABLE IF NOT EXISTS user_settings (
    id SERIAL PRIMARY KEY,
    user_id INTEGER UNIQUE NOT NULL,
    daily_goal INTEGER DEFAULT 10,
    relearn_enabled BOOLEAN DEFAULT TRUE,
    auto_review BOOLEAN DEFAULT TRUE,
    sound_enabled BOOLEAN DEFAULT TRUE,
    dark_mode BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 添加表和字段注释
COMMENT ON TABLE user_settings IS '用户设置表 - 存储用户个性化偏好';
COMMENT ON COLUMN user_settings.id IS '记录唯一ID（主键）';
COMMENT ON COLUMN user_settings.user_id IS '用户ID（外键，唯一）';
COMMENT ON COLUMN user_settings.daily_goal IS '每日学习目标（个）';
COMMENT ON COLUMN user_settings.relearn_enabled IS '是否允许重新练习';
COMMENT ON COLUMN user_settings.auto_review IS '是否开启自动复习提醒';
COMMENT ON COLUMN user_settings.sound_enabled IS '是否开启音效';
COMMENT ON COLUMN user_settings.dark_mode IS '是否开启深色模式';
COMMENT ON COLUMN user_settings.created_at IS '创建时间';
COMMENT ON COLUMN user_settings.updated_at IS '最后更新时间';

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_user_settings_user_id ON user_settings(user_id);

-- =====================================================
-- 7. 系统配置表 (system_config)
-- 存储系统级配置（如订阅价格、功能开关）
-- =====================================================
CREATE TABLE IF NOT EXISTS system_config (
    id SERIAL PRIMARY KEY,
    config_key VARCHAR(100) UNIQUE NOT NULL,
    config_value TEXT NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 添加表和字段注释
COMMENT ON TABLE system_config IS '系统配置表 - 存储系统级配置参数';
COMMENT ON COLUMN system_config.id IS '配置唯一ID（主键）';
COMMENT ON COLUMN system_config.config_key IS '配置键（唯一）';
COMMENT ON COLUMN system_config.config_value IS '配置值（JSON格式）';
COMMENT ON COLUMN system_config.description IS '配置描述';
COMMENT ON COLUMN system_config.created_at IS '创建时间';
COMMENT ON COLUMN system_config.updated_at IS '最后更新时间';

-- 插入默认系统配置（避免重复插入）
INSERT INTO system_config (config_key, config_value, description) 
VALUES 
    ('subscription_plans', '{"monthly":{"price":10,"duration":30},"quarterly":{"price":25,"duration":90},"yearly":{"price":50,"duration":365}}', '订阅套餐配置'),
    ('free_trial_days', '7', '免费试用天数'),
    ('max_terms_per_user', '10000', '单用户最大名词数量')
ON CONFLICT (config_key) DO NOTHING;

-- =====================================================
-- 8. 创建触发器函数：自动更新 updated_at 字段
-- =====================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 为需要自动更新 updated_at 的表创建触发器
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_users_updated_at') THEN
        CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
        FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_orders_updated_at') THEN
        CREATE TRIGGER update_orders_updated_at BEFORE UPDATE ON orders
        FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_terms_updated_at') THEN
        CREATE TRIGGER update_terms_updated_at BEFORE UPDATE ON terms
        FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_user_settings_updated_at') THEN
        CREATE TRIGGER update_user_settings_updated_at BEFORE UPDATE ON user_settings
        FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_system_config_updated_at') THEN
        CREATE TRIGGER update_system_config_updated_at BEFORE UPDATE ON system_config
        FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
    END IF;
END $$;

-- =====================================================
-- 9. 数据兼容性更新 - 为已存在的表添加新字段（可选）
-- =====================================================

-- 为 users 表添加新字段（如果不存在）
DO $$
BEGIN
    -- 添加会员等级字段（预留扩展）
    IF NOT EXISTS (
        SELECT FROM information_schema.columns 
        WHERE table_name = 'users' AND column_name = 'member_level'
    ) THEN
        ALTER TABLE users ADD COLUMN member_level VARCHAR(20) DEFAULT 'free';
        COMMENT ON COLUMN users.member_level IS '会员等级：free（免费）、vip（会员）';
    END IF;

    -- 添加密码字段（用于手机号登录）
    IF NOT EXISTS (
        SELECT FROM information_schema.columns 
        WHERE table_name = 'users' AND column_name = 'password'
    ) THEN
        ALTER TABLE users ADD COLUMN password VARCHAR(255) DEFAULT NULL;
        COMMENT ON COLUMN users.password IS '密码（bcrypt加密）';
    END IF;
END $$;

-- =====================================================
-- 10. 数据完整性检查视图
-- 方便运维人员查看数据统计
-- =====================================================
CREATE OR REPLACE VIEW v_user_statistics AS
SELECT 
    u.id AS user_id,
    u.openid,
    u.nickname,
    u.subscription_type,
    u.subscription_expiry,
    COUNT(DISTINCT t.id) AS total_terms,
    COUNT(DISTINCT sr.id) AS total_practices,
    COALESCE(AVG(ms.score), 0) AS avg_mastery_score,
    u.created_at,
    u.last_login_at
FROM users u
LEFT JOIN terms t ON u.id = t.user_id
LEFT JOIN study_records sr ON u.id = sr.user_id
LEFT JOIN mastery_scores ms ON u.id = ms.user_id
GROUP BY u.id, u.openid, u.nickname, u.subscription_type, u.subscription_expiry, u.created_at, u.last_login_at;

COMMENT ON VIEW v_user_statistics IS '用户统计视图 - 用于快速查看用户学习数据';

-- =====================================================
-- 11. 初始化完成标记
-- =====================================================
INSERT INTO system_config (config_key, config_value, description) 
VALUES ('db_version', '1.0.2', '数据库版本号')
ON CONFLICT (config_key) DO UPDATE SET config_value = '1.0.2', updated_at = NOW();

-- =====================================================
-- 12. 性能优化建议（注释形式，手动执行）
-- =====================================================

-- 定期执行 VACUUM ANALYZE 优化查询性能
-- VACUUM ANALYZE users;
-- VACUUM ANALYZE terms;
-- VACUUM ANALYZE study_records;
-- VACUUM ANALYZE mastery_scores;

-- 定期清理过期订单数据（保留近1年数据）
-- DELETE FROM orders WHERE created_at < NOW() - INTERVAL '365 days' AND status IN ('expired', 'refunded');

-- =====================================================
-- 数据库初始化完成
-- By HAISNAP
-- =====================================================
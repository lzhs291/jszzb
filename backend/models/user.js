// jiangsu-exam-memory-system-051131/backend/models/user.js

const pool = require('../config/db');
const bcrypt = require('bcrypt');

/**
 * 用户数据模型
 * 管理用户表结构和CRUD操作方法
 */

// ==================== 数据库表初始化 ====================

/**
 * 初始化用户表结构（同步执行）
 */
const initUserTable = () => {
  try {
    // 1. 创建用户主表
    pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(100) PRIMARY KEY,
        phone VARCHAR(20) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        nickname VARCHAR(50) DEFAULT '',
        avatar VARCHAR(500) DEFAULT '',
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        last_login_at TIMESTAMPTZ
      );
    `);

    pool.query(`
      COMMENT ON TABLE users IS '用户主表，存储用户基本信息和认证数据';
    `);

    pool.query(`
      COMMENT ON COLUMN users.id IS '用户唯一标识符（UUID）';
      COMMENT ON COLUMN users.phone IS '手机号（登录凭证）';
      COMMENT ON COLUMN users.password IS '密码（bcrypt加密）';
      COMMENT ON COLUMN users.nickname IS '用户昵称';
      COMMENT ON COLUMN users.avatar IS '头像URL';
      COMMENT ON COLUMN users.created_at IS '注册时间';
      COMMENT ON COLUMN users.updated_at IS '最后更新时间';
      COMMENT ON COLUMN users.last_login_at IS '最后登录时间';
    `);

    // 创建索引
    pool.query(`
      CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone);
      CREATE INDEX IF NOT EXISTS idx_users_created ON users(created_at);
    `);

    // 2. 创建用户设置表
    pool.query(`
      CREATE TABLE IF NOT EXISTS user_settings (
        id SERIAL PRIMARY KEY,
        user_id VARCHAR(100) UNIQUE NOT NULL,
        daily_goal INT DEFAULT 10,
        relearn_enabled BOOLEAN DEFAULT TRUE,
        auto_review BOOLEAN DEFAULT TRUE,
        sound_enabled BOOLEAN DEFAULT TRUE,
        dark_mode BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW(),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
    `);

    pool.query(`
      COMMENT ON TABLE user_settings IS '用户偏好设置表';
    `);

    pool.query(`
      COMMENT ON COLUMN user_settings.daily_goal IS '每日背词目标数量';
      COMMENT ON COLUMN user_settings.relearn_enabled IS '是否允许重新练习已掌握词条';
      COMMENT ON COLUMN user_settings.auto_review IS '是否启用自动复习提醒';
      COMMENT ON COLUMN user_settings.sound_enabled IS '是否启用音效';
      COMMENT ON COLUMN user_settings.dark_mode IS '是否启用深色模式';
    `);

    pool.query(`
      CREATE INDEX IF NOT EXISTS idx_user_settings_user_id ON user_settings(user_id);
    `);

    console.log('[User Model] 用户表初始化完成');
  } catch (error) {
    console.error('[User Model] 用户表初始化失败（非致命错误）:', error.message);
  }
};

// ==================== 用户CRUD操作 ====================

/**
 * 根据手机号查询用户
 * @param {string} phone - 手机号
 * @returns {Promise<Object|null>}
 */
const findUserByPhone = async (phone) => {
  try {
    const result = await pool.query(
      'SELECT id, phone, password, nickname, avatar, created_at, last_login_at FROM users WHERE phone = $1',
      [phone]
    );
    return result.rows[0] || null;
  } catch (error) {
    console.error('[User Model] 查询用户失败:', error);
    throw error;
  }
};

/**
 * 根据ID查询用户
 * @param {string} userId - 用户ID
 * @returns {Promise<Object|null>}
 */
const findUserById = async (userId) => {
  try {
    const result = await pool.query(
      'SELECT id, phone, nickname, avatar, created_at, last_login_at FROM users WHERE id = $1',
      [userId]
    );
    return result.rows[0] || null;
  } catch (error) {
    console.error('[User Model] 查询用户失败:', error);
    throw error;
  }
};

/**
 * 创建新用户
 * @param {Object} userData - {id, phone, password, nickname}
 * @returns {Promise<Object>}
 */
const createUser = async (userData) => {
  const { id, phone, password, nickname = '' } = userData;

  try {
    // 加密密码
    const hashedPassword = bcrypt.hashSync(password, 10);

    // 生成默认昵称
    const finalNickname = nickname || `用户${phone.substr(-4)}`;

    const result = await pool.query(
      `INSERT INTO users (id, phone, password, nickname, created_at, updated_at)
       VALUES ($1, $2, $3, $4, NOW(), NOW())
       RETURNING id, phone, nickname, created_at`,
      [id, phone, hashedPassword, finalNickname]
    );

    // 同步创建用户设置表（默认配置）
    await pool.query(
      `INSERT INTO user_settings (user_id, daily_goal, relearn_enabled, auto_review, sound_enabled, dark_mode)
       VALUES ($1, 10, TRUE, TRUE, TRUE, FALSE)`,
      [id]
    );

    return result.rows[0];
  } catch (error) {
    console.error('[User Model] 创建用户失败:', error);
    throw error;
  }
};

/**
 * 验证用户密码
 * @param {string} plainPassword - 明文密码
 * @param {string} hashedPassword - 加密后的密码
 * @returns {boolean}
 */
const verifyPassword = (plainPassword, hashedPassword) => {
  try {
    return bcrypt.compareSync(plainPassword, hashedPassword);
  } catch (error) {
    console.error('[User Model] 密码验证失败:', error);
    return false;
  }
};

/**
 * 更新用户信息
 * @param {string} userId - 用户ID
 * @param {Object} updates - 更新数据 {nickname, avatar, password}
 * @returns {Promise<Object>}
 */
const updateUser = async (userId, updates) => {
  try {
    const fields = [];
    const params = [];
    let paramIndex = 1;

    if (updates.nickname !== undefined) {
      fields.push(`nickname = $${paramIndex++}`);
      params.push(updates.nickname);
    }

    if (updates.avatar !== undefined) {
      fields.push(`avatar = $${paramIndex++}`);
      params.push(updates.avatar);
    }

    if (updates.password !== undefined) {
      const hashedPassword = bcrypt.hashSync(updates.password, 10);
      fields.push(`password = $${paramIndex++}`);
      params.push(hashedPassword);
    }

    fields.push(`updated_at = NOW()`);
    params.push(userId);

    const query = `
      UPDATE users 
      SET ${fields.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING id, phone, nickname, avatar, updated_at
    `;

    const result = await pool.query(query, params);
    return result.rows[0];
  } catch (error) {
    console.error('[User Model] 更新用户失败:', error);
    throw error;
  }
};

/**
 * 更新最后登录时间
 * @param {string} userId - 用户ID
 * @returns {Promise<void>}
 */
const updateLastLoginTime = async (userId) => {
  try {
    await pool.query(
      'UPDATE users SET last_login_at = NOW() WHERE id = $1',
      [userId]
    );
  } catch (error) {
    console.error('[User Model] 更新登录时间失败:', error);
    throw error;
  }
};

/**
 * 删除用户（级联删除关联数据）
 * @param {string} userId - 用户ID
 * @returns {Promise<boolean>}
 */
const deleteUser = async (userId) => {
  try {
    const result = await pool.query(
      'DELETE FROM users WHERE id = $1 RETURNING id',
      [userId]
    );
    return result.rows.length > 0;
  } catch (error) {
    console.error('[User Model] 删除用户失败:', error);
    throw error;
  }
};

// ==================== 用户设置操作 ====================

/**
 * 获取用户设置
 * @param {string} userId - 用户ID
 * @returns {Promise<Object>}
 */
const getUserSettings = async (userId) => {
  try {
    const result = await pool.query(
      'SELECT * FROM user_settings WHERE user_id = $1',
      [userId]
    );
    
    // 如果不存在，返回默认配置
    if (result.rows.length === 0) {
      return {
        daily_goal: 10,
        relearn_enabled: true,
        auto_review: true,
        sound_enabled: true,
        dark_mode: false
      };
    }
    
    return result.rows[0];
  } catch (error) {
    console.error('[User Model] 获取用户设置失败:', error);
    throw error;
  }
};

/**
 * 更新用户设置
 * @param {string} userId - 用户ID
 * @param {Object} settings - 设置数据
 * @returns {Promise<Object>}
 */
const updateUserSettings = async (userId, settings) => {
  try {
    const fields = [];
    const params = [];
    let paramIndex = 1;

    if (settings.daily_goal !== undefined) {
      fields.push(`daily_goal = $${paramIndex++}`);
      params.push(settings.daily_goal);
    }

    if (settings.relearn_enabled !== undefined) {
      fields.push(`relearn_enabled = $${paramIndex++}`);
      params.push(settings.relearn_enabled);
    }

    if (settings.auto_review !== undefined) {
      fields.push(`auto_review = $${paramIndex++}`);
      params.push(settings.auto_review);
    }

    if (settings.sound_enabled !== undefined) {
      fields.push(`sound_enabled = $${paramIndex++}`);
      params.push(settings.sound_enabled);
    }

    if (settings.dark_mode !== undefined) {
      fields.push(`dark_mode = $${paramIndex++}`);
      params.push(settings.dark_mode);
    }

    fields.push(`updated_at = NOW()`);
    params.push(userId);

    const query = `
      UPDATE user_settings 
      SET ${fields.join(', ')}
      WHERE user_id = $${paramIndex}
      RETURNING *
    `;

    const result = await pool.query(query, params);
    
    // 如果不存在则创建
    if (result.rows.length === 0) {
      const insertResult = await pool.query(
        `INSERT INTO user_settings (user_id, daily_goal, relearn_enabled, auto_review, sound_enabled, dark_mode)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [
          userId,
          settings.daily_goal || 10,
          settings.relearn_enabled !== undefined ? settings.relearn_enabled : true,
          settings.auto_review !== undefined ? settings.auto_review : true,
          settings.sound_enabled !== undefined ? settings.sound_enabled : true,
          settings.dark_mode !== undefined ? settings.dark_mode : false
        ]
      );
      return insertResult.rows[0];
    }
    
    return result.rows[0];
  } catch (error) {
    console.error('[User Model] 更新用户设置失败:', error);
    throw error;
  }
};

// ==================== 统计查询 ====================

/**
 * 获取用户统计信息
 * @param {string} userId - 用户ID
 * @returns {Promise<Object>}
 */
const getUserStatistics = async (userId) => {
  try {
    // 查询用户的名词数量
    const termsResult = await pool.query(
      'SELECT COUNT(*) as total_terms FROM terms WHERE user_id = $1',
      [userId]
    );

    // 查询练习记录数量
    const practiceResult = await pool.query(
      'SELECT COUNT(*) as total_practice FROM study_records WHERE user_id = $1',
      [userId]
    );

    // 查询掌握程度统计
    const masteryResult = await pool.query(
      `SELECT 
        COUNT(CASE WHEN level = 'mastered' THEN 1 END) as mastered_count,
        COUNT(CASE WHEN level = 'familiar' THEN 1 END) as familiar_count,
        COUNT(CASE WHEN level = 'learning' THEN 1 END) as learning_count
       FROM mastery_scores WHERE user_id = $1`,
      [userId]
    );

    return {
      total_terms: parseInt(termsResult.rows[0]?.total_terms || 0),
      total_practice: parseInt(practiceResult.rows[0]?.total_practice || 0),
      mastered_count: parseInt(masteryResult.rows[0]?.mastered_count || 0),
      familiar_count: parseInt(masteryResult.rows[0]?.familiar_count || 0),
      learning_count: parseInt(masteryResult.rows[0]?.learning_count || 0)
    };
  } catch (error) {
    console.error('[User Model] 获取用户统计失败:', error);
    // 返回默认统计信息（非致命错误）
    return {
      total_terms: 0,
      total_practice: 0,
      mastered_count: 0,
      familiar_count: 0,
      learning_count: 0
    };
  }
};

/**
 * 检查手机号是否已注册
 * @param {string} phone - 手机号
 * @returns {Promise<boolean>}
 */
const checkPhoneExists = async (phone) => {
  try {
    const result = await pool.query(
      'SELECT id FROM users WHERE phone = $1',
      [phone]
    );
    return result.rows.length > 0;
  } catch (error) {
    console.error('[User Model] 检查手机号失败:', error);
    throw error;
  }
};

// ==================== 导出 ====================

module.exports = {
  initUserTable,
  findUserByPhone,
  findUserById,
  createUser,
  verifyPassword,
  updateUser,
  updateLastLoginTime,
  deleteUser,
  getUserSettings,
  updateUserSettings,
  getUserStatistics,
  checkPhoneExists
};
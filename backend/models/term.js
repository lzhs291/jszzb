// jiangsu-exam-memory-system-051131/backend/models/term.js

const pool = require('../config/db');

/**
 * 名词解释数据模型
 * 管理词条、关键词、练习记录和掌握程度数据
 */

// ==================== 数据库表初始化 ====================

/**
 * 初始化名词解释相关表结构（同步执行）
 */
const initTermTables = () => {
  try {
    // 1. 创建名词解释主表
    pool.query(`
      CREATE TABLE IF NOT EXISTS terms (
        id VARCHAR(100) PRIMARY KEY,
        user_id VARCHAR(100) NOT NULL,
        term VARCHAR(200) NOT NULL,
        explanation TEXT NOT NULL,
        keywords JSONB DEFAULT '[]'::jsonb,
        category VARCHAR(100) DEFAULT '默认分类',
        ai_analysis_status VARCHAR(50) DEFAULT 'pending',
        created_at TIMESTAMPTZ DEFAULT NOW(),
        updated_at TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    pool.query(`
      COMMENT ON TABLE terms IS '名词解释主表，存储用户导入的名词及其解释';
    `);

    pool.query(`
      COMMENT ON COLUMN terms.id IS '名词唯一标识符';
      COMMENT ON COLUMN terms.user_id IS '所属用户ID';
      COMMENT ON COLUMN terms.term IS '名词标题';
      COMMENT ON COLUMN terms.explanation IS '名词解释内容';
      COMMENT ON COLUMN terms.keywords IS 'AI提取的关键词（JSON数组）';
      COMMENT ON COLUMN terms.category IS '分类标签';
      COMMENT ON COLUMN terms.ai_analysis_status IS 'AI分析状态：pending/completed/failed';
    `);

    // 创建索引
    pool.query(`
      CREATE INDEX IF NOT EXISTS idx_terms_user_id ON terms(user_id);
      CREATE INDEX IF NOT EXISTS idx_terms_category ON terms(user_id, category);
      CREATE INDEX IF NOT EXISTS idx_terms_created ON terms(created_at);
    `);

    // 2. 创建练习记录表
    pool.query(`
      CREATE TABLE IF NOT EXISTS study_records (
        id SERIAL PRIMARY KEY,
        user_id VARCHAR(100) NOT NULL,
        term_id VARCHAR(100) NOT NULL,
        level VARCHAR(50) NOT NULL,
        score DECIMAL(5,2) DEFAULT 0,
        similarity DECIMAL(5,2) DEFAULT 0,
        is_correct BOOLEAN DEFAULT FALSE,
        matched_keywords JSONB DEFAULT '[]'::jsonb,
        missed_keywords JSONB DEFAULT '[]'::jsonb,
        practice_timestamp TIMESTAMPTZ DEFAULT NOW()
      );
    `);

    pool.query(`
      COMMENT ON TABLE study_records IS '练习记录表，记录用户每次背诵的结果';
    `);

    pool.query(`
      COMMENT ON COLUMN study_records.level IS '练习档位：easy/medium/hard';
      COMMENT ON COLUMN study_records.score IS 'AI评分（0-100）';
      COMMENT ON COLUMN study_records.similarity IS '文本相似度（0-1）';
      COMMENT ON COLUMN study_records.matched_keywords IS '匹配到的关键词';
      COMMENT ON COLUMN study_records.missed_keywords IS '遗漏的关键词';
    `);

    pool.query(`
      CREATE INDEX IF NOT EXISTS idx_study_records_user_term ON study_records(user_id, term_id);
      CREATE INDEX IF NOT EXISTS idx_study_records_timestamp ON study_records(practice_timestamp);
    `);

    // 3. 创建掌握程度统计表
    pool.query(`
      CREATE TABLE IF NOT EXISTS mastery_scores (
        id SERIAL PRIMARY KEY,
        user_id VARCHAR(100) NOT NULL,
        term_id VARCHAR(100) NOT NULL,
        score INT DEFAULT 0 CHECK (score >= 0 AND score <= 100),
        level VARCHAR(50) DEFAULT 'unknown',
        practice_count INT DEFAULT 0,
        correct_count INT DEFAULT 0,
        wrong_count INT DEFAULT 0,
        consecutive_correct INT DEFAULT 0,
        consecutive_wrong INT DEFAULT 0,
        accuracy DECIMAL(5,2) DEFAULT 0,
        last_update TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(user_id, term_id)
      );
    `);

    pool.query(`
      COMMENT ON TABLE mastery_scores IS '掌握程度统计表，记录用户对每个词条的掌握情况';
    `);

    pool.query(`
      COMMENT ON COLUMN mastery_scores.score IS '掌握评分（0-100）';
      COMMENT ON COLUMN mastery_scores.level IS '掌握等级：unknown/learning/familiar/mastered';
      COMMENT ON COLUMN mastery_scores.accuracy IS '正确率百分比';
    `);

    pool.query(`
      CREATE INDEX IF NOT EXISTS idx_mastery_scores_user_term ON mastery_scores(user_id, term_id);
      CREATE INDEX IF NOT EXISTS idx_mastery_scores_level ON mastery_scores(user_id, level);
    `);

    // 4. 创建分类表
    pool.query(`
      CREATE TABLE IF NOT EXISTS categories (
        id SERIAL PRIMARY KEY,
        user_id VARCHAR(100) NOT NULL,
        name VARCHAR(100) NOT NULL,
        term_count INT DEFAULT 0,
        created_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(user_id, name)
      );
    `);

    pool.query(`
      COMMENT ON TABLE categories IS '分类管理表，记录用户自定义的分类';
    `);

    pool.query(`
      CREATE INDEX IF NOT EXISTS idx_categories_user_id ON categories(user_id);
    `);

    console.log('[Term Model] 数据库表初始化完成');
  } catch (error) {
    console.error('[Term Model] 数据库表初始化失败（非致命错误）:', error.message);
  }
};

// ==================== 名词解释CRUD操作 ====================

/**
 * 获取用户的所有名词解释
 * @param {string} userId - 用户ID
 * @param {Object} options - 筛选选项 {category, page, limit}
 * @returns {Promise<Array>}
 */
const getUserTerms = async (userId, options = {}) => {
  const { category, page = 1, limit = 50 } = options;
  const offset = (parseInt(page) - 1) * parseInt(limit);

  try {
    let query = `
      SELECT t.*, 
             COALESCE(m.score, 0) as mastery_score,
             COALESCE(m.level, 'unknown') as mastery_level
      FROM terms t
      LEFT JOIN mastery_scores m ON t.id = m.term_id AND t.user_id = m.user_id
      WHERE t.user_id = $1
    `;
    const params = [userId];

    if (category && category !== 'all') {
      query += ` AND t.category = $2`;
      params.push(category);
    }

    query += ` ORDER BY t.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(parseInt(limit), offset);

    const result = await pool.query(query, params);
    return result.rows;
  } catch (error) {
    console.error('[Term Model] 获取名词列表失败:', error);
    throw error;
  }
};

/**
 * 根据ID获取单个名词解释
 * @param {string} termId - 名词ID
 * @param {string} userId - 用户ID
 * @returns {Promise<Object>}
 */
const getTermById = async (termId, userId) => {
  try {
    const result = await pool.query(
      'SELECT * FROM terms WHERE id = $1 AND user_id = $2',
      [termId, userId]
    );
    return result.rows[0] || null;
  } catch (error) {
    console.error('[Term Model] 获取名词详情失败:', error);
    throw error;
  }
};

/**
 * 创建新名词解释
 * @param {Object} termData - {id, user_id, term, explanation, keywords, category}
 * @returns {Promise<Object>}
 */
const createTerm = async (termData) => {
  const { id, user_id, term, explanation, keywords = [], category = '默认分类' } = termData;

  try {
    const keywordsJson = JSON.stringify(keywords);
    const result = await pool.query(
      `INSERT INTO terms (id, user_id, term, explanation, keywords, category, ai_analysis_status)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [id, user_id, term, explanation, keywordsJson, category, keywords.length > 0 ? 'completed' : 'pending']
    );
    return result.rows[0];
  } catch (error) {
    console.error('[Term Model] 创建名词失败:', error);
    throw error;
  }
};

/**
 * 批量创建名词解释
 * @param {Array} terms - 名词数组
 * @returns {Promise<Array>}
 */
const batchCreateTerms = async (terms) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const insertedTerms = [];

    for (const termData of terms) {
      const { id, user_id, term, explanation, keywords = [], category = '默认分类' } = termData;
      
      if (!term || !explanation) continue;

      const keywordsJson = JSON.stringify(keywords);
      const result = await client.query(
        `INSERT INTO terms (id, user_id, term, explanation, keywords, category, ai_analysis_status)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [id, user_id, term, explanation, keywordsJson, category, keywords.length > 0 ? 'completed' : 'pending']
      );
      insertedTerms.push(result.rows[0]);
    }

    await client.query('COMMIT');
    return insertedTerms;
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('[Term Model] 批量创建名词失败:', error);
    throw error;
  } finally {
    client.release();
  }
};

/**
 * 更新名词解释
 * @param {string} termId - 名词ID
 * @param {string} userId - 用户ID
 * @param {Object} updates - 更新数据
 * @returns {Promise<Object>}
 */
const updateTerm = async (termId, userId, updates) => {
  try {
    const fields = [];
    const params = [];
    let paramIndex = 1;

    if (updates.term !== undefined) {
      fields.push(`term = $${paramIndex++}`);
      params.push(updates.term);
    }
    if (updates.explanation !== undefined) {
      fields.push(`explanation = $${paramIndex++}`);
      params.push(updates.explanation);
    }
    if (updates.keywords !== undefined) {
      fields.push(`keywords = $${paramIndex++}`);
      params.push(JSON.stringify(updates.keywords));
      fields.push(`ai_analysis_status = $${paramIndex++}`);
      params.push(updates.keywords.length > 0 ? 'completed' : 'pending');
    }
    if (updates.category !== undefined) {
      fields.push(`category = $${paramIndex++}`);
      params.push(updates.category);
    }

    fields.push(`updated_at = NOW()`);
    params.push(termId, userId);

    const query = `
      UPDATE terms 
      SET ${fields.join(', ')}
      WHERE id = $${paramIndex++} AND user_id = $${paramIndex++}
      RETURNING *
    `;

    const result = await pool.query(query, params);
    return result.rows[0];
  } catch (error) {
    console.error('[Term Model] 更新名词失败:', error);
    throw error;
  }
};

/**
 * 删除名词解释
 * @param {string} termId - 名词ID
 * @param {string} userId - 用户ID
 * @returns {Promise<boolean>}
 */
const deleteTerm = async (termId, userId) => {
  try {
    const result = await pool.query(
      'DELETE FROM terms WHERE id = $1 AND user_id = $2 RETURNING id',
      [termId, userId]
    );
    return result.rows.length > 0;
  } catch (error) {
    console.error('[Term Model] 删除名词失败:', error);
    throw error;
  }
};

// ==================== 练习记录操作 ====================

/**
 * 记录练习结果
 * @param {Object} recordData - {user_id, term_id, level, score, similarity, is_correct, matched_keywords, missed_keywords}
 * @returns {Promise<Object>}
 */
const recordPractice = async (recordData) => {
  const { user_id, term_id, level, score, similarity, is_correct, matched_keywords = [], missed_keywords = [] } = recordData;

  try {
    const result = await pool.query(
      `INSERT INTO study_records (user_id, term_id, level, score, similarity, is_correct, matched_keywords, missed_keywords)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [user_id, term_id, level, score, similarity, is_correct, JSON.stringify(matched_keywords), JSON.stringify(missed_keywords)]
    );
    return result.rows[0];
  } catch (error) {
    console.error('[Term Model] 记录练习结果失败:', error);
    throw error;
  }
};

/**
 * 获取练习历史记录
 * @param {string} userId - 用户ID
 * @param {string} termId - 名词ID（可选）
 * @returns {Promise<Array>}
 */
const getStudyRecords = async (userId, termId = null) => {
  try {
    let query = 'SELECT * FROM study_records WHERE user_id = $1';
    const params = [userId];

    if (termId) {
      query += ' AND term_id = $2';
      params.push(termId);
    }

    query += ' ORDER BY practice_timestamp DESC LIMIT 100';

    const result = await pool.query(query, params);
    return result.rows;
  } catch (error) {
    console.error('[Term Model] 获取练习记录失败:', error);
    throw error;
  }
};

// ==================== 掌握程度统计操作 ====================

/**
 * 更新或创建掌握程度统计
 * @param {string} userId - 用户ID
 * @param {string} termId - 名词ID
 * @param {Object} masteryData - {score, level, practice_count, correct_count, wrong_count, accuracy}
 * @returns {Promise<Object>}
 */
const updateMasteryScore = async (userId, termId, masteryData) => {
  try {
    const result = await pool.query(
      `INSERT INTO mastery_scores (user_id, term_id, score, level, practice_count, correct_count, wrong_count, accuracy, last_update)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
       ON CONFLICT (user_id, term_id)
       DO UPDATE SET 
         score = EXCLUDED.score,
         level = EXCLUDED.level,
         practice_count = EXCLUDED.practice_count,
         correct_count = EXCLUDED.correct_count,
         wrong_count = EXCLUDED.wrong_count,
         accuracy = EXCLUDED.accuracy,
         last_update = NOW()
       RETURNING *`,
      [userId, termId, masteryData.score, masteryData.level, masteryData.practice_count, 
       masteryData.correct_count, masteryData.wrong_count, masteryData.accuracy]
    );
    return result.rows[0];
  } catch (error) {
    console.error('[Term Model] 更新掌握程度失败:', error);
    throw error;
  }
};

/**
 * 获取掌握程度统计
 * @param {string} userId - 用户ID
 * @param {string} termId - 名词ID（可选）
 * @returns {Promise<Array|Object>}
 */
const getMasteryScores = async (userId, termId = null) => {
  try {
    let query = 'SELECT * FROM mastery_scores WHERE user_id = $1';
    const params = [userId];

    if (termId) {
      query += ' AND term_id = $2';
      params.push(termId);
    }

    const result = await pool.query(query, params);
    return termId ? result.rows[0] : result.rows;
  } catch (error) {
    console.error('[Term Model] 获取掌握程度失败:', error);
    throw error;
  }
};

// ==================== 分类管理操作 ====================

/**
 * 获取用户分类列表
 * @param {string} userId - 用户ID
 * @returns {Promise<Array>}
 */
const getUserCategories = async (userId) => {
  try {
    const result = await pool.query(
      `SELECT c.name, COUNT(t.id) as term_count
       FROM categories c
       LEFT JOIN terms t ON c.user_id = t.user_id AND c.name = t.category
       WHERE c.user_id = $1
       GROUP BY c.name
       ORDER BY c.name`,
      [userId]
    );
    return result.rows;
  } catch (error) {
    console.error('[Term Model] 获取分类列表失败:', error);
    throw error;
  }
};

/**
 * 创建分类
 * @param {string} userId - 用户ID
 * @param {string} categoryName - 分类名称
 * @returns {Promise<Object>}
 */
const createCategory = async (userId, categoryName) => {
  try {
    const result = await pool.query(
      'INSERT INTO categories (user_id, name) VALUES ($1, $2) ON CONFLICT (user_id, name) DO NOTHING RETURNING *',
      [userId, categoryName]
    );
    return result.rows[0];
  } catch (error) {
    console.error('[Term Model] 创建分类失败:', error);
    throw error;
  }
};

// ==================== 导出 ====================

module.exports = {
  initTermTables,
  getUserTerms,
  getTermById,
  createTerm,
  batchCreateTerms,
  updateTerm,
  deleteTerm,
  recordPractice,
  getStudyRecords,
  updateMasteryScore,
  getMasteryScores,
  getUserCategories,
  createCategory
};
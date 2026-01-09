// jiangsu-exam-memory-system-051131/backend/routes/terms.js

const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { v4: uuidv4 } = require('uuid');

/**
 * 名词解释管理路由
 * 支持增删改查及云端数据同步
 */

// ==================== 辅助函数 ====================

/**
 * 验证用户Token（简化版，实际应使用JWT）
 */
const verifyToken = (req, res, next) => {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) {
    return res.status(401).json({ error: '未授权访问' });
  }
  // 简化处理：直接从token中提取user_id（实际应解密JWT）
  req.userId = req.headers['x-user-id'] || 'default_user';
  next();
};

// ==================== 获取名词列表 ====================

/**
 * GET /api/terms
 * 获取用户的所有名词解释
 * 支持分类筛选和分页
 */
router.get('/', verifyToken, async (req, res) => {
  const { category, page = 1, limit = 50 } = req.query;
  const userId = req.userId;
  const offset = (parseInt(page) - 1) * parseInt(limit);

  try {
    let query = `
      SELECT id, term, explanation, keywords, category, 
             created_at, updated_at, ai_analysis_status
      FROM terms 
      WHERE user_id = $1
    `;
    const params = [userId];

    if (category && category !== 'all') {
      query += ` AND category = $2`;
      params.push(category);
    }

    query += ` ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(parseInt(limit), offset);

    const result = await pool.query(query, params);

    // 获取总数
    const countQuery = category && category !== 'all'
      ? 'SELECT COUNT(*) FROM terms WHERE user_id = $1 AND category = $2'
      : 'SELECT COUNT(*) FROM terms WHERE user_id = $1';
    const countParams = category && category !== 'all' ? [userId, category] : [userId];
    const countResult = await pool.query(countQuery, countParams);

    res.json({
      success: true,
      data: result.rows,
      total: parseInt(countResult.rows[0].count),
      page: parseInt(page),
      limit: parseInt(limit)
    });
  } catch (error) {
    console.error('获取名词列表失败:', error);
    res.status(500).json({ error: '数据库异常', message: error.message });
  }
});

// ==================== 获取单个名词详情 ====================

/**
 * GET /api/terms/:id
 * 获取指定名词解释详情
 */
router.get('/:id', verifyToken, async (req, res) => {
  const { id } = req.params;
  const userId = req.userId;

  try {
    const result = await pool.query(
      'SELECT * FROM terms WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: '名词不存在' });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error('获取名词详情失败:', error);
    res.status(500).json({ error: '数据库异常', message: error.message });
  }
});

// ==================== 创建名词 ====================

/**
 * POST /api/terms
 * 创建新的名词解释
 */
router.post('/', verifyToken, async (req, res) => {
  const { term, explanation, keywords = [], category = '默认分类' } = req.body;
  const userId = req.userId;

  if (!term || !explanation) {
    return res.status(400).json({ error: '名词和解释不能为空' });
  }

  try {
    const id = uuidv4();
    const keywordsJson = Array.isArray(keywords) ? JSON.stringify(keywords) : '[]';

    const result = await pool.query(
      `INSERT INTO terms (id, user_id, term, explanation, keywords, category, ai_analysis_status)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [id, userId, term, explanation, keywordsJson, category, keywords.length > 0 ? 'completed' : 'pending']
    );

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error('创建名词失败:', error);
    res.status(500).json({ error: '数据库异常', message: error.message });
  }
});

// ==================== 批量创建名词 ====================

/**
 * POST /api/terms/batch
 * 批量导入名词解释（用于文件上传后的数据同步）
 */
router.post('/batch', verifyToken, async (req, res) => {
  const { terms } = req.body;
  const userId = req.userId;

  if (!Array.isArray(terms) || terms.length === 0) {
    return res.status(400).json({ error: '批量数据不能为空' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const insertedTerms = [];
    for (const termData of terms) {
      const { term, explanation, keywords = [], category = '默认分类' } = termData;
      
      if (!term || !explanation) continue;

      const id = uuidv4();
      const keywordsJson = Array.isArray(keywords) ? JSON.stringify(keywords) : '[]';

      const result = await client.query(
        `INSERT INTO terms (id, user_id, term, explanation, keywords, category, ai_analysis_status)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [id, userId, term, explanation, keywordsJson, category, keywords.length > 0 ? 'completed' : 'pending']
      );

      insertedTerms.push(result.rows[0]);
    }

    await client.query('COMMIT');
    res.status(201).json({ success: true, data: insertedTerms, count: insertedTerms.length });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('批量创建名词失败:', error);
    res.status(500).json({ error: '数据库异常', message: error.message });
  } finally {
    client.release();
  }
});

// ==================== 更新名词 ====================

/**
 * PUT /api/terms/:id
 * 更新指定名词解释
 */
router.put('/:id', verifyToken, async (req, res) => {
  const { id } = req.params;
  const { term, explanation, keywords, category } = req.body;
  const userId = req.userId;

  try {
    // 检查权限
    const checkResult = await pool.query(
      'SELECT id FROM terms WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: '名词不存在或无权限' });
    }

    const updates = [];
    const params = [];
    let paramIndex = 1;

    if (term !== undefined) {
      updates.push(`term = $${paramIndex++}`);
      params.push(term);
    }
    if (explanation !== undefined) {
      updates.push(`explanation = $${paramIndex++}`);
      params.push(explanation);
    }
    if (keywords !== undefined) {
      const keywordsJson = Array.isArray(keywords) ? JSON.stringify(keywords) : '[]';
      updates.push(`keywords = $${paramIndex++}`);
      params.push(keywordsJson);
      updates.push(`ai_analysis_status = $${paramIndex++}`);
      params.push(keywords.length > 0 ? 'completed' : 'pending');
    }
    if (category !== undefined) {
      updates.push(`category = $${paramIndex++}`);
      params.push(category);
    }

    updates.push(`updated_at = NOW()`);
    params.push(id, userId);

    const query = `
      UPDATE terms 
      SET ${updates.join(', ')}
      WHERE id = $${paramIndex++} AND user_id = $${paramIndex++}
      RETURNING *
    `;

    const result = await pool.query(query, params);
    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error('更新名词失败:', error);
    res.status(500).json({ error: '数据库异常', message: error.message });
  }
});

// ==================== 删除名词 ====================

/**
 * DELETE /api/terms/:id
 * 删除指定名词解释
 */
router.delete('/:id', verifyToken, async (req, res) => {
  const { id } = req.params;
  const userId = req.userId;

  try {
    const result = await pool.query(
      'DELETE FROM terms WHERE id = $1 AND user_id = $2 RETURNING id',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: '名词不存在或无权限' });
    }

    res.json({ success: true, message: '删除成功' });
  } catch (error) {
    console.error('删除名词失败:', error);
    res.status(500).json({ error: '数据库异常', message: error.message });
  }
});

// ==================== 批量删除名词 ====================

/**
 * POST /api/terms/batch-delete
 * 批量删除名词解释
 */
router.post('/batch-delete', verifyToken, async (req, res) => {
  const { ids } = req.body;
  const userId = req.userId;

  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ error: 'IDs不能为空' });
  }

  try {
    const result = await pool.query(
      'DELETE FROM terms WHERE id = ANY($1) AND user_id = $2 RETURNING id',
      [ids, userId]
    );

    res.json({ success: true, count: result.rows.length });
  } catch (error) {
    console.error('批量删除名词失败:', error);
    res.status(500).json({ error: '数据库异常', message: error.message });
  }
});

// ==================== 获取分类列表 ====================

/**
 * GET /api/terms/categories/list
 * 获取用户的所有分类
 */
router.get('/categories/list', verifyToken, async (req, res) => {
  const userId = req.userId;

  try {
    const result = await pool.query(
      `SELECT DISTINCT category, COUNT(*) as count
       FROM terms 
       WHERE user_id = $1
       GROUP BY category
       ORDER BY category`,
      [userId]
    );

    res.json({ success: true, data: result.rows });
  } catch (error) {
    console.error('获取分类列表失败:', error);
    res.status(500).json({ error: '数据库异常', message: error.message });
  }
});

// ==================== 数据同步接口 ====================

/**
 * POST /api/terms/sync
 * 同步本地数据到云端（增量更新）
 */
router.post('/sync', verifyToken, async (req, res) => {
  const { terms, lastSyncTime } = req.body;
  const userId = req.userId;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 获取云端在lastSyncTime之后更新的数据
    const cloudQuery = lastSyncTime
      ? 'SELECT * FROM terms WHERE user_id = $1 AND updated_at > $2'
      : 'SELECT * FROM terms WHERE user_id = $1';
    const cloudParams = lastSyncTime ? [userId, new Date(lastSyncTime)] : [userId];
    const cloudResult = await client.query(cloudQuery, cloudParams);

    // 处理本地上传的数据
    const syncedTerms = [];
    if (Array.isArray(terms)) {
      for (const termData of terms) {
        const { id, term, explanation, keywords, category, updated_at } = termData;
        
        if (!id || !term || !explanation) continue;

        const keywordsJson = Array.isArray(keywords) ? JSON.stringify(keywords) : '[]';

        // 检查是否存在
        const checkResult = await client.query(
          'SELECT updated_at FROM terms WHERE id = $1 AND user_id = $2',
          [id, userId]
        );

        if (checkResult.rows.length === 0) {
          // 插入新数据
          const result = await client.query(
            `INSERT INTO terms (id, user_id, term, explanation, keywords, category, ai_analysis_status, updated_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             RETURNING *`,
            [id, userId, term, explanation, keywordsJson, category || '默认分类', 
             keywords?.length > 0 ? 'completed' : 'pending', updated_at || new Date()]
          );
          syncedTerms.push(result.rows[0]);
        } else {
          // 更新（仅当本地更新时间更新时）
          const cloudUpdatedAt = new Date(checkResult.rows[0].updated_at);
          const localUpdatedAt = new Date(updated_at || 0);
          
          if (localUpdatedAt > cloudUpdatedAt) {
            const result = await client.query(
              `UPDATE terms 
               SET term = $3, explanation = $4, keywords = $5, category = $6, 
                   ai_analysis_status = $7, updated_at = $8
               WHERE id = $1 AND user_id = $2
               RETURNING *`,
              [id, userId, term, explanation, keywordsJson, category || '默认分类',
               keywords?.length > 0 ? 'completed' : 'pending', updated_at || new Date()]
            );
            syncedTerms.push(result.rows[0]);
          }
        }
      }
    }

    await client.query('COMMIT');

    res.json({
      success: true,
      cloudData: cloudResult.rows,
      syncedData: syncedTerms,
      syncTime: new Date().toISOString()
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('数据同步失败:', error);
    res.status(500).json({ error: '数据库异常', message: error.message });
  } finally {
    client.release();
  }
});

// ==================== 获取练习统计 ====================

/**
 * GET /api/terms/stats/overview
 * 获取用户的学习统计概览
 */
router.get('/stats/overview', verifyToken, async (req, res) => {
  const userId = req.userId;

  try {
    const result = await pool.query(
      `SELECT 
        COUNT(*) as total_terms,
        COUNT(CASE WHEN ai_analysis_status = 'completed' THEN 1 END) as terms_with_keywords,
        COUNT(DISTINCT category) as category_count
       FROM terms 
       WHERE user_id = $1`,
      [userId]
    );

    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error('获取统计概览失败:', error);
    res.status(500).json({ error: '数据库异常', message: error.message });
  }
});

module.exports = router;
// jiangsu-exam-memory-system-051131/backend/routes/auth.js

const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { body, validationResult } = require('express-validator');

/**
 * 用户认证路由
 * 支持用户注册、登录、Token验证等功能
 * 兼容Taro小程序和Web端请求
 */

// JWT密钥（从环境变量读取）
const JWT_SECRET = process.env.JWT_SECRET || 'jiangsu_exam_default_secret_change_in_production';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

// ==================== 辅助函数 ====================

/**
 * 生成JWT Token
 */
const generateToken = (userId, phone) => {
  return jwt.sign(
    { userId, phone },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
};

/**
 * Token验证中间件（适配Taro请求头格式）
 * 支持多种Token传递方式：
 * 1. Authorization: Bearer <token>
 * 2. x-token: <token>
 * 3. token: <token>
 */
const verifyToken = (req, res, next) => {
  let token = null;
  
  // 优先从Authorization头获取
  const authHeader = req.headers.authorization || req.headers.Authorization;
  if (authHeader) {
    if (authHeader.startsWith('Bearer ')) {
      token = authHeader.replace('Bearer ', '');
    } else {
      token = authHeader;
    }
  }
  
  // 兼容Taro小程序的自定义请求头
  if (!token) {
    token = req.headers['x-token'] || req.headers['token'];
  }
  
  // 兼容小程序可能的小写header
  if (!token) {
    token = req.headers['x-token'] || req.headers['token'];
  }
  
  if (!token) {
    return res.status(401).json({ 
      success: false, 
      error: '未授权访问，请先登录' 
    });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.userId = decoded.userId;
    req.userPhone = decoded.phone;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ 
        success: false, 
        error: '登录已过期，请重新登录' 
      });
    }
    return res.status(401).json({ 
      success: false, 
      error: 'Token无效' 
    });
  }
};

// ==================== 用户注册 ====================

/**
 * POST /api/auth/register
 * 用户注册接口
 */
router.post('/register', [
  body('phone')
    .matches(/^1[3-9]\d{9}$/)
    .withMessage('手机号格式不正确'),
  body('password')
    .isLength({ min: 6 })
    .withMessage('密码长度不能少于6位'),
  body('nickname')
    .optional()
    .isLength({ max: 20 })
    .withMessage('昵称长度不能超过20位')
], async (req, res) => {
  // 验证输入
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      success: false, 
      error: errors.array()[0].msg 
    });
  }

  const { phone, password, nickname } = req.body;

  try {
    // 检查手机号是否已注册
    const checkResult = await pool.query(
      'SELECT id FROM users WHERE phone = $1',
      [phone]
    );

    if (checkResult.rows.length > 0) {
      return res.status(400).json({ 
        success: false, 
        error: '该手机号已被注册' 
      });
    }

    // 加密密码
    const hashedPassword = bcrypt.hashSync(password, 10);

    // 生成用户ID
    const userId = `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    // 生成用户昵称
    const finalNickname = nickname || `用户${phone.substr(-4)}`;

    // 插入用户数据
    const insertResult = await pool.query(
      `INSERT INTO users (id, phone, password, nickname, created_at, updated_at, last_login_at) 
       VALUES ($1, $2, $3, $4, NOW(), NOW(), NULL) 
       RETURNING id, phone, nickname, created_at`,
      [userId, phone, hashedPassword, finalNickname]
    );

    const user = insertResult.rows[0];

    res.status(201).json({
      success: true,
      message: '注册成功',
      data: {
        id: user.id,
        phone: user.phone,
        nickname: user.nickname,
        createdAt: user.created_at
      }
    });
  } catch (error) {
    console.error('用户注册失败:', error);
    res.status(500).json({ 
      success: false, 
      error: '数据库异常，注册失败',
      message: error.message 
    });
  }
});

// ==================== 用户登录 ====================

/**
 * POST /api/auth/login
 * 用户登录接口
 * 支持Web端和Taro小程序
 */
router.post('/login', [
  body('phone')
    .matches(/^1[3-9]\d{9}$/)
    .withMessage('手机号格式不正确'),
  body('password')
    .notEmpty()
    .withMessage('密码不能为空')
], async (req, res) => {
  // 验证输入
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      success: false, 
      error: errors.array()[0].msg 
    });
  }

  const { phone, password } = req.body;

  try {
    // 查询用户
    const result = await pool.query(
      'SELECT id, phone, password, nickname, created_at FROM users WHERE phone = $1',
      [phone]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ 
        success: false, 
        error: '该手机号未注册' 
      });
    }

    const user = result.rows[0];

    // 验证密码
    const isPasswordValid = bcrypt.compareSync(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({ 
        success: false, 
        error: '密码错误' 
      });
    }

    // 更新最后登录时间
    await pool.query(
      'UPDATE users SET last_login_at = NOW() WHERE id = $1',
      [user.id]
    );

    // 生成Token
    const token = generateToken(user.id, user.phone);

    res.json({
      success: true,
      message: '登录成功',
      data: {
        token,
        user: {
          id: user.id,
          phone: user.phone,
          nickname: user.nickname,
          createdAt: user.created_at
        }
      }
    });
  } catch (error) {
    console.error('用户登录失败:', error);
    res.status(500).json({ 
      success: false, 
      error: '数据库异常，登录失败',
      message: error.message 
    });
  }
});

// ==================== 获取用户信息 ====================

/**
 * GET /api/auth/me
 * 获取当前登录用户信息
 */
router.get('/me', verifyToken, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, phone, nickname, created_at, last_login_at FROM users WHERE id = $1',
      [req.userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ 
        success: false, 
        error: '用户不存在' 
      });
    }

    res.json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    console.error('获取用户信息失败:', error);
    res.status(500).json({ 
      success: false, 
      error: '数据库异常',
      message: error.message 
    });
  }
});

// ==================== 修改密码 ====================

/**
 * POST /api/auth/change-password
 * 修改密码
 */
router.post('/change-password', [
  verifyToken,
  body('oldPassword')
    .notEmpty()
    .withMessage('旧密码不能为空'),
  body('newPassword')
    .isLength({ min: 6 })
    .withMessage('新密码长度不能少于6位')
], async (req, res) => {
  // 验证输入
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      success: false, 
      error: errors.array()[0].msg 
    });
  }

  const { oldPassword, newPassword } = req.body;

  try {
    // 查询用户当前密码
    const result = await pool.query(
      'SELECT password FROM users WHERE id = $1',
      [req.userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ 
        success: false, 
        error: '用户不存在' 
      });
    }

    const user = result.rows[0];

    // 验证旧密码
    const isOldPasswordValid = bcrypt.compareSync(oldPassword, user.password);
    if (!isOldPasswordValid) {
      return res.status(401).json({ 
        success: false, 
        error: '旧密码错误' 
      });
    }

    // 加密新密码
    const hashedNewPassword = bcrypt.hashSync(newPassword, 10);

    // 更新密码
    await pool.query(
      'UPDATE users SET password = $1, updated_at = NOW() WHERE id = $2',
      [hashedNewPassword, req.userId]
    );

    res.json({
      success: true,
      message: '密码修改成功，请重新登录'
    });
  } catch (error) {
    console.error('修改密码失败:', error);
    res.status(500).json({ 
      success: false, 
      error: '数据库异常，修改失败',
      message: error.message 
    });
  }
});

// ==================== 更新用户信息 ====================

/**
 * PUT /api/auth/update-profile
 * 更新用户昵称
 */
router.put('/update-profile', [
  verifyToken,
  body('nickname')
    .optional()
    .isLength({ min: 1, max: 20 })
    .withMessage('昵称长度必须在1-20位之间')
], async (req, res) => {
  // 验证输入
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ 
      success: false, 
      error: errors.array()[0].msg 
    });
  }

  const { nickname } = req.body;

  if (!nickname) {
    return res.status(400).json({ 
      success: false, 
      error: '昵称不能为空' 
    });
  }

  try {
    const result = await pool.query(
      'UPDATE users SET nickname = $1, updated_at = NOW() WHERE id = $2 RETURNING id, phone, nickname',
      [nickname, req.userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ 
        success: false, 
        error: '用户不存在' 
      });
    }

    res.json({
      success: true,
      message: '更新成功',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('更新用户信息失败:', error);
    res.status(500).json({ 
      success: false, 
      error: '数据库异常，更新失败',
      message: error.message 
    });
  }
});

// ==================== Token验证接口 ====================

/**
 * POST /api/auth/verify-token
 * 验证Token是否有效
 */
router.post('/verify-token', verifyToken, (req, res) => {
  res.json({
    success: true,
    message: 'Token有效',
    data: {
      userId: req.userId,
      phone: req.userPhone
    }
  });
});

// ==================== 用户登出 ====================

/**
 * POST /api/auth/logout
 * 用户登出（客户端清除Token）
 */
router.post('/logout', verifyToken, (req, res) => {
  res.json({
    success: true,
    message: '登出成功'
  });
});

// 导出Token验证中间件供其他路由使用
router.verifyToken = verifyToken;

module.exports = router;
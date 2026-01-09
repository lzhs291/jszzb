// jiangsu-exam-memory-system-051131/backend/config/db.js

const { Pool } = require('pg');
const winston = require('winston');

/**
 * PostgreSQL数据库连接配置
 * 从环境变量读取配置参数，支持连接池管理
 */

// 配置日志记录器
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      )
    })
  ]
});

// 从环境变量读取数据库配置
const dbConfig = {
  user: process.env.DB_USER || 'postgres',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'jiangsu_exam_db',
  password: process.env.DB_PASSWORD || '',
  port: parseInt(process.env.DB_PORT || '5432'),
  max: parseInt(process.env.DB_POOL_MAX || '10'),
  min: parseInt(process.env.DB_POOL_MIN || '2'),
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
};

// 创建连接池
const pool = new Pool(dbConfig);

// 连接池错误处理
pool.on('error', (err) => {
  logger.error('数据库连接池异常:', err);
});

// 连接池连接事件
pool.on('connect', () => {
  logger.info('数据库连接池：新连接已建立');
});

// 连接池移除事件
pool.on('remove', () => {
  logger.info('数据库连接池：连接已移除');
});

/**
 * 测试数据库连接
 * @returns {Promise<boolean>} 连接是否成功
 */
const testConnection = async () => {
  try {
    const client = await pool.connect();
    const result = await client.query('SELECT NOW() as current_time');
    client.release();
    logger.info('数据库连接测试成功:', result.rows[0].current_time);
    return true;
  } catch (error) {
    logger.error('数据库连接测试失败:', error.message);
    return false;
  }
};

/**
 * 执行查询（带错误处理和日志记录）
 * @param {string} text - SQL查询语句
 * @param {Array} params - 查询参数
 * @returns {Promise<Object>} 查询结果
 */
const query = async (text, params) => {
  const start = Date.now();
  try {
    const result = await pool.query(text, params);
    const duration = Date.now() - start;
    logger.debug('数据库查询执行成功', { text, duration, rows: result.rowCount });
    return result;
  } catch (error) {
    logger.error('数据库查询执行失败:', { text, error: error.message, stack: error.stack });
    throw error;
  }
};

/**
 * 获取数据库连接客户端（用于事务）
 * @returns {Promise<Object>} 数据库客户端
 */
const getClient = async () => {
  try {
    const client = await pool.connect();
    const query = client.query.bind(client);
    const release = client.release.bind(client);
    
    // 超时自动释放
    const timeout = setTimeout(() => {
      logger.error('客户端连接超时，强制释放');
      client.release();
    }, 60000);

    // 重写release方法，确保清除超时
    client.release = () => {
      clearTimeout(timeout);
      client.release = release;
      return release();
    };

    return client;
  } catch (error) {
    logger.error('获取数据库客户端失败:', error.message);
    throw error;
  }
};

/**
 * 数据库初始化函数
 * 创建必要的数据库表结构
 */
const initDatabase = () => {
  logger.info('开始数据库初始化...');
  
  try {
    // 导入模型并执行初始化（同步执行）
    const userModel = require('../models/user');
    const termModel = require('../models/term');
    
    // 执行表初始化
    if (typeof userModel.initUserTable === 'function') {
      userModel.initUserTable();
    }
    
    if (typeof termModel.initTermTables === 'function') {
      termModel.initTermTables();
    }
    
    logger.info('数据库初始化完成');
  } catch (error) {
    logger.warn('数据库初始化异常（非致命错误）:', error.message);
    // 不阻塞程序启动，继续运行
  }
};

/**
 * 优雅关闭数据库连接池
 */
const closePool = async () => {
  try {
    await pool.end();
    logger.info('数据库连接池已关闭');
  } catch (error) {
    logger.error('关闭数据库连接池失败:', error.message);
  }
};

// 进程退出时关闭连接池
process.on('SIGINT', async () => {
  await closePool();
});

process.on('SIGTERM', async () => {
  await closePool();
});

// 导出连接池和工具函数
module.exports = {
  pool,
  query,
  getClient,
  testConnection,
  initDatabase,
  closePool,
  logger
};
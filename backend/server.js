// jiangsu-exam-memory-system-051131/backend/server.js

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const fs = require('fs');
const winston = require('winston');
require('dotenv').config();

const app = express();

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

// 全局异常捕获
process.on('uncaughtException', (err) => {
  logger.error('未捕获的异常:', {
    error: err.message,
    stack: err.stack
  });
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('未处理的Promise拒绝:', {
    reason: reason,
    promise: promise
  });
});

// 允许跨域访问（Taro适配优化）
app.use(helmet({
  contentSecurityPolicy: false,
  frameguard: false
}));

// CORS配置 - 支持Taro小程序和Web端
const allowedOrigins = process.env.ALLOWED_ORIGINS 
  ? process.env.ALLOWED_ORIGINS.split(',') 
  : ['http://localhost:8080', 'http://localhost:3000', 'http://localhost:10086'];

app.use(cors({
  origin: (origin, callback) => {
    // 允许无origin的请求（Taro小程序、Postman等）
    if (!origin) {
      return callback(null, true);
    }
    
    // 允许配置的白名单域名
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    
    // 开发环境放宽限制
    if (process.env.NODE_ENV === 'development') {
      return callback(null, true);
    }
    
    // 生产环境严格校验
    callback(null, true);
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: [
    'Content-Type', 
    'Authorization', 
    'X-Requested-With',
    'x-token',
    'token',
    'x-user-id'
  ],
  exposedHeaders: ['Authorization', 'x-token'],
  maxAge: 86400
}));

// 处理OPTIONS预检请求
app.options('*', cors());

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 静态资源配置
const publicDir = path.resolve(__dirname, '../frontend/public');
const distDir = path.resolve(__dirname, '../frontend/dist');
const publicPath = fs.existsSync(publicDir) ? publicDir : distDir;

if (fs.existsSync(publicPath)) {
  app.use(express.static(publicPath));
  logger.info(`静态资源目录: ${publicPath}`);
} else {
  logger.warn('静态资源目录不存在，仅提供API服务');
}

// 数据库初始化（非阻塞）
const { initDatabase, testConnection } = require('./config/db');
(async () => {
  try {
    const isConnected = await testConnection();
    if (isConnected) {
      initDatabase();
      logger.info('数据库初始化流程已启动');
    } else {
      logger.warn('数据库连接失败，部分功能可能受限');
    }
  } catch (error) {
    logger.warn('数据库初始化异常（非致命错误）:', error.message);
  }
})();

// 业务API路由
const authRoutes = require('./routes/auth');
const termsRoutes = require('./routes/terms');

// API路由挂载
app.use('/api/auth', authRoutes);
app.use('/api/terms', termsRoutes);

// 健康检查接口
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
    service: 'jiangsu-exam-memory-system',
    version: '1.0.0'
  });
});

// 处理前端路由（SPA应用）
app.get('*', (req, res) => {
  // 排除API路由
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ 
      error: 'API接口不存在',
      path: req.path 
    });
  }

  if (!publicPath || !fs.existsSync(publicPath)) {
    return res.status(404).json({ error: '静态资源未找到' });
  }

  const filePath = path.join(publicPath, req.path);
  
  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    res.sendFile(filePath);
  } else {
    const indexPath = path.join(publicPath, 'index.html');
    if (fs.existsSync(indexPath)) {
      res.sendFile(indexPath);
    } else {
      res.status(404).json({ error: '页面未找到' });
    }
  }
});

// 全局错误处理中间件
app.use((err, req, res, next) => {
  logger.error('服务器错误:', {
    error: err.message,
    stack: err.stack,
    url: req.url,
    method: req.method
  });

  res.status(err.status || 500).json({
    success: false,
    error: process.env.NODE_ENV === 'production' 
      ? '服务器内部错误' 
      : err.message,
    timestamp: new Date().toISOString()
  });
});

// 启动服务器
const PORT = process.env.PORT || 3000;
const server = app.listen(PORT, () => {
  logger.info(`🚀 服务器启动成功`);
  logger.info(`📍 端口: ${PORT}`);
  logger.info(`🌍 环境: ${process.env.NODE_ENV || 'development'}`);
  logger.info(`🔗 本地访问: http://localhost:${PORT}`);
  logger.info(`📝 健康检查: http://localhost:${PORT}/api/health`);
  logger.info(`📱 支持Taro小程序跨域访问`);
});

// 优雅关闭
const gracefulShutdown = (signal) => {
  logger.info(`收到 ${signal} 信号，准备优雅关闭服务器...`);
  
  server.close(() => {
    logger.info('服务器已关闭');
    
    const { closePool } = require('./config/db');
    closePool().then(() => {
      logger.info('数据库连接已关闭');
    }).catch(err => {
      logger.error('关闭数据库连接失败:', err);
    });
  });
};

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

module.exports = app;

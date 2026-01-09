// jiangsu-exam-memory-system-051131/frontend/src/utils/api.ts

/**
 * 网络请求封装工具 - 微信小程序适配版
 * 支持后端API调用，自动处理Token认证和错误处理
 * 兼容Taro小程序环境和Web环境
 */

import Taro from '@tarojs/taro';

// API基础配置
const API_CONFIG = {
  BASE_URL: process.env.NODE_ENV === 'production' 
    ? 'https://your-production-api.com' 
    : '/api', // 开发环境使用相对路径
  TIMEOUT: 30000,
  MAX_RETRIES: 3,
};

// 请求拦截器：自动添加Token
const requestInterceptor = (config: any) => {
  const token = Taro.getStorageSync('token');
  if (token) {
    config.header = {
      ...config.header,
      'Authorization': `Bearer ${token}`,
    };
  }
  
  // 添加通用请求头
  config.header = {
    ...config.header,
    'Content-Type': 'application/json',
    'x-user-id': Taro.getStorageSync('userId') || '',
  };
  
  return config;
};

// 响应拦截器：统一错误处理
const responseInterceptor = (response: any) => {
  const { statusCode, data } = response;
  
  // Token过期或未授权
  if (statusCode === 401) {
    Taro.removeStorageSync('token');
    Taro.removeStorageSync('userInfo');
    Taro.showToast({
      title: '登录已过期，请重新登录',
      icon: 'none',
      duration: 2000,
    });
    
    // 跳转到登录页（延迟执行，避免toast被覆盖）
    setTimeout(() => {
      Taro.reLaunch({ url: '/pages/login/login' });
    }, 2000);
    
    throw new Error('未授权访问');
  }
  
  // 服务器错误
  if (statusCode >= 500) {
    Taro.showToast({
      title: '服务器异常，请稍后重试',
      icon: 'none',
      duration: 2000,
    });
    throw new Error('服务器错误');
  }
  
  // 客户端错误
  if (statusCode >= 400 && statusCode < 500 && statusCode !== 401) {
    Taro.showToast({
      title: data.error || '请求失败',
      icon: 'none',
      duration: 2000,
    });
    throw new Error(data.error || '请求失败');
  }
  
  return data;
};

/**
 * 统一请求封装（带重试机制）
 */
const request = async (options: any, retryCount = 0): Promise<any> => {
  const config = requestInterceptor({
    url: `${API_CONFIG.BASE_URL}${options.url}`,
    method: options.method || 'GET',
    data: options.data,
    header: options.header || {},
    timeout: options.timeout || API_CONFIG.TIMEOUT,
  });
  
  try {
    const response = await Taro.request(config);
    return responseInterceptor(response);
  } catch (error: any) {
    console.error(`[API] 请求失败 (尝试 ${retryCount + 1}/${API_CONFIG.MAX_RETRIES + 1}):`, error);
    
    // 网络错误且未达到最大重试次数
    if (error.errMsg?.includes('timeout') || error.errMsg?.includes('fail')) {
      if (retryCount < API_CONFIG.MAX_RETRIES) {
        const delay = Math.pow(2, retryCount) * 1000; // 指数退避
        await new Promise(resolve => setTimeout(resolve, delay));
        return request(options, retryCount + 1);
      }
    }
    
    throw error;
  }
};

// ==================== 用户认证相关API ====================

/**
 * 用户登录
 */
export const login = async (phone: string, password: string) => {
  return request({
    url: '/auth/login',
    method: 'POST',
    data: { phone, password },
  });
};

/**
 * 用户注册
 */
export const register = async (phone: string, password: string, nickname?: string) => {
  return request({
    url: '/auth/register',
    method: 'POST',
    data: { phone, password, nickname },
  });
};

/**
 * 获取当前用户信息
 */
export const getUserInfo = async () => {
  return request({
    url: '/auth/me',
    method: 'GET',
  });
};

/**
 * 修改密码
 */
export const changePassword = async (oldPassword: string, newPassword: string) => {
  return request({
    url: '/auth/change-password',
    method: 'POST',
    data: { oldPassword, newPassword },
  });
};

/**
 * 更新用户资料
 */
export const updateProfile = async (data: { nickname?: string; avatar?: string }) => {
  return request({
    url: '/auth/update-profile',
    method: 'PUT',
    data,
  });
};

/**
 * 验证Token是否有效
 */
export const verifyToken = async () => {
  return request({
    url: '/auth/verify-token',
    method: 'POST',
  });
};

// ==================== 名词解释管理API ====================

/**
 * 获取名词列表
 */
export const getTerms = async (params?: { category?: string; page?: number; limit?: number }) => {
  return request({
    url: '/terms',
    method: 'GET',
    data: params,
  });
};

/**
 * 获取单个名词详情
 */
export const getTermById = async (id: string) => {
  return request({
    url: `/terms/${id}`,
    method: 'GET',
  });
};

/**
 * 创建名词
 */
export const createTerm = async (data: {
  term: string;
  explanation: string;
  keywords?: string[];
  category?: string;
}) => {
  return request({
    url: '/terms',
    method: 'POST',
    data,
  });
};

/**
 * 批量创建名词
 */
export const batchCreateTerms = async (terms: any[]) => {
  return request({
    url: '/terms/batch',
    method: 'POST',
    data: { terms },
  });
};

/**
 * 更新名词
 */
export const updateTerm = async (id: string, data: any) => {
  return request({
    url: `/terms/${id}`,
    method: 'PUT',
    data,
  });
};

/**
 * 删除名词
 */
export const deleteTerm = async (id: string) => {
  return request({
    url: `/terms/${id}`,
    method: 'DELETE',
  });
};

/**
 * 批量删除名词
 */
export const batchDeleteTerms = async (ids: string[]) => {
  return request({
    url: '/terms/batch-delete',
    method: 'POST',
    data: { ids },
  });
};

/**
 * 获取分类列表
 */
export const getCategories = async () => {
  return request({
    url: '/terms/categories/list',
    method: 'GET',
  });
};

/**
 * 数据同步（云端与本地增量同步）
 */
export const syncTerms = async (data: { terms: any[]; lastSyncTime?: string }) => {
  return request({
    url: '/terms/sync',
    method: 'POST',
    data,
  });
};

/**
 * 获取学习统计概览
 */
export const getStatisticsOverview = async () => {
  return request({
    url: '/terms/stats/overview',
    method: 'GET',
  });
};

// ==================== 练习记录API ====================

/**
 * 记录练习结果
 */
export const recordPractice = async (data: {
  termId: string;
  level: string;
  score: number;
  similarity: number;
  isCorrect: boolean;
  matchedKeywords?: string[];
  missedKeywords?: string[];
}) => {
  return request({
    url: '/practice/record',
    method: 'POST',
    data,
  });
};

/**
 * 获取练习历史记录
 */
export const getPracticeHistory = async (termId?: string) => {
  return request({
    url: '/practice/history',
    method: 'GET',
    data: { termId },
  });
};

// ==================== 工具函数 ====================

/**
 * 上传文件（支持图片、文档）
 */
export const uploadFile = async (filePath: string, fileType: 'image' | 'document' = 'image') => {
  try {
    const token = Taro.getStorageSync('token');
    
    const uploadTask = Taro.uploadFile({
      url: `${API_CONFIG.BASE_URL}/upload/${fileType}`,
      filePath,
      name: 'file',
      header: {
        'Authorization': `Bearer ${token}`,
      },
    });
    
    // 监听上传进度
    uploadTask.progress((res) => {
      console.log(`[Upload] 上传进度: ${res.progress}%`);
    });
    
    const result = await uploadTask;
    
    if (result.statusCode === 200) {
      return JSON.parse(result.data);
    } else {
      throw new Error('上传失败');
    }
  } catch (error) {
    console.error('[Upload] 上传失败:', error);
    Taro.showToast({
      title: '上传失败',
      icon: 'none',
      duration: 2000,
    });
    throw error;
  }
};

/**
 * 下载文件
 */
export const downloadFile = async (url: string) => {
  try {
    const result = await Taro.downloadFile({
      url,
    });
    
    if (result.statusCode === 200) {
      return result.tempFilePath;
    } else {
      throw new Error('下载失败');
    }
  } catch (error) {
    console.error('[Download] 下载失败:', error);
    Taro.showToast({
      title: '下载失败',
      icon: 'none',
      duration: 2000,
    });
    throw error;
  }
};

/**
 * 健康检查
 */
export const checkHealth = async () => {
  try {
    const result = await request({
      url: '/health',
      method: 'GET',
      timeout: 5000,
    });
    return result;
  } catch (error) {
    console.error('[Health] 健康检查失败:', error);
    return { status: 'error' };
  }
};

/**
 * 批量请求（并发控制）
 */
export const batchRequest = async (requests: any[], concurrency = 3) => {
  const results: any[] = [];
  
  for (let i = 0; i < requests.length; i += concurrency) {
    const batch = requests.slice(i, i + concurrency);
    const batchResults = await Promise.all(batch.map(req => request(req)));
    results.push(...batchResults);
  }
  
  return results;
};

// ==================== 导出默认配置 ====================

export default {
  login,
  register,
  getUserInfo,
  changePassword,
  updateProfile,
  verifyToken,
  getTerms,
  getTermById,
  createTerm,
  batchCreateTerms,
  updateTerm,
  deleteTerm,
  batchDeleteTerms,
  getCategories,
  syncTerms,
  getStatisticsOverview,
  recordPractice,
  getPracticeHistory,
  uploadFile,
  downloadFile,
  checkHealth,
  batchRequest,
};
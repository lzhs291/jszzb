// jiangsu-exam-memory-system-051131/frontend/src/utils/storage.ts

/**
 * 数据存储工具 - 微信小程序适配版
 * 兼容Taro小程序存储API，支持同步和异步操作
 * 保持与原React版本的接口一致性
 */

import Taro from '@tarojs/taro';

// 存储键名常量
const STORAGE_KEYS = {
  TERMS: 'jiangsu_exam_terms',
  CATEGORIES: 'jiangsu_exam_categories',
  STUDY_HISTORY: 'jiangsu_exam_study_history',
  SETTINGS: 'jiangsu_exam_settings',
  MASTERY_SCORES: 'jiangsu_exam_mastery_scores',
  USER_TOKEN: 'jiangsu_exam_user_token',
  USER_INFO: 'jiangsu_exam_user_info',
};

// ==================== 用户认证相关 ====================

/**
 * 保存用户登录令牌
 */
export const saveUserToken = (token: string): boolean => {
  try {
    Taro.setStorageSync(STORAGE_KEYS.USER_TOKEN, token);
    return true;
  } catch (error) {
    console.error('保存用户令牌失败:', error);
    return false;
  }
};

/**
 * 获取用户登录令牌
 */
export const getUserToken = (): string | null => {
  try {
    return Taro.getStorageSync(STORAGE_KEYS.USER_TOKEN) || null;
  } catch (error) {
    console.error('获取用户令牌失败:', error);
    return null;
  }
};

/**
 * 移除用户登录令牌（退出登录）
 */
export const removeUserToken = (): boolean => {
  try {
    Taro.removeStorageSync(STORAGE_KEYS.USER_TOKEN);
    return true;
  } catch (error) {
    console.error('移除用户令牌失败:', error);
    return false;
  }
};

/**
 * 保存用户信息
 */
export const saveUserInfo = (userInfo: any): boolean => {
  try {
    Taro.setStorageSync(STORAGE_KEYS.USER_INFO, JSON.stringify(userInfo));
    return true;
  } catch (error) {
    console.error('保存用户信息失败:', error);
    return false;
  }
};

/**
 * 获取用户信息
 */
export const getUserInfo = (): any => {
  try {
    const data = Taro.getStorageSync(STORAGE_KEYS.USER_INFO);
    return data ? JSON.parse(data) : null;
  } catch (error) {
    console.error('获取用户信息失败:', error);
    return null;
  }
};

/**
 * 移除用户信息
 */
export const removeUserInfo = (): boolean => {
  try {
    Taro.removeStorageSync(STORAGE_KEYS.USER_INFO);
    return true;
  } catch (error) {
    console.error('移除用户信息失败:', error);
    return false;
  }
};

/**
 * 检查用户是否已登录
 */
export const isUserLoggedIn = (): boolean => {
  const token = getUserToken();
  const userInfo = getUserInfo();
  return !!(token && userInfo);
};

/**
 * 用户登出（清除所有用户相关数据）
 */
export const logoutUser = (): boolean => {
  try {
    removeUserToken();
    removeUserInfo();
    return true;
  } catch (error) {
    console.error('用户登出失败:', error);
    return false;
  }
};

// ==================== 用户设置相关 ====================

/**
 * 获取用户设置（默认值）
 */
export const getSettings = (): any => {
  try {
    const data = Taro.getStorageSync(STORAGE_KEYS.SETTINGS);
    return data ? JSON.parse(data) : {
      dailyGoal: 10,
      relearnEnabled: true,
      autoReview: true,
      soundEnabled: true,
      darkMode: false
    };
  } catch (error) {
    console.error('读取用户设置失败:', error);
    return {
      dailyGoal: 10,
      relearnEnabled: true,
      autoReview: true,
      soundEnabled: true,
      darkMode: false
    };
  }
};

/**
 * 保存用户设置
 */
export const saveSettings = (settings: any): boolean => {
  try {
    const currentSettings = getSettings();
    const updatedSettings = { ...currentSettings, ...settings };
    Taro.setStorageSync(STORAGE_KEYS.SETTINGS, JSON.stringify(updatedSettings));
    return true;
  } catch (error) {
    console.error('保存用户设置失败:', error);
    return false;
  }
};

/**
 * 更新单个设置项
 */
export const updateSetting = (key: string, value: any): boolean => {
  const settings = getSettings();
  settings[key] = value;
  return saveSettings(settings);
};

// ==================== 掌握程度评分相关 ====================

/**
 * 获取所有词条的掌握程度数据
 */
export const getMasteryScores = (): any => {
  try {
    const data = Taro.getStorageSync(STORAGE_KEYS.MASTERY_SCORES);
    return data ? JSON.parse(data) : {};
  } catch (error) {
    console.error('读取掌握程度数据失败:', error);
    return {};
  }
};

/**
 * 保存掌握程度数据
 */
export const saveMasteryScores = (scores: any): boolean => {
  try {
    Taro.setStorageSync(STORAGE_KEYS.MASTERY_SCORES, JSON.stringify(scores));
    return true;
  } catch (error) {
    console.error('保存掌握程度数据失败:', error);
    return false;
  }
};

/**
 * 获取单个词条的掌握程度
 */
export const getTermMasteryScore = (termId: string): any => {
  const scores = getMasteryScores();
  return scores[termId] || {
    score: 0,
    level: 'unknown',
    lastUpdate: null,
    practiceCount: 0,
    correctCount: 0,
    wrongCount: 0
  };
};

/**
 * 更新词条掌握程度
 */
export const updateTermMasteryScore = (termId: string, isCorrect: boolean, practiceScore = 0): any => {
  const scores = getMasteryScores();
  const current = getTermMasteryScore(termId);
  
  let newScore = current.score;
  
  if (isCorrect) {
    const increment = Math.max(5, 20 - Math.floor(current.score / 10));
    newScore = Math.min(100, current.score + increment);
  } else {
    const decrement = Math.max(3, Math.floor(current.score / 10));
    newScore = Math.max(0, current.score - decrement);
  }
  
  if (practiceScore > 0) {
    newScore = Math.round(current.score * 0.7 + practiceScore * 100 * 0.3);
  }
  
  let level = 'unknown';
  if (newScore >= 80) level = 'mastered';
  else if (newScore >= 50) level = 'familiar';
  else if (newScore >= 20) level = 'learning';
  
  const updated = {
    score: Math.round(newScore),
    level: level,
    lastUpdate: Date.now(),
    practiceCount: current.practiceCount + 1,
    correctCount: current.correctCount + (isCorrect ? 1 : 0),
    wrongCount: current.wrongCount + (isCorrect ? 0 : 1)
  };
  
  scores[termId] = updated;
  saveMasteryScores(scores);
  
  return updated;
};

// ==================== 名词库管理 ====================

/**
 * 存储名词库数据
 */
export const saveTerms = (terms: any[]): boolean => {
  try {
    Taro.setStorageSync(STORAGE_KEYS.TERMS, JSON.stringify(terms));
    return true;
  } catch (error) {
    console.error('保存名词库失败:', error);
    return false;
  }
};

/**
 * 获取名词库数据
 */
export const getTerms = (): any[] => {
  try {
    const data = Taro.getStorageSync(STORAGE_KEYS.TERMS);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('读取名词库失败:', error);
    return [];
  }
};

/**
 * 添加单个名词
 */
export const addTerm = (term: any): boolean => {
  const terms = getTerms();
  const newTerm = {
    keywords: [],
    aiAnalysisStatus: 'pending',
    ...term,
    id: generateId()
  };
  terms.push(newTerm);
  return saveTerms(terms);
};

/**
 * 更新名词
 */
export const updateTerm = (id: string, updates: any): boolean => {
  const terms = getTerms();
  const index = terms.findIndex(t => t.id === id);
  if (index !== -1) {
    terms[index] = { ...terms[index], ...updates };
    return saveTerms(terms);
  }
  return false;
};

/**
 * 删除名词
 */
export const deleteTerm = (id: string): boolean => {
  const terms = getTerms().filter(t => t.id !== id);
  return saveTerms(terms);
};

/**
 * 根据分类获取名词
 */
export const getTermsByCategory = (category: string): any[] => {
  const terms = getTerms();
  return category ? terms.filter(t => t.category === category) : terms;
};

// ==================== 分类管理 ====================

/**
 * 保存分类列表
 */
export const saveCategories = (categories: string[]): boolean => {
  try {
    Taro.setStorageSync(STORAGE_KEYS.CATEGORIES, JSON.stringify(categories));
    return true;
  } catch (error) {
    console.error('保存分类失败:', error);
    return false;
  }
};

/**
 * 获取分类列表
 */
export const getCategories = (): string[] => {
  try {
    const data = Taro.getStorageSync(STORAGE_KEYS.CATEGORIES);
    return data ? JSON.parse(data) : ['默认分类'];
  } catch (error) {
    console.error('读取分类失败:', error);
    return ['默认分类'];
  }
};

/**
 * 添加分类
 */
export const addCategory = (category: string): boolean => {
  const categories = getCategories();
  if (!categories.includes(category)) {
    categories.push(category);
    return saveCategories(categories);
  }
  return false;
};

// ==================== 学习历史管理 ====================

/**
 * 保存学习历史
 */
export const saveStudyHistory = (studyHistory: any): boolean => {
  try {
    Taro.setStorageSync(STORAGE_KEYS.STUDY_HISTORY, JSON.stringify(studyHistory));
    return true;
  } catch (error) {
    console.error('保存学习历史失败:', error);
    return false;
  }
};

/**
 * 获取学习历史
 */
export const getStudyHistory = (): any => {
  try {
    const data = Taro.getStorageSync(STORAGE_KEYS.STUDY_HISTORY);
    return data ? JSON.parse(data) : {};
  } catch (error) {
    console.error('读取学习历史失败:', error);
    return {};
  }
};

// ==================== 数据导入导出 ====================

/**
 * 导出所有数据
 */
export const exportAllData = (): any => {
  return {
    terms: getTerms(),
    categories: getCategories(),
    studyHistory: getStudyHistory(),
    settings: getSettings(),
    masteryScores: getMasteryScores(),
    exportTime: new Date().toISOString()
  };
};

/**
 * 导入数据
 */
export const importData = (data: any): boolean => {
  try {
    if (data.terms) saveTerms(data.terms);
    if (data.categories) saveCategories(data.categories);
    if (data.studyHistory) saveStudyHistory(data.studyHistory);
    if (data.settings) saveSettings(data.settings);
    if (data.masteryScores) saveMasteryScores(data.masteryScores);
    return true;
  } catch (error) {
    console.error('导入数据失败:', error);
    return false;
  }
};

/**
 * 清空所有数据
 */
export const clearAllData = (): boolean => {
  try {
    Object.values(STORAGE_KEYS).forEach(key => {
      if (key !== STORAGE_KEYS.USER_TOKEN && key !== STORAGE_KEYS.USER_INFO) {
        Taro.removeStorageSync(key);
      }
    });
    return true;
  } catch (error) {
    console.error('清空数据失败:', error);
    return false;
  }
};

// ==================== 工具函数 ====================

/**
 * 生成唯一ID
 */
const generateId = (): string => {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
};

/**
 * 获取存储使用情况
 */
export const getStorageInfo = (): any => {
  const terms = getTerms();
  const history = getStudyHistory();
  const scores = getMasteryScores();
  
  return {
    termCount: terms.length,
    categoryCount: getCategories().length,
    studiedTermCount: Object.keys(history).length,
    totalStudyRecords: Object.values(history).reduce((sum: number, records: any) => sum + records.length, 0),
    termsWithKeywords: terms.filter(t => t.keywords && t.keywords.length > 0).length,
    masteredTermCount: Object.values(scores).filter((s: any) => s.level === 'mastered').length,
    weakTermCount: Object.values(scores).filter((s: any) => s.score < 50).length
  };
};

/**
 * 异步保存用户令牌
 */
export const saveUserTokenAsync = async (token: string): Promise<boolean> => {
  try {
    await Taro.setStorage({ key: STORAGE_KEYS.USER_TOKEN, data: token });
    return true;
  } catch (error) {
    console.error('异步保存用户令牌失败:', error);
    return false;
  }
};

/**
 * 异步获取用户令牌
 */
export const getUserTokenAsync = async (): Promise<string | null> => {
  try {
    const res = await Taro.getStorage({ key: STORAGE_KEYS.USER_TOKEN });
    return res.data || null;
  } catch (error) {
    return null;
  }
};
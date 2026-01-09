// jiangsu-exam-memory-system-051131/frontend/src/utils/storage.js

// 本地存储工具，管理名词库和学习记录数据
// 更新：扩展支持用户设置、掌握程度数据、用户登录状态和用户数据管理

const STORAGE_KEYS = {
  TERMS: 'jiangsu_exam_terms',
  CATEGORIES: 'jiangsu_exam_categories',
  STUDY_HISTORY: 'jiangsu_exam_study_history',
  SETTINGS: 'jiangsu_exam_settings',
  MASTERY_SCORES: 'jiangsu_exam_mastery_scores',
  USER_TOKEN: 'jiangsu_exam_user_token',
  USER_INFO: 'jiangsu_exam_user_info',
  USERS_DB: 'jiangsu_exam_users_db'
};

// ==================== 用户认证相关 ====================

/**
 * 保存用户登录令牌
 * @param {string} token - JWT令牌
 * @returns {boolean} 是否保存成功
 */
export const saveUserToken = (token) => {
  try {
    localStorage.setItem(STORAGE_KEYS.USER_TOKEN, token);
    return true;
  } catch (error) {
    console.error('保存用户令牌失败:', error);
    return false;
  }
};

/**
 * 获取用户登录令牌
 * @returns {string|null} JWT令牌
 */
export const getUserToken = () => {
  try {
    return localStorage.getItem(STORAGE_KEYS.USER_TOKEN);
  } catch (error) {
    console.error('获取用户令牌失败:', error);
    return null;
  }
};

/**
 * 移除用户登录令牌（退出登录）
 * @returns {boolean} 是否移除成功
 */
export const removeUserToken = () => {
  try {
    localStorage.removeItem(STORAGE_KEYS.USER_TOKEN);
    return true;
  } catch (error) {
    console.error('移除用户令牌失败:', error);
    return false;
  }
};

/**
 * 保存用户信息
 * @param {Object} userInfo - 用户信息对象
 * @returns {boolean} 是否保存成功
 */
export const saveUserInfo = (userInfo) => {
  try {
    localStorage.setItem(STORAGE_KEYS.USER_INFO, JSON.stringify(userInfo));
    return true;
  } catch (error) {
    console.error('保存用户信息失败:', error);
    return false;
  }
};

/**
 * 获取用户信息
 * @returns {Object|null} 用户信息对象
 */
export const getUserInfo = () => {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.USER_INFO);
    return data ? JSON.parse(data) : null;
  } catch (error) {
    console.error('获取用户信息失败:', error);
    return null;
  }
};

/**
 * 移除用户信息
 * @returns {boolean} 是否移除成功
 */
export const removeUserInfo = () => {
  try {
    localStorage.removeItem(STORAGE_KEYS.USER_INFO);
    return true;
  } catch (error) {
    console.error('移除用户信息失败:', error);
    return false;
  }
};

/**
 * 检查用户是否已登录
 * @returns {boolean} 是否已登录
 */
export const isUserLoggedIn = () => {
  const token = getUserToken();
  const userInfo = getUserInfo();
  return !!(token && userInfo);
};

/**
 * 用户登出（清除所有用户相关数据）
 * @returns {boolean} 是否登出成功
 */
export const logoutUser = () => {
  try {
    removeUserToken();
    removeUserInfo();
    return true;
  } catch (error) {
    console.error('用户登出失败:', error);
    return false;
  }
};

// ==================== 内存用户数据库模拟（前端模拟后端） ====================

/**
 * 获取所有用户（模拟数据库）
 * @returns {Array} 用户数组
 */
export const getAllUsers = () => {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.USERS_DB);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('获取用户数据库失败:', error);
    return [];
  }
};

/**
 * 保存所有用户（模拟数据库）
 * @param {Array} users - 用户数组
 * @returns {boolean} 是否保存成功
 */
export const saveAllUsers = (users) => {
  try {
    localStorage.setItem(STORAGE_KEYS.USERS_DB, JSON.stringify(users));
    return true;
  } catch (error) {
    console.error('保存用户数据库失败:', error);
    return false;
  }
};

/**
 * 注册新用户（前端模拟）
 * @param {string} phone - 手机号
 * @param {string} password - 密码
 * @param {string} nickname - 昵称（可选）
 * @returns {Object} { success: boolean, message: string, user?: Object }
 */
export const registerUser = (phone, password, nickname = '') => {
  try {
    if (!phone || !password) {
      return { success: false, message: '手机号和密码不能为空' };
    }

    const phoneRegex = /^1[3-9]\d{9}$/;
    if (!phoneRegex.test(phone)) {
      return { success: false, message: '手机号格式不正确' };
    }

    if (password.length < 6) {
      return { success: false, message: '密码长度不能少于6位' };
    }

    const users = getAllUsers();
    const existingUser = users.find(u => u.phone === phone);
    
    if (existingUser) {
      return { success: false, message: '该手机号已被注册' };
    }

    const newUser = {
      id: `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      phone,
      password,
      nickname: nickname || `用户${phone.substr(-4)}`,
      createdAt: Date.now(),
      lastLoginAt: null
    };

    users.push(newUser);
    saveAllUsers(users);

    return { 
      success: true, 
      message: '注册成功', 
      user: { id: newUser.id, phone: newUser.phone, nickname: newUser.nickname } 
    };
  } catch (error) {
    console.error('用户注册失败:', error);
    return { success: false, message: '注册失败，请稍后重试' };
  }
};

/**
 * 用户登录（前端模拟）
 * @param {string} phone - 手机号
 * @param {string} password - 密码
 * @returns {Object} { success: boolean, message: string, token?: string, user?: Object }
 */
export const loginUser = (phone, password) => {
  try {
    if (!phone || !password) {
      return { success: false, message: '手机号和密码不能为空' };
    }

    const users = getAllUsers();
    const user = users.find(u => u.phone === phone);

    if (!user) {
      return { success: false, message: '该手机号未注册' };
    }

    if (user.password !== password) {
      return { success: false, message: '密码错误' };
    }

    user.lastLoginAt = Date.now();
    saveAllUsers(users);

    const token = `mock_jwt_${user.id}_${Date.now()}`;
    const userInfo = { 
      id: user.id, 
      phone: user.phone, 
      nickname: user.nickname,
      lastLoginAt: user.lastLoginAt
    };

    saveUserToken(token);
    saveUserInfo(userInfo);

    return { 
      success: true, 
      message: '登录成功', 
      token, 
      user: userInfo 
    };
  } catch (error) {
    console.error('用户登录失败:', error);
    return { success: false, message: '登录失败，请稍后重试' };
  }
};

/**
 * 修改密码
 * @param {string} phone - 手机号
 * @param {string} oldPassword - 旧密码
 * @param {string} newPassword - 新密码
 * @returns {Object} { success: boolean, message: string }
 */
export const changePassword = (phone, oldPassword, newPassword) => {
  try {
    if (!phone || !oldPassword || !newPassword) {
      return { success: false, message: '参数不完整' };
    }

    if (newPassword.length < 6) {
      return { success: false, message: '新密码长度不能少于6位' };
    }

    const users = getAllUsers();
    const userIndex = users.findIndex(u => u.phone === phone);

    if (userIndex === -1) {
      return { success: false, message: '用户不存在' };
    }

    if (users[userIndex].password !== oldPassword) {
      return { success: false, message: '旧密码错误' };
    }

    users[userIndex].password = newPassword;
    saveAllUsers(users);

    return { success: true, message: '密码修改成功，请重新登录' };
  } catch (error) {
    console.error('修改密码失败:', error);
    return { success: false, message: '修改失败，请稍后重试' };
  }
};

// ==================== 用户设置相关 ====================

/**
 * 获取用户设置（默认值）
 * @returns {Object} 用户设置对象
 */
export const getSettings = () => {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.SETTINGS);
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
 * @param {Object} settings - 用户设置对象
 * @returns {boolean} 是否保存成功
 */
export const saveSettings = (settings) => {
  try {
    const currentSettings = getSettings();
    const updatedSettings = { ...currentSettings, ...settings };
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(updatedSettings));
    return true;
  } catch (error) {
    console.error('保存用户设置失败:', error);
    return false;
  }
};

/**
 * 更新单个设置项
 * @param {string} key - 设置项键名
 * @param {any} value - 设置项值
 * @returns {boolean} 是否更新成功
 */
export const updateSetting = (key, value) => {
  const settings = getSettings();
  settings[key] = value;
  return saveSettings(settings);
};

// ==================== 掌握程度评分相关 ====================

/**
 * 获取所有词条的掌握程度数据
 * @returns {Object} { termId: { score, level, lastUpdate, practiceCount } }
 */
export const getMasteryScores = () => {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.MASTERY_SCORES);
    return data ? JSON.parse(data) : {};
  } catch (error) {
    console.error('读取掌握程度数据失败:', error);
    return {};
  }
};

/**
 * 保存掌握程度数据
 * @param {Object} scores - 掌握程度对象
 * @returns {boolean} 是否保存成功
 */
export const saveMasteryScores = (scores) => {
  try {
    localStorage.setItem(STORAGE_KEYS.MASTERY_SCORES, JSON.stringify(scores));
    return true;
  } catch (error) {
    console.error('保存掌握程度数据失败:', error);
    return false;
  }
};

/**
 * 获取单个词条的掌握程度
 * @param {string} termId - 词条ID
 * @returns {Object} { score, level, lastUpdate, practiceCount }
 */
export const getTermMasteryScore = (termId) => {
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
 * 更新词条掌握程度（核心函数）
 * @param {string} termId - 词条ID
 * @param {boolean} isCorrect - 本次练习是否正确
 * @param {number} practiceScore - 本次练习得分（0-1）
 * @returns {Object} 更新后的掌握程度对象
 */
export const updateTermMasteryScore = (termId, isCorrect, practiceScore = 0) => {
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

/**
 * 批量更新掌握程度（用于抽背模式）
 * @param {Array} results - [{ termId, isCorrect, practiceScore }]
 * @returns {boolean} 是否更新成功
 */
export const batchUpdateMasteryScores = (results) => {
  try {
    results.forEach(({ termId, isCorrect, practiceScore }) => {
      updateTermMasteryScore(termId, isCorrect, practiceScore);
    });
    return true;
  } catch (error) {
    console.error('批量更新掌握程度失败:', error);
    return false;
  }
};

/**
 * 获取按掌握程度排序的词条列表
 * @param {string} sortBy - 'asc' | 'desc'
 * @returns {Array} 排序后的词条ID数组
 */
export const getTermsSortedByMastery = (sortBy = 'asc') => {
  const scores = getMasteryScores();
  const terms = getTerms();
  
  const termScores = terms.map(term => ({
    id: term.id,
    term: term.term,
    score: scores[term.id]?.score || 0,
    level: scores[term.id]?.level || 'unknown'
  }));
  
  termScores.sort((a, b) => 
    sortBy === 'asc' ? a.score - b.score : b.score - a.score
  );
  
  return termScores;
};

/**
 * 获取需要加强练习的词条（掌握度 < 50）
 * @returns {Array} 词条对象数组
 */
export const getWeakTerms = () => {
  const scores = getMasteryScores();
  const terms = getTerms();
  
  return terms.filter(term => {
    const masteryScore = scores[term.id]?.score || 0;
    return masteryScore < 50;
  });
};

/**
 * 获取已掌握的词条（掌握度 >= 80）
 * @returns {Array} 词条对象数组
 */
export const getMasteredTerms = () => {
  const scores = getMasteryScores();
  const terms = getTerms();
  
  return terms.filter(term => {
    const masteryScore = scores[term.id]?.score || 0;
    return masteryScore >= 80;
  });
};

/**
 * 重置某个词条的掌握程度（用于"重新练习"功能）
 * @param {string} termId - 词条ID
 * @returns {boolean} 是否重置成功
 */
export const resetTermMastery = (termId) => {
  const scores = getMasteryScores();
  if (scores[termId]) {
    scores[termId] = {
      score: 0,
      level: 'unknown',
      lastUpdate: Date.now(),
      practiceCount: 0,
      correctCount: 0,
      wrongCount: 0
    };
    return saveMasteryScores(scores);
  }
  return false;
};

/**
 * 批量重置掌握程度
 * @param {Array} termIds - 词条ID数组
 * @returns {boolean} 是否重置成功
 */
export const batchResetMastery = (termIds) => {
  try {
    termIds.forEach(id => resetTermMastery(id));
    return true;
  } catch (error) {
    console.error('批量重置掌握程度失败:', error);
    return false;
  }
};

// ==================== 原有功能（保持兼容） ====================

/**
 * 存储名词库数据
 * @param {Array} terms - 名词数组
 */
export const saveTerms = (terms) => {
  try {
    localStorage.setItem(STORAGE_KEYS.TERMS, JSON.stringify(terms));
    return true;
  } catch (error) {
    console.error('保存名词库失败:', error);
    return false;
  }
};

/**
 * 获取名词库数据
 * @returns {Array} 名词数组
 */
export const getTerms = () => {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.TERMS);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('读取名词库失败:', error);
    return [];
  }
};

/**
 * 添加单个名词
 * @param {Object} term - 名词对象
 */
export const addTerm = (term) => {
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
 * @param {string} id - 名词ID
 * @param {Object} updates - 更新内容
 */
export const updateTerm = (id, updates) => {
  const terms = getTerms();
  const index = terms.findIndex(t => t.id === id);
  if (index !== -1) {
    terms[index] = { ...terms[index], ...updates };
    return saveTerms(terms);
  }
  return false;
};

/**
 * 专门更新名词的关键词数据
 * @param {string} id - 名词ID
 * @param {Array} keywords - 关键词数组
 * @param {boolean} isAI - 是否由AI生成的
 */
export const updateTermKeywords = (id, keywords, isAI = false) => {
  const updates = { 
    keywords: Array.isArray(keywords) ? keywords : [],
    aiAnalysisStatus: isAI ? 'completed' : 'manual'
  };
  return updateTerm(id, updates);
};

/**
 * 获取特定名词的关键词
 * @param {string} id - 名词ID
 * @returns {Array} 关键词数组
 */
export const getTermKeywords = (id) => {
  const terms = getTerms();
  const term = terms.find(t => t.id === id);
  return term && Array.isArray(term.keywords) ? term.keywords : [];
};

/**
 * 删除名词
 * @param {string} id - 名词ID
 */
export const deleteTerm = (id) => {
  const terms = getTerms().filter(t => t.id !== id);
  return saveTerms(terms);
};

/**
 * 批量删除名词
 * @param {Array} ids - 名词ID数组
 */
export const batchDeleteTerms = (ids) => {
  const terms = getTerms().filter(t => !ids.includes(t.id));
  return saveTerms(terms);
};

/**
 * 根据分类获取名词
 * @param {string} category - 分类名称
 */
export const getTermsByCategory = (category) => {
  const terms = getTerms();
  return category ? terms.filter(t => t.category === category) : terms;
};

/**
 * 保存分类列表
 * @param {Array} categories - 分类数组
 */
export const saveCategories = (categories) => {
  try {
    localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(categories));
    return true;
  } catch (error) {
    console.error('保存分类失败:', error);
    return false;
  }
};

/**
 * 获取分类列表
 * @returns {Array} 分类数组
 */
export const getCategories = () => {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.CATEGORIES);
    return data ? JSON.parse(data) : ['默认分类'];
  } catch (error) {
    console.error('读取分类失败:', error);
    return ['默认分类'];
  }
};

/**
 * 添加分类
 * @param {string} category - 分类名称
 */
export const addCategory = (category) => {
  const categories = getCategories();
  if (!categories.includes(category)) {
    categories.push(category);
    return saveCategories(categories);
  }
  return false;
};

/**
 * 删除分类
 * @param {string} category - 分类名称
 */
export const deleteCategory = (category) => {
  const categories = getCategories().filter(c => c !== category);
  const terms = getTerms().map(t => 
    t.category === category ? { ...t, category: '默认分类' } : t
  );
  saveTerms(terms);
  return saveCategories(categories);
};

/**
 * 保存学习历史
 * @param {Object} studyHistory - 学习历史对象
 */
export const saveStudyHistory = (studyHistory) => {
  try {
    localStorage.setItem(STORAGE_KEYS.STUDY_HISTORY, JSON.stringify(studyHistory));
    return true;
  } catch (error) {
    console.error('保存学习历史失败:', error);
    return false;
  }
};

/**
 * 获取学习历史
 * @returns {Object} 学习历史对象
 */
export const getStudyHistory = () => {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.STUDY_HISTORY);
    return data ? JSON.parse(data) : {};
  } catch (error) {
    console.error('读取学习历史失败:', error);
    return {};
  }
};

/**
 * 获取某个名词的学习记录
 * @param {string} termId - 名词ID
 */
export const getTermStudyRecords = (termId) => {
  const history = getStudyHistory();
  return history[termId] || [];
};

/**
 * 清空所有数据
 */
export const clearAllData = () => {
  try {
    Object.values(STORAGE_KEYS).forEach(key => {
      if (key !== STORAGE_KEYS.USER_TOKEN && 
          key !== STORAGE_KEYS.USER_INFO && 
          key !== STORAGE_KEYS.USERS_DB) {
        localStorage.removeItem(key);
      }
    });
    return true;
  } catch (error) {
    console.error('清空数据失败:', error);
    return false;
  }
};

/**
 * 导出所有数据
 * @returns {Object} 包含所有数据的对象
 */
export const exportAllData = () => {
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
 * @param {Object} data - 导入的数据对象
 */
export const importData = (data) => {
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
 * 生成唯一ID
 * @returns {string} 唯一标识符
 */
const generateId = () => {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
};

/**
 * 获取存储使用情况
 * @returns {Object} 存储使用信息
 */
export const getStorageInfo = () => {
  const terms = getTerms();
  const history = getStudyHistory();
  const scores = getMasteryScores();
  
  return {
    termCount: terms.length,
    categoryCount: getCategories().length,
    studiedTermCount: Object.keys(history).length,
    totalStudyRecords: Object.values(history).reduce((sum, records) => sum + records.length, 0),
    termsWithKeywords: terms.filter(t => t.keywords && t.keywords.length > 0).length,
    masteredTermCount: Object.values(scores).filter(s => s.level === 'mastered').length,
    weakTermCount: Object.values(scores).filter(s => s.score < 50).length
  };
};
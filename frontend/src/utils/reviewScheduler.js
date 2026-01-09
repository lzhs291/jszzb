// jiangsu-exam-memory-system-051131/frontend/src/utils/reviewScheduler.js

/**
 * 艾宾浩斯记忆曲线复习调度工具
 * 实现复习时间计算、难度调整、学习记录管理等功能
 */

// 艾宾浩斯记忆曲线复习间隔（单位：分钟）
const EBBINGHAUS_INTERVALS = [
  20,           // 20分钟后
  60,           // 1小时后
  1440,         // 1天后
  2880,         // 2天后
  5760,         // 4天后
  10080,        // 7天后
  21600         // 15天后
];

// 档位定义
const LEVELS = {
  EASY: 'easy',
  MEDIUM: 'medium',
  HARD: 'hard'
};

// 相似度阈值（80%以上视为掌握）
const MASTERY_THRESHOLD = 0.8;

/**
 * 计算下一次复习时间
 * @param {number} reviewCount - 当前复习次数（从0开始）
 * @param {number} lastReviewTime - 上次复习时间戳（毫秒）
 * @returns {number} 下次复习时间戳（毫秒）
 */
export const calculateNextReviewTime = (reviewCount, lastReviewTime) => {
  const intervalIndex = Math.min(reviewCount, EBBINGHAUS_INTERVALS.length - 1);
  const intervalMinutes = EBBINGHAUS_INTERVALS[intervalIndex];
  return lastReviewTime + (intervalMinutes * 60 * 1000);
};

/**
 * 根据学习记录推荐下次复习档位
 * @param {Array} studyRecords - 某个名词的学习记录数组 [{level, score, timestamp}]
 * @returns {string} 推荐档位 (easy/medium/hard)
 */
export const recommendNextLevel = (studyRecords) => {
  if (!studyRecords || studyRecords.length === 0) {
    return LEVELS.EASY;
  }

  // 获取最近2次记录
  const recentRecords = studyRecords.slice(-2);
  const currentLevel = recentRecords[0]?.level || LEVELS.EASY;
  
  // 如果最近2次都通过（>=80%），提升难度
  const allPassed = recentRecords.every(r => r.score >= MASTERY_THRESHOLD);

  if (allPassed && recentRecords.length >= 2) {
    if (currentLevel === LEVELS.EASY) return LEVELS.MEDIUM;
    if (currentLevel === LEVELS.MEDIUM) return LEVELS.HARD;
    return LEVELS.HARD;
  }

  // 如果最近有失败（<60%），降低难度
  const anyFailed = recentRecords.some(r => r.score < 0.6);
  if (anyFailed) {
    if (currentLevel === LEVELS.HARD) return LEVELS.MEDIUM;
    if (currentLevel === LEVELS.MEDIUM) return LEVELS.EASY;
  }

  return currentLevel;
};

/**
 * 获取待复习的名词列表
 * @param {Array} terms - 所有名词数据
 * @param {Object} studyHistory - 学习历史记录 { termId: [{level, score, timestamp, userInput}] }
 * @returns {Array} 需要复习的名词列表（按优先级排序）
 */
export const getDueReviews = (terms, studyHistory) => {
  const now = Date.now();
  const dueTerms = [];

  terms.forEach(term => {
    const records = studyHistory[term.id] || [];
    
    // 如果从未学习过，优先级最高
    if (records.length === 0) {
      dueTerms.push({
        ...term,
        level: LEVELS.EASY,
        dueTime: now,
        isNew: true,
        priority: 1000
      });
      return;
    }

    // 获取最后一次学习记录
    const lastRecord = records[records.length - 1];
    const nextReviewTime = calculateNextReviewTime(
      records.length - 1,
      lastRecord.timestamp
    );

    // 如果到了复习时间
    if (now >= nextReviewTime) {
      // 计算优先级（超时越久优先级越高）
      const overdueDays = (now - nextReviewTime) / (1000 * 60 * 60 * 24);
      const priority = 100 + Math.floor(overdueDays * 10);

      dueTerms.push({
        ...term,
        level: recommendNextLevel(records),
        dueTime: nextReviewTime,
        isNew: false,
        priority: priority,
        overdueDays: Math.floor(overdueDays)
      });
    }
  });

  // 按优先级降序排序
  return dueTerms.sort((a, b) => b.priority - a.priority);
};

/**
 * 记录学习结果
 * @param {string} termId - 名词ID
 * @param {string} level - 档位 (easy/medium/hard)
 * @param {number} score - 相似度分数 (0-1)
 * @param {string} userInput - 用户输入的内容
 * @param {Object} studyHistory - 学习历史对象
 * @returns {Object} 更新后的学习历史
 */
export const recordStudyResult = (termId, level, score, userInput, studyHistory) => {
  const newHistory = { ...studyHistory };
  
  if (!newHistory[termId]) {
    newHistory[termId] = [];
  }

  newHistory[termId].push({
    level,
    score,
    userInput: userInput || '',
    timestamp: Date.now(),
    passed: score >= 0.6
  });

  return newHistory;
};

/**
 * 检查是否需要显示复习提醒
 * @param {Array} terms - 所有名词
 * @param {Object} studyHistory - 学习历史
 * @returns {Object} 提醒信息 { hasDue, count, nextDueTime, terms }
 */
export const checkReviewReminder = (terms, studyHistory) => {
  const dueTerms = getDueReviews(terms, studyHistory);
  
  return {
    hasDue: dueTerms.length > 0,
    count: dueTerms.length,
    nextDueTime: dueTerms[0]?.dueTime || null,
    terms: dueTerms.slice(0, 5) // 最多返回前5个
  };
};

/**
 * 获取名词的掌握状态
 * @param {string} termId - 名词ID
 * @param {Object} studyHistory - 学习历史
 * @returns {Object} 掌握状态信息 { status, level, avgScore }
 */
export const getTermMasteryStatus = (termId, studyHistory) => {
  const records = studyHistory[termId] || [];
  
  if (records.length === 0) {
    return { status: 'not_started', level: LEVELS.EASY };
  }

  // 计算最近3次的平均分
  const recentRecords = records.slice(-3);
  const avgScore = recentRecords.reduce((sum, r) => sum + r.score, 0) / recentRecords.length;
  const currentLevel = records[records.length - 1].level;

  // 判断掌握状态
  if (currentLevel === LEVELS.HARD && avgScore >= MASTERY_THRESHOLD) {
    return { status: 'mastered', level: currentLevel, avgScore };
  }
  
  if (avgScore >= MASTERY_THRESHOLD) {
    return { status: 'learning', level: currentLevel, avgScore };
  }

  return { status: 'struggling', level: currentLevel, avgScore };
};

/**
 * 获取名词的学习统计信息
 * @param {string} termId - 名词ID
 * @param {Object} studyHistory - 学习历史
 * @returns {Object} 统计信息
 */
export const getTermStatistics = (termId, studyHistory) => {
  const records = studyHistory[termId] || [];
  
  if (records.length === 0) {
    return {
      totalPractices: 0,
      passCount: 0,
      failCount: 0,
      avgScore: 0,
      bestScore: 0,
      lastPracticeTime: null,
      nextReviewTime: null,
      currentStreak: 0
    };
  }

  const passCount = records.filter(r => r.passed).length;
  const failCount = records.length - passCount;
  const avgScore = records.reduce((sum, r) => sum + r.score, 0) / records.length;
  const bestScore = Math.max(...records.map(r => r.score));
  const lastRecord = records[records.length - 1];
  const nextReviewTime = calculateNextReviewTime(records.length - 1, lastRecord.timestamp);

  // 计算连续通过次数
  let currentStreak = 0;
  for (let i = records.length - 1; i >= 0; i--) {
    if (records[i].passed) {
      currentStreak++;
    } else {
      break;
    }
  }

  return {
    totalPractices: records.length,
    passCount,
    failCount,
    avgScore: Math.round(avgScore * 100),
    bestScore: Math.round(bestScore * 100),
    lastPracticeTime: lastRecord.timestamp,
    nextReviewTime,
    currentStreak,
    passRate: Math.round((passCount / records.length) * 100)
  };
};

/**
 * 手动调整熟练度（当AI判断错误时）
 * @param {string} termId - 名词ID
 * @param {Object} studyHistory - 学习历史
 * @param {number} adjustment - 调整值（默认+10）
 * @returns {Object} 更新后的学习历史
 */
export const adjustProficiency = (termId, studyHistory, adjustment = 0.1) => {
  const newHistory = { ...studyHistory };
  
  if (!newHistory[termId] || newHistory[termId].length === 0) {
    return newHistory;
  }

  // 获取最后一次记录并调整分数
  const lastIndex = newHistory[termId].length - 1;
  const lastRecord = newHistory[termId][lastIndex];
  
  // 将分数提升（最多到1.0）
  const adjustedScore = Math.min(1.0, lastRecord.score + adjustment);
  
  newHistory[termId][lastIndex] = {
    ...lastRecord,
    score: adjustedScore,
    passed: adjustedScore >= 0.6,
    manualAdjustment: true,
    adjustmentReason: 'AI搞错了，我已经会啦'
  };

  return newHistory;
};

/**
 * 格式化时间间隔显示
 * @param {number} milliseconds - 时间间隔（毫秒）
 * @returns {string} 格式化的时间字符串
 */
export const formatTimeInterval = (milliseconds) => {
  const minutes = Math.floor(milliseconds / (1000 * 60));
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) return `${days}天`;
  if (hours > 0) return `${hours}小时`;
  if (minutes > 0) return `${minutes}分钟`;
  return '刚刚';
};

/**
 * 格式化下次复习时间显示
 * @param {number} nextReviewTime - 下次复习时间戳
 * @returns {string} 格式化的时间字符串
 */
export const formatNextReviewTime = (nextReviewTime) => {
  if (!nextReviewTime) return '无需复习';
  
  const now = Date.now();
  const diff = nextReviewTime - now;
  
  if (diff <= 0) return '现在';
  
  return `${formatTimeInterval(diff)}后`;
};
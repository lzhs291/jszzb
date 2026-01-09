// jiangsu-exam-memory-system-051131/frontend/src/utils/scoreCalculator.js

/**
 * 动态掌握程度统计工具
 * 基于练习结果更新词条评分，支持多维度评分算法
 * 核心功能：根据答题正确率、练习次数、时间间隔等因素动态调整掌握程度
 */

/**
 * 计算单次练习的得分增量
 * @param {boolean} isCorrect - 本次是否回答正确
 * @param {number} currentScore - 当前掌握评分 (0-100)
 * @param {number} practiceScore - 本次练习的详细得分 (0-1)
 * @returns {number} 评分增量（可能为负）
 */
export const calculateScoreDelta = (isCorrect, currentScore, practiceScore = 0) => {
  if (isCorrect) {
    // 答对：根据当前水平递增（越高增幅越小，避免虚高）
    const baseIncrement = 20;
    const decayFactor = Math.floor(currentScore / 10);
    const increment = Math.max(3, baseIncrement - decayFactor * 2);
    return increment;
  } else {
    // 答错：根据当前水平递减（越低减幅越小，避免过度惩罚）
    const baseDecrement = 15;
    const protectionFactor = Math.floor((100 - currentScore) / 20);
    const decrement = Math.max(5, baseDecrement - protectionFactor * 2);
    return -decrement;
  }
};

/**
 * 根据详细得分进行微调
 * @param {number} baseScore - 基础评分
 * @param {number} practiceScore - 本次练习得分 (0-1)
 * @returns {number} 调整后的评分
 */
export const adjustScoreByPractice = (baseScore, practiceScore) => {
  if (practiceScore > 0 && practiceScore < 1) {
    // 使用加权平均：当前分数占70%，本次得分占30%
    return Math.round(baseScore * 0.7 + practiceScore * 100 * 0.3);
  }
  return baseScore;
};

/**
 * 计算掌握等级
 * @param {number} score - 掌握评分 (0-100)
 * @returns {string} 掌握等级
 */
export const calculateMasteryLevel = (score) => {
  if (score >= 85) return 'mastered';   // 已掌握
  if (score >= 60) return 'familiar';   // 熟悉
  if (score >= 30) return 'learning';   // 学习中
  return 'unknown';                     // 未知/需加强
};

/**
 * 计算连续正确奖励
 * @param {number} consecutiveCorrect - 连续正确次数
 * @returns {number} 奖励分数
 */
export const calculateStreakBonus = (consecutiveCorrect) => {
  if (consecutiveCorrect >= 5) return 10;
  if (consecutiveCorrect >= 3) return 5;
  return 0;
};

/**
 * 计算时间衰减惩罚
 * @param {number} lastPracticeTime - 上次练习时间戳
 * @returns {number} 衰减惩罚分数（负数）
 */
export const calculateTimeDecay = (lastPracticeTime) => {
  if (!lastPracticeTime) return 0;
  
  const now = Date.now();
  const daysPassed = (now - lastPracticeTime) / (1000 * 60 * 60 * 24);
  
  // 超过7天未练习，每天扣1分（最多扣10分）
  if (daysPassed > 7) {
    const decayDays = Math.min(daysPassed - 7, 10);
    return -Math.floor(decayDays);
  }
  
  return 0;
};

/**
 * 核心函数：更新词条掌握评分
 * @param {Object} currentMastery - 当前掌握数据
 * @param {boolean} isCorrect - 本次是否正确
 * @param {number} practiceScore - 本次详细得分 (0-1)
 * @returns {Object} 更新后的掌握数据
 */
export const updateTermScore = (currentMastery, isCorrect, practiceScore = 0) => {
  const {
    score = 0,
    practiceCount = 0,
    correctCount = 0,
    wrongCount = 0,
    lastUpdate = null,
    consecutiveCorrect = 0,
    consecutiveWrong = 0
  } = currentMastery;

  // 1. 计算基础增量
  let newScore = score + calculateScoreDelta(isCorrect, score, practiceScore);

  // 2. 根据详细得分微调
  if (practiceScore > 0) {
    newScore = adjustScoreByPractice(newScore, practiceScore);
  }

  // 3. 连续正确奖励
  const newConsecutiveCorrect = isCorrect ? consecutiveCorrect + 1 : 0;
  const newConsecutiveWrong = isCorrect ? 0 : consecutiveWrong + 1;
  const streakBonus = calculateStreakBonus(newConsecutiveCorrect);
  newScore += streakBonus;

  // 4. 时间衰减惩罚（仅在答错时应用）
  if (!isCorrect && lastUpdate) {
    const timeDecay = calculateTimeDecay(lastUpdate);
    newScore += timeDecay;
  }

  // 5. 边界保护
  newScore = Math.max(0, Math.min(100, newScore));

  // 6. 计算掌握等级
  const level = calculateMasteryLevel(newScore);

  // 7. 返回更新后的数据
  return {
    score: Math.round(newScore),
    level,
    practiceCount: practiceCount + 1,
    correctCount: correctCount + (isCorrect ? 1 : 0),
    wrongCount: wrongCount + (isCorrect ? 0 : 1),
    lastUpdate: Date.now(),
    consecutiveCorrect: newConsecutiveCorrect,
    consecutiveWrong: newConsecutiveWrong,
    accuracy: Math.round(((correctCount + (isCorrect ? 1 : 0)) / (practiceCount + 1)) * 100)
  };
};

/**
 * 批量更新多个词条的评分（用于抽背模式）
 * @param {Array} results - [{termId, isCorrect, practiceScore, currentMastery}]
 * @returns {Object} { termId: updatedMastery, ... }
 */
export const batchUpdateScores = (results) => {
  const updates = {};
  
  results.forEach(({ termId, isCorrect, practiceScore, currentMastery }) => {
    updates[termId] = updateTermScore(currentMastery, isCorrect, practiceScore);
  });
  
  return updates;
};

/**
 * 计算整体学习进度
 * @param {Object} masteryScores - 所有词条的掌握数据
 * @returns {Object} 整体统计信息
 */
export const calculateOverallProgress = (masteryScores) => {
  const terms = Object.values(masteryScores);
  
  if (terms.length === 0) {
    return {
      averageScore: 0,
      masteredCount: 0,
      learningCount: 0,
      weakCount: 0,
      totalPracticeCount: 0,
      overallAccuracy: 0
    };
  }
  
  const totalScore = terms.reduce((sum, t) => sum + (t.score || 0), 0);
  const totalPracticeCount = terms.reduce((sum, t) => sum + (t.practiceCount || 0), 0);
  const totalCorrectCount = terms.reduce((sum, t) => sum + (t.correctCount || 0), 0);
  
  return {
    averageScore: Math.round(totalScore / terms.length),
    masteredCount: terms.filter(t => t.level === 'mastered').length,
    learningCount: terms.filter(t => t.level === 'learning' || t.level === 'familiar').length,
    weakCount: terms.filter(t => t.level === 'unknown').length,
    totalPracticeCount,
    overallAccuracy: totalPracticeCount > 0 
      ? Math.round((totalCorrectCount / totalPracticeCount) * 100) 
      : 0
  };
};

/**
 * 推荐下次练习的词条
 * @param {Array} terms - 所有词条数组
 * @param {Object} masteryScores - 掌握评分对象
 * @param {number} count - 推荐数量
 * @returns {Array} 推荐的词条ID数组
 */
export const recommendPracticeTerms = (terms, masteryScores, count = 10) => {
  // 优先级：未练习 > 掌握度低 > 长时间未练习
  const scoredTerms = terms.map(term => {
    const mastery = masteryScores[term.id] || { score: 0, lastUpdate: null, practiceCount: 0 };
    
    // 计算推荐优先级（分数越高越优先）
    let priority = 0;
    
    // 1. 未练习过的词条（最高优先级）
    if (mastery.practiceCount === 0) {
      priority += 1000;
    }
    
    // 2. 掌握度低的词条
    priority += (100 - mastery.score) * 5;
    
    // 3. 长时间未练习的词条
    if (mastery.lastUpdate) {
      const daysSinceLastPractice = (Date.now() - mastery.lastUpdate) / (1000 * 60 * 60 * 24);
      priority += Math.min(daysSinceLastPractice * 10, 200);
    }
    
    return {
      termId: term.id,
      priority,
      score: mastery.score,
      level: mastery.level || 'unknown'
    };
  });
  
  // 按优先级降序排序，取前count个
  scoredTerms.sort((a, b) => b.priority - a.priority);
  
  return scoredTerms.slice(0, count).map(t => t.termId);
};

/**
 * 生成学习报告
 * @param {Object} masteryScores - 掌握评分对象
 * @param {Array} recentPractice - 最近练习记录
 * @returns {Object} 学习报告
 */
export const generateLearningReport = (masteryScores, recentPractice = []) => {
  const progress = calculateOverallProgress(masteryScores);
  
  // 计算本周练习统计
  const oneWeekAgo = Date.now() - (7 * 24 * 60 * 60 * 1000);
  const weeklyPractice = recentPractice.filter(p => p.timestamp >= oneWeekAgo);
  
  return {
    ...progress,
    weeklyPracticeCount: weeklyPractice.length,
    weeklyAccuracy: weeklyPractice.length > 0
      ? Math.round((weeklyPractice.filter(p => p.isCorrect).length / weeklyPractice.length) * 100)
      : 0,
    studyStreak: calculateStudyStreak(recentPractice),
    recommendations: []
  };
};

/**
 * 计算学习连续天数
 * @param {Array} recentPractice - 最近练习记录
 * @returns {number} 连续天数
 */
const calculateStudyStreak = (recentPractice) => {
  if (recentPractice.length === 0) return 0;
  
  // 按日期倒序排序
  const sortedPractice = [...recentPractice].sort((a, b) => b.timestamp - a.timestamp);
  
  let streak = 0;
  let currentDate = new Date().toDateString();
  
  for (const practice of sortedPractice) {
    const practiceDate = new Date(practice.timestamp).toDateString();
    
    if (practiceDate === currentDate) {
      streak++;
      // 移到前一天
      const prevDay = new Date(new Date(currentDate).getTime() - 24 * 60 * 60 * 1000);
      currentDate = prevDay.toDateString();
    } else {
      break;
    }
  }
  
  return Math.ceil(streak / 5); // 每5次练习算1天（粗略估计）
};

/**
 * 导出评分数据（用于数据分析）
 * @param {Object} masteryScores - 掌握评分对象
 * @returns {string} CSV格式字符串
 */
export const exportScoresAsCSV = (masteryScores) => {
  let csv = 'TermID,Score,Level,PracticeCount,Accuracy,LastUpdate\n';
  
  Object.entries(masteryScores).forEach(([termId, data]) => {
    csv += `${termId},${data.score},${data.level},${data.practiceCount},${data.accuracy || 0},${data.lastUpdate}\n`;
  });
  
  return csv;
};
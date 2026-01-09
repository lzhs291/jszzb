/**
 * 答案比对工具 - 基于AI关键词的智能评估
 * 实现：基于关键词覆盖率 + 内容相似度（不强制语序）
 * 文件：jiangsu-exam-memory-system-051131/frontend/src/utils/answerCompare.js
 */

/**
 * 计算两个字符串的Levenshtein距离（编辑距离）
 * 用于基础的拼写容错检查
 */
const levenshteinDistance = (str1, str2) => {
  const len1 = str1.length;
  const len2 = str2.length;
  
  const matrix = Array(len2 + 1).fill(null).map(() => Array(len1 + 1).fill(null));

  for (let i = 0; i <= len1; i += 1) matrix[0][i] = i;
  for (let j = 0; j <= len2; j += 1) matrix[j][0] = j;

  for (let j = 1; j <= len2; j += 1) {
    for (let i = 1; i <= len1; i += 1) {
      const indicator = str1[i - 1] === str2[j - 1] ? 0 : 1;
      matrix[j][i] = Math.min(
        matrix[j][i - 1] + 1, // deletion
        matrix[j - 1][i] + 1, // insertion
        matrix[j - 1][i - 1] + indicator // substitution
      );
    }
  }
  return matrix[len2][len1];
};

/**
 * 文本分词与清洗工具
 * 将文本转换为Token数组，支持中英文混合
 * 移除标点符号，统一小写
 */
const tokenize = (text) => {
  if (!text) return [];
  // 移除常见标点符号，保留中文、英文、数字
  const cleanText = text.toLowerCase().replace(/[^\u4e00-\u9fa5a-z0-9]/g, ' ');
  // 按空格分割，并过滤空项
  const tokens = cleanText.split(/\s+/).filter(t => t.length > 0);
  
  // 对于连续的中文，如果被错误分割，这里暂不做复杂NLP处理，
  // 依赖Jaccard算法对字符级或短语级的覆盖能力。
  // 为了增强对中文的支持，我们将长中文串也拆分为单字或二字词可能更好，
  // 但考虑到关键词匹配是核心，这里保持基于“分词”或“原词”的逻辑。
  return tokens;
};

/**
 * 计算 Jaccard 相似度系数
 * 适用于不考虑语序的集合相似度计算
 * @param {string} str1 
 * @param {string} str2 
 * @returns {number} 0-1 之间的相似度
 */
const calculateJaccardSimilarity = (str1, str2) => {
  // 针对中文环境优化：使用字符级 Bi-gram (二元分词) 来模拟语义重叠
  // 这样 "我是学生" 和 "学生是我" 能有较高相似度
  const getBigrams = (str) => {
    const s = str.replace(/\s+/g, '').toLowerCase();
    const bigrams = new Set();
    for (let i = 0; i < s.length - 1; i++) {
      bigrams.add(s.substring(i, i + 2));
    }
    return bigrams;
  };

  const set1 = getBigrams(str1);
  const set2 = getBigrams(str2);

  if (set1.size === 0 && set2.size === 0) return 1;
  if (set1.size === 0 || set2.size === 0) return 0;

  const intersection = new Set([...set1].filter(x => set2.has(x)));
  const union = new Set([...set1, ...set2]);

  return intersection.size / union.size;
};

/**
 * 检查关键词命中情况
 * @param {string} userAnswer 
 * @param {Array<string>} keywords 
 */
const checkKeywords = (userAnswer, keywords = []) => {
  if (!keywords || keywords.length === 0) {
    return { matched: [], missed: [], coverage: 0 };
  }

  const normalizedUserAnswer = userAnswer.toLowerCase();
  
  const matched = [];
  const missed = [];

  keywords.forEach(kw => {
    // 简单包含检查，未来可扩展为模糊匹配
    if (normalizedUserAnswer.includes(kw.toLowerCase())) {
      matched.push(kw);
    } else {
      missed.push(kw);
    }
  });

  return {
    matched,
    missed,
    coverage: matched.length / keywords.length
  };
};

/**
 * 智能答案比对主函数
 * @param {string} userAnswer 用户答案
 * @param {string} standardAnswer 标准答案
 * @param {Array<string>} aiKeywords AI提取的核心关键词（可选）
 * @returns {Object} 详细评分报告
 */
export const compareAnswers = (userAnswer, standardAnswer, aiKeywords = []) => {
  if (!userAnswer || !standardAnswer) {
    return {
      score: 0,
      similarity: 0,
      passed: false,
      keywordsAnalysis: { total: 0, matched: [], missed: [], coverage: 0 },
      evaluation: '无答案',
      feedback: '请输入有效内容'
    };
  }

  // 1. 计算基础文本相似度 (Jaccard系数，不强求语序)
  const similarityScore = calculateJaccardSimilarity(userAnswer, standardAnswer);

  // 2. 关键词分析
  // 如果没有传入关键词，尝试从标准答案简单提取（兜底策略）
  const effectiveKeywords = (aiKeywords && aiKeywords.length > 0) 
    ? aiKeywords 
    : extractSimpleKeywords(standardAnswer);

  const keywordResult = checkKeywords(userAnswer, effectiveKeywords);

  // 3. 综合评分计算
  // 策略：如果有关键词，关键词权重占 70%，整体相似度占 30%
  // 如果没有关键词，整体相似度占 100%
  let finalScore = 0;
  
  if (effectiveKeywords.length > 0) {
    finalScore = (keywordResult.coverage * 0.7) + (similarityScore * 0.3);
    
    // 修正：如果关键词全部命中，即使废话较多，分数也不应太低，保底 0.85
    if (keywordResult.coverage === 1) {
      finalScore = Math.max(finalScore, 0.85);
    }
  } else {
    finalScore = similarityScore;
  }

  // 4. 判定结果
  const isPassed = finalScore >= 0.6;
  
  // 5. 生成评价
  let evaluation = '需加强';
  if (finalScore >= 0.9) evaluation = '完美';
  else if (finalScore >= 0.8) evaluation = '优秀';
  else if (finalScore >= 0.6) evaluation = '合格';

  return {
    score: parseFloat(finalScore.toFixed(2)),
    similarity: parseFloat(similarityScore.toFixed(2)),
    passed: isPassed,
    keywordsAnalysis: {
      total: effectiveKeywords.length,
      matched: keywordResult.matched,
      missed: keywordResult.missed,
      coverage: parseFloat(keywordResult.coverage.toFixed(2))
    },
    evaluation,
    // 差异分析保留用于高亮显示（这里简化返回对象，UI层可能需要具体位置）
    differences: {
      // 仅用于UI高亮红绿色的辅助数据
      missingCount: keywordResult.missed.length,
      extraCount: 0 // 简化处理，暂不计算多余词
    }
  };
};

/**
 * 简单关键词提取（兜底策略）
 * 当没有AI关键词时，提取长词作为临时关键词
 */
const extractSimpleKeywords = (text) => {
  if (!text) return [];
  // 移除标点
  const clean = text.replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, ' ');
  // 简单分词
  const words = clean.split(/\s+/).filter(w => w.length >= 2);
  // 排序取最长的3个词
  const sorted = [...new Set(words)].sort((a, b) => b.length - a.length);
  return sorted.slice(0, 3);
};

/**
 * 高亮差异生成器
 * 用于在UI上显示标准答案，并标记用户漏掉的关键词
 */
export const highlightMissingKeywords = (standardAnswer, missedKeywords) => {
  if (!missedKeywords || missedKeywords.length === 0) {
    return [{ text: standardAnswer, type: 'normal' }];
  }

  let result = [{ text: standardAnswer, type: 'normal' }];

  missedKeywords.forEach(kw => {
    const newResult = [];
    result.forEach(segment => {
      if (segment.type !== 'normal') {
        newResult.push(segment);
        return;
      }

      // 在普通文本段中查找关键词
      const parts = segment.text.split(kw);
      parts.forEach((part, index) => {
        if (part) newResult.push({ text: part, type: 'normal' });
        if (index < parts.length - 1) {
          newResult.push({ text: kw, type: 'missed' }); // 标记为遗漏
        }
      });
    });
    result = newResult;
  });

  return result;
};

/**
 * 兼容旧版API的导出
 */
export const calculateSimilarity = calculateJaccardSimilarity;
export const extractKeywords = extractSimpleKeywords;
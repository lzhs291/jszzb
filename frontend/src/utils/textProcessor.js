// jiangsu-exam-memory-system-051131/frontend/src/utils/textProcessor.js

/**
 * 文本预处理工具
 * 用于清洗和标准化用户上传的文本内容，提升AI识别和关键词提取的准确性
 */

/**
 * 文本预处理主函数
 * @param {string} text - 原始文本
 * @returns {string} 清洗后的文本
 */
export const preprocessText = (text) => {
  if (!text || typeof text !== 'string') return '';
  
  return text
    .replace(/\r\n/g, '\n')              // 统一换行符
    .replace(/\r/g, '\n')                // 统一换行符
    .replace(/\t/g, ' ')                 // 制表符转空格
    .replace(/[\u3000]/g, ' ')           // 全角空格转半角
    .replace(/[\u200B-\u200D\uFEFF]/g, '') // 去除零宽字符
    .replace(/[\"\"'']/g, '"')             // 统一引号
    .replace(/[（）]/g, match => match === '（' ? '(' : ')')  // 统一括号
    .replace(/[，、]/g, ',')             // 统一逗号
    .replace(/[。；]/g, '.')             // 统一句号
    .replace(/[：]/g, ':')               // 统一冒号
    .trim();
};

/**
 * 移除文本中的冗余空白和特殊字符
 * @param {string} text - 原始文本
 * @returns {string} 清理后的文本
 */
export const removeRedundantWhitespace = (text) => {
  if (!text) return '';
  
  return text
    .replace(/ {2,}/g, ' ')              // 合并多个空格
    .replace(/\n{3,}/g, '\n\n')          // 最多保留两个连续换行
    .replace(/^ +| +$/gm, '')            // 移除行首行尾空格
    .trim();
};

/**
 * 标准化文本（综合处理）
 * @param {string} text - 原始文本
 * @returns {string} 标准化后的文本
 */
export const normalizeText = (text) => {
  if (!text) return '';
  
  let normalized = preprocessText(text);
  normalized = removeRedundantWhitespace(normalized);
  
  return normalized;
};

/**
 * 文本分段处理
 * @param {string} text - 清洗后的文本
 * @returns {Array<string>} 分段后的文本数组
 */
export const segmentText = (text) => {
  if (!text) return [];
  
  return text
    .split(/\n+/)
    .map(line => line.trim())
    .filter(line => line.length > 0);
};

/**
 * 检测文本格式类型
 * @param {string} text - 原始文本
 * @returns {Object} 格式检测结果
 */
export const detectTextFormat = (text) => {
  if (!text) return { type: 'unknown', confidence: 0 };
  
  const lines = segmentText(text);
  if (lines.length === 0) return { type: 'empty', confidence: 0 };

  let colonCount = 0;
  let numberedCount = 0;
  
  lines.forEach(line => {
    if (line.includes(':') || line.includes('：')) colonCount++;
    if (/^(\d+|[a-zA-Z]|[①-⑩])[\.\、\)\s]/.test(line)) numberedCount++;
  });
  
  if (colonCount > lines.length * 0.3) {
    return { type: 'colon', confidence: colonCount / lines.length };
  }
  
  if (numberedCount > lines.length * 0.3) {
    return { type: 'numbered', confidence: numberedCount / lines.length };
  }
  
  return { type: 'paragraph', confidence: 0.5 };
};

/**
 * 提取名词和解释对（增强版）
 * 支持冒号、序号、破折号及多行文本智能合并
 * @param {string} text - 预处理后的文本
 * @returns {Array<Object>} [{term, explanation}]
 */
export const extractTermPairs = (text) => {
  // 1. 深度清洗
  const cleanText = normalizeText(text);
  const lines = cleanText.split('\n').filter(line => line.trim().length > 0);
  const pairs = [];
  
  let currentTerm = null;
  let currentExplanation = [];
  
  // 辅助正则模式
  const REGEX = {
    // 模式A：冒号分隔 (例如：名词：解释)
    COLON: /^([^\s:：]{2,50})[:：]\s*(.+)$/,
    
    // 模式B：序号+名词+冒号/空格+解释 (例如：1. 名词 解释 或 1. 名词：解释)
    NUMBERED_FULL: /^(\d+|[a-zA-Z]|[①-⑩])[\.\、\)\s]\s*([^\s:：]{2,50})[:：\s]\s*(.+)$/,
    
    // 模式C：破折号分隔 (例如：名词 —— 解释)
    DASH: /^([^\s—]{2,50})\s*[—]{1,2}\s*(.+)$/,
    
    // 模式D：纯序号+名词行 (例如：1. 名词 [换行] 解释)
    NUMBERED_TERM_ONLY: /^(\d+|[a-zA-Z]|[①-⑩])[\.\、\)]\s*([^\s:：，。]{2,50})$/,
    
    // 模式E：纯名词行 (无序号，短文本，无标点结尾)
    TERM_ONLY: /^([^\s:：，。]{2,30})$/,

    // 干扰行识别 (纯数字页码等)
    NOISE: /^(\d+|Page\s+\d+)$/i
  };

  const saveCurrent = () => {
    if (currentTerm && currentExplanation.length > 0) {
      let fullExplanation = currentExplanation.join(' ').trim();
      // 移除解释开头的冗余符号
      fullExplanation = fullExplanation.replace(/^[:：\.,，。]\s*/, '');
      
      // 验证有效性：解释不能太短，名词不能太长且不能是数字
      if (fullExplanation.length >= 2 && currentTerm.length < 50 && !/^\d+$/.test(currentTerm)) {
          // 清理名词前缀（如序号）
          const cleanTerm = currentTerm.replace(/^(\d+|[a-zA-Z]|[①-⑩])[\.\、\)\s]\s*/, '').trim();
          
          if (cleanTerm.length > 0) {
            pairs.push({
              term: cleanTerm,
              explanation: fullExplanation
            });
          }
      }
    }
    currentTerm = null;
    currentExplanation = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || REGEX.NOISE.test(line)) continue;

    let match;
    let isNewTerm = false;

    // 尝试匹配各种新词条模式
    if ((match = line.match(REGEX.COLON))) {
      saveCurrent();
      currentTerm = match[1];
      currentExplanation.push(match[2]);
      isNewTerm = true;
    } else if ((match = line.match(REGEX.NUMBERED_FULL))) {
      saveCurrent();
      currentTerm = match[2];
      currentExplanation.push(match[3]);
      isNewTerm = true;
    } else if ((match = line.match(REGEX.DASH))) {
      saveCurrent();
      currentTerm = match[1];
      currentExplanation.push(match[2]);
      isNewTerm = true;
    } else if ((match = line.match(REGEX.NUMBERED_TERM_ONLY))) {
      // 看起来像 "1. 名词" 单独一行
      // 检查下一行是否像解释（不以新的序号开头，或者是长文本）
      const nextLine = lines[i+1]?.trim() || '';
      if (nextLine && !REGEX.NUMBERED_TERM_ONLY.test(nextLine) && !REGEX.NUMBERED_FULL.test(nextLine)) {
        saveCurrent();
        currentTerm = match[2]; // 提取名词部分
        isNewTerm = true;
        // 这一行没有解释，解释在下一行，continue处理下一行时会被加入explanation
      }
    } else if (!currentTerm && (match = line.match(REGEX.TERM_ONLY))) {
       // 激进模式：如果在没有上下文的情况下遇到短文本，且下一行是长文本，猜测是名词
       const nextLine = lines[i+1]?.trim() || '';
       const isNextLineLong = nextLine.length > 20;
       const isNotKeyword = !/^(例如|比如|注意|其中|即|因为|所以)/.test(line);
       
       if (isNextLineLong && isNotKeyword) {
          saveCurrent();
          currentTerm = match[1];
          isNewTerm = true;
       }
    }

    if (!isNewTerm) {
      // 如果不是新词条
      if (currentTerm) {
        // 只有当前已经在处理一个词条时，才把这行当作解释的延续
        currentExplanation.push(line);
      } else {
        // 如果当前没有词条，尝试容错处理：
        // 可能是格式极不标准的 "名词 解释" (中间只有空格)
        // 仅当行首短语较短，且整行较长时尝试分割
        const firstSpaceIndex = line.indexOf(' ');
        if (firstSpaceIndex > 1 && firstSpaceIndex < 20 && line.length > 30) {
            const potentialTerm = line.substring(0, firstSpaceIndex);
            const potentialExpl = line.substring(firstSpaceIndex).trim();
            // 排除连接词
            if (!/^(例如|比如|但是|而且)/.test(potentialTerm)) {
                saveCurrent();
                currentTerm = potentialTerm;
                currentExplanation.push(potentialExpl);
            }
        }
      }
    }
  }
  saveCurrent(); // 处理最后一个

  return pairs;
};

/**
 * 清洗关键词（去除无效字符）
 * @param {string} keyword - 原始关键词
 * @returns {string} 清洗后的关键词
 */
export const cleanKeyword = (keyword) => {
  if (!keyword) return '';
  
  return keyword
    .replace(/^[^a-zA-Z0-9\u4e00-\u9fa5]+/, '')  // 去除首部特殊字符
    .replace(/[^a-zA-Z0-9\u4e00-\u9fa5]+$/, '')  // 去除尾部特殊字符
    .replace(/\s+/g, ' ')                        // 统一空格
    .trim();
};

/**
 * 验证关键词是否在文本中存在
 * @param {string} keyword - 关键词
 * @param {string} text - 文本内容
 * @returns {boolean} 是否存在
 */
export const validateKeywordInText = (keyword, text) => {
  if (!keyword || !text) return false;
  
  const cleanedKeyword = cleanKeyword(keyword);
  const normalizedText = text.toLowerCase();
  const normalizedKeyword = cleanedKeyword.toLowerCase();
  
  return normalizedText.includes(normalizedKeyword);
};

/**
 * 批量清洗关键词数组
 * @param {Array<string>} keywords - 关键词数组
 * @param {string} referenceText - 参考文本（用于验证）
 * @returns {Array<string>} 清洗并验证后的关键词
 */
export const cleanKeywordsArray = (keywords, referenceText = '') => {
  if (!Array.isArray(keywords)) return [];
  
  return keywords
    .map(kw => cleanKeyword(kw))
    .filter(kw => kw.length >= 2 && kw.length <= 15)  // 长度过滤
    .filter(kw => !referenceText || validateKeywordInText(kw, referenceText))  // 验证存在性
    .filter((kw, idx, arr) => arr.indexOf(kw) === idx);  // 去重
};

/**
 * 文本相似度计算（简单版Jaccard系数）
 * @param {string} text1 - 文本1
 * @param {string} text2 - 文本2
 * @returns {number} 相似度 (0-1)
 */
export const calculateTextSimilarity = (text1, text2) => {
  if (!text1 || !text2) return 0;
  
  // 使用简单的字符级 Set 比较
  const set1 = new Set(text1.toLowerCase().split(''));
  const set2 = new Set(text2.toLowerCase().split(''));
  
  if (set1.size === 0 && set2.size === 0) return 1;
  
  let intersection = 0;
  set1.forEach(char => {
      if (set2.has(char)) intersection++;
  });
  
  const union = new Set([...set1, ...set2]).size;
  return union === 0 ? 0 : intersection / union;
};

/**
 * 智能分句（保留语义完整性）
 * @param {string} text - 长文本
 * @param {number} maxLength - 单句最大长度
 * @returns {Array<string>} 句子数组
 */
export const smartSentenceSplit = (text, maxLength = 200) => {
  if (!text) return [];
  
  // 增强的分句正则，保护小数点和英文缩写
  const sentences = text.split(/(?<=[。！？;；])\s*/).filter(s => s.trim());
  const result = [];
  let buffer = '';
  
  sentences.forEach(sentence => {
    if (buffer.length + sentence.length <= maxLength) {
      buffer += sentence;
    } else {
      if (buffer) result.push(buffer.trim());
      buffer = sentence;
    }
  });
  
  if (buffer) result.push(buffer.trim());
  
  return result;
};

/**
 * 提取文本中的数字和单位
 * @param {string} text - 文本内容
 * @returns {Array<string>} 数字单位组合
 */
export const extractNumberUnits = (text) => {
  if (!text) return [];
  
  const pattern = /(\d+(?:[.,]\d+)?)\s*(个|次|天|年|月|分钟|小时|秒|米|厘米|千克|克|元|人|%|百分之|倍)/g;
  const matches = [];
  let match;
  
  while ((match = pattern.exec(text)) !== null) {
    matches.push(match[0]);
  }
  
  return matches;
};

/**
 * 文本统计信息
 * @param {string} text - 文本内容
 * @returns {Object} 统计信息
 */
export const getTextStatistics = (text) => {
  if (!text) {
    return {
      length: 0,
      wordCount: 0,
      sentenceCount: 0,
      paragraphCount: 0,
      chineseCharCount: 0,
      englishWordCount: 0
    };
  }
  
  const chineseChars = text.match(/[\u4e00-\u9fa5]/g) || [];
  const englishWords = text.match(/[a-zA-Z]+/g) || [];
  const sentences = text.split(/[。！？;；\n]+/).filter(s => s.trim());
  const paragraphs = text.split(/\n{2,}/).filter(p => p.trim());
  
  return {
    length: text.length,
    wordCount: chineseChars.length + englishWords.length,
    sentenceCount: sentences.length,
    paragraphCount: paragraphs.length,
    chineseCharCount: chineseChars.length,
    englishWordCount: englishWords.length
  };
};

/**
 * 批量处理文本数组
 * @param {Array<string>} textArray - 文本数组
 * @returns {Array<string>} 处理后的文本数组
 */
export const batchProcessTexts = (textArray) => {
  if (!Array.isArray(textArray)) return [];
  
  return textArray
    .map(text => normalizeText(text))
    .filter(text => text.length > 0);
};
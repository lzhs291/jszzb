// jiangsu-exam-memory-system-051131/frontend/src/utils/keywordExtractor.js

/**
 * 关键词提取工具 - 增强版
 * 核心改进：
 * 1. 增加文本预处理逻辑
 * 2. 实现混合提取策略（AI + 本地算法）
 * 3. 增强关键词有效性验证
 * 4. 提供多种本地备用方案（正则、词频、长度优先）
 * 5. 增加重试机制和超时控制
 */

const AI_CONFIG = {
  API_KEY: "d81e40d4aa964c16a6a0c94bbbe196d3.u9RMeNOjKxUCquon",
  API_URL: "https://open.bigmodel.cn/api/paas/v4/chat/completions",
  MODEL: "GLM-4-Flash-250414",
  MAX_RETRIES: 3,
  TIMEOUT: 15000 // 15秒超时
};

/**
 * 文本预处理函数
 * 清洗文本中的噪音，优化AI识别效果
 */
const preprocessText = (text) => {
  if (!text) return '';
  
  return text
    .replace(/\s+/g, ' ')              // 统一空格
    .replace(/[""']/g, '"')           // 统一引号
    .replace(/[（）]/g, match => match === '（' ? '(' : ')')  // 统一括号
    .replace(/[\r\n]+/g, '\n')         // 统一换行
    .replace(/[。！？；，、：]/g, match => {  // 统一中文标点
      const map = { '。': '.', '！': '!', '？': '?', '；': ';', '，': ',', '、': ',', '：': ':' };
      return map[match] || match;
    })
    .trim();
};

/**
 * 带超时的Fetch请求
 */
const fetchWithTimeout = async (url, options, timeout = 10000) => {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal
    });
    clearTimeout(id);
    return response;
  } catch (error) {
    clearTimeout(id);
    throw error;
  }
};

/**
 * 调用AI提取单个名词解释的关键词 (带重试机制)
 */
const fetchKeywordsFromAI = async (term, explanation, retryCount = 0) => {
  const processedExplanation = preprocessText(explanation);
  
  try {
    const response = await fetchWithTimeout(AI_CONFIG.API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${AI_CONFIG.API_KEY}`
      },
      body: JSON.stringify({
        model: AI_CONFIG.MODEL,
        messages: [
          {
            role: "system",
            content: `你是一个专业的关键词提取专家。任务：从给定的名词解释中提取3-5个最核心的关键词或短语。

提取规则：
1. **核心性**：关键词必须是得分点、核心概念或关键术语
2. **原文匹配**：关键词必须完全来自原文，不得修改或同义替换
3. **长度适中**：单个关键词2-8个字符，避免整句或单字
4. **遮挡价值**：被遮挡后能考察学生对概念的理解
5. **唯一性**：避免重复或同义词

输出格式：
仅输出JSON字符串数组，例如：["核心概念", "关键术语", "重要特征"]
严禁输出Markdown标记或解释性文字。`
          },
          {
            role: "user",
            content: `名词：${term}\n解释：${processedExplanation}`
          }
        ],
        temperature: 0.1,
        max_tokens: 300
      })
    }, AI_CONFIG.TIMEOUT);

    if (!response.ok) {
      // 如果是429 (Too Many Requests)，等待更长时间
      if (response.status === 429) {
        throw new Error('Rate Limit Exceeded');
      }
      throw new Error(`AI API Error: ${response.status}`);
    }

    const data = await response.json();
    
    if (!data.choices || !data.choices[0] || !data.choices[0].message) {
      throw new Error('Invalid AI Response Structure');
    }

    let content = data.choices[0].message.content.trim();

    // 清洗AI返回的数据
    content = content
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    
    try {
      const keywords = JSON.parse(content);
      
      // 验证关键词有效性
      if (Array.isArray(keywords)) {
        const validKeywords = keywords.filter(kw => {
          if (typeof kw !== 'string' || !kw.trim()) return false;
          const normalized = kw.trim();
          // 长度检查
          if (normalized.length < 2 || normalized.length > 15) return false;
          // 必须在原文中存在
          if (!processedExplanation.toLowerCase().includes(normalized.toLowerCase())) return false;
          return true;
        });
        
        if (validKeywords.length > 0) {
          return validKeywords.slice(0, 5); // 最多保留5个
        }
      }
    } catch (parseError) {
      console.warn(`[${term}] JSON解析失败，尝试备用解析`, content);
      
      // 备用解析：逗号或顿号分割
      const fallbackKeywords = content
        .split(/[,，、;；]/)
        .map(k => k.trim().replace(/^["'[\]]+|["'[\]]+$/g, ''))
        .filter(k => {
          if (!k || k.length < 2 || k.length > 15) return false;
          return processedExplanation.toLowerCase().includes(k.toLowerCase());
        });
      
      if (fallbackKeywords.length > 0) {
        return fallbackKeywords.slice(0, 5);
      }
    }
    
    return [];
  } catch (error) {
    console.error(`[${term}] AI提取请求失败 (Attempt ${retryCount + 1}/${AI_CONFIG.MAX_RETRIES}):`, error.message);
    
    if (retryCount < AI_CONFIG.MAX_RETRIES) {
      // 指数退避重试：1s, 2s, 4s
      const delay = Math.pow(2, retryCount) * 1000; 
      await new Promise(resolve => setTimeout(resolve, delay));
      return fetchKeywordsFromAI(term, explanation, retryCount + 1);
    }
    
    return [];
  }
};

/**
 * 本地关键词提取算法（备用方案）
 * 策略1：基于词频和位置的TF-IDF简化版
 */
const extractKeywordsByFrequency = (explanation) => {
  if (!explanation || explanation.length < 10) return [];
  
  const processedText = preprocessText(explanation);
  
  // 停用词列表（中文常见虚词）
  const stopWords = new Set([
    '的', '了', '在', '是', '我', '有', '和', '就', '不', '人', '都', '一',
    '一个', '上', '也', '很', '到', '说', '要', '去', '你', '会', '着', '没有',
    '看', '好', '自己', '这', '那', '为', '与', '并', '或', '等', '及', '以',
    '它', '他', '她', '们', '所', '而', '因', '由', '于', '对', '从', '把'
  ]);
  
  // 简单分词（按标点和空格）
  const segments = processedText.split(/[,.:;!?\s()（）]+/).filter(s => s.trim());
  
  // 统计词频
  const wordFreq = {};
  segments.forEach(word => {
    const trimmed = word.trim();
    if (trimmed.length >= 2 && trimmed.length <= 8 && !stopWords.has(trimmed)) {
      wordFreq[trimmed] = (wordFreq[trimmed] || 0) + 1;
    }
  });
  
  // 按频率和长度排序
  const sortedWords = Object.entries(wordFreq)
    .sort((a, b) => {
      // 优先级：频率 > 长度
      if (b[1] !== a[1]) return b[1] - a[1];
      return b[0].length - a[0].length;
    })
    .map(([word]) => word);
  
  return sortedWords.slice(0, 5);
};

/**
 * 本地关键词提取算法（备用方案）
 * 策略2：基于长度和位置的简单提取
 */
const extractKeywordsByLength = (explanation) => {
  if (!explanation || explanation.length < 10) return [];
  
  const processedText = preprocessText(explanation);
  
  // 提取所有连续的中文或英文词组
  const pattern = /[\u4e00-\u9fa5]{2,8}|[a-zA-Z]{3,12}/g;
  const matches = processedText.match(pattern) || [];
  
  // 去重并按长度降序排序
  const uniqueWords = [...new Set(matches)]
    .filter(word => word.length >= 2 && word.length <= 8)
    .sort((a, b) => b.length - a.length);
  
  return uniqueWords.slice(0, 5);
};

/**
 * 本地关键词提取算法（备用方案）
 * 策略3：基于名词和关键结构的正则提取
 */
const extractKeywordsByPattern = (explanation) => {
  if (!explanation || explanation.length < 10) return [];
  
  const processedText = preprocessText(explanation);
  const keywords = new Set();
  
  // 匹配常见学术表达模式
  const patterns = [
    /是[一种类型]*([\u4e00-\u9fa5]{2,8})/g,          // "是XX"
    /指[的是]*([\u4e00-\u9fa5]{2,8})/g,              // "指XX"
    /称为([\u4e00-\u9fa5]{2,8})/g,                   // "称为XX"
    /包括([\u4e00-\u9fa5]{2,8})/g,                   // "包括XX"
    /主要([\u4e00-\u9fa5]{2,8})/g,                   // "主要XX"
    /核心([\u4e00-\u9fa5]{2,8})/g,                   // "核心XX"
    /([\u4e00-\u9fa5]{2,8})的[概念定义特征]/g,       // "XX的概念"
  ];
  
  patterns.forEach(pattern => {
    let match;
    while ((match = pattern.exec(processedText)) !== null) {
      const keyword = match[1].trim();
      if (keyword.length >= 2 && keyword.length <= 8) {
        keywords.add(keyword);
      }
    }
  });
  
  return Array.from(keywords).slice(0, 5);
};

/**
 * 混合关键词提取策略（主函数）
 * 策略优先级：AI提取 > 词频算法 > 长度算法 > 模式匹配
 */
const extractKeywordsHybrid = async (term, explanation) => {
  if (!explanation || explanation.length < 5) {
    console.warn(`[${term}] 解释内容过短，无法提取关键词`);
    return [];
  }
  
  // 第一优先级：AI提取
  try {
    const aiKeywords = await fetchKeywordsFromAI(term, explanation);
    if (aiKeywords.length >= 3) {
      // console.log(`[${term}] AI成功提取 ${aiKeywords.length} 个关键词`);
      return aiKeywords;
    } else if (aiKeywords.length > 0) {
      console.warn(`[${term}] AI仅提取 ${aiKeywords.length} 个关键词，不足3个，改用混合策略`);
      // 如果AI提取不足，尝试合并本地结果
      const localKeywords = extractKeywordsByFrequency(explanation);
      const combined = [...new Set([...aiKeywords, ...localKeywords])];
      return combined.slice(0, 5);
    }
  } catch (error) {
    console.error(`[${term}] AI提取失败，改用本地算法`, error);
  }
  
  // 第二优先级：本地词频算法
  const freqKeywords = extractKeywordsByFrequency(explanation);
  if (freqKeywords.length >= 3) {
    return freqKeywords;
  }
  
  // 第三优先级：长度算法
  const lengthKeywords = extractKeywordsByLength(explanation);
  if (lengthKeywords.length >= 3) {
    return lengthKeywords;
  }
  
  // 第四优先级：模式匹配
  const patternKeywords = extractKeywordsByPattern(explanation);
  if (patternKeywords.length > 0) {
    return patternKeywords;
  }
  
  // 如果所有都失败，尝试合并所有本地方法的结果
  const fallbackCombined = [
     ...freqKeywords,
     ...lengthKeywords,
     ...patternKeywords
  ];
  const uniqueFallback = [...new Set(fallbackCombined)].slice(0, 5);
  
  if (uniqueFallback.length > 0) return uniqueFallback;

  console.warn(`[${term}] 所有提取策略失败，返回空关键词`);
  return [];
};

/**
 * 批量处理名词列表，提取关键词（带并发控制）
 * 改进：降低并发数，增加请求间隔，提高稳定性
 */
export const batchExtractKeywords = async (terms, onProgress) => {
  if (!terms || terms.length === 0) return [];

  const results = [...terms];
  const total = terms.length;
  let processed = 0;

  // 并发控制：一次处理 2 个请求（降低并发以提高成功率）
  const CONCURRENT_LIMIT = 2;
  // 批次间隔时间 (ms)
  const BATCH_INTERVAL = 300;
  
  for (let i = 0; i < total; i += CONCURRENT_LIMIT) {
    const batch = results.slice(i, i + CONCURRENT_LIMIT);
    
    await Promise.all(batch.map(async (termObj, index) => {
      const realIndex = i + index;
      
      // 如果已有关键词且数量>=3，跳过（避免重复消耗token）
      if (termObj.keywords && termObj.keywords.length >= 3) {
        processed++;
        if (onProgress) onProgress(processed, total, termObj.term);
        return;
      }

      // 使用混合提取策略
      // 增加一个随机延迟，避免瞬间并发过高
      await new Promise(r => setTimeout(r, Math.random() * 200));
      const keywords = await extractKeywordsHybrid(termObj.term, termObj.explanation);
      
      // 更新结果对象
      results[realIndex] = {
        ...termObj,
        keywords: keywords,
        aiAnalysisStatus: keywords.length >= 3 ? 'completed' : (keywords.length > 0 ? 'partial' : 'failed'),
        extractionMethod: keywords.length >= 3 ? 'ai_or_hybrid' : 'local_fallback'
      };

      processed++;
      if (onProgress) onProgress(processed, total, termObj.term);
    }));

    // 批次间休息
    if (i + CONCURRENT_LIMIT < total) {
      await new Promise(r => setTimeout(r, BATCH_INTERVAL));
    }
  }

  return results;
};

/**
 * 针对单个名词的补充提取
 */
export const enrichTermWithKeywords = async (termObj) => {
  if (!termObj.term || !termObj.explanation) return termObj;
  
  const keywords = await extractKeywordsHybrid(termObj.term, termObj.explanation);
  
  return {
    ...termObj,
    keywords,
    aiAnalysisStatus: keywords.length >= 3 ? 'completed' : (keywords.length > 0 ? 'partial' : 'failed'),
    extractionMethod: keywords.length >= 3 ? 'ai_or_hybrid' : 'local_fallback'
  };
};

/**
 * 验证关键词有效性
 */
export const validateKeyword = (keyword, explanation) => {
  if (!keyword || !explanation) return false;
  if (typeof keyword !== 'string' || keyword.length < 2 || keyword.length > 15) return false;
  return explanation.toLowerCase().includes(keyword.toLowerCase());
};

/**
 * 手动修正关键词（用于用户自定义）
 */
export const setCustomKeywords = (termId, customKeywords, explanation) => {
  if (!Array.isArray(customKeywords)) return [];
  
  const validKeywords = customKeywords.filter(kw => validateKeyword(kw, explanation));
  
  return validKeywords;
};

/**
 * 兼容性保留
 */
export const extractKeywordsFallback = (explanation) => {
  console.warn('调用了已废弃的extractKeywordsFallback，建议使用extractKeywordsHybrid');
  return extractKeywordsByLength(explanation);
};
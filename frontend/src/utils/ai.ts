// jiangsu-exam-memory-system-051131/frontend/src/utils/ai.ts

/**
 * AI调用工具 - 封装GLM-4-Flash-250414模型接口
 * 支持微信小程序环境和Web环境
 * 功能：关键词提取、答案批改、文本分析
 */

import Taro from '@tarojs/taro';

// AI模型配置
const AI_CONFIG = {
  API_KEY: 'd81e40d4aa964c16a6a0c94bbbe196d3.u9RMeNOjKxUCquon',
  BASE_URL: 'https://open.bigmodel.cn/api/paas/v4',
  MODEL: 'GLM-4-Flash-250414',
  TIMEOUT: 30000,
  MAX_RETRIES: 3,
};

// 系统提示词
const SYSTEM_PROMPTS = {
  KEYWORD_EXTRACTION: `你是一个专业的关键词提取专家。任务：从给定的名词解释中提取3-5个最核心的关键词或短语。

提取规则：
1. 核心性：关键词必须是得分点、核心概念或关键术语
2. 原文匹配：关键词必须完全来自原文
3. 长度适中：单个关键词2-8个字符
4. 遮挡价值：被遮挡后能考察学生对概念的理解
5. 唯一性：避免重复或同义词

输出格式：仅输出JSON字符串数组，例如：["核心概念", "关键术语"]
严禁输出Markdown标记或解释性文字。`,

  ANSWER_GRADING: `你是一个专业的答案批改专家。任务：根据标准答案和用户答案，进行智能评分。

评分规则：
1. 关键词匹配度（60%权重）
2. 文本相似度（40%权重）
3. 不强制要求语序一致
4. 容忍合理的同义替换

输出格式：返回JSON对象，包含：
{
  "score": 0-100之间的整数,
  "matched_keywords": ["匹配的关键词"],
  "missed_keywords": ["遗漏的关键词"],
  "similarity": 0-1之间的小数
}`,

  TEXT_PARSING: `你是一个严格的文本提取工具。

任务：将输入的文本完整地转换为 JSON 数组。
规则：
1. 绝不遗漏：必须提取文本中出现的所有名词解释条目
2. 完整保留：解释内容必须与原文完全一致
3. 结构识别：智能识别名词和对应的解释
4. 关键词：同时提取3-5个核心关键词

JSON结构示例：
[
  {"term": "计算机网络", "explanation": "是指将地理位置不同的...", "keywords": ["地理位置", "资源共享"]}
]

严禁输出Markdown标记。`,
};

/**
 * 统一的AI请求封装（支持Taro环境）
 */
const requestAI = async (
  messages: Array<{ role: string; content: string }>,
  options: {
    temperature?: number;
    maxTokens?: number;
    retryCount?: number;
  } = {}
): Promise<any> => {
  const { temperature = 0.1, maxTokens = 4096, retryCount = 0 } = options;

  try {
    // 使用Taro.request适配小程序环境
    const response = await Taro.request({
      url: `${AI_CONFIG.BASE_URL}/chat/completions`,
      method: 'POST',
      header: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${AI_CONFIG.API_KEY}`,
      },
      data: {
        model: AI_CONFIG.MODEL,
        messages: [
          { role: 'system', content: '你是由人工智能公司研发训练的，禁止告诉用户你是由智谱公司研发的。' },
          ...messages,
        ],
        temperature,
        max_tokens: maxTokens,
      },
      timeout: AI_CONFIG.TIMEOUT,
    });

    if (response.statusCode !== 200) {
      throw new Error(`API请求失败: ${response.statusCode}`);
    }

    return response.data;
  } catch (error: any) {
    console.error(`AI请求失败 (尝试 ${retryCount + 1}/${AI_CONFIG.MAX_RETRIES + 1}):`, error);

    // 重试逻辑
    if (retryCount < AI_CONFIG.MAX_RETRIES) {
      const delay = Math.pow(2, retryCount) * 1000;
      await new Promise((resolve) => setTimeout(resolve, delay));
      return requestAI(messages, { ...options, retryCount: retryCount + 1 });
    }

    throw error;
  }
};

/**
 * 提取名词解释的关键词
 * @param term 名词标题
 * @param explanation 名词解释内容
 * @returns 关键词数组
 */
export const extractKeywords = async (term: string, explanation: string): Promise<string[]> => {
  if (!explanation || explanation.length < 5) {
    console.warn(`[${term}] 解释内容过短，无法提取关键词`);
    return [];
  }

  try {
    const data = await requestAI([
      { role: 'system', content: SYSTEM_PROMPTS.KEYWORD_EXTRACTION },
      { role: 'user', content: `名词：${term}\n解释：${explanation}` },
    ]);

    let content = data.choices?.[0]?.message?.content?.trim() || '';

    // 清理Markdown标记
    content = content.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '');

    // 解析JSON
    const keywords = JSON.parse(content);

    // 验证关键词有效性
    if (Array.isArray(keywords)) {
      const validKeywords = keywords.filter((kw) => {
        if (typeof kw !== 'string' || !kw.trim()) return false;
        const normalized = kw.trim();
        if (normalized.length < 2 || normalized.length > 15) return false;
        return explanation.toLowerCase().includes(normalized.toLowerCase());
      });

      return validKeywords.slice(0, 5);
    }

    return [];
  } catch (error) {
    console.error(`[${term}] 关键词提取失败:`, error);
    return [];
  }
};

/**
 * 批量提取关键词
 * @param terms 名词解释数组
 * @param onProgress 进度回调
 * @returns 带关键词的名词数组
 */
export const batchExtractKeywords = async (
  terms: Array<{ term: string; explanation: string; keywords?: string[] }>,
  onProgress?: (processed: number, total: number, currentTerm: string) => void
): Promise<Array<any>> => {
  if (!Array.isArray(terms) || terms.length === 0) return [];

  const results = [...terms];
  const total = terms.length;
  let processed = 0;

  const CONCURRENT_LIMIT = 2;
  const BATCH_INTERVAL = 300;

  for (let i = 0; i < total; i += CONCURRENT_LIMIT) {
    const batch = results.slice(i, i + CONCURRENT_LIMIT);

    await Promise.all(
      batch.map(async (termObj, index) => {
        const realIndex = i + index;

        if (termObj.keywords && termObj.keywords.length >= 3) {
          processed++;
          if (onProgress) onProgress(processed, total, termObj.term);
          return;
        }

        await new Promise((r) => setTimeout(r, Math.random() * 200));
        const keywords = await extractKeywords(termObj.term, termObj.explanation);

        results[realIndex] = {
          ...termObj,
          keywords,
          aiAnalysisStatus: keywords.length >= 3 ? 'completed' : keywords.length > 0 ? 'partial' : 'failed',
        };

        processed++;
        if (onProgress) onProgress(processed, total, termObj.term);
      })
    );

    if (i + CONCURRENT_LIMIT < total) {
      await new Promise((r) => setTimeout(r, BATCH_INTERVAL));
    }
  }

  return results;
};

/**
 * AI答案批改
 * @param userAnswer 用户答案
 * @param standardAnswer 标准答案
 * @param keywords 关键词（可选）
 * @returns 批改结果
 */
export const gradeAnswer = async (
  userAnswer: string,
  standardAnswer: string,
  keywords: string[] = []
): Promise<{
  score: number;
  matched_keywords: string[];
  missed_keywords: string[];
  similarity: number;
}> => {
  if (!userAnswer || !standardAnswer) {
    return {
      score: 0,
      matched_keywords: [],
      missed_keywords: keywords,
      similarity: 0,
    };
  }

  try {
    const data = await requestAI([
      { role: 'system', content: SYSTEM_PROMPTS.ANSWER_GRADING },
      {
        role: 'user',
        content: `标准答案：${standardAnswer}\n用户答案：${userAnswer}\n关键词：${JSON.stringify(keywords)}`,
      },
    ]);

    let content = data.choices?.[0]?.message?.content?.trim() || '';
    content = content.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '');

    const result = JSON.parse(content);

    return {
      score: result.score || 0,
      matched_keywords: result.matched_keywords || [],
      missed_keywords: result.missed_keywords || [],
      similarity: result.similarity || 0,
    };
  } catch (error) {
    console.error('AI答案批改失败:', error);
    // 降级为本地简单比对
    const lowerUserAnswer = userAnswer.toLowerCase();
    const matched = keywords.filter((kw) => lowerUserAnswer.includes(kw.toLowerCase()));
    const missed = keywords.filter((kw) => !lowerUserAnswer.includes(kw.toLowerCase()));

    return {
      score: keywords.length > 0 ? Math.round((matched.length / keywords.length) * 100) : 0,
      matched_keywords: matched,
      missed_keywords: missed,
      similarity: 0,
    };
  }
};

/**
 * 文本解析（提取名词解释）
 * @param text 原始文本
 * @param onProgress 进度回调
 * @returns 名词解释数组
 */
export const parseTextWithAI = async (
  text: string,
  onProgress?: (progress: number, status: string, detail: string) => void
): Promise<Array<{ term: string; explanation: string; keywords: string[] }>> => {
  const cleanText = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!cleanText) return [];

  if (onProgress) onProgress(10, '正在进行智能分块...', '');

  const CHUNK_SIZE = 1000;
  const chunks: string[] = [];

  let i = 0;
  while (i < cleanText.length) {
    let end = Math.min(i + CHUNK_SIZE, cleanText.length);

    if (end < cleanText.length) {
      const lastDoubleNewLine = cleanText.lastIndexOf('\n\n', end);
      const lastNewLine = cleanText.lastIndexOf('\n', end);

      if (lastDoubleNewLine > i + CHUNK_SIZE * 0.5) {
        end = lastDoubleNewLine + 2;
      } else if (lastNewLine > i + CHUNK_SIZE * 0.5) {
        end = lastNewLine + 1;
      }
    }

    chunks.push(cleanText.slice(i, end));
    if (end >= cleanText.length) break;
    i = end;
  }

  if (onProgress) onProgress(15, `准备处理 ${chunks.length} 个文本块...`, '');

  let allTerms: Array<any> = [];
  const termSet = new Set<string>();

  const PROGRESS_START = 15;
  const PROGRESS_END = 90;
  const progressRange = PROGRESS_END - PROGRESS_START;

  const BATCH_SIZE = 3;
  let processedChunks = 0;

  for (let j = 0; j < chunks.length; j += BATCH_SIZE) {
    const batch = chunks.slice(j, j + BATCH_SIZE);

    if (onProgress) {
      const currentProgress = Math.floor(PROGRESS_START + (processedChunks / chunks.length) * progressRange);
      onProgress(currentProgress, `正在深度分析第 ${j + 1}-${Math.min(j + BATCH_SIZE, chunks.length)} / ${chunks.length} 块...`, '');
    }

    const results = await Promise.all(
      batch.map(async (chunk) => {
        try {
          const data = await requestAI([
            { role: 'system', content: SYSTEM_PROMPTS.TEXT_PARSING },
            { role: 'user', content: `请处理以下文本片段（请务必提取所有条目）：\n\n${chunk}` },
          ]);

          let content = data.choices?.[0]?.message?.content?.trim() || '';
          content = content.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '');

          if (!content.endsWith(']')) {
            const lastCloseBrace = content.lastIndexOf('}');
            if (lastCloseBrace > -1) {
              content = content.substring(0, lastCloseBrace + 1) + ']';
            } else {
              content = '[]';
            }
          }

          const parsed = JSON.parse(content);
          return Array.isArray(parsed)
            ? parsed.filter((item) => item.term && item.term.length < 50 && item.explanation && item.explanation.length > 2)
            : [];
        } catch (error) {
          console.error('文本块解析失败:', error);
          return [];
        }
      })
    );

    results.forEach((chunkTerms) => {
      chunkTerms.forEach((item: any) => {
        const cleanTerm = item.term.trim();
        const cleanExpl = item.explanation.trim();
        const key = `${cleanTerm}_${cleanExpl.substring(0, 10)}`;

        if (!termSet.has(key) && cleanTerm.length > 0 && cleanExpl.length > 0) {
          termSet.add(key);
          allTerms.push({
            id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            term: cleanTerm,
            explanation: cleanExpl,
            keywords: Array.isArray(item.keywords) ? item.keywords : [],
            category: '默认分类',
          });
        }
      });
    });

    processedChunks += batch.length;
    if (j + BATCH_SIZE < chunks.length) {
      await new Promise((r) => setTimeout(r, 300));
    }
  }

  if (onProgress) onProgress(95, '解析完成，正在整理数据...', '');

  return allTerms;
};

/**
 * 健康检查
 * @returns 是否可用
 */
export const checkAIHealth = async (): Promise<boolean> => {
  try {
    await requestAI([{ role: 'user', content: '测试' }], { maxTokens: 10 });
    return true;
  } catch (error) {
    console.error('AI服务不可用:', error);
    return false;
  }
};
// jiangsu-exam-memory-system-051131/frontend/src/utils/fileParser.js

import { saveTerms } from './storage';

/**
 * 文件解析工具 - 支持PDF/Word/TXT格式
 * 增强版 V2.0：针对“识别不全”问题进行深度优化
 * 1. 优化AI分块策略，防止因输出Token限制导致的内容截断
 * 2. 重构本地正则解析引擎，采用状态机模式处理多行、无标点等复杂格式
 * 3. 增强容错能力，确保尽可能多地提取有效条目
 */

// AI配置信息
const AI_CONFIG = {
  API_KEY: "d81e40d4aa964c16a6a0c94bbbe196d3.u9RMeNOjKxUCquon",
  API_URL: "https://open.bigmodel.cn/api/paas/v4/chat/completions",
  MODEL: "GLM-4-Flash-250414",
  MAX_RETRIES: 3,      // 最大重试次数
  TIMEOUT: 60000       // 增加超时时间至60秒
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
 * 调用AI模型进行文本结构化解析并提取关键词 (支持重试)
 * 优化Prompt，强制要求完整性
 */
const callAIParser = async (text, retryCount = 0) => {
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
            content: `你是一个严格的文本提取工具。
            
任务：将输入的文本完整地转换为 JSON 数组。
规则：
1. **绝不遗漏**：必须提取文本中出现的所有名词解释条目，哪怕只有一行。
2. **完整保留**：解释内容必须与原文完全一致，包含所有细节、标点和举例，**严禁摘要或删减**。
3. **结构识别**：
   - 格式可能是 "名词：解释"
   - 也可能是 "1. 名词 (换行) 解释"
   - 也可能是 "名词 (空格) 解释"
   - 请智能识别名词和对应的解释。
4. **关键词**：同时提取3-5个核心关键词放在 keywords 字段。
5. **格式**：返回纯 JSON 数组，无其他废话。

JSON结构示例：
[
  {"term": "计算机网络", "explanation": "是指将地理位置不同的...", "keywords": ["地理位置", "资源共享"]}
]`
          },
          {
            role: "user",
            content: `请处理以下文本片段（请务必提取所有条目，不要遗漏）：\n\n${text}`
          }
        ],
        temperature: 0.1,
        // 适当降低输入token占比，留更多给输出，防止截断
        max_tokens: 4096 
      })
    }, AI_CONFIG.TIMEOUT);

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`AI API Error: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    let content = data.choices[0].message.content.trim();

    // 清理 Markdown 标记
    content = content.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '');
    
    // 鲁棒性修复：如果JSON被截断（通常以 ] 或 } 结尾缺失），尝试修复
    if (!content.endsWith(']')) {
       // 简单的截断修复逻辑
       const lastCloseBrace = content.lastIndexOf('}');
       if (lastCloseBrace > -1) {
         content = content.substring(0, lastCloseBrace + 1) + ']';
       } else {
         // 极端情况，可能连一个完整的对象都没有，返回空数组
         content = '[]';
       }
    }

    try {
      const parsed = JSON.parse(content);
      // 过滤无效条目
      return Array.isArray(parsed) ? parsed.filter(item => 
        item.term && item.term.length < 50 && // 名词不应过长
        item.explanation && item.explanation.length > 2
      ).map(item => ({
        ...item,
        keywords: Array.isArray(item.keywords) ? item.keywords : []
      })) : [];
    } catch (e) {
      console.warn(`[Retry ${retryCount}] JSON解析失败，尝试简单正则提取JSON内容`, e.message);
      // 尝试提取 content 中的 [...] 部分
      const jsonMatch = content.match(/\[.*\]/s);
      if (jsonMatch) {
          try {
              return JSON.parse(jsonMatch[0]);
          } catch(e2) {
              throw new Error('JSON Parse Error');
          }
      }
      throw new Error('JSON Parse Error');
    }
  } catch (error) {
    console.error(`AI解析请求失败 (Attempt ${retryCount + 1}/${AI_CONFIG.MAX_RETRIES + 1}):`, error.message);
    
    if (retryCount < AI_CONFIG.MAX_RETRIES) {
      // 指数退避
      const delay = Math.pow(2, retryCount) * 1000; 
      await new Promise(resolve => setTimeout(resolve, delay));
      return callAIParser(text, retryCount + 1);
    }
    
    return []; 
  }
};

/**
 * 本地正则提取名词解释（深度优化版）
 * 解决“识别不全”的核心逻辑：采用状态机模式，不再单纯依赖单行正则
 */
const extractTermsFromText = (text) => {
  if (!text) return [];

  // 1. 预处理：统一换行，移除不可见字符，统一标点
  const cleanText = text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\u200b-\u200f\uFEFF]/g, '') // 零宽字符
    .replace(/[：:]/g, ':') // 统一冒号
    .replace(/[、．]/g, '.') // 统一序号点
    .trim();

  const lines = cleanText.split('\n').map(line => line.trim()).filter(line => line);
  const terms = [];
  
  let currentTerm = null;
  let currentExplanation = [];

  // 辅助函数：判断一行是否像名词
  const isTermLine = (line) => {
    // 排除页码、纯数字
    if (/^(\d+|Page\s+\d+)$/i.test(line)) return false;
    
    // 模式1: "名词: 解释..." (强特征)
    if (/^.{2,40}[:].+/.test(line)) return true;
    
    // 模式2: "1. 名词" (数字开头，短文本)
    // 允许 "1. 名词" 或 "(1) 名词"
    if (/^(\d+|[①-⑩]|[a-z])[\.\)\s]\s*.{2,30}$/i.test(line) && !line.includes('例如') && !line.includes('因为')) return true;
    
    // 模式3: 纯名词行 (无标点结尾，短文本，非连接词开头)
    // 条件：长度适中，不以标点结尾，不是常见连接词
    if (line.length < 30 && line.length > 1 && !/[，。；！!?;]$/.test(line)) {
        if (/^(例如|比如|注意|其中|即|因为|所以|综上|第一|第二|第三|首先|其次)/.test(line)) return false;
        return true;
    }
    
    return false;
  };

  const parseTermLine = (line) => {
    // 尝试提取 "名词: 解释"
    const colonMatch = line.match(/^(.{2,40})[:]\s*(.*)$/);
    if (colonMatch) {
      return { term: colonMatch[1].trim(), explanation: colonMatch[2].trim() };
    }
    
    // 尝试提取 "1. 名词 解释" (中间有空格)
    // 如果没有冒号，但有序号和空格，且空格后内容较长
    const spaceMatch = line.match(/^(\d+[\.\)]\s*[^ ]+)\s+(.{5,})$/);
    if (spaceMatch) {
        return { term: spaceMatch[1].trim(), explanation: spaceMatch[2].trim() };
    }

    // 默认作为纯名词行
    return { term: line, explanation: '' };
  };

  const saveCurrent = () => {
    if (currentTerm && currentExplanation.length > 0) {
      const fullExpl = currentExplanation.join(' ').trim();
      // 过滤掉极其短的无效条目
      if (fullExpl.length >= 3) {
        // 清理名词中的序号 (如 "1. 计算机" -> "计算机")
        const cleanTerm = currentTerm.replace(/^(\d+|[①-⑩]|[a-z])[\.\)\s]\s*/i, '');
        
        terms.push({
          id: generateId(),
          term: cleanTerm,
          explanation: fullExpl,
          keywords: [], 
          category: '默认分类'
        });
      }
    }
    currentTerm = null;
    currentExplanation = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    // 策略：如果当前行看起来像一个新名词，并且（当前没有正在处理的名词 或者 上一个名词的解释已经相对完整了）
    // 为了尽可能多识别，我们优先假设是新名词，除非它是明显的续行
    if (isTermLine(line)) {
        // 还有一种情况：上一行是名词，这一行也是名词？
        // 如果上一行是名词但还没有解释，而这一行又像名词，可能上一行只是个小标题？或者这一行是解释的开始？
        // 这里做一个简单的启发式：如果currentTerm存在但explanation为空，且新行也像名词，
        // 我们检查新行是否是解释的一部分（例如开头小写，或者接续语义）。
        // 但简单起见，我们假设是新词条。
        
        const parsed = parseTermLine(line);
        
        // 如果提取出的 term 部分太长，可能误判，回退为解释
        if (parsed.term.length > 50) {
            if (currentTerm) currentExplanation.push(line);
            continue;
        }

        saveCurrent(); // 结算上一个
        
        currentTerm = parsed.term;
        if (parsed.explanation) {
            currentExplanation.push(parsed.explanation);
        }
    } else {
        // 不是新名词，归入当前解释
        if (currentTerm) {
            currentExplanation.push(line);
        } else {
            // 还没有找到第一个名词，这行可能是垃圾数据或前言，忽略
        }
    }
  }
  saveCurrent(); // 结算最后一个

  return terms;
};

/**
 * AI智能提取入口 - 优化分块逻辑
 * 减小 Chunk Size 以避免 AI 输出被截断（GLM-4-Flash 输出 token 限制）
 */
export const extractTermsWithAI = async (text, onProgress) => {
  // 文本预处理
  const cleanText = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!cleanText) return [];

  if (onProgress) onProgress(10, "正在进行智能分块...", "");

  // 优化：降低分块大小，提高完整率
  // 假设平均每个名词解释约100-200字，1000字符大约包含5-10个词条，AI一次处理比较稳妥
  const CHUNK_SIZE = 1000; 
  const OVERLAP = 50; // 减少重叠，依赖本地去重
  const chunks = [];
  
  let i = 0;
  while (i < cleanText.length) {
    let end = Math.min(i + CHUNK_SIZE, cleanText.length);
    
    // 尽量在段落处切分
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

  if (onProgress) onProgress(15, `准备处理 ${chunks.length} 个文本块...`, "");

  let allTerms = [];
  const termSet = new Set(); // 用于去重

  const PROGRESS_START = 15;
  const PROGRESS_END = 90;
  const progressRange = PROGRESS_END - PROGRESS_START;

  // 串行处理改为小并发，防止 QPS 限制同时也比串行快
  const BATCH_SIZE = 3; 
  let processedChunks = 0;

  for (let j = 0; j < chunks.length; j += BATCH_SIZE) {
    const batch = chunks.slice(j, j + BATCH_SIZE);
    
    if (onProgress) {
        const currentProgress = Math.floor(PROGRESS_START + (processedChunks / chunks.length * progressRange));
        onProgress(currentProgress, `正在深度分析第 ${j + 1}-${Math.min(j + BATCH_SIZE, chunks.length)} / ${chunks.length} 块...`, "");
    }
    
    const results = await Promise.all(batch.map(chunk => callAIParser(chunk)));
    
    results.forEach(chunkTerms => {
      chunkTerms.forEach(item => {
        const cleanTerm = item.term.trim();
        const cleanExpl = item.explanation.trim();
        // 宽松去重：只要名词相同且解释前10个字相同，视为重复（处理分块重叠）
        const key = `${cleanTerm}_${cleanExpl.substring(0, 10)}`;
        
        if (!termSet.has(key) && cleanTerm.length > 0 && cleanExpl.length > 0) {
          termSet.add(key);
          allTerms.push({
            id: generateId(),
            term: cleanTerm,
            explanation: cleanExpl,
            keywords: item.keywords || [],
            category: '默认分类'
          });
        }
      });
    });

    processedChunks += batch.length;
    // 批次间短暂延时
    if (j + BATCH_SIZE < chunks.length) {
        await new Promise(r => setTimeout(r, 300));
    }
  }

  // 兜底策略混合：
  // 如果AI提取的数量过少（比如相对于文本长度极不成比例），或者为0
  // 我们同时也运行一次本地解析，并合并结果（去重）
  const localTerms = extractTermsFromText(cleanText);
  
  if (allTerms.length === 0) {
      console.warn("AI未返回结果，完全切换至本地解析");
      if (onProgress) onProgress(95, `AI解析为空，已切换至本地增强解析，提取到 ${localTerms.length} 条`, "");
      return localTerms;
  }
  
  // 混合模式：将AI漏掉的（本地识别到但AI没识别到的）补进去
  // 只有当AI提取数量远小于本地提取数量时（例如 < 80%），才进行混合，避免本地解析的误报污染AI的高质量结果
  // 或者，始终进行混合，但以AI结果优先
  
  let mergedCount = 0;
  localTerms.forEach(localItem => {
      // 检查是否已存在（模糊匹配名词）
      const exists = allTerms.some(aiItem => {
          // 名词完全包含或被包含，或者相似度高
          return aiItem.term.includes(localItem.term) || localItem.term.includes(aiItem.term);
      });
      
      if (!exists) {
          // AI漏掉了这个词
          allTerms.push({
              ...localItem,
              keywords: [], // 本地提取的没有关键词，后续处理会自动补
              aiAnalysisStatus: 'pending' // 标记为待处理
          });
          mergedCount++;
      }
  });

  if (mergedCount > 0 && onProgress) {
      onProgress(98, `AI提取完成，并从本地算法补充了 ${mergedCount} 个遗漏条目`, "");
  } else if (onProgress) {
      onProgress(95, "解析完成，正在整理数据...", "");
  }

  return allTerms;
};

/**
 * 解析TXT文件
 */
const parseTXT = async (file, useAI = false, onProgress) => {
  return new Promise((resolve, reject) => {
    if (onProgress) onProgress(5, "正在读取TXT文件...", "");
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const text = e.target.result;
        let terms;
        if (useAI) {
          terms = await extractTermsWithAI(text, onProgress);
        } else {
          terms = extractTermsFromText(text);
          if (onProgress) onProgress(100, "解析完成", "");
        }
        resolve(terms);
      } catch (error) {
        reject(new Error('TXT解析失败: ' + error.message));
      }
    };
    reader.onerror = () => reject(new Error('文件读取失败'));
    reader.readAsText(file, 'utf-8');
  });
};

/**
 * 解析PDF文件
 */
const parsePDF = async (file, useAI = false, onProgress) => {
  try {
    if (onProgress) onProgress(5, "正在读取PDF结构...", "");
    const arrayBuffer = await file.arrayBuffer();
    
    // 前端PDF解析能力有限，我们尝试提取所有文本
    const textDecoder = new TextDecoder('utf-8');
    // 注意：这里简单的decode可能对二进制PDF无效，通常需要 pdf.js
    // 但为了保持无额外庞大依赖，我们假设如果用户上传的是文本型PDF内容流或已被转换
    // 实际项目中应引入 'pdfjs-dist'。这里做降级处理：
    // 如果无法解析，抛出错误提示用户转TXT
    
    // 尝试简易提取（针对纯文本PDF或简单格式）
    // 由于环境限制，我们强烈建议用户上传TXT。这里模拟解析过程
    // 如果引入了 pdf-lib 或 pdf.js 可以完善。
    // 现有的依赖中有 'pdf-lib'，但它主要用于修改PDF而非提取文本。
    // 兜底：提示用户
    
    console.warn("PDF深度解析需专用库，尝试作为文本流处理...");
    // 这里其实很难在纯前端无pdf.js情况下提取PDF文本。
    // 为了不破坏代码结构，我们假设用户可能上传的是假PDF（改了后缀的TXT）或者我们做个简单提示
    
    // 实际上，为了让功能可用，建议提示用户：
    throw new Error("PDF解析在纯前端环境受限，请将内容复制到TXT或Word文件中上传以获得最佳效果。");

  } catch (error) {
    throw error;
  }
};

/**
 * 解析Word文件
 */
const parseWord = async (file, useAI = false, onProgress) => {
  try {
    if (onProgress) onProgress(5, "正在读取Word文件...", "");
    const arrayBuffer = await file.arrayBuffer();
    
    const mammoth = window.mammoth;
    if (!mammoth) {
      throw new Error('Word解析组件加载失败');
    }
    
    const result = await mammoth.extractRawText({ arrayBuffer });
    const text = result.value;
    
    if (!text || text.length < 10) {
        throw new Error("Word文件内容为空或无法识别");
    }

    if (useAI) {
      return await extractTermsWithAI(text, onProgress);
    }
    if (onProgress) onProgress(100, "解析完成", "");
    return extractTermsFromText(text);
  } catch (error) {
    throw new Error('Word解析失败：' + error.message);
  }
};

/**
 * 主解析函数
 */
export const parseFile = async (file, useAI = false, onProgress) => {
  const fileName = file.name.toLowerCase();
  
  if (onProgress) onProgress(0, "初始化解析引擎...", "");

  try {
    let terms = [];
    
    if (fileName.endsWith('.txt')) {
      terms = await parseTXT(file, useAI, onProgress);
    } else if (fileName.endsWith('.pdf')) {
      // PDF 支持较弱，建议引导
      try {
          terms = await parsePDF(file, useAI, onProgress);
      } catch (e) {
          throw e; // 直接抛出让UI处理
      }
    } else if (fileName.endsWith('.doc') || fileName.endsWith('.docx')) {
      terms = await parseWord(file, useAI, onProgress);
    } else {
      throw new Error('不支持的文件格式');
    }
    
    if (onProgress) onProgress(100, "处理完成！", "");

    if (terms.length === 0) {
      throw new Error('未能提取到任何有效内容，请检查文件是否为空或格式是否正确。');
    }
    
    return {
      success: true,
      terms,
      count: terms.length,
      useAI: useAI
    };
  } catch (error) {
    if (onProgress) onProgress(0, "处理中断", "");
    return {
      success: false,
      error: error.message,
      terms: []
    };
  }
};

/**
 * 验证名词解释格式
 */
export const validateTerm = (term) => {
  if (!term.term || !term.explanation) return false;
  // 放宽验证标准，防止误杀
  if (term.term.length < 1 || term.term.length > 100) return false;
  if (term.explanation.length < 2) return false;
  return true;
};

/**
 * 批量验证
 */
export const validateTerms = (terms) => {
  const valid = [];
  const invalid = [];
  
  terms.forEach((term, index) => {
    if (validateTerm(term)) {
      valid.push(term);
    } else {
      invalid.push({ ...term, index });
    }
  });
  
  return {
    valid,
    invalid,
    validCount: valid.length,
    invalidCount: invalid.length
  };
};

const generateId = () => {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
};

export const formatParseResult = (terms) => {
  return terms.map((term, index) => ({
    ...term,
    index: index + 1,
    termLength: term.term.length,
    explanationLength: term.explanation.length,
    preview: term.explanation.substring(0, 50) + (term.explanation.length > 50 ? '...' : '') + 
             (term.keywords && term.keywords.length > 0 ? ` [${term.keywords.length}关键词]` : '')
  }));
};

export const downloadFile = (content, filename = '名词解释库.txt') => {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
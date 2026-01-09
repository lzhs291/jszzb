// jiangsu-exam-memory-system-051131/frontend/src/utils/imageProcessing.js

/**
 * 图片处理工具函数库
 * 功能：AI去手写处理、图片质量检测、Base64转换、批量处理队列管理
 * 江苏专转本名词解释智能背诵系统 By HAISNAP
 */

// AI配置信息
const AI_CONFIG = {
  API_KEY: 'd81e40d4aa964c16a6a0c94bbbe196d3.u9RMeNOjKxUCquon',
  API_URL: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
  MODEL: 'glm-4v-flash',
  MAX_RETRIES: 3,
  TIMEOUT: 60000,
  CONCURRENT_LIMIT: 2
};

// 图片质量标准
const IMAGE_QUALITY = {
  MIN_WIDTH: 200,
  MIN_HEIGHT: 200,
  MAX_SIZE: 5 * 1024 * 1024, // 5MB
  OPTIMAL_SIZE: 2 * 1024 * 1024, // 2MB
  COMPRESS_QUALITY: 0.8
};

/**
 * 带超时的Fetch请求
 */
const fetchWithTimeout = async (url, options, timeout = AI_CONFIG.TIMEOUT) => {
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
    if (error.name === 'AbortError') {
      throw new Error('请求超时，请检查网络连接');
    }
    throw error;
  }
};

/**
 * 检查图片质量
 * @param {string} base64Data - Base64格式图片数据
 * @returns {Promise<Object>} { valid: boolean, message: string, size: number }
 */
export const checkImageQuality = async (base64Data) => {
  try {
    if (!base64Data || typeof base64Data !== 'string') {
      return { valid: false, message: '图片数据无效', size: 0 };
    }

    // 计算文件大小
    const sizeInBytes = Math.round((base64Data.length * 3) / 4);
    
    if (sizeInBytes > IMAGE_QUALITY.MAX_SIZE) {
      return {
        valid: false,
        message: `图片过大（${(sizeInBytes / 1024 / 1024).toFixed(2)}MB），建议小于5MB`,
        size: sizeInBytes
      };
    }

    // 检查图片分辨率
    const img = new Image();
    const loadPromise = new Promise((resolve, reject) => {
      img.onload = () => resolve({ width: img.width, height: img.height });
      img.onerror = () => reject(new Error('图片加载失败'));
    });
    
    img.src = base64Data;
    const { width, height } = await loadPromise;

    if (width < IMAGE_QUALITY.MIN_WIDTH || height < IMAGE_QUALITY.MIN_HEIGHT) {
      return {
        valid: false,
        message: `图片分辨率过低（${width}x${height}），建议至少200x200`,
        size: sizeInBytes
      };
    }

    return {
      valid: true,
      message: '图片质量良好',
      size: sizeInBytes,
      dimensions: { width, height }
    };
  } catch (error) {
    console.error('[ImageProcessing] 图片质量检测失败:', error);
    return { valid: false, message: error.message, size: 0 };
  }
};

/**
 * 压缩图片
 * @param {string} base64Data - Base64格式图片数据
 * @param {number} quality - 压缩质量 (0-1)
 * @returns {Promise<string>} 压缩后的Base64数据
 */
export const compressImage = async (base64Data, quality = IMAGE_QUALITY.COMPRESS_QUALITY) => {
  try {
    const img = new Image();
    const loadPromise = new Promise((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('图片加载失败'));
    });
    
    img.src = base64Data;
    await loadPromise;

    const canvas = document.createElement('canvas');
    let { width, height } = img;

    // 如果图片过大，按比例缩小
    const MAX_DIMENSION = 1920;
    if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
      if (width > height) {
        height = Math.round((height * MAX_DIMENSION) / width);
        width = MAX_DIMENSION;
      } else {
        width = Math.round((width * MAX_DIMENSION) / height);
        height = MAX_DIMENSION;
      }
    }

    canvas.width = width;
    canvas.height = height;
    
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, width, height);
    
    return canvas.toDataURL('image/jpeg', quality);
  } catch (error) {
    console.error('[ImageProcessing] 图片压缩失败:', error);
    return base64Data; // 压缩失败返回原图
  }
};

/**
 * Base64数据清洗（移除前缀）
 * @param {string} base64Data - Base64格式数据
 * @returns {string} 纯Base64字符串
 */
export const cleanBase64Data = (base64Data) => {
  if (!base64Data || typeof base64Data !== 'string') {
    return '';
  }
  
  // 移除 data:image/...;base64, 前缀
  const parts = base64Data.split(',');
  return parts.length > 1 ? parts[1] : parts[0];
};

/**
 * 添加Base64前缀
 * @param {string} pureBase64 - 纯Base64字符串
 * @param {string} mimeType - MIME类型
 * @returns {string} 完整的Base64数据
 */
export const addBase64Prefix = (pureBase64, mimeType = 'image/jpeg') => {
  if (!pureBase64) return '';
  if (pureBase64.startsWith('data:')) return pureBase64;
  return `data:${mimeType};base64,${pureBase64}`;
};

/**
 * 调用AI去除手写痕迹
 * @param {string} base64Data - Base64格式图片数据
 * @param {number} retryCount - 当前重试次数
 * @returns {Promise<string>} 处理后的Base64图片数据
 */
export const removeHandwritingWithAI = async (base64Data, retryCount = 0) => {
  try {
    console.log(`[ImageProcessing] 开始去手写处理 (尝试 ${retryCount + 1}/${AI_CONFIG.MAX_RETRIES + 1})`);

    // 1. 质量检测
    const qualityCheck = await checkImageQuality(base64Data);
    if (!qualityCheck.valid) {
      throw new Error(qualityCheck.message);
    }

    // 2. 压缩图片（如果需要）
    let processedImage = base64Data;
    if (qualityCheck.size > IMAGE_QUALITY.OPTIMAL_SIZE) {
      console.log('[ImageProcessing] 图片过大，进行压缩...');
      processedImage = await compressImage(base64Data);
    }

    // 3. 调用AI接口
    const requestBody = {
      model: AI_CONFIG.MODEL,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: "请去除这张图片中的所有手写痕迹、涂改、笔记和标注，保留原有的印刷体文字和版面结构。要求：1)保持清晰度不变 2)不要改变原有文字内容 3)移除所有手写元素。请返回处理后的图片。"
            },
            {
              type: "image_url",
              image_url: {
                url: processedImage
              }
            }
          ]
        }
      ],
      temperature: 0.1,
      max_tokens: 4096
    };

    console.log('[ImageProcessing] 发送AI请求...');

    const response = await fetchWithTimeout(
      AI_CONFIG.API_URL,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${AI_CONFIG.API_KEY}`
        },
        body: JSON.stringify(requestBody)
      },
      AI_CONFIG.TIMEOUT
    );

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      console.error('[ImageProcessing] API请求失败:', response.status, errorData);
      throw new Error(`API请求失败: ${response.status} ${errorData.error?.message || ''}`);
    }

    const data = await response.json();
    console.log('[ImageProcessing] AI响应成功');

    // 4. 解析返回结果
    const content = data.choices?.[0]?.message?.content;
    
    if (!content) {
      throw new Error('AI未返回有效内容');
    }

    // 检查返回内容是否为Base64图片数据
    if (typeof content === 'string') {
      // 如果是Base64数据
      if (content.startsWith('data:image') || /^[A-Za-z0-9+/=]+$/.test(content.substring(0, 100))) {
        return addBase64Prefix(cleanBase64Data(content));
      }
      
      // 如果是描述性文本，返回原图
      console.warn('[ImageProcessing] AI返回描述性文本而非图片，返回原图');
      return processedImage;
    }

    // 默认返回原图
    console.warn('[ImageProcessing] AI返回格式异常，返回原图');
    return processedImage;

  } catch (error) {
    console.error(`[ImageProcessing] 去手写失败 (尝试 ${retryCount + 1}/${AI_CONFIG.MAX_RETRIES + 1}):`, error);

    // 重试逻辑
    if (retryCount < AI_CONFIG.MAX_RETRIES) {
      const delay = Math.pow(2, retryCount) * 1000;
      console.log(`[ImageProcessing] ${delay}ms 后重试...`);
      await new Promise(resolve => setTimeout(resolve, delay));
      return removeHandwritingWithAI(base64Data, retryCount + 1);
    }

    // 重试失败，返回原图
    console.warn('[ImageProcessing] 所有重试失败，返回原图');
    return base64Data;
  }
};

/**
 * 批量处理图片去手写
 * @param {Array<string>} base64DataList - Base64格式图片数据数组
 * @param {Function} onProgress - 进度回调 (current, total, status)
 * @returns {Promise<Array<string>>} 处理后的Base64数据数组
 */
export const batchRemoveHandwriting = async (base64DataList, onProgress = null) => {
  if (!Array.isArray(base64DataList) || base64DataList.length === 0) {
    return [];
  }

  console.log(`[ImageProcessing] 开始批量处理 ${base64DataList.length} 张图片`);

  const results = [];
  let processed = 0;

  // 并发控制
  for (let i = 0; i < base64DataList.length; i += AI_CONFIG.CONCURRENT_LIMIT) {
    const batch = base64DataList.slice(i, i + AI_CONFIG.CONCURRENT_LIMIT);
    
    if (onProgress) {
      onProgress(processed, base64DataList.length, '处理中');
    }

    const batchResults = await Promise.all(
      batch.map(async (imageData, index) => {
        try {
          const realIndex = i + index;
          console.log(`[ImageProcessing] 处理第 ${realIndex + 1}/${base64DataList.length} 张图片`);
          
          const result = await removeHandwritingWithAI(imageData);
          processed++;
          
          if (onProgress) {
            onProgress(processed, base64DataList.length, '处理中');
          }
          
          return result;
        } catch (error) {
          console.error(`[ImageProcessing] 图片 ${i + index + 1} 处理失败:`, error);
          processed++;
          
          if (onProgress) {
            onProgress(processed, base64DataList.length, '部分失败');
          }
          
          return imageData; // 失败时返回原图
        }
      })
    );

    results.push(...batchResults);

    // 批次间延迟
    if (i + AI_CONFIG.CONCURRENT_LIMIT < base64DataList.length) {
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }

  if (onProgress) {
    onProgress(processed, base64DataList.length, '完成');
  }

  console.log(`[ImageProcessing] 批量处理完成，成功 ${results.length}/${base64DataList.length} 张`);

  return results;
};

/**
 * 图片对比工具
 * @param {string} originalBase64 - 原始图片Base64
 * @param {string} processedBase64 - 处理后图片Base64
 * @returns {Object} 对比结果
 */
export const compareImages = (originalBase64, processedBase64) => {
  try {
    const originalSize = Math.round((originalBase64.length * 3) / 4);
    const processedSize = Math.round((processedBase64.length * 3) / 4);
    
    return {
      originalSize: originalSize,
      processedSize: processedSize,
      sizeReduction: originalSize - processedSize,
      sizeReductionPercent: ((originalSize - processedSize) / originalSize * 100).toFixed(2)
    };
  } catch (error) {
    console.error('[ImageProcessing] 图片对比失败:', error);
    return null;
  }
};

/**
 * 导出默认配置
 */
export default {
  removeHandwritingWithAI,
  batchRemoveHandwriting,
  checkImageQuality,
  compressImage,
  cleanBase64Data,
  addBase64Prefix,
  compareImages,
  AI_CONFIG,
  IMAGE_QUALITY
};
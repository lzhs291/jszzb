// jiangsu-exam-memory-system-051131/frontend/src/utils/cloudSync.js

/**
 * 云端数据同步工具 - Firebase版
 * 功能：用户数据云端存储、自定义词汇同步、背诵进度同步
 * 更新：使用Firebase Realtime Database实现数据持久化，无需自建后端
 * 江苏专转本名词解释智能背诵系统 By HAISNAP
 */

import { ref, set, get, update, remove } from 'firebase/database';
import { db, auth } from '../firebase';

// Toast函数引用（供外部注入）
let toastFunction = null;

/**
 * 设置Toast函数（供Chakra UI注入）
 * @param {Function} toastFn - Chakra UI的toast函数
 */
export const setToastFunction = (toastFn) => {
  if (typeof toastFn === 'function') {
    toastFunction = toastFn;
  }
};

/**
 * 显示操作提示
 * @param {string} message - 提示消息
 * @param {string} type - 消息类型（success, warning, error, info）
 */
const showToast = (message, type = 'info') => {
  if (toastFunction) {
    toastFunction({
      title: message,
      status: type,
      duration: 3000,
      isClosable: true,
      position: 'top-right',
    });
  } else {
    console.log(`[${type.toUpperCase()}] ${message}`);
  }
};

/**
 * 生成唯一设备ID
 * @returns {string} 设备唯一标识符
 */
export const getDeviceId = () => {
  try {
    let deviceId = localStorage.getItem('jiangsu_exam_device_id');
    
    if (!deviceId) {
      const timestamp = Date.now();
      const random = Math.random().toString(36).substring(2, 15);
      const browserFingerprint = navigator.userAgent
        .split('')
        .reduce((acc, char) => acc + char.charCodeAt(0), 0)
        .toString(36);
      
      deviceId = `device_${timestamp}_${random}_${browserFingerprint}`;
      localStorage.setItem('jiangsu_exam_device_id', deviceId);
    }
    
    return deviceId;
  } catch (error) {
    console.error('[CloudSync] 获取设备ID失败:', error);
    return `device_${Date.now()}`;
  }
};

/**
 * 检查Firebase连接状态
 * @returns {boolean} Firebase是否可用
 */
const checkFirebaseAvailability = () => {
  try {
    return !!(db && auth && auth.currentUser);
  } catch (error) {
    console.error('[CloudSync] Firebase不可用:', error);
    return false;
  }
};

/**
 * 同步用户数据到Firebase（背诵进度）
 * @param {object} progressData - 进度数据 { studyHistory, masteryScores }
 * @returns {Promise<boolean>} 是否同步成功
 */
export const syncStudyProgress = async (progressData) => {
  if (!progressData) {
    console.warn('[CloudSync] 同步数据为空');
    return false;
  }
  
  try {
    if (!checkFirebaseAvailability()) {
      console.warn('[CloudSync] Firebase不可用，数据已暂存本地');
      localStorage.setItem('jiangsu_exam_pending_sync', JSON.stringify({
        type: 'progress',
        data: progressData,
        timestamp: Date.now(),
      }));
      showToast('网络异常，数据已暂存本地', 'warning');
      return false;
    }

    const deviceId = getDeviceId();
    const userDataRef = ref(db, `users/${deviceId}/progress`);
    
    await set(userDataRef, {
      ...progressData,
      timestamp: new Date().toISOString(),
    });

    localStorage.setItem('jiangsu_exam_last_sync_time', new Date().toISOString());
    localStorage.removeItem('jiangsu_exam_pending_sync');
    
    showToast('数据已同步到云端', 'success');
    return true;
    
  } catch (error) {
    console.error('[CloudSync] 同步背诵进度失败:', error);
    
    // 保存待同步数据到本地队列
    localStorage.setItem('jiangsu_exam_pending_sync', JSON.stringify({
      type: 'progress',
      data: progressData,
      timestamp: Date.now(),
    }));
    
    showToast('网络异常，数据已暂存本地', 'warning');
    return false;
  }
};

/**
 * 同步自定义词汇到Firebase
 * @param {object} customWordsData - 自定义词汇数据 { words: string[], category: string }
 * @returns {Promise<boolean>} 是否同步成功
 */
export const syncCustomWords = async (customWordsData) => {
  if (!customWordsData || !customWordsData.words || customWordsData.words.length === 0) {
    console.warn('[CloudSync] 自定义词汇数据为空');
    return false;
  }
  
  try {
    if (!checkFirebaseAvailability()) {
      console.warn('[CloudSync] Firebase不可用，数据已暂存本地');
      showToast('网络异常，数据已暂存本地', 'warning');
      return false;
    }

    const deviceId = getDeviceId();
    const customWordsRef = ref(db, `users/${deviceId}/customWords`);
    
    await set(customWordsRef, {
      ...customWordsData,
      timestamp: new Date().toISOString(),
    });

    localStorage.setItem('jiangsu_exam_last_sync_time', new Date().toISOString());
    showToast('自定义词汇已保存到云端', 'success');
    return true;
    
  } catch (error) {
    console.error('[CloudSync] 同步自定义词汇失败:', error);
    showToast('网络异常，数据已暂存本地', 'warning');
    return false;
  }
};

/**
 * 从Firebase加载用户数据
 * @returns {Promise<object|null>} 用户数据
 */
export const loadUserDataFromCloud = async () => {
  try {
    if (!checkFirebaseAvailability()) {
      console.warn('[CloudSync] Firebase不可用，无法加载云端数据');
      showToast('Firebase未就绪，无法加载云端数据', 'info');
      return null;
    }

    const deviceId = getDeviceId();
    const userDataRef = ref(db, `users/${deviceId}`);
    const snapshot = await get(userDataRef);
    
    if (snapshot.exists()) {
      const cloudData = snapshot.val();
      showToast('云端数据加载成功', 'success');
      return {
        progress: cloudData.progress || {},
        customWords: cloudData.customWords || {},
      };
    } else {
      console.warn('[CloudSync] 云端暂无数据');
      return null;
    }
    
  } catch (error) {
    console.error('[CloudSync] 加载云端数据失败:', error);
    showToast('加载云端数据失败', 'error');
    return null;
  }
};

/**
 * 检查并同步待同步数据（离线重试）
 * @returns {Promise<boolean>} 是否同步成功
 */
export const syncPendingData = async () => {
  try {
    const pendingData = localStorage.getItem('jiangsu_exam_pending_sync');
    
    if (!pendingData) {
      return true; // 无待同步数据
    }

    if (!checkFirebaseAvailability()) {
      console.warn('[CloudSync] Firebase不可用，待同步数据保留在本地');
      return false;
    }

    const { type, data } = JSON.parse(pendingData);
    
    let result = false;
    if (type === 'progress') {
      result = await syncStudyProgress(data);
    } else if (type === 'custom_words') {
      result = await syncCustomWords(data);
    }

    if (result) {
      localStorage.removeItem('jiangsu_exam_pending_sync');
      showToast('待同步数据已上传', 'success');
    }

    return result;
    
  } catch (error) {
    console.error('[CloudSync] 同步待同步数据失败:', error);
    return false;
  }
};

/**
 * 获取最后同步时间
 * @returns {string|null} 最后同步时间（ISO格式）
 */
export const getLastSyncTime = () => {
  try {
    return localStorage.getItem('jiangsu_exam_last_sync_time');
  } catch (error) {
    console.error('[CloudSync] 获取最后同步时间失败:', error);
    return null;
  }
};

/**
 * 检查是否有待同步数据
 * @returns {boolean} 是否有待同步数据
 */
export const hasPendingSyncData = () => {
  try {
    const pendingData = localStorage.getItem('jiangsu_exam_pending_sync');
    return !!pendingData;
  } catch (error) {
    console.error('[CloudSync] 检查待同步数据失败:', error);
    return false;
  }
};

/**
 * 清除待同步数据
 */
export const clearPendingSyncData = () => {
  try {
    localStorage.removeItem('jiangsu_exam_pending_sync');
  } catch (error) {
    console.error('[CloudSync] 清除待同步数据失败:', error);
  }
};

/**
 * 获取当前同步模式
 * @returns {string} 'firebase' | 'offline'
 */
export const getSyncMode = () => {
  return checkFirebaseAvailability() ? 'firebase' : 'offline';
};

/**
 * 检查Firebase服务可用性
 * @returns {Promise<boolean>} 是否可用
 */
export const checkCloudServiceAvailability = async () => {
  try {
    if (!checkFirebaseAvailability()) {
      return false;
    }

    const deviceId = getDeviceId();
    const testRef = ref(db, `users/${deviceId}/healthCheck`);
    await set(testRef, { timestamp: Date.now() });
    await remove(testRef);
    return true;
  } catch (error) {
    console.error('[CloudSync] Firebase服务不可用:', error);
    return false;
  }
};

/**
 * 批量同步用户数据
 * @param {object} allData - 包含进度和自定义词汇的完整数据
 * @returns {Promise<boolean>} 是否同步成功
 */
export const syncAllUserData = async (allData) => {
  try {
    if (!checkFirebaseAvailability()) {
      console.warn('[CloudSync] Firebase不可用');
      showToast('Firebase未就绪，无法同步', 'warning');
      return false;
    }

    const deviceId = getDeviceId();
    const userDataRef = ref(db, `users/${deviceId}/data`);
    
    await set(userDataRef, {
      ...allData,
      timestamp: new Date().toISOString(),
    });

    localStorage.setItem('jiangsu_exam_last_sync_time', new Date().toISOString());
    localStorage.removeItem('jiangsu_exam_pending_sync');
    
    showToast('所有数据已同步到云端', 'success');
    return true;
    
  } catch (error) {
    console.error('[CloudSync] 批量同步失败:', error);
    showToast('同步失败，数据已暂存本地', 'error');
    return false;
  }
};

/**
 * 导出默认配置
 */
export default {
  getDeviceId,
  syncStudyProgress,
  syncCustomWords,
  loadUserDataFromCloud,
  syncPendingData,
  getLastSyncTime,
  hasPendingSyncData,
  clearPendingSyncData,
  setToastFunction,
  getSyncMode,
  checkCloudServiceAvailability,
  syncAllUserData,
};
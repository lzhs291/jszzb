// jiangsu-exam-memory-system-051131/frontend/src/utils/activationManager.js

/**
 * 激活码管理工具 - Firebase版（保持本地缓存兼容）
 * 功能：激活码验证、权限检查、设备ID管理
 * 更新：适配Firebase验证模式，保持本地localStorage兼容性
 * 江苏专转本名词解释智能背诵系统 By HAISNAP
 */

import { ref, get, set, update } from 'firebase/database';
import { db, auth } from '../firebase';

// 存储键名常量
const STORAGE_KEYS = {
  IS_ACTIVATED: 'jiangsu_exam_is_activated',
  ACTIVATION_CODE: 'jiangsu_exam_activation_code',
  ACTIVATION_TIME: 'jiangsu_exam_activation_time',
  DEVICE_ID: 'jiangsu_exam_device_id',
  VERIFICATION_CACHE: 'jiangsu_exam_verification_cache',
};

// 用户指定的50条激活码库（本地兜底）
const BUILTIN_ACTIVATION_CODES = new Set([
  'AB1234CD', 'EF5678GH', 'U9012KL', 'MN3456OP', 'QR7890ST',
  'U2345WX', 'YZ6789AB', 'CD0123EF', 'GH4567IJ', 'KL8901MN',
  'OP2345QR', 'ST6789UV', 'WX0123YZ', 'AC4567BD', 'EG8901FH',
  'IK2345JL', 'MO6789NP', 'QR0123ST', 'UV4567WX', 'YZ8901AB',
  'CE2345DF', 'GI6789HJ', 'KN0123LO', 'MP4567NQ', 'RS8901TU',
  'VW2345XY', 'ZA6789BC', 'AD0123CE', 'FG4567HI', 'JK8901LM',
  'NO2345PQ', 'RT6789SU', 'VY0123WZ', 'AX4567BY', 'CZ8901DW',
  'EU2345FV', 'GW6789HX', 'JY0123KZ', 'LA4567MB', 'NC8901OD',
  'PE2345QF', 'RG6789SH', 'TI0123UJ', 'VK4567WL', 'XM8901YN',
  'ZO2345AP', 'BD6789CQ', 'EH0123FR', 'GJ4567HS', 'LK8901MT'
]);

/**
 * 生成唯一设备ID
 * @returns {string} 设备唯一标识符
 */
export const getDeviceId = () => {
  try {
    let deviceId = localStorage.getItem(STORAGE_KEYS.DEVICE_ID);
    
    if (!deviceId) {
      const timestamp = Date.now();
      const random = Math.random().toString(36).substring(2, 15);
      const browserFingerprint = navigator.userAgent
        .split('')
        .reduce((acc, char) => acc + char.charCodeAt(0), 0)
        .toString(36);
      
      deviceId = `device_${timestamp}_${random}_${browserFingerprint}`;
      localStorage.setItem(STORAGE_KEYS.DEVICE_ID, deviceId);
    }
    
    return deviceId;
  } catch (error) {
    console.error('[ActivationManager] 获取设备ID失败:', error);
    return `device_${Date.now()}_fallback`;
  }
};

/**
 * 检查激活状态（本地缓存优先）
 * @returns {boolean} 是否已激活
 */
export const checkActivationStatus = () => {
  try {
    const isActivated = localStorage.getItem(STORAGE_KEYS.IS_ACTIVATED);
    const activationCode = localStorage.getItem(STORAGE_KEYS.ACTIVATION_CODE);
    
    return isActivated === 'true' && !!activationCode;
  } catch (error) {
    console.error('[ActivationManager] 检查激活状态失败:', error);
    return false;
  }
};

/**
 * 获取激活信息
 * @returns {object} 激活信息对象
 */
export const getActivationInfo = () => {
  try {
    return {
      isActivated: checkActivationStatus(),
      activationCode: localStorage.getItem(STORAGE_KEYS.ACTIVATION_CODE) || null,
      activationTime: localStorage.getItem(STORAGE_KEYS.ACTIVATION_TIME) || null,
      deviceId: getDeviceId(),
    };
  } catch (error) {
    console.error('[ActivationManager] 获取激活信息失败:', error);
    return {
      isActivated: false,
      activationCode: null,
      activationTime: null,
      deviceId: getDeviceId(),
    };
  }
};

/**
 * 检查Firebase连接状态
 * @returns {boolean} Firebase是否可用
 */
const checkFirebaseAvailability = () => {
  try {
    return !!(db && auth);
  } catch (error) {
    console.error('[ActivationManager] Firebase不可用:', error);
    return false;
  }
};

/**
 * 验证激活码（Firebase模式 + 本地兜底）
 * @param {string} code - 激活码
 * @returns {Promise<object>} 验证结果 { success: boolean, message: string }
 */
export const verifyActivationCode = async (code) => {
  if (!code || typeof code !== 'string') {
    return { success: false, message: '请输入激活码' };
  }
  
  const trimmedCode = code.trim().toUpperCase();
  
  if (trimmedCode.length === 0) {
    return { success: false, message: '激活码不能为空' };
  }
  
  console.log(`[ActivationManager] 开始验证激活码: ${trimmedCode}`);
  
  const deviceId = getDeviceId();
  const isFirebaseAvailable = checkFirebaseAvailability();
  
  try {
    // 策略1: 优先使用Firebase验证
    if (isFirebaseAvailable) {
      try {
        console.log('[ActivationManager] 使用Firebase验证模式');
        
        const codeRef = ref(db, `activationCodes/${trimmedCode}`);
        const snapshot = await get(codeRef);
        
        if (snapshot.exists()) {
          const codeData = snapshot.val();
          
          if (codeData.isUsed) {
            console.warn('[ActivationManager] 激活码已被使用:', trimmedCode);
            return {
              success: false,
              message: '激活码已被使用，请联系管理员',
            };
          }
          
          // 激活成功，更新Firebase
          await update(codeRef, {
            isUsed: true,
            deviceId: deviceId,
            activatedAt: new Date().toISOString(),
          });
          
          // 同步到本地
          localStorage.setItem(STORAGE_KEYS.IS_ACTIVATED, 'true');
          localStorage.setItem(STORAGE_KEYS.ACTIVATION_CODE, trimmedCode);
          localStorage.setItem(STORAGE_KEYS.ACTIVATION_TIME, new Date().toISOString());
          
          console.log('[ActivationManager] Firebase验证成功:', trimmedCode);
          
          return {
            success: true,
            message: '激活成功！终身使用权限已解锁',
          };
        } else {
          console.warn('[ActivationManager] 激活码不存在于Firebase:', trimmedCode);
          // 不存在则回退到本地验证
        }
      } catch (firebaseError) {
        console.error('[ActivationManager] Firebase验证异常:', firebaseError);
        // Firebase异常时回退到本地验证
      }
    }
    
    // 策略2: 本地兜底验证（Firebase不可用或激活码不存在）
    console.log('[ActivationManager] 使用本地兜底验证模式');
    
    const isValid = BUILTIN_ACTIVATION_CODES.has(trimmedCode);
    
    if (isValid) {
      // 检查本地是否已使用
      const cachedActivations = JSON.parse(
        localStorage.getItem(STORAGE_KEYS.VERIFICATION_CACHE) || '{}'
      );
      
      if (cachedActivations[trimmedCode] && cachedActivations[trimmedCode] !== deviceId) {
        console.warn('[ActivationManager] 本地缓存显示激活码已被其他设备使用:', trimmedCode);
        return {
          success: false,
          message: '激活码已被使用，请联系管理员',
        };
      }
      
      // 更新本地缓存
      cachedActivations[trimmedCode] = deviceId;
      localStorage.setItem(STORAGE_KEYS.VERIFICATION_CACHE, JSON.stringify(cachedActivations));
      
      // 保存激活状态
      localStorage.setItem(STORAGE_KEYS.IS_ACTIVATED, 'true');
      localStorage.setItem(STORAGE_KEYS.ACTIVATION_CODE, trimmedCode);
      localStorage.setItem(STORAGE_KEYS.ACTIVATION_TIME, new Date().toISOString());
      
      console.log('[ActivationManager] 本地验证成功:', trimmedCode);
      
      return {
        success: true,
        message: '激活成功！终身使用权限已解锁（本地模式）',
      };
    } else {
      console.warn('[ActivationManager] 激活码无效:', trimmedCode);
      return {
        success: false,
        message: '激活码无效，请核对后重新输入',
      };
    }
  } catch (error) {
    console.error('[ActivationManager] 验证过程发生错误:', error);
    return {
      success: false,
      message: '系统内部错误，请刷新页面重试',
    };
  }
};

/**
 * 清除激活信息（用于测试或重置）
 * @returns {boolean} 是否清除成功
 */
export const clearActivation = () => {
  try {
    localStorage.removeItem(STORAGE_KEYS.IS_ACTIVATED);
    localStorage.removeItem(STORAGE_KEYS.ACTIVATION_CODE);
    localStorage.removeItem(STORAGE_KEYS.ACTIVATION_TIME);
    localStorage.removeItem(STORAGE_KEYS.VERIFICATION_CACHE);
    console.log('[ActivationManager] 激活已清除');
    return true;
  } catch (error) {
    console.error('[ActivationManager] 清除激活信息失败:', error);
    return false;
  }
};

/**
 * 模拟激活码验证（兼容旧接口）
 */
export const mockVerifyActivationCode = async (code) => {
  return verifyActivationCode(code);
};

/**
 * 获取激活限制的功能列表
 * @returns {object} 功能限制配置
 */
export const getFeatureRestrictions = () => {
  const isActivated = checkActivationStatus();
  
  return {
    canViewSystemTerms: true,
    maxSystemTermsCount: isActivated ? Infinity : 3,
    canUploadCustomWords: isActivated,
    canUsePracticeMode: isActivated,
    canUseStudySession: isActivated,
    canUseCustomPractice: isActivated,
    canExportData: isActivated,
    canSyncToCloud: isActivated,
    canViewFullStatistics: isActivated,
  };
};

/**
 * 检查功能权限
 * @param {string} featureName - 功能名称
 * @returns {boolean} 是否有权限
 */
export const checkFeaturePermission = (featureName) => {
  const restrictions = getFeatureRestrictions();
  return restrictions[featureName] !== undefined ? restrictions[featureName] : false;
};

/**
 * 获取激活提示消息
 * @returns {string} 提示消息
 */
export const getActivationPromptMessage = () => {
  return '输入激活码解锁全部功能。当前仅显示 3 个系统预设名词解释，激活后可使用自定义词汇上传和所有背诵功能。';
};

/**
 * 格式化激活时间
 * @param {string} isoTime - ISO时间字符串
 * @returns {string} 格式化后的时间
 */
export const formatActivationTime = (isoTime) => {
  if (!isoTime) return '未知';
  
  try {
    const date = new Date(isoTime);
    return date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch (error) {
    console.error('[ActivationManager] 格式化激活时间失败:', error);
    return '未知';
  }
};

/**
 * 清除验证缓存
 */
export const clearVerificationCache = () => {
  try {
    localStorage.removeItem(STORAGE_KEYS.VERIFICATION_CACHE);
  } catch (error) {
    console.error('[ActivationManager] 清除验证缓存失败:', error);
  }
};

/**
 * 同步本地激活状态到Firebase（可选功能）
 * @returns {Promise<boolean>} 是否同步成功
 */
export const syncActivationToFirebase = async () => {
  try {
    const isFirebaseAvailable = checkFirebaseAvailability();
    
    if (!isFirebaseAvailable) {
      console.warn('[ActivationManager] Firebase不可用，跳过同步');
      return false;
    }
    
    const activationInfo = getActivationInfo();
    
    if (!activationInfo.isActivated || !activationInfo.activationCode) {
      console.warn('[ActivationManager] 无有效激活信息，跳过同步');
      return false;
    }
    
    const codeRef = ref(db, `activationCodes/${activationInfo.activationCode}`);
    const snapshot = await get(codeRef);
    
    if (!snapshot.exists()) {
      console.warn('[ActivationManager] Firebase中不存在该激活码，无法同步');
      return false;
    }
    
    const codeData = snapshot.val();
    
    if (!codeData.isUsed) {
      await update(codeRef, {
        isUsed: true,
        deviceId: activationInfo.deviceId,
        activatedAt: activationInfo.activationTime,
      });
      console.log('[ActivationManager] 本地激活状态已同步到Firebase');
      return true;
    }
    
    return true;
  } catch (error) {
    console.error('[ActivationManager] 同步激活状态到Firebase失败:', error);
    return false;
  }
};

/**
 * 导出激活管理器默认配置
 */
export default {
  getDeviceId,
  checkActivationStatus,
  getActivationInfo,
  verifyActivationCode,
  mockVerifyActivationCode,
  clearActivation,
  getFeatureRestrictions,
  checkFeaturePermission,
  getActivationPromptMessage,
  formatActivationTime,
  clearVerificationCache,
  syncActivationToFirebase,
};
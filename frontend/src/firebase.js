// jiangsu-exam-memory-system-051131/frontend/src/firebase.js

/**
 * Firebase配置文件
 * 功能：初始化Firebase Realtime Database和Authentication
 * 支持匿名登录实现多设备数据同步
 * 江苏专转本名词解释智能背诵系统 By HAISNAP
 */

import { initializeApp } from 'firebase/app';
import { getDatabase, ref, set, get, update, remove, onValue } from 'firebase/database';
import { getAuth, signInAnonymously, onAuthStateChanged } from 'firebase/auth';

// Firebase配置信息（需替换为实际项目配置）
const firebaseConfig = {
  apiKey: "AIzaSyDEMO_KEY_REPLACE_WITH_YOUR_ACTUAL_KEY",
  authDomain: "jiangsu-exam-system.firebaseapp.com",
  databaseURL: "https://jiangsu-exam-system-default-rtdb.firebaseio.com",
  projectId: "jiangsu-exam-system",
  storageBucket: "jiangsu-exam-system.appspot.com",
  messagingSenderId: "123456789012",
  appId: "1:123456789012:web:abcdef123456"
};

// 初始化Firebase应用
let app;
let db;
let auth;

try {
  app = initializeApp(firebaseConfig);
  db = getDatabase(app);
  auth = getAuth(app);
  
  console.log('[Firebase] 初始化成功');
} catch (error) {
  console.error('[Firebase] 初始化失败:', error);
  
  // 降级处理：Firebase不可用时仍允许应用运行
  db = null;
  auth = null;
}

/**
 * 执行匿名登录（支持多设备）
 * @returns {Promise<boolean>} 登录是否成功
 */
export const initializeFirebaseAuth = async () => {
  if (!auth) {
    console.warn('[Firebase] Auth模块未初始化，跳过匿名登录');
    return false;
  }

  try {
    // 检查当前登录状态
    const currentUser = auth.currentUser;
    
    if (currentUser) {
      console.log('[Firebase] 用户已登录:', currentUser.uid);
      return true;
    }

    // 执行匿名登录
    const userCredential = await signInAnonymously(auth);
    console.log('[Firebase] 匿名登录成功:', userCredential.user.uid);
    
    // 存储用户UID到本地（用于数据同步）
    localStorage.setItem('firebase_user_uid', userCredential.user.uid);
    
    return true;
  } catch (error) {
    console.error('[Firebase] 匿名登录失败:', error.code, error.message);
    return false;
  }
};

/**
 * 监听认证状态变化
 * @param {Function} callback - 状态变化回调函数
 * @returns {Function} 取消监听的函数
 */
export const onAuthChange = (callback) => {
  if (!auth) {
    console.warn('[Firebase] Auth模块未初始化');
    return () => {};
  }

  return onAuthStateChanged(auth, (user) => {
    if (user) {
      console.log('[Firebase] 认证状态变化 - 已登录:', user.uid);
      localStorage.setItem('firebase_user_uid', user.uid);
      callback({ isAuthenticated: true, uid: user.uid });
    } else {
      console.log('[Firebase] 认证状态变化 - 未登录');
      localStorage.removeItem('firebase_user_uid');
      callback({ isAuthenticated: false, uid: null });
    }
  });
};

/**
 * 获取当前用户UID
 * @returns {string|null} 用户UID或null
 */
export const getCurrentUserUid = () => {
  if (!auth) return null;
  return auth.currentUser?.uid || localStorage.getItem('firebase_user_uid') || null;
};

/**
 * 检查Firebase是否可用
 * @returns {boolean} 是否可用
 */
export const isFirebaseAvailable = () => {
  return !!(db && auth);
};

/**
 * 健康检查：测试Firebase连接
 * @returns {Promise<boolean>} 连接是否正常
 */
export const checkFirebaseConnection = async () => {
  if (!db) return false;

  try {
    const testRef = ref(db, '.info/connected');
    const snapshot = await get(testRef);
    return snapshot.exists();
  } catch (error) {
    console.error('[Firebase] 连接检查失败:', error);
    return false;
  }
};

/**
 * 安全导出Firebase实例
 * 注意：使用前需检查isFirebaseAvailable()
 */
export { db, ref, set, get, update, remove, onValue, auth };

/**
 * 默认导出配置对象
 */
export default {
  db,
  auth,
  initializeFirebaseAuth,
  onAuthChange,
  getCurrentUserUid,
  isFirebaseAvailable,
  checkFirebaseConnection,
  ref,
  set,
  get,
  update,
  remove,
  onValue,
};
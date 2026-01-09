// jiangsu-exam-memory-system-051131/frontend/src/pages/settings/index.tsx

import React, { useState, useEffect } from 'react';
import { View, Text, Button, ScrollView } from '@tarojs/components';
import Taro from '@tarojs/taro';
import {
  getSettings,
  saveSettings,
  updateSetting,
  getStorageInfo,
  clearAllData,
  exportAllData,
  importData,
  logoutUser,
  getUserInfo,
} from '../../utils/storage';
import './index.scss';

interface SettingsData {
  dailyGoal: number;
  relearnEnabled: boolean;
  autoReview: boolean;
  soundEnabled: boolean;
  darkMode: boolean;
}

interface StorageInfoData {
  termCount: number;
  categoryCount: number;
  studiedTermCount: number;
  totalStudyRecords: number;
  termsWithKeywords: number;
  masteredTermCount: number;
  weakTermCount: number;
}

const Settings: React.FC = () => {
  const [settings, setSettings] = useState<SettingsData>({
    dailyGoal: 10,
    relearnEnabled: true,
    autoReview: true,
    soundEnabled: true,
    darkMode: false,
  });

  const [storageInfo, setStorageInfo] = useState<StorageInfoData>({
    termCount: 0,
    categoryCount: 0,
    studiedTermCount: 0,
    totalStudyRecords: 0,
    termsWithKeywords: 0,
    masteredTermCount: 0,
    weakTermCount: 0,
  });

  const [hasChanges, setHasChanges] = useState(false);
  const [userInfo, setUserInfo] = useState<any>(null);

  useEffect(() => {
    loadSettings();
    loadStorageInfo();
    loadUserInfo();
  }, []);

  const loadSettings = () => {
    try {
      const currentSettings = getSettings();
      setSettings(currentSettings);
    } catch (error) {
      console.error('加载设置失败:', error);
      Taro.showToast({
        title: '加载设置失败',
        icon: 'none',
        duration: 2000,
      });
    }
  };

  const loadStorageInfo = () => {
    try {
      const info = getStorageInfo();
      setStorageInfo(info);
    } catch (error) {
      console.error('加载存储信息失败:', error);
    }
  };

  const loadUserInfo = () => {
    try {
      const info = getUserInfo();
      setUserInfo(info);
    } catch (error) {
      console.error('加载用户信息失败:', error);
    }
  };

  const handleSettingChange = (key: keyof SettingsData, value: any) => {
    setSettings((prev) => ({
      ...prev,
      [key]: value,
    }));
    setHasChanges(true);
  };

  const handleSaveSettings = () => {
    try {
      const success = saveSettings(settings);

      if (success) {
        Taro.showToast({
          title: '设置已保存',
          icon: 'success',
          duration: 2000,
        });
        setHasChanges(false);
      } else {
        throw new Error('保存失败');
      }
    } catch (error) {
      console.error('保存设置失败:', error);
      Taro.showToast({
        title: '保存失败',
        icon: 'none',
        duration: 2000,
      });
    }
  };

  const handleResetSettings = () => {
    Taro.showModal({
      title: '确认重置',
      content: '确定要恢复默认设置吗？',
      success: (res) => {
        if (res.confirm) {
          const defaultSettings: SettingsData = {
            dailyGoal: 10,
            relearnEnabled: true,
            autoReview: true,
            soundEnabled: true,
            darkMode: false,
          };
          setSettings(defaultSettings);
          setHasChanges(true);
          Taro.showToast({
            title: '已重置为默认设置',
            icon: 'none',
            duration: 2000,
          });
        }
      },
    });
  };

  const handleExportData = () => {
    try {
      const data = exportAllData();
      const jsonStr = JSON.stringify(data, null, 2);

      Taro.setClipboardData({
        data: jsonStr,
        success: () => {
          Taro.showToast({
            title: '数据已复制到剪贴板',
            icon: 'success',
            duration: 2000,
          });
        },
      });
    } catch (error) {
      console.error('导出数据失败:', error);
      Taro.showToast({
        title: '导出失败',
        icon: 'none',
        duration: 2000,
      });
    }
  };

  const handleImportData = () => {
    Taro.showModal({
      title: '导入数据',
      content: '请先复制备份数据到剪贴板',
      confirmText: '已复制',
      success: (res) => {
        if (res.confirm) {
          Taro.getClipboardData({
            success: (clipRes) => {
              try {
                const data = JSON.parse(clipRes.data);
                const success = importData(data);

                if (success) {
                  Taro.showToast({
                    title: '导入成功',
                    icon: 'success',
                    duration: 2000,
                  });
                  loadSettings();
                  loadStorageInfo();
                } else {
                  throw new Error('导入失败');
                }
              } catch (error) {
                console.error('导入数据失败:', error);
                Taro.showToast({
                  title: '数据格式错误',
                  icon: 'none',
                  duration: 2000,
                });
              }
            },
          });
        }
      },
    });
  };

  const handleClearAllData = () => {
    Taro.showModal({
      title: '危险操作',
      content: '确定要清空所有数据吗？此操作不可恢复！',
      confirmText: '确定清空',
      confirmColor: '#e74c3c',
      success: (res) => {
        if (res.confirm) {
          try {
            const success = clearAllData();

            if (success) {
              Taro.showToast({
                title: '数据已清空',
                icon: 'success',
                duration: 2000,
              });
              loadStorageInfo();
            }
          } catch (error) {
            console.error('清空数据失败:', error);
            Taro.showToast({
              title: '清空失败',
              icon: 'none',
              duration: 2000,
            });
          }
        }
      },
    });
  };

  const handleLogout = () => {
    Taro.showModal({
      title: '退出登录',
      content: '确定要退出当前账号吗？',
      success: (res) => {
        if (res.confirm) {
          const success = logoutUser();
          if (success) {
            Taro.showToast({
              title: '已退出登录',
              icon: 'success',
              duration: 2000,
            });
            setTimeout(() => {
              Taro.reLaunch({
                url: '/pages/login/login',
              });
            }, 2000);
          }
        }
      },
    });
  };

  const handleBackToHome = () => {
    Taro.switchTab({
      url: '/pages/practice/index',
    });
  };

  return (
    <ScrollView scrollY className="settings-page">
      {/* 页面标题 */}
      <View className="settings-header">
        <Text className="settings-title">⚙️ 用户设置</Text>
        {hasChanges && (
          <View className="settings-badge">
            <Text className="settings-badge-text">有未保存的更改</Text>
          </View>
        )}
      </View>

      {/* 用户信息卡片 */}
      {userInfo && (
        <View className="settings-section">
          <View className="settings-section-title">
            <Text className="settings-section-title-text">👤 账号信息</Text>
          </View>
          <View className="settings-card">
            <View className="settings-info-row">
              <Text className="settings-info-label">手机号</Text>
              <Text className="settings-info-value">{userInfo.phone || '未知'}</Text>
            </View>
            <View className="settings-info-row">
              <Text className="settings-info-label">昵称</Text>
              <Text className="settings-info-value">{userInfo.nickname || '未设置'}</Text>
            </View>
            <Button className="settings-btn settings-btn-danger" onClick={handleLogout}>
              退出登录
            </Button>
          </View>
        </View>
      )}

      {/* 数据统计卡片 */}
      <View className="settings-section">
        <View className="settings-section-title">
          <Text className="settings-section-title-text">📊 学习数据统计</Text>
        </View>
        <View className="settings-card">
          <View className="settings-stats-grid">
            <View className="settings-stats-item">
              <Text className="settings-stats-value">{storageInfo.termCount}</Text>
              <Text className="settings-stats-label">名词总数</Text>
            </View>
            <View className="settings-stats-item">
              <Text className="settings-stats-value">{storageInfo.studiedTermCount}</Text>
              <Text className="settings-stats-label">已学习</Text>
            </View>
            <View className="settings-stats-item">
              <Text className="settings-stats-value">{storageInfo.masteredTermCount}</Text>
              <Text className="settings-stats-label">已掌握</Text>
            </View>
            <View className="settings-stats-item">
              <Text className="settings-stats-value">{storageInfo.weakTermCount}</Text>
              <Text className="settings-stats-label">需加强</Text>
            </View>
          </View>
        </View>
      </View>

      {/* 学习偏好设置 */}
      <View className="settings-section">
        <View className="settings-section-title">
          <Text className="settings-section-title-text">🎯 学习偏好设置</Text>
        </View>
        <View className="settings-card">
          <View className="settings-item">
            <View className="settings-item-left">
              <Text className="settings-item-title">每日背词目标</Text>
              <Text className="settings-item-desc">当前设置：{settings.dailyGoal} 个</Text>
            </View>
            <View className="settings-item-right">
              <Button
                size="mini"
                className="settings-btn-mini"
                onClick={() => handleSettingChange('dailyGoal', Math.max(5, settings.dailyGoal - 5))}
              >
                -
              </Button>
              <Text className="settings-goal-value">{settings.dailyGoal}</Text>
              <Button
                size="mini"
                className="settings-btn-mini"
                onClick={() => handleSettingChange('dailyGoal', Math.min(50, settings.dailyGoal + 5))}
              >
                +
              </Button>
            </View>
          </View>

          <View className="settings-item">
            <View className="settings-item-left">
              <Text className="settings-item-title">允许重新练习</Text>
              <Text className="settings-item-desc">允许对已掌握的名词进行复习</Text>
            </View>
            <View className="settings-item-right">
              <Button
                size="mini"
                className={`settings-toggle ${settings.relearnEnabled ? 'settings-toggle-active' : ''}`}
                onClick={() => handleSettingChange('relearnEnabled', !settings.relearnEnabled)}
              >
                {settings.relearnEnabled ? '✓' : '✕'}
              </Button>
            </View>
          </View>

          <View className="settings-item">
            <View className="settings-item-left">
              <Text className="settings-item-title">自动复习提醒</Text>
              <Text className="settings-item-desc">基于艾宾浩斯记忆曲线</Text>
            </View>
            <View className="settings-item-right">
              <Button
                size="mini"
                className={`settings-toggle ${settings.autoReview ? 'settings-toggle-active' : ''}`}
                onClick={() => handleSettingChange('autoReview', !settings.autoReview)}
              >
                {settings.autoReview ? '✓' : '✕'}
              </Button>
            </View>
          </View>

          <View className="settings-item">
            <View className="settings-item-left">
              <Text className="settings-item-title">音效开关</Text>
              <Text className="settings-item-desc">答题时播放提示音</Text>
            </View>
            <View className="settings-item-right">
              <Button
                size="mini"
                className={`settings-toggle ${settings.soundEnabled ? 'settings-toggle-active' : ''}`}
                onClick={() => handleSettingChange('soundEnabled', !settings.soundEnabled)}
              >
                {settings.soundEnabled ? '✓' : '✕'}
              </Button>
            </View>
          </View>
        </View>
      </View>

      {/* 数据管理 */}
      <View className="settings-section">
        <View className="settings-section-title">
          <Text className="settings-section-title-text">💾 数据管理</Text>
        </View>
        <View className="settings-card">
          <View className="settings-alert">
            <Text className="settings-alert-text">
              ⚠️ 数据存储在本地，建议定期备份
            </Text>
          </View>
          <Button className="settings-btn settings-btn-primary" onClick={handleExportData}>
            📤 导出备份数据
          </Button>
          <Button className="settings-btn settings-btn-secondary" onClick={handleImportData}>
            📥 导入备份数据
          </Button>
          <Button className="settings-btn settings-btn-danger" onClick={handleClearAllData}>
            🗑️ 清空所有数据
          </Button>
        </View>
      </View>

      {/* 操作按钮组 */}
      <View className="settings-actions">
        <Button
          className="settings-btn settings-btn-secondary"
          onClick={handleResetSettings}
          disabled={!hasChanges}
        >
          恢复默认
        </Button>
        <Button
          className="settings-btn settings-btn-success"
          onClick={handleSaveSettings}
          disabled={!hasChanges}
        >
          ✓ 保存设置
        </Button>
      </View>

      <View className="settings-footer">
        <Text className="settings-footer-text">
          江苏专转本名词解释系统 · By HAISNAP
        </Text>
      </View>
    </ScrollView>
  );
};

export default Settings;
// jiangsu-exam-memory-system-051131/frontend/src/pages/index/index.tsx

import React, { useState, useEffect } from 'react';
import { View, Text, Button, ScrollView } from '@tarojs/components';
import Taro from '@tarojs/taro';
import {
  getTerms,
  getStudyHistory,
  getMasteryScores,
  getSettings,
  getUserInfo,
  isUserLoggedIn,
} from '../../utils/storage';
import './index.scss';

interface StatisticsData {
  totalTerms: number;
  studiedTerms: number;
  masteredTerms: number;
  todayPracticeCount: number;
  dailyGoal: number;
  completionRate: number;
  weeklyPracticeCount: number;
  averageScore: number;
}

const Index: React.FC = () => {
  const [statistics, setStatistics] = useState<StatisticsData>({
    totalTerms: 0,
    studiedTerms: 0,
    masteredTerms: 0,
    todayPracticeCount: 0,
    dailyGoal: 10,
    completionRate: 0,
    weeklyPracticeCount: 0,
    averageScore: 0,
  });

  const [userInfo, setUserInfo] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    checkLoginAndLoadData();
  }, []);

  const checkLoginAndLoadData = () => {
    try {
      const loginStatus = isUserLoggedIn();
      
      if (!loginStatus) {
        Taro.reLaunch({
          url: '/pages/login/login',
        });
        return;
      }

      const user = getUserInfo();
      setUserInfo(user);
      
      loadStatistics();
    } catch (error) {
      console.error('检查登录状态失败:', error);
      setIsLoading(false);
    }
  };

  const loadStatistics = () => {
    try {
      setIsLoading(true);

      const terms = getTerms();
      const history = getStudyHistory();
      const masteryScores = getMasteryScores();
      const settings = getSettings();

      const totalTerms = terms.length;
      const studiedTerms = Object.keys(history).length;
      
      let masteredCount = 0;
      let totalScore = 0;
      let scoreCount = 0;

      Object.values(masteryScores).forEach((score: any) => {
        if (score.level === 'mastered') {
          masteredCount++;
        }
        if (score.score > 0) {
          totalScore += score.score;
          scoreCount++;
        }
      });

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayTimestamp = today.getTime();

      const oneWeekAgo = new Date();
      oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
      oneWeekAgo.setHours(0, 0, 0, 0);
      const weekTimestamp = oneWeekAgo.getTime();

      let todayCount = 0;
      let weekCount = 0;

      Object.values(history).forEach((records: any) => {
        if (Array.isArray(records)) {
          records.forEach((record: any) => {
            if (record.timestamp >= todayTimestamp) {
              todayCount++;
            }
            if (record.timestamp >= weekTimestamp) {
              weekCount++;
            }
          });
        }
      });

      const dailyGoal = settings.dailyGoal || 10;
      const completionRate = dailyGoal > 0 ? Math.min((todayCount / dailyGoal) * 100, 100) : 0;
      const averageScore = scoreCount > 0 ? Math.round(totalScore / scoreCount) : 0;

      setStatistics({
        totalTerms,
        studiedTerms,
        masteredTerms: masteredCount,
        todayPracticeCount: todayCount,
        dailyGoal,
        completionRate,
        weeklyPracticeCount: weekCount,
        averageScore,
      });

      setIsLoading(false);
    } catch (error) {
      console.error('加载统计数据失败:', error);
      setIsLoading(false);
      Taro.showToast({
        title: '加载数据失败',
        icon: 'none',
        duration: 2000,
      });
    }
  };

  const handleNavigateToPractice = () => {
    Taro.switchTab({
      url: '/pages/practice/index',
    });
  };

  const handleNavigateToSettings = () => {
    Taro.switchTab({
      url: '/pages/settings/index',
    });
  };

  const handleRefresh = () => {
    loadStatistics();
    Taro.showToast({
      title: '刷新成功',
      icon: 'success',
      duration: 1500,
    });
  };

  if (isLoading) {
    return (
      <View className="index-page index-loading">
        <View className="index-loading-content">
          <Text className="index-loading-text">加载中...</Text>
        </View>
      </View>
    );
  }

  return (
    <ScrollView scrollY className="index-page">
      <View className="index-header">
        <View className="index-header-top">
          <View className="index-user-info">
            <View className="index-avatar">
              <Text className="index-avatar-text">
                {userInfo?.nickname?.charAt(0) || '用'}
              </Text>
            </View>
            <View className="index-user-details">
              <Text className="index-username">{userInfo?.nickname || '用户'}</Text>
              <Text className="index-user-phone">{userInfo?.phone || '未知手机号'}</Text>
            </View>
          </View>
          <Button className="index-refresh-btn" onClick={handleRefresh} size="mini">
            🔄
          </Button>
        </View>
        <View className="index-welcome">
          <Text className="index-welcome-text">☀️ 欢迎回来，继续学习吧！</Text>
        </View>
      </View>

      <View className="index-stats-card">
        <View className="index-stats-header">
          <Text className="index-stats-title">📊 今日学习进度</Text>
          <View className="index-stats-badge">
            <Text className="index-stats-badge-text">
              {statistics.todayPracticeCount} / {statistics.dailyGoal}
            </Text>
          </View>
        </View>
        <View className="index-progress-bar">
          <View
            className="index-progress-fill"
            style={{ width: `${statistics.completionRate}%` }}
          />
        </View>
        <Text className="index-progress-text">
          完成度: {Math.round(statistics.completionRate)}%
        </Text>
      </View>

      <View className="index-stats-grid">
        <View className="index-stat-item">
          <Text className="index-stat-value">{statistics.totalTerms}</Text>
          <Text className="index-stat-label">📚 名词总数</Text>
        </View>
        <View className="index-stat-item">
          <Text className="index-stat-value">{statistics.studiedTerms}</Text>
          <Text className="index-stat-label">✍️ 已学习</Text>
        </View>
        <View className="index-stat-item">
          <Text className="index-stat-value">{statistics.masteredTerms}</Text>
          <Text className="index-stat-label">✅ 已掌握</Text>
        </View>
        <View className="index-stat-item">
          <Text className="index-stat-value">{statistics.weeklyPracticeCount}</Text>
          <Text className="index-stat-label">📈 本周练习</Text>
        </View>
      </View>

      <View className="index-quick-actions">
        <Text className="index-section-title">🚀 快速操作</Text>
        <View className="index-action-grid">
          <View className="index-action-card" onClick={handleNavigateToPractice}>
            <View className="index-action-icon">📝</View>
            <Text className="index-action-title">开始练习</Text>
            <Text className="index-action-desc">智能背诵模式</Text>
          </View>
          <View className="index-action-card" onClick={handleNavigateToSettings}>
            <View className="index-action-icon">⚙️</View>
            <Text className="index-action-title">学习设置</Text>
            <Text className="index-action-desc">调整学习计划</Text>
          </View>
        </View>
      </View>

      {statistics.averageScore > 0 && (
        <View className="index-achievement-card">
          <View className="index-achievement-icon">🏆</View>
          <View className="index-achievement-content">
            <Text className="index-achievement-title">平均掌握度</Text>
            <Text className="index-achievement-score">{statistics.averageScore}%</Text>
            <Text className="index-achievement-desc">
              {statistics.averageScore >= 80
                ? '太棒了！继续保持！'
                : statistics.averageScore >= 60
                ? '不错哦！再接再厉！'
                : '加油！多多练习！'}
            </Text>
          </View>
        </View>
      )}

      <View className="index-tips-card">
        <Text className="index-tips-title">💡 学习小贴士</Text>
        <View className="index-tips-list">
          <View className="index-tip-item">
            <Text className="index-tip-icon">•</Text>
            <Text className="index-tip-text">每天坚持完成学习目标，效果更佳</Text>
          </View>
          <View className="index-tip-item">
            <Text className="index-tip-icon">•</Text>
            <Text className="index-tip-text">遵循艾宾浩斯记忆曲线及时复习</Text>
          </View>
          <View className="index-tip-item">
            <Text className="index-tip-icon">•</Text>
            <Text className="index-tip-text">从简单档逐步提升到困难档</Text>
          </View>
        </View>
      </View>

      <View className="index-footer">
        <Text className="index-footer-text">
          江苏专转本名词解释智能背诵系统 · By HAISNAP
        </Text>
      </View>
    </ScrollView>
  );
};

export default Index;
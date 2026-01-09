// jiangsu-exam-memory-system-051131/frontend/src/pages/subscription/index.tsx

import React, { useState, useEffect } from 'react';
import { View, Text, Button, ScrollView } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { createSubscriptionOrder, getSubscriptionStatus } from '../../utils/api';
import './index.scss';

interface SubscriptionPlan {
  id: string;
  name: string;
  price: number;
  duration: number;
  description: string;
  features: string[];
}

interface SubscriptionStatus {
  type: string | null;
  expiry: string | null;
  isActive: boolean;
  planName: string | null;
}

const Subscription: React.FC = () => {
  const [plans] = useState<SubscriptionPlan[]>([
    {
      id: 'monthly',
      name: '月卡',
      price: 10,
      duration: 30,
      description: '适合短期冲刺备考',
      features: ['解锁全部名词库', '无限次练习', 'AI智能批改', '学习数据统计'],
    },
    {
      id: 'quarterly',
      name: '季卡',
      price: 25,
      duration: 90,
      description: '性价比之选',
      features: ['解锁全部名词库', '无限次练习', 'AI智能批改', '学习数据统计', '优先技术支持'],
    },
    {
      id: 'yearly',
      name: '年卡',
      price: 50,
      duration: 365,
      description: '长期学习首选',
      features: ['解锁全部名词库', '无限次练习', 'AI智能批改', '学习数据统计', '优先技术支持', '终身免费更新'],
    },
  ]);

  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [subscriptionStatus, setSubscriptionStatus] = useState<SubscriptionStatus>({
    type: null,
    expiry: null,
    isActive: false,
    planName: null,
  });
  const [isStatusLoading, setIsStatusLoading] = useState(true);

  useEffect(() => {
    loadSubscriptionStatus();
  }, []);

  const loadSubscriptionStatus = async () => {
    try {
      setIsStatusLoading(true);
      const response = await getSubscriptionStatus();
      
      if (response.success) {
        setSubscriptionStatus(response.subscription);
      }
    } catch (error) {
      console.error('加载订阅状态失败:', error);
    } finally {
      setIsStatusLoading(false);
    }
  };

  const handleSelectPlan = (planId: string) => {
    setSelectedPlan(planId);
  };

  const handleSubscribe = async () => {
    if (!selectedPlan) {
      Taro.showToast({
        title: '请选择订阅套餐',
        icon: 'none',
        duration: 2000,
      });
      return;
    }

    setIsLoading(true);

    try {
      const response = await createSubscriptionOrder(selectedPlan as 'monthly' | 'quarterly' | 'yearly');

      if (response.success) {
        const { order, paymentParams } = response;

        Taro.showModal({
          title: '订单创建成功',
          content: `订单号：${order.orderNo}\n金额：${order.amount}元\n\n注意：当前为模拟支付环境，实际部署需配置微信商户号`,
          confirmText: '模拟支付',
          cancelText: '取消',
          success: (res) => {
            if (res.confirm) {
              handleMockPayment(order.orderNo);
            }
          },
        });
      } else {
        throw new Error('订单创建失败');
      }
    } catch (error: any) {
      console.error('创建订阅订单失败:', error);
      Taro.showToast({
        title: error.message || '订阅失败，请稍后重试',
        icon: 'none',
        duration: 3000,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleMockPayment = async (orderNo: string) => {
    try {
      Taro.showLoading({ title: '支付处理中...' });

      await new Promise((resolve) => setTimeout(resolve, 2000));

      const response = await Taro.request({
        url: '/api/subscription/payment-callback',
        method: 'POST',
        data: {
          orderNo,
          transactionId: `MOCK_${Date.now()}`,
        },
      });

      if (response.statusCode === 200 && response.data.success) {
        Taro.hideLoading();
        Taro.showToast({
          title: '订阅成功',
          icon: 'success',
          duration: 2000,
        });

        setTimeout(() => {
          loadSubscriptionStatus();
          setSelectedPlan(null);
        }, 2000);
      } else {
        throw new Error('支付回调失败');
      }
    } catch (error) {
      Taro.hideLoading();
      Taro.showToast({
        title: '支付失败',
        icon: 'none',
        duration: 2000,
      });
      console.error('模拟支付失败:', error);
    }
  };

  const formatExpiry = (expiry: string | null): string => {
    if (!expiry) return '未订阅';
    try {
      const date = new Date(expiry);
      return date.toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' });
    } catch (error) {
      return '未知';
    }
  };

  const handleBackToHome = () => {
    Taro.switchTab({
      url: '/pages/index/index',
    });
  };

  if (isStatusLoading) {
    return (
      <View className="subscription-page subscription-loading">
        <Text className="subscription-loading-text">加载中...</Text>
      </View>
    );
  }

  return (
    <ScrollView scrollY className="subscription-page">
      <View className="subscription-header">
        <Text className="subscription-title">💳 订阅会员</Text>
        <Text className="subscription-subtitle">解锁全部功能，助力专转本成功</Text>
      </View>

      {subscriptionStatus.isActive && (
        <View className="subscription-status-card active">
          <View className="subscription-status-header">
            <Text className="subscription-status-icon">✅</Text>
            <View className="subscription-status-info">
              <Text className="subscription-status-title">当前订阅</Text>
              <Text className="subscription-status-plan">{subscriptionStatus.planName}</Text>
            </View>
          </View>
          <View className="subscription-status-expiry">
            <Text className="subscription-status-label">到期时间</Text>
            <Text className="subscription-status-date">{formatExpiry(subscriptionStatus.expiry)}</Text>
          </View>
        </View>
      )}

      {!subscriptionStatus.isActive && (
        <View className="subscription-status-card inactive">
          <Text className="subscription-status-icon">⚠️</Text>
          <View className="subscription-status-content">
            <Text className="subscription-status-title">当前未订阅</Text>
            <Text className="subscription-status-desc">订阅会员即可解锁全部功能</Text>
          </View>
        </View>
      )}

      <View className="subscription-plans">
        <Text className="subscription-section-title">选择订阅套餐</Text>
        {plans.map((plan) => (
          <View
            key={plan.id}
            className={`subscription-plan-card ${selectedPlan === plan.id ? 'selected' : ''}`}
            onClick={() => handleSelectPlan(plan.id)}
          >
            <View className="subscription-plan-header">
              <View className="subscription-plan-info">
                <Text className="subscription-plan-name">{plan.name}</Text>
                <Text className="subscription-plan-desc">{plan.description}</Text>
              </View>
              <View className="subscription-plan-price">
                <Text className="subscription-plan-price-symbol">¥</Text>
                <Text className="subscription-plan-price-value">{plan.price}</Text>
                <Text className="subscription-plan-price-unit">/{plan.duration}天</Text>
              </View>
            </View>
            <View className="subscription-plan-features">
              {plan.features.map((feature, index) => (
                <View key={index} className="subscription-plan-feature">
                  <Text className="subscription-plan-feature-icon">✓</Text>
                  <Text className="subscription-plan-feature-text">{feature}</Text>
                </View>
              ))}
            </View>
            {plan.id === 'quarterly' && (
              <View className="subscription-plan-badge">
                <Text className="subscription-plan-badge-text">推荐</Text>
              </View>
            )}
          </View>
        ))}
      </View>

      <View className="subscription-actions">
        <Button
          className="subscription-btn subscription-btn-primary"
          onClick={handleSubscribe}
          loading={isLoading}
          disabled={isLoading || !selectedPlan}
        >
          {isLoading ? '处理中...' : subscriptionStatus.isActive ? '续费订阅' : '立即订阅'}
        </Button>
        <Button className="subscription-btn subscription-btn-secondary" onClick={handleBackToHome}>
          返回首页
        </Button>
      </View>

      <View className="subscription-notice">
        <Text className="subscription-notice-title">📢 订阅说明</Text>
        <View className="subscription-notice-content">
          <View className="subscription-notice-item">
            <Text className="subscription-notice-text">• 订阅成功后立即生效，有效期从支付成功时开始计算</Text>
          </View>
          <View className="subscription-notice-item">
            <Text className="subscription-notice-text">• 订阅到期后自动失效，不会自动续费</Text>
          </View>
          <View className="subscription-notice-item">
            <Text className="subscription-notice-text">• 订阅期间可随时续费或升级套餐</Text>
          </View>
          <View className="subscription-notice-item">
            <Text className="subscription-notice-text">• 当前为测试环境，实际部署需配置微信支付商户号</Text>
          </View>
        </View>
      </View>

      <View className="subscription-footer">
        <Text className="subscription-footer-text">江苏专转本名词解释系统 · By HAISNAP</Text>
      </View>
    </ScrollView>
  );
};

export default Subscription;
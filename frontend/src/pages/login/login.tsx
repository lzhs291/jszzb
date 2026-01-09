// jiangsu-exam-memory-system-051131/frontend/src/pages/login/login.tsx

import React, { useState } from 'react';
import { View, Text, Input, Button, Image } from '@tarojs/components';
import Taro from '@tarojs/taro';
import { login, register } from '../../utils/api';
import './login.scss';

const Login: React.FC = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const validatePhone = (value: string): string => {
    const phoneRegex = /^1[3-9]\d{9}$/;
    if (!value) return '请输入手机号';
    if (!phoneRegex.test(value)) return '手机号格式不正确';
    return '';
  };

  const validatePassword = (value: string): string => {
    if (!value) return '请输入密码';
    if (value.length < 6) return '密码长度不能少于6位';
    return '';
  };

  const validateConfirmPassword = (value: string): string => {
    if (!isLogin && value !== password) return '两次密码输入不一致';
    return '';
  };

  const handleLogin = async () => {
    const phoneError = validatePhone(phone);
    const passwordError = validatePassword(password);

    if (phoneError || passwordError) {
      Taro.showToast({
        title: phoneError || passwordError,
        icon: 'none',
        duration: 2000,
      });
      return;
    }

    setIsLoading(true);

    try {
      const result = await login(phone, password);

      if (result.success) {
        Taro.showToast({
          title: '登录成功',
          icon: 'success',
          duration: 2000,
        });

        setTimeout(() => {
          Taro.switchTab({
            url: '/pages/practice/index',
          });
        }, 2000);
      } else {
        throw new Error(result.error || '登录失败');
      }
    } catch (error: any) {
      Taro.showToast({
        title: error.message || '登录失败，请检查网络',
        icon: 'none',
        duration: 3000,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegister = async () => {
    const phoneError = validatePhone(phone);
    const passwordError = validatePassword(password);
    const confirmPasswordError = validateConfirmPassword(confirmPassword);

    if (phoneError || passwordError || confirmPasswordError) {
      Taro.showToast({
        title: phoneError || passwordError || confirmPasswordError,
        icon: 'none',
        duration: 2000,
      });
      return;
    }

    setIsLoading(true);

    try {
      const result = await register(phone, password, nickname);

      if (result.success) {
        Taro.showToast({
          title: '注册成功，请登录',
          icon: 'success',
          duration: 2000,
        });

        setIsLogin(true);
        setPassword('');
        setConfirmPassword('');
        setNickname('');
      } else {
        throw new Error(result.error || '注册失败');
      }
    } catch (error: any) {
      Taro.showToast({
        title: error.message || '注册失败，请稍后重试',
        icon: 'none',
        duration: 3000,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = () => {
    if (isLogin) {
      handleLogin();
    } else {
      handleRegister();
    }
  };

  const resetForm = () => {
    setPhone('');
    setPassword('');
    setConfirmPassword('');
    setNickname('');
    setShowPassword(false);
  };

  const switchTab = () => {
    setIsLogin(!isLogin);
    resetForm();
  };

  return (
    <View className="login-page">
      <View className="login-container">
        <View className="login-header">
          <Text className="login-title">江苏专转本名词解释系统</Text>
          <Text className="login-subtitle">智能背诵 · 艾宾浩斯记忆曲线</Text>
        </View>

        <View className="login-card">
          <View className="login-tabs">
            <View
              className={`login-tab ${isLogin ? 'active' : ''}`}
              onClick={() => {
                if (!isLogin) switchTab();
              }}
            >
              <Text className="login-tab-text">登录</Text>
            </View>
            <View
              className={`login-tab ${!isLogin ? 'active' : ''}`}
              onClick={() => {
                if (isLogin) switchTab();
              }}
            >
              <Text className="login-tab-text">注册</Text>
            </View>
          </View>

          <View className="login-form">
            <View className="login-form-item">
              <Text className="login-label">手机号</Text>
              <Input
                className="login-input"
                type="number"
                placeholder="请输入手机号"
                value={phone}
                onInput={(e) => setPhone(e.detail.value)}
                maxlength={11}
              />
            </View>

            {!isLogin && (
              <View className="login-form-item">
                <Text className="login-label">昵称（可选）</Text>
                <Input
                  className="login-input"
                  placeholder="请输入昵称，不填写将自动生成"
                  value={nickname}
                  onInput={(e) => setNickname(e.detail.value)}
                  maxlength={20}
                />
              </View>
            )}

            <View className="login-form-item">
              <Text className="login-label">密码</Text>
              <View className="login-input-wrapper">
                <Input
                  className="login-input"
                  type={showPassword ? 'text' : 'password'}
                  placeholder={isLogin ? '请输入密码' : '请输入密码（不少于6位）'}
                  value={password}
                  onInput={(e) => setPassword(e.detail.value)}
                />
                <Text
                  className="login-eye-icon"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? '👁️' : '👁️‍🗨️'}
                </Text>
              </View>
            </View>

            {!isLogin && (
              <View className="login-form-item">
                <Text className="login-label">确认密码</Text>
                <Input
                  className="login-input"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="请再次输入密码"
                  value={confirmPassword}
                  onInput={(e) => setConfirmPassword(e.detail.value)}
                />
              </View>
            )}

            <Button
              className="login-submit-btn"
              onClick={handleSubmit}
              loading={isLoading}
              disabled={isLoading}
            >
              {isLoading ? (isLogin ? '登录中...' : '注册中...') : (isLogin ? '立即登录' : '立即注册')}
            </Button>
          </View>

          <View className="login-alert">
            <Text className="login-alert-text">
              ⚠️ 数据存储在浏览器本地，请妥善保管账号密码
            </Text>
          </View>
        </View>

        <View className="login-footer">
          <Text className="login-footer-text">
            江苏专转本名词解释智能背诵系统 · By HAISNAP
          </Text>
        </View>
      </View>
    </View>
  );
};

export default Login;
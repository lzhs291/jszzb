// jiangsu-exam-memory-system-051131/frontend/src/pages/practice/index.tsx

import React, { useState, useEffect } from 'react';
import { View, Text, Button, ScrollView, Input, Textarea } from '@tarojs/components';
import Taro from '@tarojs/taro';
import {
  getTerms,
  getCategories,
  getSettings,
  getTermMasteryScore,
  updateTermMasteryScore,
  getStudyHistory,
  saveStudyHistory,
} from '../../utils/storage';
import { gradeAnswer } from '../../utils/ai';
import './index.scss';

const LEVELS = {
  EASY: 'easy',
  MEDIUM: 'medium',
  HARD: 'hard',
};

interface Term {
  id: string;
  term: string;
  explanation: string;
  keywords: string[];
  category: string;
}

interface MasteryScore {
  score: number;
  level: string;
  practiceCount: number;
  correctCount: number;
  wrongCount: number;
}

const Practice: React.FC = () => {
  const [terms, setTerms] = useState<Term[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [level, setLevel] = useState(LEVELS.EASY);
  const [userAnswer, setUserAnswer] = useState('');
  const [showResult, setShowResult] = useState(false);
  const [compareResult, setCompareResult] = useState<any>(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [sessionStats, setSessionStats] = useState({ total: 0, correct: 0, totalScore: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [categories, setCategories] = useState<string[]>([]);

  useEffect(() => {
    loadStudySession();
  }, [selectedCategory]);

  const loadStudySession = () => {
    try {
      setIsLoading(true);
      const userSettings = getSettings();
      const allTerms = getTerms();
      const cats = getCategories();
      
      setCategories(cats);

      if (allTerms.length === 0) {
        Taro.showToast({
          title: '暂无名词库',
          icon: 'none',
          duration: 2000,
        });
        setIsLoading(false);
        return;
      }

      const filteredTerms = selectedCategory === 'all' 
        ? allTerms 
        : allTerms.filter((t: Term) => t.category === selectedCategory);

      const dailyGoal = userSettings.dailyGoal || 10;
      const sessionTerms = filteredTerms
        .sort(() => 0.5 - Math.random())
        .slice(0, Math.min(dailyGoal, filteredTerms.length));

      setTerms(sessionTerms);
      setCurrentIndex(0);
      setLevel(LEVELS.EASY);
      setIsLoading(false);
    } catch (error) {
      console.error('加载学习会话失败:', error);
      Taro.showToast({
        title: '加载失败',
        icon: 'none',
        duration: 2000,
      });
      setIsLoading(false);
    }
  };

  const getCurrentTerm = (): Term | null => {
    return terms[currentIndex] || null;
  };

  const getMaskedExplanation = (term: Term): string => {
    if (!term || !term.explanation) return '';
    
    if (!term.keywords || term.keywords.length === 0) {
      return '【关键词数据缺失，请手动输入答案】';
    }

    let maskedText = term.explanation;
    const sortedKeywords = [...term.keywords].sort((a, b) => b.length - a.length);

    const validKeywords = sortedKeywords.filter(kw => 
      term.explanation.toLowerCase().includes(kw.toLowerCase())
    );

    if (validKeywords.length === 0) {
      return '【关键词提取异常，请手动输入答案】';
    }

    validKeywords.forEach(kw => {
      const regex = new RegExp(kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
      maskedText = maskedText.replace(regex, '______');
    });

    return maskedText;
  };

  const handleSubmit = async () => {
    const term = getCurrentTerm();
    if (!term) return;

    if (!userAnswer.trim()) {
      Taro.showToast({
        title: '请输入答案',
        icon: 'none',
        duration: 2000,
      });
      return;
    }

    setIsEvaluating(true);

    try {
      await new Promise(resolve => setTimeout(resolve, 600));

      const keywords = term.keywords || [];
      const lowerUserAnswer = userAnswer.toLowerCase();
      const matchedKeywords = keywords.filter(kw => 
        lowerUserAnswer.includes(kw.toLowerCase())
      );
      const missedKeywords = keywords.filter(kw => 
        !lowerUserAnswer.includes(kw.toLowerCase())
      );

      const keywordScore = keywords.length > 0 
        ? matchedKeywords.length / keywords.length 
        : 0;

      const similarity = calculateSimilarity(userAnswer, term.explanation);
      const finalScore = keywords.length > 0 
        ? keywordScore * 0.6 + similarity * 0.4 
        : similarity;

      const isPassed = finalScore >= 0.6;

      const evaluationResult = {
        score: finalScore,
        similarity,
        passed: isPassed,
        keywordsAnalysis: {
          total: keywords.length,
          matched: matchedKeywords,
          missed: missedKeywords,
          coverage: keywordScore,
        },
      };

      setCompareResult(evaluationResult);
      setShowResult(true);
      setIsEvaluating(false);

      const updatedMastery = updateTermMasteryScore(term.id, isPassed, finalScore);

      const history = getStudyHistory();
      if (!history[term.id]) history[term.id] = [];
      history[term.id].push({
        level,
        score: finalScore,
        timestamp: Date.now(),
      });
      saveStudyHistory(history);

      setSessionStats(prev => ({
        total: prev.total + 1,
        correct: prev.correct + (isPassed ? 1 : 0),
        totalScore: prev.totalScore + Math.round(finalScore * 100),
      }));

      Taro.showToast({
        title: isPassed ? '回答正确！' : '需要加强',
        icon: isPassed ? 'success' : 'none',
        duration: 2000,
      });
    } catch (error) {
      console.error('评估失败:', error);
      setIsEvaluating(false);
      Taro.showToast({
        title: '评估失败',
        icon: 'none',
        duration: 2000,
      });
    }
  };

  const calculateSimilarity = (text1: string, text2: string): number => {
    const set1 = new Set(text1.toLowerCase().split(''));
    const set2 = new Set(text2.toLowerCase().split(''));
    
    let intersection = 0;
    set1.forEach(char => {
      if (set2.has(char)) intersection++;
    });
    
    const union = new Set([...set1, ...set2]).size;
    return union === 0 ? 0 : intersection / union;
  };

  const handleNext = () => {
    if (currentIndex < terms.length - 1) {
      setCurrentIndex(prev => prev + 1);
      setUserAnswer('');
      setShowResult(false);
      setCompareResult(null);
      setLevel(LEVELS.EASY);
    } else {
      const avgScore = sessionStats.total > 0 
        ? Math.round(sessionStats.totalScore / sessionStats.total) 
        : 0;

      Taro.showModal({
        title: '🎉 本轮学习完成！',
        content: `共练习 ${sessionStats.total} 个，正确 ${sessionStats.correct} 个，平均得分 ${avgScore} 分`,
        showCancel: false,
        success: () => {
          setCurrentIndex(0);
          setSessionStats({ total: 0, correct: 0, totalScore: 0 });
          loadStudySession();
        },
      });
    }
  };

  const handleRetry = () => {
    setUserAnswer('');
    setShowResult(false);
    setCompareResult(null);
  };

  const handleLevelChange = (newLevel: string) => {
    setLevel(newLevel);
  };

  const handleCategoryChange = (category: string) => {
    setSelectedCategory(category);
  };

  const handleBackToHome = () => {
    Taro.switchTab({
      url: '/pages/index/index',
    });
  };

  if (isLoading) {
    return (
      <View className="practice-page practice-loading">
        <Text className="practice-loading-text">正在生成个性化学习计划...</Text>
      </View>
    );
  }

  if (terms.length === 0) {
    return (
      <View className="practice-page practice-empty">
        <Text className="practice-empty-text">当前分类下暂无名词</Text>
        <Button className="practice-btn practice-btn-primary" onClick={loadStudySession}>
          刷新
        </Button>
        <Button className="practice-btn practice-btn-secondary" onClick={handleBackToHome}>
          返回首页
        </Button>
      </View>
    );
  }

  const currentTerm = getCurrentTerm();
  if (!currentTerm) return null;

  const currentMastery = getTermMasteryScore(currentTerm.id);
  const progress = ((currentIndex + 1) / terms.length) * 100;

  const getLevelColor = (lv: string) => {
    const colors: Record<string, string> = {
      easy: 'green',
      medium: 'orange',
      hard: 'red',
    };
    return colors[lv] || 'gray';
  };

  const getLevelText = (lv: string) => {
    const texts: Record<string, string> = {
      easy: '简单档',
      medium: '中等档',
      hard: '困难档',
    };
    return texts[lv] || lv;
  };

  const getMasteryText = (lv: string) => {
    const texts: Record<string, string> = {
      unknown: '未学习',
      learning: '学习中',
      familiar: '熟悉',
      mastered: '已掌握',
    };
    return texts[lv] || '未知';
  };

  return (
    <ScrollView scrollY className="practice-page">
      <View className="practice-header">
        <View className="practice-header-top">
          <Text className="practice-title">📚 背诵模式</Text>
          <View className="practice-badge-group">
            <View className={`practice-badge practice-badge-${getLevelColor(level)}`}>
              <Text className="practice-badge-text">{getLevelText(level)}</Text>
            </View>
          </View>
        </View>
        <View className="practice-header-bottom">
          <Text className="practice-progress-text">
            进度: {currentIndex + 1} / {terms.length}
          </Text>
          <View className="practice-badge practice-badge-blue">
            <Text className="practice-badge-text">{currentTerm.category}</Text>
          </View>
        </View>
        <View className="practice-progress-bar">
          <View className="practice-progress-fill" style={{ width: `${progress}%` }} />
        </View>
      </View>

      <View className="practice-filters">
        <View className="practice-filter-group">
          <Text className="practice-filter-label">选择分类</Text>
          <View className="practice-filter-options">
            <Button 
              className={`practice-filter-btn ${selectedCategory === 'all' ? 'active' : ''}`}
              onClick={() => handleCategoryChange('all')}
              size="mini"
            >
              全部
            </Button>
            {categories.map(cat => (
              <Button
                key={cat}
                className={`practice-filter-btn ${selectedCategory === cat ? 'active' : ''}`}
                onClick={() => handleCategoryChange(cat)}
                size="mini"
              >
                {cat}
              </Button>
            ))}
          </View>
        </View>

        <View className="practice-filter-group">
          <Text className="practice-filter-label">选择难度</Text>
          <View className="practice-filter-options">
            {Object.entries(LEVELS).map(([key, value]) => (
              <Button
                key={value}
                className={`practice-filter-btn ${level === value ? 'active' : ''}`}
                onClick={() => handleLevelChange(value)}
                size="mini"
              >
                {getLevelText(value)}
              </Button>
            ))}
          </View>
        </View>
      </View>

      <View className="practice-card">
        <View className="practice-card-header">
          <View className="practice-term-info">
            <Text className="practice-term-label">请解释名词：</Text>
            <Text className="practice-term-title">{currentTerm.term}</Text>
          </View>
          {currentMastery && (
            <View className="practice-mastery">
              <View className="practice-mastery-circle">
                <Text className="practice-mastery-score">{currentMastery.score}%</Text>
              </View>
              <Text className="practice-mastery-level">
                {getMasteryText(currentMastery.level)}
              </Text>
            </View>
          )}
        </View>

        <View className="practice-hint">
          <Text className="practice-hint-title">
            {level === LEVELS.EASY ? '💡 完形填空提示' : 
             level === LEVELS.MEDIUM ? '🔑 核心关键词提示' : 
             '✍️ 全盲默写模式'}
          </Text>
          {level === LEVELS.EASY && (
            <Text className="practice-hint-content">
              {getMaskedExplanation(currentTerm)}
            </Text>
          )}
          {level === LEVELS.MEDIUM && (
            <View className="practice-keywords">
              {currentTerm.keywords?.map((kw, idx) => (
                <View key={idx} className="practice-keyword-tag">
                  <Text className="practice-keyword-text">{kw}</Text>
                </View>
              ))}
              {(!currentTerm.keywords || currentTerm.keywords.length === 0) && (
                <Text className="practice-hint-empty">暂无关键词提示</Text>
              )}
            </View>
          )}
          {level === LEVELS.HARD && (
            <Text className="practice-hint-empty">
              本模式下不提供任何提示，请完全凭记忆复述...
            </Text>
          )}
        </View>

        <View className="practice-answer">
          <Textarea
            className="practice-textarea"
            placeholder="在此输入你的答案..."
            value={userAnswer}
            onInput={(e) => setUserAnswer(e.detail.value)}
            disabled={showResult || isEvaluating}
            maxlength={-1}
          />
        </View>

        <View className="practice-actions">
          {!showResult ? (
            <>
              <Button
                className="practice-btn practice-btn-primary"
                onClick={handleSubmit}
                loading={isEvaluating}
                disabled={isEvaluating}
              >
                {isEvaluating ? 'AI批改中...' : '提交答案'}
              </Button>
              <Button
                className="practice-btn practice-btn-secondary"
                onClick={handleNext}
              >
                跳过
              </Button>
            </>
          ) : (
            <>
              <Button
                className="practice-btn practice-btn-primary"
                onClick={handleNext}
              >
                {currentIndex < terms.length - 1 ? '下一题 →' : '查看结果'}
              </Button>
              <Button
                className="practice-btn practice-btn-secondary"
                onClick={handleRetry}
              >
                🔄 重试
              </Button>
            </>
          )}
        </View>
      </View>

      {showResult && compareResult && (
        <View className="practice-result">
          <View className={`practice-result-header ${compareResult.passed ? 'success' : 'warning'}`}>
            <Text className="practice-result-title">
              {compareResult.passed ? '✓' : '⚠'} AI 智能批改报告
            </Text>
            <View className="practice-result-badge">
              <Text className="practice-result-score">
                综合得分: {Math.round(compareResult.score * 100)}
              </Text>
            </View>
          </View>

          <View className="practice-result-body">
            <View className="practice-result-stats">
              <View className="practice-result-stat">
                <Text className="practice-result-stat-label">关键词覆盖率</Text>
                <Text className="practice-result-stat-value">
                  {Math.round(compareResult.keywordsAnalysis.coverage * 100)}%
                </Text>
              </View>
              <View className="practice-result-stat">
                <Text className="practice-result-stat-label">文本相似度</Text>
                <Text className="practice-result-stat-value">
                  {Math.round(compareResult.similarity * 100)}%
                </Text>
              </View>
              <View className="practice-result-stat">
                <Text className="practice-result-stat-label">结果判定</Text>
                <Text className={`practice-result-stat-value ${compareResult.passed ? 'success' : 'error'}`}>
                  {compareResult.passed ? '通过' : '未通过'}
                </Text>
              </View>
            </View>

            <View className="practice-result-section">
              <Text className="practice-result-section-title">关键词分析：</Text>
              <View className="practice-result-keywords">
                {compareResult.keywordsAnalysis.matched.map((kw: string, idx: number) => (
                  <View key={`match-${idx}`} className="practice-result-keyword success">
                    <Text className="practice-result-keyword-text">✓ {kw}</Text>
                  </View>
                ))}
                {compareResult.keywordsAnalysis.missed.map((kw: string, idx: number) => (
                  <View key={`miss-${idx}`} className="practice-result-keyword error">
                    <Text className="practice-result-keyword-text">✕ {kw}</Text>
                  </View>
                ))}
              </View>
            </View>

            <View className="practice-result-section">
              <Text className="practice-result-section-title">参考标准答案：</Text>
              <View className="practice-result-answer">
                <Text className="practice-result-answer-text">
                  {currentTerm.explanation}
                </Text>
              </View>
            </View>
          </View>
        </View>
      )}

      <View className="practice-footer">
        <Text className="practice-footer-text">
          江苏专转本名词解释系统 · By HAISNAP
        </Text>
      </View>
    </ScrollView>
  );
};

export default Practice;
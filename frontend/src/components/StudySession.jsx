import React, { useState, useEffect, useRef } from 'react';
import {
  Box,
  Container,
  Heading,
  Text,
  Button,
  Textarea,
  VStack,
  HStack,
  Badge,
  Card,
  CardHeader,
  CardBody,
  Progress,
  Alert,
  AlertIcon,
  AlertTitle,
  Flex,
  useToast,
  useColorModeValue,
  Divider,
  CircularProgress,
  CircularProgressLabel,
  Tooltip,
  Kbd,
  Select
} from '@chakra-ui/react';
import { CheckCircleIcon, WarningIcon, CloseIcon, RepeatIcon, ArrowForwardIcon, ViewIcon, InfoIcon, TimeIcon } from '@chakra-ui/icons';
import { getTerms, getTermsByCategory, getStudyHistory, saveStudyHistory, getSettings, getCategories } from '../utils/storage';
import { compareAnswers, highlightMissingKeywords } from '../utils/answerCompare';
import { recordStudyResult, recommendNextLevel, calculateNextReviewTime } from '../utils/reviewScheduler';
import { 
  updateTermMasteryScore, 
  getTermMasteryScore
} from '../utils/storage';

const LEVELS = {
  EASY: 'easy',
  MEDIUM: 'medium',
  HARD: 'hard'
};

const SESSION_STORAGE_KEY = 'jiangsu_exam_study_session_v1';

const StudySession = ({ onComplete }) => {
  const getInitialState = () => {
    try {
      const saved = localStorage.getItem(SESSION_STORAGE_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch (e) {
      console.error('读取学习会话状态失败', e);
      return null;
    }
  };

  const savedState = getInitialState();

  const [allTerms, setAllTerms] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(savedState?.category || 'all');
  
  const [currentIndex, setCurrentIndex] = useState(savedState?.currentIndex || 0);
  const [level, setLevel] = useState(savedState?.level || LEVELS.EASY);
  const [retestQueue, setRetestQueue] = useState(savedState?.retestQueue || []);
  
  const [userAnswer, setUserAnswer] = useState('');
  const [showResult, setShowResult] = useState(false);
  const [compareResult, setCompareResult] = useState(null);
  const [studyHistory, setStudyHistory] = useState({});
  const [sessionStats, setSessionStats] = useState({ total: 0, correct: 0, totalScore: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [settings, setSettings] = useState({});
  const [showAdjustOption, setShowAdjustOption] = useState(false);

  const toast = useToast();
  const bgColor = useColorModeValue('gray.50', 'gray.900');
  const cardBg = useColorModeValue('white', 'gray.800');
  const maskColor = useColorModeValue('gray.200', 'gray.600');
  
  const resultRef = useRef(null);
  const questionRef = useRef(null);
  const textareaRef = useRef(null);

  useEffect(() => {
    loadInitialData();
  }, []);

  useEffect(() => {
    localStorage.setItem('jiangsu_exam_active_tab', '2');
  }, []);

  useEffect(() => {
    if (!isLoading && allTerms.length > 0) {
      const stateToSave = {
        category: selectedCategory,
        currentIndex,
        level,
        retestQueue
      };
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(stateToSave));
    }
  }, [selectedCategory, currentIndex, level, retestQueue, isLoading, allTerms]);

  useEffect(() => {
    if (showResult && resultRef.current) {
      setTimeout(() => {
        resultRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 300);
    }
  }, [showResult]);

  useEffect(() => {
    if (questionRef.current) {
      setTimeout(() => {
        questionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    }
  }, [currentIndex]);

  useEffect(() => {
    if (textareaRef.current && !showResult) {
      textareaRef.current.focus();
    }
  }, [currentIndex, showResult]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.nativeEvent && e.nativeEvent.isComposing) return;

      const isInputActive = document.activeElement === textareaRef.current;
      
      if (isInputActive && !showResult && !e.ctrlKey && !e.metaKey && !e.altKey) {
        return;
      }

      if (showResult && !isEvaluating) {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleNext();
        } else if (e.key === ' ') {
          e.preventDefault();
          handleRetestLater();
        }
      } else if (!showResult) {
        switch (e.key) {
          case 'ArrowUp':
            e.preventDefault();
            handlePrev();
            break;
          case 'ArrowDown':
            e.preventDefault();
            handleNextWithCheck();
            break;
          case 'ArrowLeft':
            e.preventDefault();
            handleSubmit();
            break;
          case 'ArrowRight':
            e.preventDefault();
            handleSkip();
            break;
          default:
            break;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentIndex, allTerms, showResult, userAnswer, isEvaluating, retestQueue]);

  const loadInitialData = () => {
    setIsLoading(true);
    const userSettings = getSettings();
    const history = getStudyHistory();
    const allCats = getCategories();
    
    setSettings(userSettings);
    setStudyHistory(history);
    setCategories(['all', ...allCats]);

    refreshTermsList(selectedCategory);
    
    if (!savedState) {
        setCurrentIndex(0);
        setLevel(LEVELS.EASY);
        setRetestQueue([]);
    }
    
    setIsLoading(false);
  };

  const refreshTermsList = (category) => {
    let terms = [];
    if (category === 'all') {
        terms = getTerms();
    } else {
        terms = getTermsByCategory(category);
    }
    setAllTerms(terms);
    
    if (terms.length > 0 && currentIndex >= terms.length) {
        setCurrentIndex(0);
    }
  };

  const handleCategoryChange = (e) => {
      const newCategory = e.target.value;
      if (newCategory === selectedCategory) return;

      setSelectedCategory(newCategory);
      setCurrentIndex(0);
      setRetestQueue([]);
      setLevel(LEVELS.EASY);
      setUserAnswer('');
      setShowResult(false);
      setCompareResult(null);
      
      refreshTermsList(newCategory);
      
      toast({
          title: '已切换分类',
          description: `当前分类: ${newCategory === 'all' ? '全部' : newCategory}`,
          status: 'info',
          duration: 1500
      });
  };

  const getCurrentTerm = () => {
    if (retestQueue.length > 0 && retestQueue[0].delay <= 0) {
      return retestQueue[0].term;
    }
    return allTerms[currentIndex];
  };

  const getMaskedExplanation = (term) => {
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
      toast({
        title: '请输入答案',
        status: 'warning',
        duration: 2000
      });
      return;
    }

    setIsEvaluating(true);

    await new Promise(resolve => setTimeout(resolve, 600));

    const basicResult = compareAnswers(userAnswer, term.explanation);

    const keywords = term.keywords || [];
    let matchedKeywords = [];
    let missedKeywords = [];
    let keywordScore = 0;

    if (keywords.length > 0) {
      const lowerUserAnswer = userAnswer.toLowerCase();
      matchedKeywords = keywords.filter(kw => lowerUserAnswer.includes(kw.toLowerCase()));
      missedKeywords = keywords.filter(kw => !lowerUserAnswer.includes(kw.toLowerCase()));
      keywordScore = (matchedKeywords.length / keywords.length);
    } else {
      keywordScore = basicResult.similarity;
    }

    const finalScore = keywords.length > 0 
      ? (keywordScore * 0.6) + (basicResult.similarity * 0.4)
      : basicResult.similarity;

    const isPassed = finalScore >= 0.6;

    const evaluationResult = {
      ...basicResult,
      score: finalScore,
      similarity: basicResult.similarity,
      passed: isPassed,
      keywordsAnalysis: {
        total: keywords.length,
        matched: matchedKeywords,
        missed: missedKeywords,
        coverage: keywordScore
      }
    };

    setCompareResult(evaluationResult);
    setShowResult(true);
    setIsEvaluating(false);
    setShowAdjustOption(!isPassed);

    const completionTime = Date.now();
    const updatedHistory = recordStudyResult(term.id, level, finalScore, userAnswer, studyHistory);
    
    if (!updatedHistory[term.id]) {
      updatedHistory[term.id] = [];
    }
    updatedHistory[term.id][updatedHistory[term.id].length - 1].completionTime = completionTime;
    
    setStudyHistory(updatedHistory);
    saveStudyHistory(updatedHistory);

    const updatedMastery = updateTermMasteryScore(term.id, isPassed, finalScore);
    
    const nextReviewTime = calculateNextReviewTime(
      updatedHistory[term.id].length - 1,
      completionTime
    );

    setSessionStats(prev => ({
      total: prev.total + 1,
      correct: prev.correct + (isPassed ? 1 : 0),
      totalScore: prev.totalScore + Math.round(finalScore * 100)
    }));

    if (!showResult) {
      let toastTitle = '回答正确！';
      if (updatedMastery.level === 'mastered') toastTitle = '🎉 完全掌握！';
      else if (!isPassed) toastTitle = '需要加强';

      toast({
        title: toastTitle,
        description: `得分: ${Math.round(finalScore * 100)} | 下次复习: ${formatNextReviewTime(nextReviewTime)}`,
        status: isPassed ? 'success' : 'warning',
        duration: 2000
      });
    }
  };

  const formatNextReviewTime = (timestamp) => {
    if (!timestamp) return '暂无安排';
    const now = Date.now();
    const diff = timestamp - now;
    if (diff <= 0) return '现在';
    
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(hours / 24);
    
    if (days > 0) return `${days}天后`;
    if (hours > 0) return `${hours}小时后`;
    return '稍后';
  };

  const handleProficiencyAdjust = () => {
    const term = getCurrentTerm();
    if (!term) return;

    const updatedMastery = updateTermMasteryScore(term.id, true, 0.8);
    
    const updatedHistory = { ...studyHistory };
    if (updatedHistory[term.id] && updatedHistory[term.id].length > 0) {
      const lastIndex = updatedHistory[term.id].length - 1;
      updatedHistory[term.id][lastIndex].manualAdjustment = true;
      updatedHistory[term.id][lastIndex].score = Math.min(1.0, updatedHistory[term.id][lastIndex].score + 0.1);
      updatedHistory[term.id][lastIndex].passed = true;
      saveStudyHistory(updatedHistory);
      setStudyHistory(updatedHistory);
    }

    setShowAdjustOption(false);

    toast({
      title: '✅ 已调整熟练度',
      description: `掌握度 +10 | 当前: ${updatedMastery.score}%`,
      status: 'success',
      duration: 2000
    });

    setTimeout(() => {
      handleNext();
    }, 1000);
  };

  const handleRetestLater = () => {
    const currentTerm = getCurrentTerm();
    if (!currentTerm) return;

    const delay = Math.floor(Math.random() * 6) + 5;
    
    setRetestQueue(prev => [...prev, { 
      term: currentTerm, 
      delay: delay,
      originalIndex: currentIndex 
    }]);
    
    toast({
      title: '已加入复习队列',
      description: `该词条将在约 ${delay} 题后再次出现`,
      status: 'info',
      duration: 2500,
      isClosable: true
    });
    
    handleNext();
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      if (!showResult && userAnswer.trim()) {
        if (!window.confirm('当前内容未提交，是否放弃并查看上一个？')) return;
      }
      setCurrentIndex(prev => prev - 1);
      setUserAnswer('');
      setShowResult(false);
      setCompareResult(null);
      setShowAdjustOption(false);
    } else {
      toast({
        title: '已经是第一个词条了',
        status: 'info',
        duration: 1000
      });
    }
  };

  const handleNextWithCheck = () => {
    if (!showResult && userAnswer.trim()) {
      if (!window.confirm('当前内容未提交，是否放弃并查看下一个？')) return;
    }
    handleNext();
  };

  const handleNext = () => {
    if (retestQueue.length > 0 && retestQueue[0].delay <= 0) {
      setRetestQueue(prev => prev.slice(1));
      setUserAnswer('');
      setShowResult(false);
      setCompareResult(null);
      setShowAdjustOption(false);
      return;
    }

    if (currentIndex < allTerms.length - 1) {
      setCurrentIndex(prev => prev + 1);
      setUserAnswer('');
      setShowResult(false);
      setCompareResult(null);
      setShowAdjustOption(false);
      
      const nextTerm = allTerms[currentIndex + 1];
      const records = studyHistory[nextTerm.id] || [];
      const recommendedLevel = recommendNextLevel(records);
      setLevel(recommendedLevel);

      setRetestQueue(prev => prev.map(item => ({ ...item, delay: item.delay - 1 })));
    } else {
      const avgScore = sessionStats.total > 0 
        ? Math.round(sessionStats.totalScore / sessionStats.total) 
        : 0;

      toast({
        title: '🎓 本轮学习完成！',
        description: `共练习 ${sessionStats.total} 个，正确 ${sessionStats.correct} 个，平均得分 ${avgScore} 分`,
        status: 'success',
        duration: 5000,
        isClosable: true
      });
      
      localStorage.removeItem(SESSION_STORAGE_KEY);
      
      if (onComplete) onComplete();
    }
  };

  const handleSkip = () => {
    if (currentIndex < allTerms.length - 1) {
      setCurrentIndex(prev => prev + 1);
      setUserAnswer('');
      setShowResult(false);
      setCompareResult(null);
      setShowAdjustOption(false);
    } else {
      toast({
        title: '已经是最后一个词条了',
        status: 'info',
        duration: 2000
      });
    }
  };

  const handleRetry = () => {
    setUserAnswer('');
    setShowResult(false);
    setCompareResult(null);
    setShowAdjustOption(false);
  };

  const renderUserAnswerFeedback = (text, matchedKeywords, termKeywords) => {
    if (!text) return null;
    
    if (!termKeywords || termKeywords.length === 0) {
      return <Text color="gray.800">{text}</Text>;
    }

    if (!matchedKeywords || matchedKeywords.length === 0) {
      return <Text color="red.500">{text}</Text>;
    }

    let parts = [{ text, isMatch: false }];
    const sortedKws = [...matchedKeywords].sort((a, b) => b.length - a.length);

    sortedKws.forEach(kw => {
      const newParts = [];
      parts.forEach(part => {
        if (part.isMatch) {
          newParts.push(part);
          return;
        }
        const regex = new RegExp(`(${kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
        const split = part.text.split(regex);
        split.forEach(s => {
          if (!s) return;
          if (s.toLowerCase() === kw.toLowerCase()) {
            newParts.push({ text: s, isMatch: true });
          } else {
            newParts.push({ text: s, isMatch: false });
          }
        });
      });
      parts = newParts;
    });

    return (
      <Text lineHeight="tall" fontSize="md">
        {parts.map((part, i) => (
          <Text 
            as="span" 
            key={i}
            color={part.isMatch ? "green.600" : "gray.800"} 
            bg={part.isMatch ? "green.50" : "transparent"}
            fontWeight={part.isMatch ? "bold" : "normal"}
            px={part.isMatch ? 1 : 0}
            borderRadius="sm"
          >
            {part.text}
          </Text>
        ))}
      </Text>
    );
  };

  const getLevelBadgeProps = (lv) => {
    const props = {
      easy: { color: 'green', text: '简单档 (填空模式)' },
      medium: { color: 'orange', text: '中等档 (关键词提示)' },
      hard: { color: 'red', text: '困难档 (全盲默写)' }
    };
    return props[lv] || { color: 'gray', text: lv };
  };

  const getCurrentTermMastery = () => {
    const term = getCurrentTerm();
    if (!term) return null;
    return getTermMasteryScore(term.id);
  };

  const getMasteryColor = (level) => {
    const colors = {
      unknown: 'gray',
      learning: 'blue',
      familiar: 'orange',
      mastered: 'green'
    };
    return colors[level] || 'gray';
  };

  const getMasteryText = (level) => {
    const texts = {
      unknown: '未学习',
      learning: '学习中',
      familiar: '熟悉',
      mastered: '已掌握'
    };
    return texts[level] || '未知';
  };

  const checkKeywordStatus = (term) => {
    if (!term) return { isValid: false, message: '' };
    
    if (!term.keywords || term.keywords.length === 0) {
      return { 
        isValid: false, 
        message: '该名词解释缺少关键词数据，建议切换到中等档或困难档进行练习' 
      };
    }

    const validKeywords = term.keywords.filter(kw => 
      term.explanation.toLowerCase().includes(kw.toLowerCase())
    );

    if (validKeywords.length === 0) {
      return { 
        isValid: false, 
        message: '关键词提取异常，建议切换到中等档或困难档进行练习' 
      };
    }

    return { isValid: true, message: '' };
  };

  if (isLoading) {
    return (
      <Box minH="100vh" bg={bgColor} display="flex" alignItems="center" justifyContent="center">
        <VStack spacing={4}>
          <CircularProgress isIndeterminate color="pink.400" />
          <Text color="gray.500">正在恢复学习进度...</Text>
        </VStack>
      </Box>
    );
  }

  if (allTerms.length === 0) {
    return (
      <Box minH="100vh" bg={bgColor} display="flex" alignItems="center" justifyContent="center">
        <Alert status="warning" maxW="md" borderRadius="md">
          <AlertIcon />
          <Box>
            <AlertTitle>暂无复习内容</AlertTitle>
            <Text fontSize="sm">当前没有需要复习的名词，请在文件导入中添加内容。</Text>
            {selectedCategory !== 'all' && (
              <Button size="sm" mt={2} onClick={() => handleCategoryChange({target: {value: 'all'}})}>
                切换到全部
              </Button>
            )}
          </Box>
        </Alert>
      </Box>
    );
  }

  const currentTerm = getCurrentTerm();
  const currentMastery = getCurrentTermMastery();
  const levelProps = getLevelBadgeProps(level);
  const progress = ((currentIndex + 1) / allTerms.length) * 100;
  const keywordStatus = checkKeywordStatus(currentTerm);

  return (
    <Box minH="100vh" bg={bgColor} py={8}>
      <Container maxW="container.lg">
        <VStack spacing={6} align="stretch">
          <Flex justify="space-between" align="center" bg={cardBg} p={4} borderRadius="lg" shadow="sm" flexWrap="wrap" gap={4}>
            <HStack spacing={4} flex={1}>
              <Heading size="md" color="pink.500" whiteSpace="nowrap">背诵模式</Heading>
              <Box minW="150px">
                <Select 
                  value={selectedCategory} 
                  onChange={handleCategoryChange} 
                  size="sm" 
                  borderRadius="md" 
                  bg="gray.50"
                  borderColor="gray.200"
                  _hover={{ borderColor: 'pink.400' }}
                >
                  <option value="all">全部分类 ({categories.length > 0 ? 'All' : 0})</option>
                  {categories.filter(c => c !== 'all').map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </Select>
              </Box>
            </HStack>
            <HStack spacing={6}>
              <Text fontSize="sm" fontWeight="bold" color="gray.600">
                进度: {currentIndex + 1} / {allTerms.length}
              </Text>
              <Badge colorScheme={levelProps.color} variant="subtle" fontSize="sm" px={2} py={1} borderRadius="full">
                {levelProps.text}
              </Badge>
            </HStack>
          </Flex>

          <Progress value={progress} colorScheme="pink" size="xs" borderRadius="full" />

          <Flex justify="center" fontSize="xs" color="gray.500" gap={4} wrap="wrap">
            <HStack><Kbd>↑</Kbd> <Text>上一个</Text></HStack>
            <HStack><Kbd>↓</Kbd> <Text>下一个</Text></HStack>
            <HStack><Kbd>←</Kbd> <Text>提交</Text></HStack>
            <HStack><Kbd>→</Kbd> <Text>跳过</Text></HStack>
            <HStack><Kbd>Enter</Kbd> <Text>{showResult ? '下一题' : '提交'}</Text></HStack>
            <HStack><Kbd>Space</Kbd> <Text>{showResult ? '稍后重测' : ''}</Text></HStack>
          </Flex>

          <Card 
            ref={questionRef} 
            bg={cardBg} 
            shadow="lg" 
            borderTop="4px solid" 
            borderColor="pink.400"
            sx={{ scrollMarginTop: '120px' }}
          >
            <CardHeader pb={0}>
              <Flex justify="space-between" align="center" mb={2}>
                <Box flex={1}>
                  <Text fontSize="sm" color="gray.500" mb={1}>请解释名词：</Text>
                  <Heading size="lg" color="gray.800">
                    {currentTerm?.term}
                    {retestQueue.length > 0 && retestQueue[0].delay <= 0 && <Badge ml={2} colorScheme="purple" fontSize="sm">复习</Badge>}
                  </Heading>
                </Box>
                {currentMastery && (
                  <Tooltip label={`练习 ${currentMastery.practiceCount} 次，正确 ${currentMastery.correctCount} 次`} hasArrow>
                    <Box>
                      <CircularProgress 
                        value={currentMastery.score} 
                        color={`${getMasteryColor(currentMastery.level)}.400`}
                        size="80px"
                        thickness="8px"
                      >
                        <CircularProgressLabel fontSize="sm" fontWeight="bold">
                          {currentMastery.score}%
                        </CircularProgressLabel>
                      </CircularProgress>
                      <Text fontSize="xs" textAlign="center" mt={1} color={`${getMasteryColor(currentMastery.level)}.600`} fontWeight="medium">
                        {getMasteryText(currentMastery.level)}
                      </Text>
                    </Box>
                  </Tooltip>
                )}
              </Flex>
            </CardHeader>
            <CardBody>
              <VStack spacing={6} align="stretch">
                {level === LEVELS.EASY && !keywordStatus.isValid && (
                  <Alert status="warning" borderRadius="md">
                    <AlertIcon />
                    <Box flex={1}>
                      <Text fontSize="sm" fontWeight="medium">{keywordStatus.message}</Text>
                    </Box>
                  </Alert>
                )}

                <Box 
                  bg={useColorModeValue('pink.50', 'gray.700')} 
                  p={5} 
                  borderRadius="md" 
                  borderLeft="4px solid" 
                  borderColor={levelProps.color + '.400'}
                >
                  <Flex align="center" mb={3}>
                    <ViewIcon color={levelProps.color + '.500'} mr={2} />
                    <Text fontWeight="bold" color={levelProps.color + '.600'}>
                      {level === LEVELS.EASY ? '完形填空提示' : level === LEVELS.MEDIUM ? '核心关键词提示' : '全盲默写模式'}
                    </Text>
                  </Flex>

                  {level === LEVELS.EASY && (
                    <>
                      {keywordStatus.isValid ? (
                        <Text fontSize="lg" lineHeight="tall" fontFamily="mono">
                          {getMaskedExplanation(currentTerm).split('______').map((part, index, arr) => (
                            <React.Fragment key={index}>
                              {part}
                              {index < arr.length - 1 && (
                                <Text as="span" bg={maskColor} px={4} py={0} mx={1} borderRadius="sm" color="transparent" userSelect="none">
                                  关键词
                                </Text>
                              )}
                            </React.Fragment>
                          ))}
                        </Text>
                      ) : (
                        <Flex align="center" p={4} bg="orange.50" borderRadius="md" border="1px solid" borderColor="orange.200">
                          <InfoIcon color="orange.500" mr={3} boxSize={5} />
                          <Text color="orange.700" fontSize="md" fontWeight="medium">
                            {getMaskedExplanation(currentTerm)}
                          </Text>
                        </Flex>
                      )}
                    </>
                  )}

                  {level === LEVELS.MEDIUM && (
                    <Flex wrap="wrap" gap={2}>
                      {currentTerm?.keywords?.map((kw, idx) => (
                        <Badge key={idx} colorScheme="orange" variant="outline" fontSize="md" px={3} py={1}>
                          {kw}
                        </Badge>
                      ))}
                      {(!currentTerm?.keywords || currentTerm.keywords.length === 0) && (
                        <Alert status="info" borderRadius="md">
                          <AlertIcon />
                          <Text fontSize="sm">暂无关键词提示，请尝试凭记忆作答。</Text>
                        </Alert>
                      )}
                    </Flex>
                  )}

                  {level === LEVELS.HARD && (
                    <Text color="gray.500" fontStyle="italic">
                      本模式下不提供任何提示，请完全凭记忆复述...
                    </Text>
                  )}
                </Box>

                <Textarea
                  ref={textareaRef}
                  placeholder="在此输入你的答案... (Enter提交 / Shift+Enter换行)"
                  value={userAnswer}
                  onChange={(e) => setUserAnswer(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      if (!showResult && !isEvaluating) {
                        handleSubmit();
                      }
                    }
                  }}
                  size="lg"
                  minH="150px"
                  isDisabled={showResult || isEvaluating}
                  _focus={{ borderColor: 'pink.400', boxShadow: '0 0 0 1px #ED64A6' }}
                  fontSize="md"
                />

                {showResult && compareResult && (
                  <Box 
                    ref={resultRef}
                    mt={2}
                    bg={compareResult?.passed ? 'green.50' : 'orange.50'} 
                    p={4} 
                    borderRadius="md" 
                    border="1px solid" 
                    borderColor={compareResult?.passed ? 'green.200' : 'orange.200'}
                  >
                    <VStack spacing={4} align="stretch">
                      <Flex justify="space-between" align="center">
                        <HStack>
                          {compareResult.passed ? <CheckCircleIcon color="green.500" /> : <WarningIcon color="orange.500" />}
                          <Heading size="sm" color={compareResult.passed ? 'green.700' : 'orange.700'}>
                            AI 批改反馈
                          </Heading>
                        </HStack>
                        <Badge colorScheme={compareResult.score >= 0.6 ? 'green' : 'red'} fontSize="md">
                          得分: {Math.round(compareResult.score * 100)}
                        </Badge>
                      </Flex>

                      <Divider borderColor={compareResult.passed ? 'green.200' : 'orange.200'} />

                      <Box>
                        <Text fontSize="xs" fontWeight="bold" color="gray.500" mb={1} textTransform="uppercase">
                          你的答案分析
                        </Text>
                        <Box p={3} bg="white" borderRadius="md" border="1px dashed" borderColor="gray.300">
                          {renderUserAnswerFeedback(userAnswer, compareResult.keywordsAnalysis.matched, currentTerm.keywords)}
                        </Box>
                        <Text fontSize="xs" color="gray.400" mt={1}>
                          * 绿色为命中关键词，黑色为其他内容
                        </Text>
                      </Box>

                      <Box>
                        <Text fontSize="xs" fontWeight="bold" color="gray.500" mb={1} textTransform="uppercase">
                          标准答案对比
                        </Text>
                        <Box p={3} bg="white" borderRadius="md" borderLeft="4px solid" borderColor="blue.400">
                          <Text lineHeight="tall" color="gray.700">
                            {(() => {
                              const missedKeywords = compareResult.keywordsAnalysis.missed || [];
                              if (missedKeywords.length === 0) return currentTerm.explanation;
                              
                              const highlightedSegments = highlightMissingKeywords(currentTerm.explanation, missedKeywords);
                              return highlightedSegments.map((segment, index) => {
                                if (segment.type === 'missed') {
                                  return (
                                    <Text 
                                      as="mark" 
                                      key={index}
                                      bg="red.100" 
                                      color="red.600" 
                                      fontWeight="bold"
                                      px={1}
                                      borderRadius="sm"
                                    >
                                      {segment.text}
                                    </Text>
                                  );
                                }
                                return <React.Fragment key={index}>{segment.text}</React.Fragment>;
                              });
                            })()}
                          </Text>
                        </Box>
                        <Text fontSize="xs" color="gray.400" mt={1}>
                          * 红色背景高亮部分为你遗漏的关键点
                        </Text>
                      </Box>

                      <HStack justify="space-between">
                        <Box>
                          <Text fontSize="xs" color="gray.500">关键词覆盖</Text>
                          <Text fontWeight="bold" color={compareResult.keywordsAnalysis.coverage >= 0.6 ? "green.500" : "red.500"}>
                            {Math.round(compareResult.keywordsAnalysis.coverage * 100)}%
                          </Text>
                        </Box>
                        <Box>
                          <Text fontSize="xs" color="gray.500">文本相似度</Text>
                          <HStack>
                            <Text fontWeight="bold" color="blue.500">
                              {Math.round(compareResult.similarity * 100)}%
                            </Text>
                            {compareResult.passed ? (
                              <Badge colorScheme="green" fontSize="xs" display="flex" alignItems="center">
                                <CheckCircleIcon mr={1} boxSize={2} /> 通过
                              </Badge>
                            ) : (
                              <Badge colorScheme="red" fontSize="xs" display="flex" alignItems="center">
                                <CloseIcon mr={1} boxSize={2} /> 未通过
                              </Badge>
                            )}
                          </HStack>
                        </Box>
                      </HStack>
                    </VStack>
                  </Box>
                )}

                {!showResult ? (
                  <HStack spacing={4}>
                    <Button 
                      colorScheme="pink" 
                      size="lg" 
                      onClick={handleSubmit} 
                      flex={1}
                      isLoading={isEvaluating}
                      loadingText="AI智能批改中..."
                      leftIcon={<ArrowForwardIcon />}
                    >
                      提交答案
                    </Button>
                    <Button variant="ghost" size="lg" onClick={handleSkip}>
                      跳过
                    </Button>
                  </HStack>
                ) : (
                  <VStack spacing={3} align="stretch">
                    {showAdjustOption && (
                      <Alert status="warning" borderRadius="md" variant="left-accent">
                        <AlertIcon />
                        <Box flex={1}>
                          <Text fontWeight="bold" fontSize="sm">AI判定未通过</Text>
                          <Text fontSize="xs" color="gray.600" mt={1}>
                            如果您认为答案正确，可以手动调整熟练度
                          </Text>
                        </Box>
                        <Button 
                          size="sm" 
                          colorScheme="green" 
                          onClick={handleProficiencyAdjust}
                          leftIcon={<CheckCircleIcon />}
                        >
                          AI搞错了，我已经会啦！熟练度+10
                        </Button>
                      </Alert>
                    )}
                    <HStack spacing={4} pt={2}>
                      <Button colorScheme="blue" size="lg" onClick={handleNext} flex={1}>
                        下一题 (Enter)
                      </Button>
                      <Tooltip label="将该词条延后5~10个位置再次出现" hasArrow>
                        <Button colorScheme="purple" variant="outline" size="lg" onClick={handleRetestLater} leftIcon={<TimeIcon />}>
                          稍后重测 (Space)
                        </Button>
                      </Tooltip>
                      <Button colorScheme="gray" variant="outline" size="lg" onClick={handleRetry} leftIcon={<RepeatIcon />}>
                        重试
                      </Button>
                    </HStack>
                  </VStack>
                )}
              </VStack>
            </CardBody>
          </Card>
        </VStack>
      </Container>
    </Box>
  );
};

export default StudySession;
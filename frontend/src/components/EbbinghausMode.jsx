import React, { useState, useEffect, useRef } from 'react';
import {
  Box,
  Container,
  Heading,
  Text,
  Button,
  VStack,
  HStack,
  Card,
  CardHeader,
  CardBody,
  Badge,
  useToast,
  useColorModeValue,
  Flex,
  Progress,
  Alert,
  AlertIcon,
  Divider,
  Textarea,
  CircularProgress,
  CircularProgressLabel,
  Tooltip,
  SimpleGrid,
  Stat,
  StatLabel,
  StatNumber,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  useDisclosure,
  Select,
  Kbd,
  List,
  ListItem,
  ListIcon
} from '@chakra-ui/react';
import {
  RepeatIcon,
  CheckCircleIcon,
  WarningIcon,
  ArrowForwardIcon,
  StarIcon,
  ViewIcon,
  CloseIcon,
  TimeIcon,
  InfoIcon,
  SettingsIcon
} from '@chakra-ui/icons';
import {
  getTerms,
  getCategories,
  getStudyHistory,
  saveStudyHistory,
  getTermMasteryScore,
  updateTermMasteryScore
} from '../utils/storage';
import {
  getDueReviews,
  calculateNextReviewTime,
  recordStudyResult,
  formatNextReviewTime,
  getTermStatistics,
  adjustProficiency
} from '../utils/reviewScheduler';
import { compareAnswers } from '../utils/answerCompare';

const LEVELS = {
  EASY: 'easy',
  MEDIUM: 'medium',
  HARD: 'hard'
};

const EbbinghausMode = ({ onComplete }) => {
  const [allTerms, setAllTerms] = useState([]);
  const [dueTerms, setDueTerms] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [studyHistory, setStudyHistory] = useState({});
  const [userAnswer, setUserAnswer] = useState('');
  const [showResult, setShowResult] = useState(false);
  const [compareResult, setCompareResult] = useState(null);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [sessionStats, setSessionStats] = useState({ correct: 0, total: 0, totalScore: 0 });
  const [isLoading, setIsLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [categories, setCategories] = useState([]);
  const [showAIWrongOption, setShowAIWrongOption] = useState(false);

  // 结果弹窗控制
  const { isOpen, onOpen, onClose } = useDisclosure();
  // 说明弹窗控制
  const { 
    isOpen: isIntroOpen, 
    onOpen: onIntroOpen, 
    onClose: onIntroClose 
  } = useDisclosure();

  const toast = useToast();
  const bgColor = useColorModeValue('gray.50', 'gray.900');
  const cardBg = useColorModeValue('white', 'gray.800');
  const maskColor = useColorModeValue('gray.200', 'gray.600');
  
  const textareaRef = useRef(null);

  // 检查首次进入并显示说明弹窗
  useEffect(() => {
    const hasSeenIntro = localStorage.getItem('jiangsu_exam_ebbinghaus_intro_seen');
    if (!hasSeenIntro) {
      onIntroOpen();
      localStorage.setItem('jiangsu_exam_ebbinghaus_intro_seen', 'true');
    }
  }, []);

  // 自动聚焦输入框
  useEffect(() => {
    if (!isLoading && !showResult && textareaRef.current) {
      // 稍微延迟以确保渲染完成
      setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.focus();
        }
      }, 100);
    }
  }, [currentIndex, showResult, isLoading]);

  useEffect(() => {
    loadData();
  }, [selectedCategory]);

  // 统一快捷键处理
  useEffect(() => {
    const handleKeyDown = (e) => {
      // 忽略输入法组合键
      if (e.nativeEvent && e.nativeEvent.isComposing) return;
      // 忽略说明弹窗开启时的按键
      if (isIntroOpen || isOpen) return;

      if (showResult) {
        // 结果页快捷键
        if (e.key === 'Enter') {
          e.preventDefault();
          handleNext();
        } else if (e.key === 'r' || e.key === 'R') {
          // 可选：R键重试
          e.preventDefault();
          handleRetry();
        }
      } else {
        // 输入页快捷键
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
          e.preventDefault();
          if (!isEvaluating && userAnswer.trim()) {
            handleSubmit();
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showResult, isIntroOpen, isOpen, userAnswer, isEvaluating]);

  const loadData = () => {
    setIsLoading(true);
    const terms = getTerms();
    const history = getStudyHistory();
    const cats = getCategories();

    setAllTerms(terms);
    setStudyHistory(history);
    setCategories(cats);

    let filteredTerms = terms;
    if (selectedCategory !== 'all') {
      filteredTerms = terms.filter(t => t.category === selectedCategory);
    }

    const due = getDueReviews(filteredTerms, history);
    setDueTerms(due);
    setCurrentIndex(0);
    setIsLoading(false);

    if (due.length === 0) {
      toast({
        title: '🎉 太棒了！',
        description: '当前没有需要复习的词条',
        status: 'success',
        duration: 3000
      });
    }
  };

  const getCurrentTerm = () => {
    if (dueTerms.length === 0) return null;
    return dueTerms[currentIndex];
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
      keywordScore = matchedKeywords.length / keywords.length;
    } else {
      keywordScore = basicResult.similarity;
    }

    const finalScore = keywords.length > 0 
      ? keywordScore * 0.6 + basicResult.similarity * 0.4 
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
    setShowAIWrongOption(!isPassed);

    const currentTime = Date.now();
    const updatedHistory = recordStudyResult(
      term.id,
      term.level,
      finalScore,
      userAnswer,
      studyHistory
    );
    setStudyHistory(updatedHistory);
    saveStudyHistory(updatedHistory);

    const updatedMastery = updateTermMasteryScore(term.id, isPassed, finalScore);

    setSessionStats(prev => ({
      total: prev.total + 1,
      correct: prev.correct + (isPassed ? 1 : 0),
      totalScore: prev.totalScore + Math.round(finalScore * 100)
    }));

    const nextReviewTime = calculateNextReviewTime(
      (studyHistory[term.id] || []).length,
      currentTime
    );

    toast({
      title: isPassed ? '回答正确！' : '需要加强',
      description: `AI评分: ${Math.round(finalScore * 100)}分 | 下次复习: ${formatNextReviewTime(nextReviewTime)}`,
      status: isPassed ? 'success' : 'warning',
      duration: 3000
    });
  };

  const handleAIWrong = () => {
    const term = getCurrentTerm();
    if (!term) return;

    const updatedHistory = adjustProficiency(term.id, studyHistory, 0.1);
    setStudyHistory(updatedHistory);
    saveStudyHistory(updatedHistory);

    const updatedMastery = updateTermMasteryScore(term.id, true, 0.8);

    setShowAIWrongOption(false);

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

  const handleNext = () => {
    if (currentIndex < dueTerms.length - 1) {
      setCurrentIndex(prev => prev + 1);
      setUserAnswer('');
      setShowResult(false);
      setCompareResult(null);
      setShowAIWrongOption(false);
    } else {
      const avgScore = sessionStats.total > 0 
        ? Math.round(sessionStats.totalScore / sessionStats.total) 
        : 0;

      toast({
        title: '🎓 艾宾浩斯复习完成！',
        description: `共复习 ${sessionStats.total} 个，正确 ${sessionStats.correct} 个，平均分 ${avgScore}`,
        status: 'success',
        duration: 5000,
        isClosable: true
      });

      onOpen();
    }
  };

  const handleRetry = () => {
    setUserAnswer('');
    setShowResult(false);
    setCompareResult(null);
    setShowAIWrongOption(false);
  };

  const handleRestart = () => {
    loadData();
    setCurrentIndex(0);
    setUserAnswer('');
    setShowResult(false);
    setCompareResult(null);
    setSessionStats({ correct: 0, total: 0, totalScore: 0 });
    setShowAIWrongOption(false);
    onClose();
  };

  const getLevelBadgeProps = (lv) => {
    const props = {
      easy: { color: 'green', text: '简单档' },
      medium: { color: 'orange', text: '中等档' },
      hard: { color: 'red', text: '困难档' }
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

  if (isLoading) {
    return (
      <Box minH="100vh" bg={bgColor} display="flex" alignItems="center" justifyContent="center">
        <VStack spacing={4}>
          <CircularProgress isIndeterminate color="pink.400" />
          <Text color="gray.500">正在加载复习计划...</Text>
        </VStack>
      </Box>
    );
  }

  if (dueTerms.length === 0) {
    return (
      <Box minH="100vh" bg={bgColor} py={8}>
        <Container maxW="container.md">
          <VStack spacing={8} align="stretch">
            <Card bg={cardBg} shadow="lg" textAlign="center" py={10}>
              <CardBody>
                <VStack spacing={4}>
                  <CheckCircleIcon boxSize={16} color="green.400" />
                  <Heading size="lg" color="green.500">太棒了！</Heading>
                  <Text fontSize="lg" color="gray.600">
                    当前没有需要复习的词条
                  </Text>
                  <Text fontSize="sm" color="gray.500">
                    根据艾宾浩斯记忆曲线，您的下一次复习时间会自动推送
                  </Text>
                  <Divider my={4} />
                  <HStack spacing={4}>
                    <Select
                      value={selectedCategory}
                      onChange={(e) => setSelectedCategory(e.target.value)}
                      size="lg"
                      maxW="200px"
                    >
                      <option value="all">全部分类</option>
                      {categories.map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </Select>
                    <Button colorScheme="pink" onClick={loadData}>
                      刷新
                    </Button>
                  </HStack>
                </VStack>
              </CardBody>
            </Card>
          </VStack>
        </Container>
      </Box>
    );
  }

  const currentTerm = getCurrentTerm();
  const currentMastery = getCurrentTermMastery();
  const levelProps = getLevelBadgeProps(currentTerm?.level);
  const progress = ((currentIndex + 1) / dueTerms.length) * 100;
  const termStats = getTermStatistics(currentTerm?.id, studyHistory);

  return (
    <Box minH="100vh" bg={bgColor} py={8}>
      <Container maxW="container.lg">
        <VStack spacing={6} align="stretch">
          <Flex justify="space-between" align="center" bg={cardBg} p={4} borderRadius="lg" shadow="sm">
            <HStack spacing={4}>
              <Heading size="md" color="pink.500">
                <RepeatIcon mr={2} />
                艾宾浩斯记忆模式
              </Heading>
              <Badge colorScheme={levelProps.color} variant="subtle" fontSize="sm" px={2} py={1}>
                {levelProps.text}
              </Badge>
            </HStack>
            <HStack spacing={6}>
              <Text fontSize="sm" fontWeight="bold" color="gray.600">
                进度: {currentIndex + 1} / {dueTerms.length}
              </Text>
              {currentTerm?.isNew && (
                <Badge colorScheme="blue" variant="solid">新词条</Badge>
              )}
              {currentTerm?.overdueDays > 0 && (
                <Tooltip label={`已超时 ${currentTerm.overdueDays} 天`} hasArrow>
                  <Badge colorScheme="orange" variant="solid">
                    <TimeIcon mr={1} />
                    待复习
                  </Badge>
                </Tooltip>
              )}
            </HStack>
          </Flex>

          <Progress value={progress} colorScheme="pink" size="xs" borderRadius="full" />

          {/* 快捷键提示栏 */}
          <Flex justify="center" fontSize="xs" color="gray.500" gap={4} wrap="wrap">
            <HStack><Kbd>Ctrl</Kbd> + <Kbd>Enter</Kbd> <Text>提交</Text></HStack>
            <HStack><Kbd>Enter</Kbd> <Text>下一题(结果页)</Text></HStack>
          </Flex>

          <Card bg={cardBg} shadow="lg" borderTop="4px solid" borderColor="pink.400">
            <CardHeader pb={0}>
              <Flex justify="space-between" align="center" mb={2}>
                <Box flex={1}>
                  <Text fontSize="sm" color="gray.500" mb={1}>请解释名词：</Text>
                  <Heading size="lg" color="gray.800">{currentTerm?.term}</Heading>
                  {termStats.totalPractices > 0 && (
                    <HStack mt={2} spacing={2}>
                      <Badge colorScheme="blue" fontSize="xs">
                        已练习 {termStats.totalPractices} 次
                      </Badge>
                      <Badge colorScheme="green" fontSize="xs">
                        通过率 {termStats.passRate}%
                      </Badge>
                    </HStack>
                  )}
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
                      {currentTerm?.level === LEVELS.EASY ? '完形填空提示' : 
                       currentTerm?.level === LEVELS.MEDIUM ? '核心关键词提示' : '全盲默写模式'}
                    </Text>
                  </Flex>

                  {currentTerm?.level === LEVELS.EASY && (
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
                  )}

                  {currentTerm?.level === LEVELS.MEDIUM && (
                    <Flex wrap="wrap" gap={2}>
                      {currentTerm?.keywords?.map((kw, idx) => (
                        <Badge key={idx} colorScheme="orange" variant="outline" fontSize="md" px={3} py={1}>
                          {kw}
                        </Badge>
                      ))}
                    </Flex>
                  )}

                  {currentTerm?.level === LEVELS.HARD && (
                    <Text color="gray.500" fontStyle="italic">
                      本模式下不提供任何提示，请完全凭记忆复述...
                    </Text>
                  )}
                </Box>

                <Textarea
                  ref={textareaRef}
                  placeholder="在此输入你的答案... (Ctrl+Enter 提交)"
                  value={userAnswer}
                  onChange={(e) => setUserAnswer(e.target.value)}
                  size="lg"
                  minH="150px"
                  isDisabled={showResult || isEvaluating}
                  _focus={{ borderColor: 'pink.400', boxShadow: '0 0 0 1px #ED64A6' }}
                />

                {!showResult ? (
                  <HStack spacing={4}>
                    <Button 
                      colorScheme="pink" 
                      size="lg" 
                      onClick={handleSubmit} 
                      flex={1}
                      isLoading={isEvaluating}
                      loadingText="AI批改中..."
                      leftIcon={<ArrowForwardIcon />}
                    >
                      提交答案
                    </Button>
                  </HStack>
                ) : (
                  <VStack spacing={3} align="stretch">
                    {showAIWrongOption && (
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
                          onClick={handleAIWrong}
                          leftIcon={<CheckCircleIcon />}
                        >
                          AI搞错了，我已经会啦！熟练度+10
                        </Button>
                      </Alert>
                    )}
                    <HStack spacing={4}>
                      <Button colorScheme="blue" size="lg" onClick={handleNext} flex={1}>
                        {currentIndex < dueTerms.length - 1 ? '下一题 (Enter)' : '查看结果'}
                      </Button>
                      <Button colorScheme="gray" variant="outline" size="lg" onClick={handleRetry} leftIcon={<RepeatIcon />}>
                        重试
                      </Button>
                    </HStack>
                  </VStack>
                )}
              </VStack>
            </CardBody>
          </Card>

          {showResult && compareResult && (
            <Card bg={cardBg} shadow="lg" variant="outline" borderColor={compareResult.passed ? 'green.400' : 'orange.400'}>
              <CardHeader bg={compareResult.passed ? 'green.50' : 'orange.50'} py={3}>
                <Flex justify="space-between" align="center">
                  <HStack>
                    {compareResult.passed ? <CheckCircleIcon color="green.500" /> : <WarningIcon color="orange.500" />}
                    <Heading size="sm" color={compareResult.passed ? 'green.700' : 'orange.700'}>
                      AI 批改结果
                    </Heading>
                  </HStack>
                  <Badge colorScheme={compareResult.score >= 0.6 ? 'green' : 'red'} fontSize="md">
                    得分: {Math.round(compareResult.score * 100)}
                  </Badge>
                </Flex>
              </CardHeader>
              <CardBody>
                <VStack spacing={4} align="stretch">
                  <SimpleGrid columns={2} spacing={4}>
                    <Stat textAlign="center" p={3} bg="blue.50" borderRadius="md">
                      <StatLabel fontSize="xs">关键词覆盖率</StatLabel>
                      <StatNumber color="blue.600">
                        {Math.round(compareResult.keywordsAnalysis.coverage * 100)}%
                      </StatNumber>
                    </Stat>
                    <Stat textAlign="center" p={3} bg="purple.50" borderRadius="md">
                      <StatLabel fontSize="xs">文本相似度</StatLabel>
                      <StatNumber color="purple.600">
                        {Math.round(compareResult.similarity * 100)}%
                      </StatNumber>
                    </Stat>
                  </SimpleGrid>

                  <Box>
                    <Text fontWeight="bold" mb={2} fontSize="sm" color="gray.600">关键词分析：</Text>
                    <Flex wrap="wrap" gap={2}>
                      {compareResult.keywordsAnalysis.matched.map((kw, idx) => (
                        <Badge key={`match-${idx}`} colorScheme="green" variant="solid" px={2} py={1}>
                          <CheckCircleIcon mr={1} boxSize={3} /> {kw}
                        </Badge>
                      ))}
                      {compareResult.keywordsAnalysis.missed.map((kw, idx) => (
                        <Badge key={`miss-${idx}`} colorScheme="red" variant="subtle" px={2} py={1}>
                          <CloseIcon mr={1} boxSize={2} /> {kw}
                        </Badge>
                      ))}
                    </Flex>
                  </Box>

                  <Divider />

                  <Box>
                    <Text fontWeight="bold" mb={2} fontSize="sm" color="gray.600">参考标准答案：</Text>
                    <Box bg="gray.50" p={4} borderRadius="md" borderLeft="4px solid" borderColor="blue.400">
                      <Text color="gray.700" lineHeight="tall">
                        {currentTerm?.explanation}
                      </Text>
                    </Box>
                  </Box>
                </VStack>
              </CardBody>
            </Card>
          )}
        </VStack>
      </Container>

      {/* 艾宾浩斯说明弹窗 */}
      <Modal isOpen={isIntroOpen} onClose={onIntroClose} size="lg" isCentered scrollBehavior="inside">
        <ModalOverlay backdropFilter="blur(4px)" />
        <ModalContent>
          <ModalHeader bg="pink.50" borderTopRadius="md">
            <HStack>
              <SettingsIcon color="pink.500" />
              <Text>艾宾浩斯记忆法说明</Text>
            </HStack>
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody py={6}>
            <VStack spacing={4} align="stretch">
              <Text fontSize="md" color="gray.700">
                艾宾浩斯记忆法是一种利用大脑遗忘规律的科学复习方法。系统会根据您的背诵情况，自动安排最佳复习时间点。
              </Text>
              
              <Box p={4} bg="blue.50" borderRadius="md" borderLeft="4px solid" borderColor="blue.400">
                <Heading size="sm" mb={2} color="blue.700">复习规律</Heading>
                <List spacing={2} fontSize="sm" color="blue.800">
                  <ListItem><ListIcon as={CheckCircleIcon} color="blue.500" />首次记忆：立即</ListItem>
                  <ListItem><ListIcon as={CheckCircleIcon} color="blue.500" />第一次复习：20分钟后</ListItem>
                  <ListItem><ListIcon as={CheckCircleIcon} color="blue.500" />第二次复习：1小时后</ListItem>
                  <ListItem><ListIcon as={CheckCircleIcon} color="blue.500" />后续复习：1天、2天、4天、7天、15天后</ListItem>
                </List>
              </Box>

              <Alert status="info" borderRadius="md">
                <AlertIcon />
                <Box>
                  <Text fontSize="sm" fontWeight="bold">智能调节</Text>
                  <Text fontSize="xs">系统会根据您的答题得分自动调整复习档位（简单/中等/困难），得分越高，复习间隔越长。</Text>
                </Box>
              </Alert>
            </VStack>
          </ModalBody>
          <ModalFooter borderTop="1px solid" borderColor="gray.100">
            <Button colorScheme="pink" onClick={onIntroClose} w="full">
              我知道了，开始复习
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* 完成复习弹窗 */}
      <Modal isOpen={isOpen} onClose={onClose} size="lg">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>
            <StarIcon color="gold" mr={2} />
            艾宾浩斯复习完成
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={4} align="stretch">
              <SimpleGrid columns={3} spacing={4}>
                <Stat textAlign="center" p={4} bg="blue.50" borderRadius="md">
                  <StatLabel>总题数</StatLabel>
                  <StatNumber color="blue.600">{sessionStats.total}</StatNumber>
                </Stat>
                <Stat textAlign="center" p={4} bg="green.50" borderRadius="md">
                  <StatLabel>正确</StatLabel>
                  <StatNumber color="green.600">{sessionStats.correct}</StatNumber>
                </Stat>
                <Stat textAlign="center" p={4} bg="purple.50" borderRadius="md">
                  <StatLabel>平均分</StatLabel>
                  <StatNumber color="purple.600">
                    {sessionStats.total > 0 ? Math.round(sessionStats.totalScore / sessionStats.total) : 0}
                  </StatNumber>
                </Stat>
              </SimpleGrid>

              <Alert status="success" borderRadius="md">
                <AlertIcon />
                根据艾宾浩斯记忆曲线，系统已为您安排下次复习时间
              </Alert>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={() => { onClose(); if (onComplete) onComplete(); }}>
              返回首页
            </Button>
            <Button colorScheme="pink" onClick={handleRestart}>
              继续复习
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default EbbinghausMode;
import React, { useState, useEffect } from 'react';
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
  Select,
  Slider,
  SliderTrack,
  SliderFilledTrack,
  SliderThumb,
  Grid,
  GridItem,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  Alert,
  AlertIcon,
  Divider,
  Textarea,
  Progress,
  CircularProgress,
  CircularProgressLabel,
  Tooltip,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  useDisclosure,
  SimpleGrid
} from '@chakra-ui/react';
import { 
  RepeatIcon, 
  CheckCircleIcon, 
  WarningIcon, 
  ArrowForwardIcon,
  StarIcon,
  ViewIcon,
  CloseIcon,
  InfoIcon
} from '@chakra-ui/icons';
import { 
  getTerms, 
  getCategories, 
  getSettings,
  getTermMasteryScore,
  updateTermMasteryScore 
} from '../utils/storage';
import { compareAnswers } from '../utils/answerCompare';

const LEVELS = {
  EASY: 'easy',
  MEDIUM: 'medium',
  HARD: 'hard'
};

const PracticeMode = ({ onComplete }) => {
  const [allTerms, setAllTerms] = useState([]);
  const [selectedTerms, setSelectedTerms] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [practiceCount, setPracticeCount] = useState(10);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [levelMode, setLevelMode] = useState('random');
  const [isStarted, setIsStarted] = useState(false);
  const [userAnswer, setUserAnswer] = useState('');
  const [showResult, setShowResult] = useState(false);
  const [compareResult, setCompareResult] = useState(null);
  const [sessionStats, setSessionStats] = useState({ correct: 0, total: 0, totalScore: 0 });
  const [currentLevel, setCurrentLevel] = useState(LEVELS.EASY);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [categories, setCategories] = useState([]);
  const [settings, setSettings] = useState({});

  const { isOpen, onOpen, onClose } = useDisclosure();
  const toast = useToast();
  const bgColor = useColorModeValue('gray.50', 'gray.900');
  const cardBg = useColorModeValue('white', 'gray.800');
  const maskColor = useColorModeValue('gray.200', 'gray.600');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = () => {
    const terms = getTerms();
    const cats = getCategories();
    const userSettings = getSettings();
    
    setAllTerms(terms);
    setCategories(cats);
    setSettings(userSettings);
    setPracticeCount(userSettings.dailyGoal || 10);
  };

  const shuffleArray = (array) => {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  };

  const getRandomLevel = () => {
    const levels = [LEVELS.EASY, LEVELS.MEDIUM, LEVELS.HARD];
    return levels[Math.floor(Math.random() * levels.length)];
  };

  const handleStartPractice = () => {
    if (allTerms.length === 0) {
      toast({
        title: '暂无名词库',
        description: '请先导入名词解释文件',
        status: 'warning',
        duration: 3000
      });
      return;
    }

    let filteredTerms = allTerms;
    
    if (selectedCategory !== 'all') {
      filteredTerms = allTerms.filter(t => t.category === selectedCategory);
    }

    if (filteredTerms.length === 0) {
      toast({
        title: '该分类下暂无名词',
        status: 'warning',
        duration: 2000
      });
      return;
    }

    const shuffled = shuffleArray(filteredTerms);
    const selected = shuffled.slice(0, Math.min(practiceCount, shuffled.length));

    const termsWithLevels = selected.map(term => {
      let level = levelMode === 'random' ? getRandomLevel() : levelMode;
      return { ...term, assignedLevel: level };
    });

    setSelectedTerms(termsWithLevels);
    setCurrentIndex(0);
    setIsStarted(true);
    setSessionStats({ correct: 0, total: 0, totalScore: 0 });
    setCurrentLevel(termsWithLevels[0]?.assignedLevel || LEVELS.EASY);
    
    toast({
      title: '抽背开始！',
      description: `已随机选择 ${termsWithLevels.length} 个名词`,
      status: 'success',
      duration: 2000
    });
  };

  const getCurrentTerm = () => {
    return selectedTerms[currentIndex];
  };

  const checkKeywordValidity = (term) => {
    if (!term || !term.explanation) return { isValid: false, reason: 'no_explanation' };
    
    if (!term.keywords || term.keywords.length === 0) {
      return { isValid: false, reason: 'no_keywords' };
    }

    const validKeywords = term.keywords.filter(kw => 
      term.explanation.toLowerCase().includes(kw.toLowerCase())
    );

    if (validKeywords.length === 0) {
      return { isValid: false, reason: 'invalid_keywords' };
    }

    return { isValid: true, validKeywords };
  };

  const getMaskedExplanation = (term) => {
    if (!term || !term.explanation) return '';
    
    const keywordCheck = checkKeywordValidity(term);
    
    if (!keywordCheck.isValid) {
      if (keywordCheck.reason === 'no_keywords') {
        return '【关键词数据缺失，请手动输入答案】';
      }
      if (keywordCheck.reason === 'invalid_keywords') {
        return '【关键词提取异常，请手动输入答案】';
      }
      return '【数据异常，请手动输入答案】';
    }

    let maskedText = term.explanation;
    const validKeywords = keywordCheck.validKeywords;
    const sortedKeywords = [...validKeywords].sort((a, b) => b.length - a.length);

    sortedKeywords.forEach(kw => {
      const regex = new RegExp(kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
      maskedText = maskedText.replace(regex, '______');
    });

    return maskedText;
  };

  const getKeywordStatusMessage = (term) => {
    const keywordCheck = checkKeywordValidity(term);
    
    if (!keywordCheck.isValid) {
      if (keywordCheck.reason === 'no_keywords') {
        return '该名词解释缺少关键词数据，建议切换到中等档或困难档进行练习';
      }
      if (keywordCheck.reason === 'invalid_keywords') {
        return '关键词提取异常，建议切换到中等档或困难档进行练习';
      }
      return '数据异常，请尝试切换其他练习模式';
    }
    
    return '';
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

    const updatedMastery = updateTermMasteryScore(term.id, isPassed, finalScore);

    setSessionStats(prev => ({
      total: prev.total + 1,
      correct: prev.correct + (isPassed ? 1 : 0),
      totalScore: prev.totalScore + Math.round(finalScore * 100)
    }));

    toast({
      title: isPassed ? '回答正确！' : '需要加强',
      description: `AI评分: ${Math.round(finalScore * 100)}分 | 掌握度: ${updatedMastery.score}%`,
      status: isPassed ? 'success' : 'warning',
      duration: 3000
    });
  };

  const handleNext = () => {
    if (currentIndex < selectedTerms.length - 1) {
      setCurrentIndex(prev => prev + 1);
      setUserAnswer('');
      setShowResult(false);
      setCompareResult(null);
      setCurrentLevel(selectedTerms[currentIndex + 1]?.assignedLevel || LEVELS.EASY);
    } else {
      const avgScore = sessionStats.total > 0 
        ? Math.round(sessionStats.totalScore / sessionStats.total) 
        : 0;

      toast({
        title: '🎉 抽背练习完成！',
        description: `共练习 ${sessionStats.total} 个，正确 ${sessionStats.correct} 个，平均分 ${avgScore}`,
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
  };

  const handleRestart = () => {
    setIsStarted(false);
    setCurrentIndex(0);
    setSelectedTerms([]);
    setUserAnswer('');
    setShowResult(false);
    setCompareResult(null);
    setSessionStats({ correct: 0, total: 0, totalScore: 0 });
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

  if (!isStarted) {
    return (
      <Box minH="100vh" bg={bgColor} py={8}>
        <Container maxW="container.md">
          <VStack spacing={8} align="stretch">
            <Heading size="lg" color="pink.500" textAlign="center">
              <RepeatIcon mr={2} />
              抽背练习模式
            </Heading>

            <Card bg={cardBg} shadow="lg">
              <CardHeader>
                <Heading size="md">配置抽背参数</Heading>
              </CardHeader>
              <CardBody>
                <VStack spacing={6} align="stretch">
                  <Box>
                    <Text mb={3} fontWeight="medium">选择分类</Text>
                    <Select
                      value={selectedCategory}
                      onChange={(e) => setSelectedCategory(e.target.value)}
                      size="lg"
                    >
                      <option value="all">全部分类</option>
                      {categories.map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </Select>
                  </Box>

                  <Box>
                    <Flex justify="space-between" mb={3}>
                      <Text fontWeight="medium">抽取数量</Text>
                      <Badge colorScheme="pink" fontSize="md">{practiceCount} 个</Badge>
                    </Flex>
                    <Slider
                      value={practiceCount}
                      onChange={(val) => setPracticeCount(val)}
                      min={5}
                      max={50}
                      step={5}
                      colorScheme="pink"
                    >
                      <SliderTrack>
                        <SliderFilledTrack />
                      </SliderTrack>
                      <SliderThumb boxSize={6} />
                    </Slider>
                    <Text fontSize="sm" color="gray.500" mt={2}>
                      将从 {selectedCategory === 'all' ? '全部' : selectedCategory} 中随机抽取
                    </Text>
                  </Box>

                  <Box>
                    <Text mb={3} fontWeight="medium">档位模式</Text>
                    <Select
                      value={levelMode}
                      onChange={(e) => setLevelMode(e.target.value)}
                      size="lg"
                    >
                      <option value="random">随机档位（推荐）</option>
                      <option value={LEVELS.EASY}>全部简单档</option>
                      <option value={LEVELS.MEDIUM}>全部中等档</option>
                      <option value={LEVELS.HARD}>全部困难档</option>
                    </Select>
                  </Box>

                  <Divider />

                  <Alert status="info" borderRadius="md">
                    <AlertIcon />
                    <Box>
                      <Text fontSize="sm" fontWeight="medium">抽背模式说明</Text>
                      <Text fontSize="xs" color="gray.600" mt={1}>
                        系统将随机打乱顺序，分配不同档位，模拟真实考试场景。所有练习结果将计入掌握程度统计。
                      </Text>
                    </Box>
                  </Alert>

                  <Button
                    colorScheme="pink"
                    size="lg"
                    onClick={handleStartPractice}
                    leftIcon={<StarIcon />}
                  >
                    开始抽背练习
                  </Button>
                </VStack>
              </CardBody>
            </Card>

            <SimpleGrid columns={{ base: 1, md: 3 }} spacing={4}>
              <Stat p={4} bg={cardBg} borderRadius="md" shadow="sm">
                <StatLabel>名词库总量</StatLabel>
                <StatNumber color="blue.500">{allTerms.length}</StatNumber>
                <StatHelpText>可用于抽背</StatHelpText>
              </Stat>
              <Stat p={4} bg={cardBg} borderRadius="md" shadow="sm">
                <StatLabel>已选分类</StatLabel>
                <StatNumber color="green.500">
                  {selectedCategory === 'all' 
                    ? allTerms.length 
                    : allTerms.filter(t => t.category === selectedCategory).length}
                </StatNumber>
                <StatHelpText>当前范围</StatHelpText>
              </Stat>
              <Stat p={4} bg={cardBg} borderRadius="md" shadow="sm">
                <StatLabel>档位分配</StatLabel>
                <StatNumber color="purple.500">
                  {levelMode === 'random' ? '随机' : getLevelBadgeProps(levelMode).text}
                </StatNumber>
                <StatHelpText>练习难度</StatHelpText>
              </Stat>
            </SimpleGrid>
          </VStack>
        </Container>
      </Box>
    );
  }

  const currentTerm = getCurrentTerm();
  const currentMastery = getCurrentTermMastery();
  const levelProps = getLevelBadgeProps(currentLevel);
  const progress = ((currentIndex + 1) / selectedTerms.length) * 100;
  const keywordCheck = checkKeywordValidity(currentTerm);
  const keywordWarning = getKeywordStatusMessage(currentTerm);

  return (
    <Box minH="100vh" bg={bgColor} py={8}>
      <Container maxW="container.lg">
        <VStack spacing={6} align="stretch">
          <Flex justify="space-between" align="center" bg={cardBg} p={4} borderRadius="lg" shadow="sm">
            <HStack spacing={4}>
              <Heading size="md" color="pink.500">抽背模式</Heading>
              <Badge colorScheme={levelProps.color} variant="subtle" fontSize="sm" px={2} py={1} borderRadius="full">
                {levelProps.text}
              </Badge>
            </HStack>
            <HStack spacing={6}>
              <Text fontSize="sm" fontWeight="bold" color="gray.600">
                进度: {currentIndex + 1} / {selectedTerms.length}
              </Text>
              <Badge colorScheme="blue" variant="outline">
                {currentTerm?.category || '默认分类'}
              </Badge>
            </HStack>
          </Flex>

          <Progress value={progress} colorScheme="pink" size="xs" borderRadius="full" />

          <Card bg={cardBg} shadow="lg" borderTop="4px solid" borderColor="pink.400">
            <CardHeader pb={0}>
              <Flex justify="space-between" align="center" mb={2}>
                <Box flex={1}>
                  <Text fontSize="sm" color="gray.500" mb={1}>请解释名词：</Text>
                  <Heading size="lg" color="gray.800">{currentTerm?.term}</Heading>
                </Box>
                {currentMastery && (
                  <Tooltip label={`练习 ${currentMastery.practiceCount} 次`} hasArrow>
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
                {currentLevel === LEVELS.EASY && !keywordCheck.isValid && (
                  <Alert status="warning" borderRadius="md">
                    <AlertIcon />
                    <Box flex={1}>
                      <Text fontSize="sm" fontWeight="medium">{keywordWarning}</Text>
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
                      {currentLevel === LEVELS.EASY ? '完形填空提示' : currentLevel === LEVELS.MEDIUM ? '核心关键词提示' : '全盲默写模式'}
                    </Text>
                  </Flex>

                  {currentLevel === LEVELS.EASY && (
                    <>
                      {keywordCheck.isValid ? (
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

                  {currentLevel === LEVELS.MEDIUM && (
                    <Flex wrap="wrap" gap={2}>
                      {currentTerm?.keywords?.map((kw, idx) => (
                        <Badge key={idx} colorScheme="orange" variant="outline" fontSize="md" px={3} py={1}>
                          {kw}
                        </Badge>
                      ))}
                      {(!currentTerm?.keywords || currentTerm.keywords.length === 0) && (
                        <Text fontSize="sm" color="gray.500">暂无关键词提示</Text>
                      )}
                    </Flex>
                  )}

                  {currentLevel === LEVELS.HARD && (
                    <Text color="gray.500" fontStyle="italic">
                      本模式下不提供任何提示，请完全凭记忆复述...
                    </Text>
                  )}
                </Box>

                <Textarea
                  placeholder="在此输入你的答案... (Ctrl+Enter 或 Cmd+Enter 提交)"
                  value={userAnswer}
                  onChange={(e) => setUserAnswer(e.target.value)}
                  onKeyDown={(e) => {
                    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                      e.preventDefault();
                      if (!showResult && !isEvaluating) {
                        handleSubmit();
                      }
                    }
                  }}
                  size="lg"
                  minH="180px"
                  isDisabled={showResult || isEvaluating}
                  _focus={{ borderColor: 'pink.400', boxShadow: '0 0 0 1px #ED64A6' }}
                  fontSize="md"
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
                    >
                      提交答案
                    </Button>
                    <Button variant="ghost" size="lg" onClick={handleNext}>
                      跳过
                    </Button>
                  </HStack>
                ) : (
                  <HStack spacing={4}>
                    <Button colorScheme="blue" size="lg" onClick={handleNext} flex={1} rightIcon={<ArrowForwardIcon />}>
                      {currentIndex < selectedTerms.length - 1 ? '下一题' : '查看结果'}
                    </Button>
                    <Button colorScheme="gray" variant="outline" onClick={handleRetry} leftIcon={<RepeatIcon />}>
                      重试
                    </Button>
                  </HStack>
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
                  <Badge 
                    colorScheme={compareResult.score >= 0.9 ? 'green' : compareResult.score >= 0.6 ? 'orange' : 'red'} 
                    fontSize="lg" 
                    borderRadius="md"
                  >
                    得分: {Math.round(compareResult.score * 100)}
                  </Badge>
                </Flex>
              </CardHeader>
              
              <CardBody>
                <VStack spacing={4} align="stretch">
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
                        {(() => {
                          const missedKeywords = compareResult.keywordsAnalysis.missed;
                          if (!missedKeywords || missedKeywords.length === 0) {
                            return currentTerm.explanation;
                          }
                          
                          let highlightedText = currentTerm.explanation;
                          const sortedMissed = [...missedKeywords].sort((a, b) => b.length - a.length);
                          
                          sortedMissed.forEach((keyword) => {
                            const regex = new RegExp(`(${keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
                            highlightedText = highlightedText.replace(
                              regex,
                              '<mark style="background-color: #FEB2B2; color: #C53030; font-weight: bold; padding: 2px 4px; border-radius: 3px;">$1</mark>'
                            );
                          });
                          
                          return <span dangerouslySetInnerHTML={{ __html: highlightedText }} />;
                        })()}
                      </Text>
                    </Box>
                  </Box>
                </VStack>
              </CardBody>
            </Card>
          )}
        </VStack>
      </Container>

      <Modal isOpen={isOpen} onClose={onClose} size="lg">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>
            <StarIcon color="gold" mr={2} />
            抽背练习完成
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
                所有练习结果已同步至掌握程度统计
              </Alert>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={() => { onClose(); if (onComplete) onComplete(); }}>
              返回首页
            </Button>
            <Button colorScheme="pink" onClick={handleRestart}>
              再来一轮
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default PracticeMode;
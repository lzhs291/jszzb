<project_design_start>
  <operate_type>update</operate_type>
  <instruction>修复 CustomPractice.jsx 中存在的字符串转义错误，移除不当的 \ 和 \\n 转义序列，还原为标准 JSX 语法，并重构为功能完整的自主练习组件。</instruction>
</project_design_start>

// jiangsu-exam-memory-system-051131/frontend/src/components/CustomPractice.jsx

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
  Checkbox,
  Input,
  Badge,
  useToast,
  useColorModeValue,
  Flex,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  TableContainer,
  Textarea,
  Progress,
  Alert,
  AlertIcon,
  Divider,
  Stat,
  StatLabel,
  StatNumber,
  SimpleGrid,
  Select,
  Kbd
} from '@chakra-ui/react';
import { 
  CheckCircleIcon, 
  SearchIcon, 
  ArrowForwardIcon, 
  RepeatIcon, 
  SettingsIcon
} from '@chakra-ui/icons';
import { getTerms, getCategories } from '../utils/storage';
import { compareAnswers } from '../utils/answerCompare';

/**
 * 自主背诵练习组件
 * 允许用户手动勾选特定的名词进行突击复习
 */
const CustomPractice = ({ onComplete }) => {
  // 界面状态: setup (配置), practice (练习), result (结果)
  const [step, setStep] = useState('setup');
  
  // 数据源状态
  const [allTerms, setAllTerms] = useState([]);
  const [filteredTerms, setFilteredTerms] = useState([]);
  const [selectedTermIds, setSelectedTermIds] = useState([]);
  const [categories, setCategories] = useState([]);
  
  // 筛选状态
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  
  // 练习过程状态
  const [practiceQueue, setPracticeQueue] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [userAnswer, setUserAnswer] = useState('');
  const [showAnswer, setShowAnswer] = useState(false);
  const [evaluation, setEvaluation] = useState(null);
  const [sessionStats, setSessionStats] = useState({ total: 0, correct: 0 });

  const toast = useToast();
  const bgColor = useColorModeValue('gray.50', 'gray.900');
  const cardBg = useColorModeValue('white', 'gray.800');
  const textareaRef = useRef(null);

  // 初始化加载数据
  useEffect(() => {
    loadData();
  }, []);

  // 监听筛选条件变化
  useEffect(() => {
    let result = allTerms;
    if (selectedCategory !== 'all') {
      result = result.filter(t => t.category === selectedCategory);
    }
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter(t => 
        t.term.toLowerCase().includes(query) || 
        t.explanation.toLowerCase().includes(query)
      );
    }
    setFilteredTerms(result);
  }, [selectedCategory, searchQuery, allTerms]);

  // 练习模式下自动聚焦输入框
  useEffect(() => {
    if (step === 'practice' && !showAnswer && textareaRef.current) {
      setTimeout(() => {
        if (textareaRef.current) textareaRef.current.focus();
      }, 100);
    }
  }, [step, showAnswer, currentIndex]);

  const loadData = () => {
    const terms = getTerms();
    const cats = getCategories();
    setAllTerms(terms);
    setCategories(cats);
    setFilteredTerms(terms);
  };

  // 切换单个选中状态
  const handleSelectTerm = (id) => {
    setSelectedTermIds(prev => {
      if (prev.includes(id)) return prev.filter(tid => tid !== id);
      return [...prev, id];
    });
  };

  // 全选/取消全选
  const handleSelectAll = () => {
    if (selectedTermIds.length === filteredTerms.length && filteredTerms.length > 0) {
      setSelectedTermIds([]);
    } else {
      setSelectedTermIds(filteredTerms.map(t => t.id));
    }
  };

  // 开始练习
  const startPractice = () => {
    if (selectedTermIds.length === 0) {
      toast({
        title: '请至少选择一个名词',
        status: 'warning',
        duration: 2000
      });
      return;
    }
    
    // 获取选中的名词对象
    const queue = allTerms.filter(t => selectedTermIds.includes(t.id));
    
    // Fisher-Yates 洗牌算法随机打乱顺序
    for (let i = queue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [queue[i], queue[j]] = [queue[j], queue[i]];
    }
    
    setPracticeQueue(queue);
    setCurrentIndex(0);
    setSessionStats({ total: queue.length, correct: 0 });
    setStep('practice');
    setUserAnswer('');
    setShowAnswer(false);
    setEvaluation(null);
    
    toast({
      title: '自主练习开始',
      description: `共 ${queue.length} 个词条，顺序已打乱`,
      status: 'success',
      duration: 2000
    });
  };

  // 提交答案
  const submitAnswer = () => {
    if (!userAnswer.trim()) {
      toast({ title: '请输入答案', status: 'warning', duration: 1000 });
      return;
    }

    const currentTerm = practiceQueue[currentIndex];
    // 假设 compareAnswers 返回 { score, similarity, passed, ... }
    // 注意：compareAnswers(userAnswer, standardAnswer)
    const comparison = compareAnswers(userAnswer, currentTerm.explanation);
    
    setEvaluation(comparison);
    setShowAnswer(true);
    
    if (comparison.passed) {
      setSessionStats(prev => ({ ...prev, correct: prev.correct + 1 }));
      toast({ title: '回答正确', status: 'success', duration: 1500 });
    } else {
      toast({ title: '需要加强', status: 'warning', duration: 1500 });
    }
  };

  // 下一题
  const nextTerm = () => {
    if (currentIndex < practiceQueue.length - 1) {
      setCurrentIndex(prev => prev + 1);
      setUserAnswer('');
      setShowAnswer(false);
      setEvaluation(null);
    } else {
      setStep('result');
    }
  };

  // 重置
  const restart = () => {
    setStep('setup');
    setSelectedTermIds([]);
    setSearchQuery('');
  };

  // 1. 配置界面
  if (step === 'setup') {
    return (
      <Box minH="100vh" bg={bgColor} py={8}>
        <Container maxW="container.xl">
          <VStack spacing={6} align="stretch">
            <HStack>
              <SettingsIcon color="pink.500" boxSize={6} />
              <Heading size="lg" color="pink.500">自主背诵练习</Heading>
            </HStack>
            <Text color="gray.600">勾选您想要复习的名词，系统将为您生成专项练习计划。</Text>
            
            <Card bg={cardBg} shadow="md" borderRadius="lg">
              <CardBody>
                <VStack spacing={4}>
                  <Flex w="100%" gap={4} direction={{ base: 'column', md: 'row' }}>
                    <Input 
                      placeholder="搜索名词或解释内容..." 
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      leftIcon={<SearchIcon />}
                      bg={bgColor}
                    />
                    <Select 
                      value={selectedCategory} 
                      onChange={(e) => setSelectedCategory(e.target.value)}
                      bg={bgColor}
                      maxW={{ base: '100%', md: '200px' }}
                    >
                      <option value="all">全部分类</option>
                      {categories.map(c => <option key={c} value={c}>{c}</option>)}
                    </Select>
                  </Flex>
                  
                  <Divider />
                  
                  <Flex w="100%" justify="space-between" align="center" bg="gray.50" p={3} borderRadius="md">
                    <Checkbox 
                      isChecked={selectedTermIds.length === filteredTerms.length && filteredTerms.length > 0}
                      isIndeterminate={selectedTermIds.length > 0 && selectedTermIds.length < filteredTerms.length}
                      onChange={handleSelectAll}
                      colorScheme="pink"
                      fontWeight="bold"
                    >
                      全选当前列表
                    </Checkbox>
                    <Badge colorScheme="pink" fontSize="md" px={3} py={1} borderRadius="full">
                      已选: {selectedTermIds.length}
                    </Badge>
                  </Flex>

                  <TableContainer w="100%" maxH="500px" overflowY="auto" border="1px solid" borderColor="gray.200" borderRadius="md">
                    <Table variant="simple" size="sm" colorScheme="gray">
                      <Thead position="sticky" top={0} bg="gray.100" zIndex={1}>
                        <Tr>
                          <Th width="50px">选择</Th>
                          <Th minW="120px">名词</Th>
                          <Th width="100px">分类</Th>
                          <Th>解释预览</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {filteredTerms.map(term => (
                          <Tr key={term.id} _hover={{ bg: 'pink.50' }} transition="all 0.2s">
                            <Td>
                              <Checkbox 
                                isChecked={selectedTermIds.includes(term.id)}
                                onChange={() => handleSelectTerm(term.id)}
                                colorScheme="pink"
                              />
                            </Td>
                            <Td fontWeight="bold" color="gray.700">{term.term}</Td>
                            <Td><Badge colorScheme="blue" variant="subtle">{term.category}</Badge></Td>
                            <Td color="gray.500" fontSize="xs" isTruncated maxW="300px">
                              {term.explanation}
                            </Td>
                          </Tr>
                        ))}
                        {filteredTerms.length === 0 && (
                          <Tr>
                            <Td colSpan={4} textAlign="center" py={10} color="gray.500">
                              未找到匹配的名词，请尝试调整筛选条件
                            </Td>
                          </Tr>
                        )}
                      </Tbody>
                    </Table>
                  </TableContainer>

                  <Button 
                    colorScheme="pink" 
                    size="lg" 
                    w="100%" 
                    onClick={startPractice}
                    isDisabled={selectedTermIds.length === 0}
                    leftIcon={<ArrowForwardIcon />}
                    shadow="md"
                    _hover={{ transform: 'translateY(-2px)', shadow: 'lg' }}
                  >
                    开始专项练习 ({selectedTermIds.length}题)
                  </Button>
                </VStack>
              </CardBody>
            </Card>
          </VStack>
        </Container>
      </Box>
    );
  }

  // 2. 练习界面
  if (step === 'practice') {
    const currentTerm = practiceQueue[currentIndex];
    const progress = ((currentIndex + 1) / practiceQueue.length) * 100;

    return (
      <Box minH="100vh" bg={bgColor} py={8}>
        <Container maxW="container.md">
          <VStack spacing={6} align="stretch">
            <Flex justify="space-between" align="center">
              <HStack>
                <Heading size="md" color="pink.500">自主练习</Heading>
                <Badge colorScheme="blue">随机顺序</Badge>
              </HStack>
              <Text fontWeight="bold" color="gray.600">
                进度: {currentIndex + 1} / {practiceQueue.length}
              </Text>
            </Flex>
            
            <Progress value={progress} colorScheme="pink" size="sm" borderRadius="full" hasStripe />

            <Card bg={cardBg} shadow="xl" borderTop="4px solid" borderColor="pink.500" borderRadius="lg">
              <CardBody p={6}>
                <VStack spacing={6} align="stretch">
                  <Box>
                    <Text fontSize="sm" color="gray.500" mb={1}>请解释以下名词：</Text>
                    <Heading size="xl" color="gray.800" mb={2}>{currentTerm.term}</Heading>
                    <Badge colorScheme="purple">{currentTerm.category}</Badge>
                  </Box>

                  <Divider />

                  {!showAnswer ? (
                    <VStack spacing={4}>
                      <Textarea 
                        ref={textareaRef}
                        placeholder="在此输入您的解释 (支持快捷键 Ctrl + Enter 提交)" 
                        size="lg" 
                        minH="200px"
                        fontSize="md"
                        value={userAnswer}
                        onChange={(e) => setUserAnswer(e.target.value)}
                        onKeyDown={(e) => {
                          if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                            e.preventDefault();
                            submitAnswer();
                          }
                        }}
                        borderColor="gray.300"
                        _focus={{ borderColor: 'pink.500', boxShadow: '0 0 0 1px #ED64A6' }}
                      />
                      <Button 
                        colorScheme="pink" 
                        size="lg" 
                        w="100%" 
                        onClick={submitAnswer}
                        rightIcon={<Kbd bg="transparent" color="white" borderColor="whiteAlpha.500">⏎</Kbd>}
                      >
                        提交答案
                      </Button>
                    </VStack>
                  ) : (
                    <VStack spacing={5} align="stretch">
                      <Alert status={evaluation?.passed ? 'success' : 'warning'} borderRadius="md" variant="subtle">
                        <AlertIcon />
                        <Box flex="1">
                          <AlertIcon />
                          <Text fontWeight="bold" display="inline">
                            {evaluation?.passed ? '回答正确！' : '还需加强'}
                          </Text>
                          <Text as="span" ml={2} fontSize="sm">
                            文本相似度: {Math.round(evaluation?.similarity * 100)}%
                          </Text>
                        </Box>
                      </Alert>

                      <Box>
                        <Text fontSize="sm" fontWeight="bold" color="gray.500" mb={1}>您的回答：</Text>
                        <Box bg="gray.50" p={4} borderRadius="md" border="1px dashed" borderColor="gray.300">
                          <Text color="gray.800">{userAnswer}</Text>
                        </Box>
                      </Box>

                      <Box>
                        <Text fontSize="sm" fontWeight="bold" color="gray.500" mb={1}>标准答案：</Text>
                        <Box bg="green.50" p={4} borderRadius="md" borderLeft="4px solid" borderColor="green.400">
                          <Text color="green.800" lineHeight="tall">{currentTerm.explanation}</Text>
                        </Box>
                      </Box>

                      <Button 
                        colorScheme="blue" 
                        size="lg" 
                        onClick={nextTerm} 
                        rightIcon={<ArrowForwardIcon />}
                        mt={2}
                      >
                        {currentIndex < practiceQueue.length - 1 ? '下一题 (Enter)' : '查看结果'}
                      </Button>
                    </VStack>
                  )}
                </VStack>
              </CardBody>
            </Card>
          </VStack>
        </Container>
      </Box>
    );
  }

  // 3. 结果界面
  if (step === 'result') {
    const score = Math.round((sessionStats.correct / sessionStats.total) * 100);
    
    return (
      <Box minH="100vh" bg={bgColor} py={8} display="flex" alignItems="center" justifyContent="center">
        <Container maxW="container.md">
          <Card bg={cardBg} shadow="xl" textAlign="center" py={10} borderRadius="xl">
            <CardBody>
              <VStack spacing={8}>
                <CheckCircleIcon boxSize={20} color="green.500" />
                <Box>
                  <Heading size="xl" color="gray.800" mb={2}>练习完成！</Heading>
                  <Text color="gray.500">本次自主练习已结束</Text>
                </Box>
                
                <SimpleGrid columns={2} spacing={10} w="100%" maxW="400px" py={4}>
                  <Stat textAlign="center" p={4} bg="blue.50" borderRadius="lg">
                    <StatLabel color="gray.600">总题数</StatLabel>
                    <StatNumber fontSize="3xl" color="blue.600">{sessionStats.total}</StatNumber>
                  </Stat>
                  <Stat textAlign="center" p={4} bg={score >= 60 ? "green.50" : "orange.50"} borderRadius="lg">
                    <StatLabel color="gray.600">正确率</StatLabel>
                    <StatNumber fontSize="3xl" color={score >= 60 ? "green.600" : "orange.500"}>
                      {score}%
                    </StatNumber>
                  </Stat>
                </SimpleGrid>

                <HStack spacing={6} w="100%" justify="center">
                  <Button variant="outline" size="lg" onClick={restart} leftIcon={<RepeatIcon />}>
                    返回选择
                  </Button>
                  <Button colorScheme="pink" size="lg" onClick={() => onComplete && onComplete()}>
                    完成退出
                  </Button>
                </HStack>
              </VStack>
            </CardBody>
          </Card>
        </Container>
      </Box>
    );
  }

  return null;
};

export default CustomPractice;
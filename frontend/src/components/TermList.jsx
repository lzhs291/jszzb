import React, { useState, useEffect } from 'react';
import {
  Box,
  Container,
  Heading,
  Text,
  Button,
  Input,
  Select,
  VStack,
  HStack,
  Card,
  CardHeader,
  CardBody,
  IconButton,
  Badge,
  useToast,
  useColorModeValue,
  Flex,
  Spacer,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  useDisclosure,
  Textarea,
  Alert,
  AlertIcon,
  Grid,
  GridItem,
  Divider,
  Checkbox,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  TableContainer,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Accordion,
  AccordionItem,
  AccordionButton,
  AccordionPanel,
  AccordionIcon,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  Progress,
  Tag,
  TagLabel,
  Tooltip,
  SimpleGrid
} from '@chakra-ui/react';
import { EditIcon, DeleteIcon, AddIcon, SearchIcon, TimeIcon, InfoIcon, CheckCircleIcon, WarningIcon } from '@chakra-ui/icons';
import {
  getTerms,
  getCategories,
  updateTerm,
  deleteTerm,
  addTerm,
  addCategory,
  deleteCategory,
  getStudyHistory,
  getTermMasteryScore
} from '../utils/storage';
import { getTermMasteryStatus, getTermStatistics, formatNextReviewTime } from '../utils/reviewScheduler';

const TermList = ({ onStudyTerm }) => {
  const [terms, setTerms] = useState([]);
  const [filteredTerms, setFilteredTerms] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingTerm, setEditingTerm] = useState(null);
  const [newCategory, setNewCategory] = useState('');
  const [studyHistory, setStudyHistory] = useState({});
  const [selectedIds, setSelectedIds] = useState([]);
  const [viewingTermHistory, setViewingTermHistory] = useState(null);

  const { isOpen, onOpen, onClose } = useDisclosure();
  const {
    isOpen: isCategoryOpen,
    onOpen: onCategoryOpen,
    onClose: onCategoryClose
  } = useDisclosure();
  const {
    isOpen: isHistoryOpen,
    onOpen: onHistoryOpen,
    onClose: onHistoryClose
  } = useDisclosure();

  const toast = useToast();
  const bgColor = useColorModeValue('gray.50', 'gray.900');
  const cardBg = useColorModeValue('white', 'gray.800');

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    filterTerms();
  }, [terms, selectedCategory, searchQuery]);

  const loadData = () => {
    const allTerms = getTerms();
    const allCategories = getCategories();
    const history = getStudyHistory();
    
    setTerms(allTerms);
    setCategories(allCategories);
    setStudyHistory(history);
  };

  const filterTerms = () => {
    let filtered = terms;

    if (selectedCategory !== 'all') {
      filtered = filtered.filter(t => t.category === selectedCategory);
    }

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        t => t.term.toLowerCase().includes(query) || 
             t.explanation.toLowerCase().includes(query)
      );
    }

    setFilteredTerms(filtered);
    setSelectedIds([]);
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredTerms.length && filteredTerms.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredTerms.map(term => term.id));
    }
  };

  const toggleSelectTerm = (id) => {
    setSelectedIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleBatchDelete = () => {
    if (selectedIds.length === 0) {
      toast({
        title: '请先选择要删除的名词',
        status: 'warning',
        duration: 2000
      });
      return;
    }

    if (window.confirm(`确定要删除选中的 ${selectedIds.length} 个名词吗？`)) {
      selectedIds.forEach(id => deleteTerm(id));
      toast({
        title: `批量删除成功`,
        description: `已删除 ${selectedIds.length} 个名词`,
        status: 'success',
        duration: 2000
      });
      setSelectedIds([]);
      loadData();
    }
  };

  const handleEdit = (term) => {
    setEditingTerm({ ...term });
    onOpen();
  };

  const handleSave = () => {
    if (!editingTerm.term.trim() || !editingTerm.explanation.trim()) {
      toast({
        title: '请填写完整信息',
        status: 'warning',
        duration: 2000
      });
      return;
    }

    if (editingTerm.id) {
      updateTerm(editingTerm.id, editingTerm);
      toast({
        title: '更新成功',
        status: 'success',
        duration: 2000
      });
    } else {
      addTerm(editingTerm);
      toast({
        title: '添加成功',
        status: 'success',
        duration: 2000
      });
    }

    loadData();
    onClose();
    setEditingTerm(null);
  };

  const handleDelete = (id) => {
    if (window.confirm('确定要删除这个名词吗？')) {
      deleteTerm(id);
      toast({
        title: '删除成功',
        status: 'success',
        duration: 2000
      });
      loadData();
    }
  };

  const handleAddNew = () => {
    setEditingTerm({
      term: '',
      explanation: '',
      category: categories[0] || '默认分类'
    });
    onOpen();
  };

  const handleAddCategory = () => {
    if (!newCategory.trim()) {
      toast({
        title: '请输入分类名称',
        status: 'warning',
        duration: 2000
      });
      return;
    }

    if (categories.includes(newCategory)) {
      toast({
        title: '分类已存在',
        status: 'warning',
        duration: 2000
      });
      return;
    }

    addCategory(newCategory);
    setCategories([...categories, newCategory]);
    setNewCategory('');
    toast({
      title: '分类添加成功',
      status: 'success',
      duration: 2000
    });
    onCategoryClose();
  };

  const handleDeleteCategory = (category) => {
    if (category === '默认分类') {
      toast({
        title: '默认分类不能删除',
        status: 'warning',
        duration: 2000
      });
      return;
    }

    if (window.confirm(`确定删除"${category}"分类吗？该分类下的名词将移至默认分类。`)) {
      deleteCategory(category);
      loadData();
      toast({
        title: '分类删除成功',
        status: 'success',
        duration: 2000
      });
    }
  };

  const getMasteryBadge = (termId) => {
    const status = getTermMasteryStatus(termId, studyHistory);
    const statusMap = {
      not_started: { color: 'gray', text: '未学习' },
      struggling: { color: 'red', text: '需加强' },
      learning: { color: 'orange', text: '学习中' },
      mastered: { color: 'green', text: '已掌握' }
    };
    const info = statusMap[status.status] || statusMap.not_started;
    return <Badge colorScheme={info.color}>{info.text}</Badge>;
  };

  const handleViewHistory = (term) => {
    setViewingTermHistory(term);
    onHistoryOpen();
  };

  const getTermDetailedStats = (termId) => {
    const stats = getTermStatistics(termId, studyHistory);
    const mastery = getTermMasteryScore(termId);
    const records = studyHistory[termId] || [];
    
    return {
      ...stats,
      mastery,
      records: records.map(record => ({
        ...record,
        time: new Date(record.timestamp).toLocaleString('zh-CN', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit'
        })
      }))
    };
  };

  const renderHistoryModal = () => {
    if (!viewingTermHistory) return null;

    const stats = getTermDetailedStats(viewingTermHistory.id);

    return (
      <Modal isOpen={isHistoryOpen} onClose={onHistoryClose} size="4xl" scrollBehavior="inside">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader borderBottomWidth="1px">
            <VStack align="start" spacing={2}>
              <HStack>
                <TimeIcon color="blue.500" />
                <Text fontSize="xl" fontWeight="bold">{viewingTermHistory.term}</Text>
                {getMasteryBadge(viewingTermHistory.id)}
              </HStack>
              <Text fontSize="sm" color="gray.600">学习记录详情</Text>
            </VStack>
          </ModalHeader>
          <ModalCloseButton />
          
          <ModalBody py={6}>
            <VStack spacing={6} align="stretch">
              <SimpleGrid columns={{ base: 2, md: 4 }} spacing={4}>
                <Stat p={4} bg="blue.50" borderRadius="md">
                  <StatLabel fontSize="xs">总练习次数</StatLabel>
                  <StatNumber color="blue.600">{stats.totalPractices}</StatNumber>
                </Stat>
                <Stat p={4} bg="green.50" borderRadius="md">
                  <StatLabel fontSize="xs">通过次数</StatLabel>
                  <StatNumber color="green.600">{stats.passCount}</StatNumber>
                </Stat>
                <Stat p={4} bg="purple.50" borderRadius="md">
                  <StatLabel fontSize="xs">平均得分</StatLabel>
                  <StatNumber color="purple.600">{stats.avgScore}</StatNumber>
                </Stat>
                <Stat p={4} bg="orange.50" borderRadius="md">
                  <StatLabel fontSize="xs">掌握度</StatLabel>
                  <StatNumber color="orange.600">{stats.mastery?.score || 0}%</StatNumber>
                </Stat>
              </SimpleGrid>

              <Box>
                <HStack mb={3}>
                  <InfoIcon color="gray.500" />
                  <Text fontWeight="bold" color="gray.700">基础信息</Text>
                </HStack>
                <Grid templateColumns="repeat(2, 1fr)" gap={3}>
                  <Box p={3} bg="gray.50" borderRadius="md">
                    <Text fontSize="xs" color="gray.500">连续通过</Text>
                    <Text fontWeight="bold">{stats.currentStreak} 次</Text>
                  </Box>
                  <Box p={3} bg="gray.50" borderRadius="md">
                    <Text fontSize="xs" color="gray.500">通过率</Text>
                    <Text fontWeight="bold">{stats.passRate || 0}%</Text>
                  </Box>
                  <Box p={3} bg="gray.50" borderRadius="md">
                    <Text fontSize="xs" color="gray.500">最高分</Text>
                    <Text fontWeight="bold" color="green.600">{stats.bestScore}</Text>
                  </Box>
                  <Box p={3} bg="gray.50" borderRadius="md">
                    <Text fontSize="xs" color="gray.500">下次复习</Text>
                    <Text fontWeight="bold" color="orange.600">
                      {stats.nextReviewTime ? formatNextReviewTime(stats.nextReviewTime) : '无需复习'}
                    </Text>
                  </Box>
                </Grid>
              </Box>

              <Divider />

              <Box>
                <HStack mb={3}>
                  <TimeIcon color="pink.500" />
                  <Text fontWeight="bold" color="gray.700">学习历史记录</Text>
                  <Badge colorScheme="pink">{stats.records.length} 条</Badge>
                </HStack>

                {stats.records.length === 0 ? (
                  <Alert status="info" borderRadius="md">
                    <AlertIcon />
                    暂无学习记录
                  </Alert>
                ) : (
                  <TableContainer>
                    <Table variant="simple" size="sm">
                      <Thead bg="gray.50">
                        <Tr>
                          <Th>时间</Th>
                          <Th>难度</Th>
                          <Th>得分</Th>
                          <Th>结果</Th>
                          <Th>用户输入</Th>
                        </Tr>
                      </Thead>
                      <Tbody>
                        {stats.records.slice().reverse().map((record, index) => (
                          <Tr key={index} _hover={{ bg: 'gray.50' }}>
                            <Td fontSize="xs">
                              <HStack spacing={1}>
                                <TimeIcon boxSize={3} color="gray.500" />
                                <Text>{record.time}</Text>
                              </HStack>
                            </Td>
                            <Td>
                              <Badge 
                                colorScheme={
                                  record.level === 'easy' ? 'green' : 
                                  record.level === 'medium' ? 'orange' : 'red'
                                }
                                fontSize="xs"
                              >
                                {record.level === 'easy' ? '简单' : record.level === 'medium' ? '中等' : '困难'}
                              </Badge>
                            </Td>
                            <Td>
                              <Text fontWeight="bold" color={record.score >= 0.8 ? 'green.500' : record.score >= 0.6 ? 'orange.500' : 'red.500'}>
                                {Math.round(record.score * 100)}
                              </Text>
                            </Td>
                            <Td>
                              {record.passed ? (
                                <CheckCircleIcon color="green.500" />
                              ) : (
                                <WarningIcon color="orange.500" />
                              )}
                            </Td>
                            <Td>
                              <Tooltip label={record.userInput || '无输入'} hasArrow>
                                <Text 
                                  fontSize="xs" 
                                  noOfLines={1} 
                                  maxW="200px" 
                                  color="gray.600"
                                >
                                  {record.userInput || '无输入'}
                                </Text>
                              </Tooltip>
                            </Td>
                          </Tr>
                        ))}
                      </Tbody>
                    </Table>
                  </TableContainer>
                )}
              </Box>

              {stats.mastery && stats.mastery.level && (
                <Box p={4} bg="blue.50" borderRadius="md" borderLeft="4px solid" borderColor="blue.400">
                  <HStack spacing={2} mb={2}>
                    <InfoIcon color="blue.600" />
                    <Text fontWeight="bold" color="blue.700">掌握度分析</Text>
                  </HStack>
                  <Progress 
                    value={stats.mastery.score} 
                    colorScheme="blue" 
                    size="sm" 
                    borderRadius="full" 
                    mb={2}
                  />
                  <Text fontSize="sm" color="gray.700">
                    当前掌握度为 <Text as="span" fontWeight="bold" color="blue.600">{stats.mastery.score}%</Text>，
                    累计练习 <Text as="span" fontWeight="bold">{stats.mastery.practiceCount}</Text> 次，
                    正确 <Text as="span" fontWeight="bold" color="green.600">{stats.mastery.correctCount}</Text> 次，
                    错误 <Text as="span" fontWeight="bold" color="red.600">{stats.mastery.wrongCount}</Text> 次。
                  </Text>
                </Box>
              )}
            </VStack>
          </ModalBody>
          
          <ModalFooter borderTopWidth="1px">
            <Button onClick={onHistoryClose}>关闭</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    );
  };

  return (
    <Box minH="100vh" bg={bgColor} py={8}>
      <Container maxW="container.xl">
        <VStack spacing={6} align="stretch">
          <Flex justify="space-between" align="center" wrap="wrap" gap={4}>
            <HStack spacing={4}>
              <Heading size="lg" color="pink.500">
                名词库管理
              </Heading>
              {filteredTerms.length > 0 && (
                <Checkbox
                  isChecked={selectedIds.length === filteredTerms.length && filteredTerms.length > 0}
                  isIndeterminate={selectedIds.length > 0 && selectedIds.length < filteredTerms.length}
                  onChange={toggleSelectAll}
                  colorScheme="pink"
                  size="lg"
                >
                  <Text fontSize="sm" color="gray.600">
                    {selectedIds.length > 0 ? `已选择 ${selectedIds.length} 项` : '全选'}
                  </Text>
                </Checkbox>
              )}
            </HStack>
            <HStack>
              {selectedIds.length > 0 && (
                <Button
                  colorScheme="red"
                  leftIcon={<DeleteIcon />}
                  onClick={handleBatchDelete}
                  size="sm"
                >
                  批量删除 ({selectedIds.length})
                </Button>
              )}
              <Button
                colorScheme="blue"
                leftIcon={<AddIcon />}
                onClick={onCategoryOpen}
                size="sm"
              >
                管理分类
              </Button>
              <Button
                colorScheme="pink"
                leftIcon={<AddIcon />}
                onClick={handleAddNew}
              >
                添加名词
              </Button>
            </HStack>
          </Flex>

          <Card bg={cardBg} shadow="md">
            <CardBody>
              <Grid templateColumns={{ base: '1fr', md: '1fr 1fr' }} gap={4}>
                <GridItem>
                  <HStack>
                    <SearchIcon color="gray.400" />
                    <Input
                      placeholder="搜索名词或解释..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      size="lg"
                    />
                  </HStack>
                </GridItem>
                <GridItem>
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
                </GridItem>
              </Grid>
            </CardBody>
          </Card>

          {filteredTerms.length === 0 ? (
            <Alert status="info">
              <AlertIcon />
              暂无名词数据，请先导入文件或手动添加
            </Alert>
          ) : (
            <Text color="gray.600">
              共 {filteredTerms.length} 个名词
            </Text>
          )}

          <VStack spacing={4} align="stretch">
            {filteredTerms.map(term => (
              <Card 
                key={term.id} 
                bg={selectedIds.includes(term.id) ? 'pink.50' : cardBg} 
                shadow="md" 
                _hover={{ shadow: 'lg' }}
                borderWidth={selectedIds.includes(term.id) ? '2px' : '0'}
                borderColor="pink.400"
              >
                <CardHeader>
                  <Flex justify="space-between" align="center">
                    <HStack spacing={3}>
                      <Checkbox
                        isChecked={selectedIds.includes(term.id)}
                        onChange={() => toggleSelectTerm(term.id)}
                        colorScheme="pink"
                        size="lg"
                      />
                      <Heading size="md">{term.term}</Heading>
                      {getMasteryBadge(term.id)}
                      <Badge colorScheme="blue">{term.category}</Badge>
                    </HStack>
                    <HStack>
                      <Tooltip label="查看学习记录" hasArrow>
                        <IconButton
                          icon={<TimeIcon />}
                          colorScheme="purple"
                          variant="ghost"
                          onClick={() => handleViewHistory(term)}
                          aria-label="学习记录"
                        />
                      </Tooltip>
                      <IconButton
                        icon={<EditIcon />}
                        colorScheme="blue"
                        variant="ghost"
                        onClick={() => handleEdit(term)}
                        aria-label="编辑"
                      />
                      <IconButton
                        icon={<DeleteIcon />}
                        colorScheme="red"
                        variant="ghost"
                        onClick={() => handleDelete(term.id)}
                        aria-label="删除"
                      />
                    </HStack>
                  </Flex>
                </CardHeader>
                <CardBody pt={0}>
                  <Text color="gray.700" noOfLines={3}>
                    {term.explanation}
                  </Text>
                </CardBody>
              </Card>
            ))}
          </VStack>
        </VStack>
      </Container>

      <Modal isOpen={isOpen} onClose={onClose} size="xl">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>
            {editingTerm?.id ? '编辑名词' : '添加名词'}
          </ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={4}>
              <Box w="100%">
                <Text mb={2} fontWeight="medium">名词</Text>
                <Input
                  value={editingTerm?.term || ''}
                  onChange={(e) => setEditingTerm({ ...editingTerm, term: e.target.value })}
                  placeholder="输入名词"
                />
              </Box>
              <Box w="100%">
                <Text mb={2} fontWeight="medium">分类</Text>
                <Select
                  value={editingTerm?.category || categories[0]}
                  onChange={(e) => setEditingTerm({ ...editingTerm, category: e.target.value })}
                >
                  {categories.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </Select>
              </Box>
              <Box w="100%">
                <Text mb={2} fontWeight="medium">解释</Text>
                <Textarea
                  value={editingTerm?.explanation || ''}
                  onChange={(e) => setEditingTerm({ ...editingTerm, explanation: e.target.value })}
                  placeholder="输入名词解释"
                  minH="200px"
                />
              </Box>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <Button variant="ghost" mr={3} onClick={onClose}>
              取消
            </Button>
            <Button colorScheme="pink" onClick={handleSave}>
              保存
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      <Modal isOpen={isCategoryOpen} onClose={onCategoryClose}>
        <ModalOverlay />
        <ModalContent>
          <ModalHeader>管理分类</ModalHeader>
          <ModalCloseButton />
          <ModalBody>
            <VStack spacing={4} align="stretch">
              <HStack>
                <Input
                  placeholder="新分类名称"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                />
                <Button colorScheme="pink" onClick={handleAddCategory}>
                  添加
                </Button>
              </HStack>
              <Divider />
              <VStack spacing={2} align="stretch">
                {categories.map(cat => (
                  <Flex key={cat} justify="space-between" align="center" p={2} bg="gray.50" borderRadius="md">
                    <Text>{cat}</Text>
                    {cat !== '默认分类' && (
                      <IconButton
                        icon={<DeleteIcon />}
                        colorScheme="red"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteCategory(cat)}
                        aria-label="删除分类"
                      />
                    )}
                  </Flex>
                ))}
              </VStack>
            </VStack>
          </ModalBody>
          <ModalFooter>
            <Button onClick={onCategoryClose}>关闭</Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {renderHistoryModal()}
    </Box>
  );
};

export default TermList;
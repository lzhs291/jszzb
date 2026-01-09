import React, { useState, useCallback, useRef, useEffect } from 'react';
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
  Progress,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  useToast,
  useColorModeValue,
  List,
  ListItem,
  ListIcon,
  Flex,
  Badge,
  Divider,
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  useDisclosure,
  Table,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
  Checkbox,
  Input,
  Select,
  Textarea,
  IconButton,
  Tooltip,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Code
} from '@chakra-ui/react';
import { 
  AttachmentIcon, 
  CheckCircleIcon, 
  WarningIcon, 
  EditIcon, 
  DeleteIcon, 
  DownloadIcon, 
  AddIcon,
  SearchIcon,
  SpinnerIcon,
  CopyIcon
} from '@chakra-ui/icons';
import { useDropzone } from 'react-dropzone';
import { parseFile, validateTerms, formatParseResult, downloadFile } from '../utils/fileParser';
import { saveTerms, getTerms, getCategories, addCategory } from '../utils/storage';

const FileUpload = ({ onUploadComplete }) => {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [processLogs, setProcessLogs] = useState([]);
  const [parseResult, setParseResult] = useState(null);
  const [selectedTerms, setSelectedTerms] = useState([]);
  const [editingIndex, setEditingIndex] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState('默认分类');
  const [newCategory, setNewCategory] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [newTermData, setNewTermData] = useState({ term: '', explanation: '' });
  const [filterText, setFilterText] = useState('');
  
  const [textInput, setTextInput] = useState('');
  const [isProcessingText, setIsProcessingText] = useState(false);
  const [activeTab, setActiveTab] = useState(0);

  const { isOpen, onOpen, onClose } = useDisclosure();
  const toast = useToast();
  const logsEndRef = useRef(null);
  
  const bgColor = useColorModeValue('gray.50', 'gray.900');
  const cardBg = useColorModeValue('white', 'gray.800');
  const dropzoneBg = useColorModeValue('blue.50', 'blue.900');
  const dropzoneBorder = useColorModeValue('blue.300', 'blue.600');
  const hoverBg = useColorModeValue('gray.50', 'gray.700');
  const terminalBg = useColorModeValue('gray.900', 'black');
  const terminalText = useColorModeValue('green.300', 'green.400');

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [processLogs]);

  const addLog = (msg, type = 'info') => {
    const time = new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setProcessLogs(prev => {
        if (prev.length > 0 && prev[prev.length - 1].msg === msg) return prev;
        return [...prev, { time, msg, type }];
    });
  };

  const handleCopyPrompt = () => {
    const prompt = "帮我提取其中文字，变成可背诵的名词解释形式，我直接背诵，要整句话形式的，不要改变内容，形式为名词：[内容]";
    navigator.clipboard.writeText(prompt).then(() => {
      toast({
        title: '已复制到剪贴板',
        description: '可直接粘贴到豆包使用',
        status: 'success',
        duration: 2000,
        isClosable: true
      });
    }).catch(() => {
      toast({
        title: '复制失败',
        description: '请手动复制话术',
        status: 'error',
        duration: 2000
      });
    });
  };

  const handleTextSubmit = async () => {
    if (!textInput.trim()) {
      toast({
        title: '请输入文本内容',
        status: 'warning',
        duration: 2000
      });
      return;
    }

    if (textInput.length > 9999) {
      toast({
        title: '字数超过限制',
        description: '文本内容不能超过9999字',
        status: 'error',
        duration: 3000
      });
      return;
    }

    setIsProcessingText(true);
    setProgress(0);
    setProcessLogs([]);
    setStatusText('正在初始化AI引擎...');
    addLog('开始处理用户输入文本...', 'start');

    try {
      setProgress(20);
      addLog('正在调用 GLM-4-Flash 模型进行深度分析...', 'process');

      const response = await fetch('https://open.bigmodel.cn/api/paas/v4/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer d81e40d4aa964c16a6a0c94bbbe196d3.u9RMeNOjKxUCquon',
        },
        body: JSON.stringify({
          model: 'GLM-4-Flash-250414',
          messages: [
            {
              role: 'system',
              content: `你是一个严格的文本结构化与关键词提取专家。
              
任务：将用户输入的文本内容，智能识别并转换为结构化的名词解释数据。
要求：
1. **准确分离**：精准识别"名词"和对应的"解释"，处理复杂的排版或无标点的情况。
2. **关键词提取**：分析解释内容，提取3-5个最核心的关键词（考察点）。
3. **格式规范**：必须且只能返回一个纯 JSON 数组，严禁包含Markdown标记（如 \`\`\`json）或其他解释性文字。
4. **完整性**：不要遗漏任何可能的词条。

返回JSON结构示例：
[
  {
    "term": "计算机网络",
    "explanation": "将地理位置不同的具有独立功能的多台计算机及其外部设备，通过通信线路连接起来...",
    "keywords": ["地理位置", "独立功能", "通信线路", "资源共享"]
  }
]`
            },
            {
              role: 'user',
              content: `请处理以下文本，提取所有名词解释及关键词：${textInput}`
            }
          ],
          temperature: 0.1,
          max_tokens: 4096,
          stream: false
        })
      });

      setProgress(60);

      if (!response.ok) {
        throw new Error(`AI API请求失败: ${response.status}`);
      }

      const data = await response.json();
      let extractedContent = data.choices?.[0]?.message?.content?.trim();

      if (!extractedContent) {
        throw new Error('AI返回内容为空');
      }

      setProgress(80);
      addLog('AI响应成功，正在解析JSON数据...', 'process');

      extractedContent = extractedContent.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/i, '');

      let parsedTerms = [];
      try {
        parsedTerms = JSON.parse(extractedContent);
      } catch (jsonError) {
        console.warn('JSON直接解析失败，尝试提取数组部分', jsonError);
        const arrayMatch = extractedContent.match(/\[[\s\S]*\]/);
        if (arrayMatch) {
            try {
                parsedTerms = JSON.parse(arrayMatch[0]);
            } catch (e) {
                throw new Error('无法解析AI返回的数据格式，请重试');
            }
        } else {
            throw new Error('AI返回的数据不符合JSON数组规范');
        }
      }

      if (!Array.isArray(parsedTerms)) {
         throw new Error('AI返回的数据不是数组结构');
      }

      if (parsedTerms.length === 0) {
        throw new Error('未能从文本中提取到有效的名词解释');
      }

      const formattedTerms = parsedTerms.map((item, index) => ({
        id: `${Date.now()}-${index}-${Math.random().toString(36).substr(2, 9)}`,
        term: item.term ? item.term.trim() : '未命名',
        explanation: item.explanation ? item.explanation.trim() : '',
        keywords: Array.isArray(item.keywords) ? item.keywords : [],
        aiAnalysisStatus: 'completed',
        category: '默认分类'
      })).filter(t => t.term && t.explanation);

      if (formattedTerms.length === 0) {
        throw new Error('提取结果中没有有效数据');
      }

      setProgress(100);
      addLog(`成功提取 ${formattedTerms.length} 个名词解释`, 'success');

      const validation = validateTerms(formattedTerms);
      const displayTerms = formatParseResult(validation.valid);

      setParseResult({
        success: true,
        terms: displayTerms,
        validCount: validation.validCount,
        invalidCount: validation.invalidCount
      });

      setSelectedTerms(displayTerms.map((_, idx) => idx));
      
      setTimeout(() => {
        onOpen();
        setIsProcessingText(false);
      }, 800);

    } catch (error) {
      addLog(`处理失败: ${error.message}`, 'error');
      toast({
        title: '文本处理失败',
        description: error.message || '请检查文本格式或网络连接',
        status: 'error',
        duration: 4000
      });
      setIsProcessingText(false);
    }
  };

  const onDrop = useCallback(async (acceptedFiles) => {
    if (acceptedFiles.length === 0) return;

    const file = acceptedFiles[0];
    setUploading(true);
    setProgress(0);
    setProcessLogs([]);
    setStatusText('准备读取文件...');
    addLog(`检测到文件: ${file.name} (${(file.size / 1024).toFixed(2)} KB)`, 'start');

    try {
      const result = await parseFile(file, true, (percent, msg, detail) => {
        setProgress(percent);
        setStatusText(msg);
        
        if (msg) {
           let type = 'info';
           if (msg.includes('错误') || msg.includes('失败')) type = 'error';
           else if (msg.includes('完成') || msg.includes('成功')) type = 'success';
           else if (msg.includes('分析') || msg.includes('处理')) type = 'process';
           
           addLog(msg + (detail ? ` (${detail})` : ''), type);
        }
      }); 

      if (!result.success) {
        addLog(`错误: ${result.error}`, 'error');
        toast({
          title: '文件解析失败',
          description: result.error,
          status: 'error',
          duration: 4000
        });
        setUploading(false);
        return;
      }

      const validation = validateTerms(result.terms);
      const formatted = formatParseResult(validation.valid);

      setParseResult({
        ...result,
        terms: formatted,
        validCount: validation.validCount,
        invalidCount: validation.invalidCount
      });

      setSelectedTerms(formatted.map((_, idx) => idx));

      addLog(`解析成功：提取到 ${validation.validCount} 个有效名词`, 'success');
      
      setTimeout(() => {
          onOpen();
          setUploading(false);
      }, 800);

    } catch (error) {
      addLog(`系统异常: ${error.message}`, 'error');
      toast({
        title: '处理失败',
        description: error.message || '文件处理时发生错误',
        status: 'error',
        duration: 4000
      });
      setUploading(false);
    }
  }, [toast, onOpen]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'text/plain': ['.txt'],
      'application/pdf': ['.pdf'],
      'application/msword': ['.doc'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx']
    },
    multiple: false,
    disabled: uploading
  });

  const handleSelectAll = () => {
    if (!parseResult) return;
    if (selectedTerms.length === parseResult.terms.length) {
      setSelectedTerms([]);
    } else {
      setSelectedTerms(parseResult.terms.map((_, idx) => idx));
    }
  };

  const handleSelectTerm = (index) => {
    setSelectedTerms(prev => 
      prev.includes(index)
        ? prev.filter(i => i !== index)
        : [...prev, index]
    );
  };

  const handleEditTerm = (index) => {
    setEditingIndex(index);
  };

  const handleUpdateTerm = (index, field, value) => {
    setParseResult(prev => ({
      ...prev,
      terms: prev.terms.map((term, idx) =>
        idx === index ? { ...term, [field]: value } : term
      )
    }));
  };

  const handleDeleteTerm = (index) => {
    setParseResult(prev => ({
      ...prev,
      terms: prev.terms.filter((_, idx) => idx !== index)
    }));
    setSelectedTerms(prev => {
        const newSelected = prev.filter(i => i !== index).map(i => i > index ? i - 1 : i);
        return newSelected;
    });
    if (editingIndex === index) setEditingIndex(null);
  };

  const handleAddManualTerm = () => {
    if (!newTermData.term.trim() || !newTermData.explanation.trim()) {
      toast({ title: '请填写完整', status: 'warning' });
      return;
    }
    
    setParseResult(prev => {
      const newIndex = prev ? prev.terms.length : 0;
      const newTerm = {
        ...newTermData,
        index: newIndex + 1,
        preview: newTermData.explanation.substring(0, 50) + '...',
        termLength: newTermData.term.length,
        explanationLength: newTermData.explanation.length,
        keywords: []
      };
      return {
        ...prev,
        terms: prev ? [...prev.terms, newTerm] : [newTerm],
        validCount: (prev ? prev.validCount : 0) + 1
      };
    });
    
    const newIndex = parseResult ? parseResult.terms.length : 0;
    setSelectedTerms(prev => [...prev, newIndex]);
    
    setNewTermData({ term: '', explanation: '' });
    setIsAdding(false);
    toast({ title: '添加成功', status: 'success' });
  };

  const handleAddCategory = () => {
    if (!newCategory.trim()) return;
    
    const categories = getCategories();
    if (categories.includes(newCategory)) {
      toast({
        title: '分类已存在',
        status: 'warning',
        duration: 2000
      });
      return;
    }

    addCategory(newCategory);
    setSelectedCategory(newCategory);
    setNewCategory('');
    
    toast({
      title: '分类添加成功',
      status: 'success',
      duration: 2000
    });
  };

  const handleConfirmImport = () => {
    if (selectedTerms.length === 0) {
      toast({
        title: '请至少选择一个名词',
        status: 'warning',
        duration: 2000
      });
      return;
    }

    const existingTerms = getTerms();
    const termsToImport = selectedTerms.map(idx => {
        const term = parseResult.terms[idx];
        return {
            ...term,
            category: selectedCategory,
            id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            keywords: term.keywords || [],
            aiAnalysisStatus: term.keywords && term.keywords.length > 0 ? 'completed' : 'pending'
        };
    });

    const allTerms = [...existingTerms, ...termsToImport];
    saveTerms(allTerms);

    toast({
      title: '导入成功',
      description: `成功导入 ${termsToImport.length} 个名词解释`,
      status: 'success',
      duration: 3000
    });

    onClose();
    setParseResult(null);
    setSelectedTerms([]);
    setEditingIndex(null);
    setTextInput('');

    if (onUploadComplete) {
      onUploadComplete();
    }
  };

  const handleExportTemplate = () => {
    const template = '# 名词解释模板文件\n\n高等数学：研究函数、极限、连续、导数、积分等概念的数学学科。\n\n操作系统：管理计算机硬件与软件资源的计算机程序。\n\n数据结构：计算机存储、组织数据的方式。\n';
    downloadFile(template, '名词解释模板.txt');
    
    toast({
      title: '模板下载成功',
      description: '请参考模板格式编辑您的文件',
      status: 'success',
      duration: 3000
    });
  };

  const categories = getCategories();
  
  const visibleTerms = parseResult?.terms.map((term, idx) => ({...term, originalIdx: idx})).filter(item => {
      if (!filterText) return true;
      return item.term.toLowerCase().includes(filterText.toLowerCase()) || 
             item.explanation.toLowerCase().includes(filterText.toLowerCase());
  }) || [];

  return (
    <Box minH="100vh" bg={bgColor} py={8}>
      <Container maxW="container.lg">
        <VStack spacing={8} align="stretch">
          <Heading size="lg" color="pink.500" textAlign="center">
            <AttachmentIcon mr={2} />
            导入名词解释
          </Heading>

          <Card bg={cardBg} shadow="lg">
            <CardBody>
              <Tabs index={activeTab} onChange={setActiveTab} colorScheme="pink">
                <TabList>
                  <Tab>📁 文件上传</Tab>
                  <Tab>📝 文本输入</Tab>
                </TabList>

                <TabPanels>
                  <TabPanel>
                    <VStack spacing={6}>
                      {!uploading ? (
                        <Box
                          {...getRootProps()}
                          w="100%"
                          p={10}
                          border="3px dashed"
                          borderColor={isDragActive ? 'pink.400' : dropzoneBorder}
                          bg={isDragActive ? 'pink.50' : dropzoneBg}
                          borderRadius="xl"
                          cursor="pointer"
                          transition="all 0.3s"
                          _hover={{ borderColor: 'pink.400', bg: 'pink.50' }}
                        >
                          <input {...getInputProps()} />
                          <VStack spacing={3}>
                            <AttachmentIcon boxSize={12} color={isDragActive ? 'pink.500' : 'blue.500'} />
                            <Text fontSize="lg" fontWeight="medium" textAlign="center">
                              {isDragActive ? '释放文件开始上传' : '点击或拖拽文件到此处'}
                            </Text>
                            <Text fontSize="sm" color="gray.600" textAlign="center">
                              支持 TXT、PDF、Word 格式（.txt, .pdf, .doc, .docx）
                            </Text>
                            <Badge colorScheme="purple" variant="solid" px={2} py={1} borderRadius="full">
                               已启用AI深度解析引擎
                            </Badge>
                          </VStack>
                        </Box>
                      ) : (
                        <Box w="100%" borderRadius="md" overflow="hidden" boxShadow="inner">
                           <VStack align="stretch" spacing={0}>
                             <Box bg="gray.100" p={4} borderBottomWidth={1}>
                                <Flex justify="space-between" align="center" mb={2}>
                                   <HStack>
                                     <Badge colorScheme="pink" variant="solid" animation="pulse 1s infinite">AI PROCESSING</Badge>
                                     <Text fontWeight="bold" fontSize="sm" color="gray.700">智能解析中...</Text>
                                   </HStack>
                                   <Text fontWeight="bold" color="pink.600">{Math.round(progress)}%</Text>
                                </Flex>
                                <Progress 
                                  hasStripe 
                                  isAnimated 
                                  value={progress} 
                                  size="sm" 
                                  colorScheme="pink" 
                                  borderRadius="full" 
                                  bg="white"
                                />
                                <Text fontSize="xs" color="gray.500" mt={2} textAlign="right">
                                   {statusText}
                                </Text>
                             </Box>
                             
                             <Box bg={terminalBg} p={4} h="240px" overflowY="auto" fontFamily="mono" fontSize="xs" css={{
                               '&::-webkit-scrollbar': { width: '4px' },
                               '&::-webkit-scrollbar-thumb': { background: '#4A5568', borderRadius: '2px' },
                             }}>
                                <VStack align="stretch" spacing={1}>
                                   <Text color="gray.500" borderBottomWidth="1" borderColor="gray.700" pb={1} mb={2}>
                                      {'>'} SYSTEM LOG OUTPUT
                                   </Text>
                                   {processLogs.map((log, idx) => (
                                      <Text key={idx} color={log.type === 'error' ? 'red.400' : log.type === 'success' ? 'green.400' : terminalText}>
                                         <Box as="span" color="gray.600" mr={2}>[{log.time}]</Box>
                                         {log.type === 'process' && <Box as="span" mr={1} animation="spin">⟳</Box>}
                                         {log.msg}
                                      </Text>
                                   ))}
                                   <div ref={logsEndRef} />
                                   <Text color="gray.500" animation="blink 1s infinite">_</Text>
                                </VStack>
                             </Box>
                           </VStack>
                        </Box>
                      )}

                      {!uploading && (
                        <>
                          <Divider />
                          <Alert status="info" borderRadius="md" variant="subtle">
                            <AlertIcon />
                            <Box flex={1}>
                              <AlertTitle fontSize="sm">AI解析说明</AlertTitle>
                              <AlertDescription fontSize="xs">
                                系统采用大模型逐块分析文档，确保长文档也能完整提取。解析后支持在预览界面手动补充遗漏内容。
                              </AlertDescription>
                            </Box>
                          </Alert>

                          <Button
                            variant="outline"
                            colorScheme="blue"
                            size="sm"
                            leftIcon={<DownloadIcon />}
                            onClick={handleExportTemplate}
                          >
                            下载标准模板文件
                          </Button>
                        </>
                      )}
                    </VStack>
                  </TabPanel>

                  <TabPanel>
                    <VStack spacing={6} align="stretch">
                      {!isProcessingText ? (
                        <>
                          <Box>
                            <Text mb={2} fontWeight="medium">直接输入或粘贴文本（支持最多9999字）</Text>
                            <Textarea
                              value={textInput}
                              onChange={(e) => setTextInput(e.target.value)}
                              placeholder="在此粘贴或输入文本内容..."
                              minH="300px"
                              maxLength={9999}
                              fontSize="md"
                            />
                            <Flex justify="space-between" mt={2}>
                              <Text fontSize="xs" color="gray.500">
                                已输入 {textInput.length} / 9999 字
                              </Text>
                            </Flex>
                          </Box>

                          <Alert status="info" borderRadius="md" variant="left-accent">
                            <AlertIcon />
                            <Box flex={1}>
                              <AlertTitle fontSize="sm">💡 豆包拍照识别提示</AlertTitle>
                              <AlertDescription fontSize="xs">
                                <Text mb={2}>纸质版名词解释可使用豆包拍照识别，然后复制以下话术：</Text>
                                <Code 
                                  p={2} 
                                  borderRadius="md" 
                                  bg="gray.100" 
                                  w="100%" 
                                  display="block" 
                                  fontSize="xs"
                                  whiteSpace="pre-wrap"
                                >
                                  帮我提取其中文字，变成可背诵的名词解释形式，我直接背诵，要整句话形式的，不要改变内容，形式为名词：[内容]
                                </Code>
                                <Button
                                  size="xs"
                                  leftIcon={<CopyIcon />}
                                  colorScheme="blue"
                                  variant="outline"
                                  mt={2}
                                  onClick={handleCopyPrompt}
                                >
                                  快捷复制话术
                                </Button>
                              </AlertDescription>
                            </Box>
                          </Alert>

                          <Button
                            colorScheme="pink"
                            size="lg"
                            onClick={handleTextSubmit}
                            isDisabled={!textInput.trim() || textInput.length > 9999}
                          >
                            开始AI识别与关键词提取
                          </Button>
                        </>
                      ) : (
                        <Box w="100%" borderRadius="md" overflow="hidden" boxShadow="inner">
                           <VStack align="stretch" spacing={0}>
                             <Box bg="gray.100" p={4} borderBottomWidth={1}>
                                <Flex justify="space-between" align="center" mb={2}>
                                   <HStack>
                                     <Badge colorScheme="pink" variant="solid" animation="pulse 1s infinite">AI PROCESSING</Badge>
                                     <Text fontWeight="bold" fontSize="sm" color="gray.700">智能解析中...</Text>
                                   </HStack>
                                   <Text fontWeight="bold" color="pink.600">{Math.round(progress)}%</Text>
                                </Flex>
                                <Progress 
                                  hasStripe 
                                  isAnimated 
                                  value={progress} 
                                  size="sm" 
                                  colorScheme="pink" 
                                  borderRadius="full" 
                                  bg="white"
                                />
                                <Text fontSize="xs" color="gray.500" mt={2} textAlign="right">
                                   {statusText}
                                </Text>
                             </Box>
                             
                             <Box bg={terminalBg} p={4} h="240px" overflowY="auto" fontFamily="mono" fontSize="xs" css={{
                               '&::-webkit-scrollbar': { width: '4px' },
                               '&::-webkit-scrollbar-thumb': { background: '#4A5568', borderRadius: '2px' },
                             }}>
                                <VStack align="stretch" spacing={1}>
                                   <Text color="gray.500" borderBottomWidth="1" borderColor="gray.700" pb={1} mb={2}>
                                      {'>'} SYSTEM LOG OUTPUT
                                   </Text>
                                   {processLogs.map((log, idx) => (
                                      <Text key={idx} color={log.type === 'error' ? 'red.400' : log.type === 'success' ? 'green.400' : terminalText}>
                                         <Box as="span" color="gray.600" mr={2}>[{log.time}]</Box>
                                         {log.type === 'process' && <Box as="span" mr={1} animation="spin">⟳</Box>}
                                         {log.msg}
                                      </Text>
                                   ))}
                                   <div ref={logsEndRef} />
                                   <Text color="gray.500" animation="blink 1s infinite">_</Text>
                                </VStack>
                             </Box>
                           </VStack>
                        </Box>
                      )}
                    </VStack>
                  </TabPanel>
                </TabPanels>
              </Tabs>
            </CardBody>
          </Card>

          <Card bg={cardBg} shadow="md">
            <CardHeader>
              <Heading size="md">导入须知</Heading>
            </CardHeader>
            <CardBody>
              <List spacing={2}>
                <ListItem>
                  <ListIcon as={CheckCircleIcon} color="green.500" />
                  支持批量导入，AI会自动识别并分割段落
                </ListItem>
                <ListItem>
                  <ListIcon as={CheckCircleIcon} color="green.500" />
                  支持PDF、Word复杂排版文档
                </ListItem>
                <ListItem>
                  <ListIcon as={CheckCircleIcon} color="green.500" />
                  支持文本直接输入识别（最多9999字）
                </ListItem>
                <ListItem>
                  <ListIcon as={WarningIcon} color="orange.500" />
                  若AI识别有遗漏，请在下一步弹窗中点击"手动添加"进行补充
                </ListItem>
              </List>
            </CardBody>
          </Card>
        </VStack>
      </Container>

      <Modal isOpen={isOpen} onClose={onClose} size="full" scrollBehavior="inside">
        <ModalOverlay />
        <ModalContent>
          <ModalHeader borderBottomWidth="1px" borderColor="gray.100" py={4}>
            <Container maxW="container.xl" p={0}>
                <Flex justify="space-between" align="center">
                <HStack>
                    <Text fontSize="lg" fontWeight="bold">确认导入内容</Text>
                    <Badge colorScheme="green" fontSize="md" px={3} py={1} borderRadius="md">
                    已提取 {parseResult?.terms.length || 0} 条
                    </Badge>
                    <Badge colorScheme="blue" fontSize="md" px={3} py={1} borderRadius="md">
                    选中 {selectedTerms.length} 条
                    </Badge>
                </HStack>
                <HStack spacing={4}>
                     <Input 
                        placeholder="搜索过滤..." 
                        size="sm" 
                        w="200px" 
                        value={filterText}
                        onChange={e => setFilterText(e.target.value)}
                     />
                     <Button size="sm" leftIcon={<AddIcon />} onClick={() => setIsAdding(true)} colorScheme="pink">
                        手动补充条目
                     </Button>
                </HStack>
                </Flex>
            </Container>
          </ModalHeader>
          <ModalCloseButton />
          
          <ModalBody bg="gray.50" p={0}>
            <Container maxW="container.xl" py={6}>
            <VStack spacing={6} align="stretch">
              <Card bg="white" shadow="sm">
                <CardBody py={4}>
                  <HStack spacing={6} wrap="wrap">
                    <Box>
                      <Text fontSize="xs" fontWeight="bold" color="gray.500" mb={1} textTransform="uppercase">
                        目标分类
                      </Text>
                      <Select
                        value={selectedCategory}
                        onChange={(e) => setSelectedCategory(e.target.value)}
                        size="sm"
                        w="200px"
                        borderRadius="md"
                      >
                        {categories.map(cat => (
                          <option key={cat} value={cat}>{cat}</option>
                        ))}
                      </Select>
                    </Box>
                    <Box>
                      <Text fontSize="xs" fontWeight="bold" color="gray.500" mb={1} textTransform="uppercase">
                        新建分类
                      </Text>
                      <HStack>
                        <Input
                          placeholder="分类名称"
                          value={newCategory}
                          onChange={(e) => setNewCategory(e.target.value)}
                          size="sm"
                          w="150px"
                        />
                        <Button size="sm" colorScheme="blue" variant="outline" onClick={handleAddCategory}>
                          添加
                        </Button>
                      </HStack>
                    </Box>
                  </HStack>
                </CardBody>
              </Card>

              {isAdding && (
                <Card variant="outline" borderColor="pink.400" bg="pink.50" shadow="md">
                  <CardBody>
                     <VStack align="stretch" spacing={4}>
                        <Flex justify="space-between" align="center">
                           <Text fontWeight="bold" color="pink.600">
                               <AddIcon mr={2} />新增名词解释
                           </Text>
                           <IconButton 
                                icon={<DeleteIcon />} 
                                size="xs" 
                                variant="ghost" 
                                onClick={() => setIsAdding(false)} 
                                aria-label="关闭"
                           />
                        </Flex>
                        <HStack>
                           <Input 
                             placeholder="输入名词 (例如: 计算机网络)" 
                             bg="white"
                             value={newTermData.term}
                             onChange={(e) => setNewTermData({...newTermData, term: e.target.value})}
                             fontWeight="bold"
                           />
                        </HStack>
                        <Textarea 
                          placeholder="输入详细解释内容..." 
                          bg="white"
                          rows={4}
                          value={newTermData.explanation}
                          onChange={(e) => setNewTermData({...newTermData, explanation: e.target.value})}
                        />
                        <HStack justify="flex-end">
                           <Button size="sm" onClick={() => setIsAdding(false)}>取消</Button>
                           <Button size="sm" colorScheme="pink" onClick={handleAddManualTerm}>确认添加</Button>
                        </HStack>
                     </VStack>
                  </CardBody>
                </Card>
              )}

              <Box bg="white" borderRadius="lg" shadow="sm" overflow="hidden" border="1px solid" borderColor="gray.200">
                <Table variant="simple" size="sm">
                  <Thead bg="gray.50">
                    <Tr>
                      <Th width="50px" py={3}>
                        <Checkbox
                          isChecked={parseResult?.terms.length > 0 && selectedTerms.length === parseResult?.terms.length}
                          onChange={handleSelectAll}
                          colorScheme="pink"
                        />
                      </Th>
                      <Th width="200px">名词</Th>
                      <Th>解释内容 (点击可编辑)</Th>
                      <Th width="120px">关键词</Th>
                      <Th width="100px" textAlign="right">操作</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {visibleTerms.length === 0 ? (
                        <Tr>
                            <Td colSpan={5} textAlign="center" py={10} color="gray.500">
                                未找到匹配的条目
                            </Td>
                        </Tr>
                    ) : (
                      visibleTerms.map((term) => {
                        const idx = term.originalIdx;
                        return (
                          <Tr 
                            key={idx} 
                            bg={selectedTerms.includes(idx) ? 'blue.50' : 'white'} 
                            _hover={{ bg: selectedTerms.includes(idx) ? 'blue.100' : hoverBg }}
                            transition="background 0.2s"
                          >
                            <Td>
                              <Checkbox
                                isChecked={selectedTerms.includes(idx)}
                                onChange={() => handleSelectTerm(idx)}
                                colorScheme="pink"
                              />
                            </Td>
                            <Td verticalAlign="top" py={3}>
                              {editingIndex === idx ? (
                                <Input
                                  value={term.term}
                                  onChange={(e) => handleUpdateTerm(idx, 'term', e.target.value)}
                                  size="sm"
                                  fontWeight="bold"
                                  autoFocus
                                />
                              ) : (
                                <VStack align="start" spacing={1}>
                                  <Text fontWeight="bold" fontSize="sm">{term.term}</Text>
                                  {term.term.length > 20 && <Badge colorScheme="orange" fontSize="xs">长名词</Badge>}
                                </VStack>
                              )}
                            </Td>
                            <Td verticalAlign="top" py={3}>
                              {editingIndex === idx ? (
                                <VStack align="stretch" spacing={2}>
                                   <Textarea
                                    value={term.explanation}
                                    onChange={(e) => handleUpdateTerm(idx, 'explanation', e.target.value)}
                                    size="sm"
                                    minH="120px"
                                    resize="vertical"
                                    bg="white"
                                  />
                                  <HStack justify="flex-end">
                                      <Button size="xs" onClick={() => setEditingIndex(null)}>取消</Button>
                                      <Button size="xs" colorScheme="green" onClick={() => setEditingIndex(null)}>完成</Button>
                                  </HStack>
                                </VStack>
                              ) : (
                                <Box onClick={() => handleEditTerm(idx)} cursor="pointer" role="group">
                                   <Text fontSize="sm" whiteSpace="pre-wrap" noOfLines={editingIndex === idx ? undefined : 3} lineHeight="tall">
                                      {term.explanation}
                                   </Text>
                                   {term.explanation.length < 10 && (
                                     <HStack mt={1}>
                                       <WarningIcon color="red.500" boxSize={3}/>
                                       <Text fontSize="xs" color="red.500">内容过短</Text>
                                     </HStack>
                                   )}
                                </Box>
                              )}
                            </Td>
                            <Td verticalAlign="top" py={3}>
                                <Flex wrap="wrap" gap={1}>
                                    {term.keywords && term.keywords.length > 0 ? (
                                        term.keywords.map((kw, kIdx) => (
                                          <Badge key={kIdx} colorScheme="green" variant="subtle" fontSize="xs">{kw}</Badge>
                                        ))
                                    ) : (
                                        <Badge colorScheme="gray" fontSize="xs">无关键词</Badge>
                                    )}
                                </Flex>
                            </Td>
                            <Td verticalAlign="top" textAlign="right" py={3}>
                              <HStack justify="flex-end" spacing={1}>
                                <IconButton
                                  icon={<EditIcon />}
                                  size="sm"
                                  colorScheme="blue"
                                  variant="ghost"
                                  onClick={() => handleEditTerm(idx)}
                                  aria-label="编辑"
                                />
                                <IconButton
                                  icon={<DeleteIcon />}
                                  size="sm"
                                  colorScheme="red"
                                  variant="ghost"
                                  onClick={() => handleDeleteTerm(idx)}
                                  aria-label="删除"
                                />
                              </HStack>
                            </Td>
                          </Tr>
                        );
                      })
                    )}
                  </Tbody>
                </Table>
              </Box>

              {parseResult?.invalidCount > 0 && (
                <Alert status="warning" borderRadius="md">
                  <AlertIcon />
                  <AlertDescription fontSize="sm">
                    系统自动过滤了 {parseResult.invalidCount} 个无效的空行或乱码。
                  </AlertDescription>
                </Alert>
              )}
            </VStack>
            </Container>
          </ModalBody>
          
          <ModalFooter bg="white" borderTopWidth={1} py={4}>
            <Container maxW="container.xl">
                <Flex justify="flex-end" gap={4}>
                    <Button variant="ghost" onClick={onClose} size="lg">
                    取消导入
                    </Button>
                    <Button
                    colorScheme="pink"
                    size="lg"
                    onClick={handleConfirmImport}
                    isDisabled={selectedTerms.length === 0}
                    shadow="md"
                    px={8}
                    >
                    确认并导入 ({selectedTerms.length}条)
                    </Button>
                </Flex>
            </Container>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </Box>
  );
};

export default FileUpload;
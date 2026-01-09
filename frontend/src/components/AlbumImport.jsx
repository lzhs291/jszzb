import React, { useState, useRef } from 'react';
import {
  Box,
  Button,
  VStack,
  HStack,
  Image,
  Text,
  Textarea,
  useToast,
  IconButton,
  useColorModeValue,
  Center,
  Spinner,
  Icon,
  SimpleGrid,
  Badge,
  Progress,
  Alert,
  AlertIcon,
  Checkbox,
  Tooltip
} from '@chakra-ui/react';
import {
  ArrowBackIcon,
  AttachmentIcon,
  CheckIcon,
  RepeatIcon,
  DeleteIcon,
  AddIcon
} from '@chakra-ui/icons';
import { removeHandwritingWithAI, batchRemoveHandwriting } from '../utils/imageProcessing';

const OCR_CONFIG = {
  API_KEY: 'd81e40d4aa964c16a6a0c94bbbe196d3.u9RMeNOjKxUCquon',
  API_URL: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
  MODEL: 'glm-4v-flash',
  MAX_IMAGES: 8
};

const compressImage = (file) => {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new window.Image();
      img.src = event.target.result;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;
        
        const MAX_SIZE = 1024;
        if (width > height) {
          if (width > MAX_SIZE) {
            height *= MAX_SIZE / width;
            width = MAX_SIZE;
          }
        } else {
          if (height > MAX_SIZE) {
            width *= MAX_SIZE / height;
            height = MAX_SIZE;
          }
        }
        
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        
        resolve(canvas.toDataURL('image/jpeg', 0.7));
      };
    };
  });
};

const AlbumImport = ({ onTextExtracted, onBack }) => {
  const [selectedImages, setSelectedImages] = useState([]);
  const [recognizedText, setRecognizedText] = useState('');
  const [isRecognizing, setIsRecognizing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [step, setStep] = useState('select');
  const [enableHandwritingRemoval, setEnableHandwritingRemoval] = useState(false);
  const [isProcessingHandwriting, setIsProcessingHandwriting] = useState(false);
  const [handwritingProgress, setHandwritingProgress] = useState(0);
  const [processedImages, setProcessedImages] = useState([]);
  
  const fileInputRef = useRef(null);
  const toast = useToast();
  
  const bgColor = useColorModeValue('gray.50', 'gray.900');
  const borderColor = useColorModeValue('gray.200', 'gray.700');

  const handleFileChange = async (e) => {
    const files = Array.from(e.target.files).slice(0, 8);
    if (files.length === 0) return;

    if (selectedImages.length + files.length > OCR_CONFIG.MAX_IMAGES) {
      toast({
        title: '数量超出限制',
        description: `最多只能上传 ${OCR_CONFIG.MAX_IMAGES} 张图片`,
        status: 'warning',
        duration: 3000,
      });
      return;
    }

    const newImages = [];
    const validFiles = files.filter(file => file.type.startsWith('image/'));

    if (validFiles.length < files.length) {
      toast({
        title: '格式忽略',
        description: '已自动忽略非图片文件',
        status: 'info',
        duration: 2000,
      });
    }

    for (const file of validFiles) {
      try {
        const compressedBase64 = await compressImage(file);
        newImages.push(compressedBase64);
      } catch (err) {
        console.error('[AlbumImport] 图片处理失败:', err);
      }
    }

    setSelectedImages(prev => [...prev, ...newImages]);
    setStep('preview');
    
    e.target.value = '';
  };

  const triggerFileSelect = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleRemoveImage = (index) => {
    const newImages = selectedImages.filter((_, i) => i !== index);
    setSelectedImages(newImages);
    if (newImages.length === 0) {
      setStep('select');
    }
  };

  const handleProcessHandwriting = async () => {
    if (selectedImages.length === 0) return;

    setIsProcessingHandwriting(true);
    setHandwritingProgress(0);

    try {
      toast({
        title: '开始去手写处理',
        description: `正在处理 ${selectedImages.length} 张图片...`,
        status: 'info',
        duration: 2000,
      });

      const processedResults = await batchRemoveHandwriting(
        selectedImages,
        (current, total, status) => {
          const percent = Math.round((current / total) * 100);
          setHandwritingProgress(percent);
        }
      );

      setProcessedImages(processedResults);
      
      toast({
        title: '去手写处理完成',
        description: `已成功处理 ${processedResults.length} 张图片`,
        status: 'success',
        duration: 3000,
      });

    } catch (error) {
      console.error('[AlbumImport] 去手写处理失败:', error);
      toast({
        title: '去手写处理失败',
        description: '部分图片处理失败，将使用原图进行识别',
        status: 'warning',
        duration: 4000,
      });
      setProcessedImages([...selectedImages]);
    } finally {
      setIsProcessingHandwriting(false);
    }
  };

  const handleRecognize = async () => {
    if (selectedImages.length === 0) return;

    // 如果开启去手写且未处理，先处理
    if (enableHandwritingRemoval && processedImages.length === 0) {
      await handleProcessHandwriting();
    }

    setIsRecognizing(true);
    setProgress(0);
    setRecognizedText('');
    
    const results = [];
    let successCount = 0;

    // 使用处理后的图片（如果有）或原图
    const imagesToRecognize = processedImages.length > 0 ? processedImages : selectedImages;

    try {
      for (let i = 0; i < imagesToRecognize.length; i++) {
        const imageBase64 = imagesToRecognize[i];
        
        try {
          console.log(`[AlbumImport] 开始识别第 ${i + 1}/${imagesToRecognize.length} 张图片`);
          
          const requestBody = {
            model: OCR_CONFIG.MODEL,
            messages: [
              {
                role: "user",
                content: [
                  {
                    type: "text",
                    text: "请识别这张图片中的所有文字，保持原有的段落结构。只输出识别到的文字内容，不要包含任何解释、开场白或结束语。"
                  },
                  {
                    type: "image_url",
                    image_url: {
                      url: imageBase64
                    }
                  }
                ]
              }
            ],
            temperature: 0.1,
            max_tokens: 2048
          };
          
          console.log('[AlbumImport] 请求配置:', {
            model: requestBody.model,
            apiUrl: OCR_CONFIG.API_URL,
            messageFormat: 'multimodal (text + image_url)',
            imageSize: `${imageBase64.length} chars`,
            contentType: typeof requestBody.messages[0].content,
            contentLength: requestBody.messages[0].content.length
          });
          
          const response = await fetch(OCR_CONFIG.API_URL, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${OCR_CONFIG.API_KEY}`
            },
            body: JSON.stringify(requestBody)
          });

          if (!response.ok) {
            const errorText = await response.text();
            console.error(`[AlbumImport] API错误响应 (${response.status}):`, errorText);
            let errorData = {};
            try {
              errorData = JSON.parse(errorText);
            } catch (e) {
              console.error('[AlbumImport] 无法解析错误响应为JSON');
            }
            throw new Error(`API请求失败: ${response.status} - ${errorData.error?.message || errorText.substring(0, 100)}`);
          }

          const data = await response.json();
          console.log(`[AlbumImport] 第 ${i + 1} 张图片API响应:`, {
            hasChoices: !!data.choices,
            choicesLength: data.choices?.length,
            hasContent: !!data.choices?.[0]?.message?.content,
            contentPreview: data.choices?.[0]?.message?.content?.substring(0, 100)
          });
          
          const text = data.choices?.[0]?.message?.content || '';

          if (text && text.trim()) {
            results.push(text.trim());
            successCount++;
            console.log(`[AlbumImport] 第 ${i + 1} 张图片识别成功，文字长度: ${text.length}`);
          } else {
            console.warn(`[AlbumImport] 第 ${i + 1} 张图片返回内容为空`);
            results.push(`[图片 ${i + 1} 未识别到文字]`);
          }
        } catch (err) {
          console.error(`[AlbumImport] 第 ${i + 1} 张图片识别失败:`, err);
          console.error('[AlbumImport] 错误堆栈:', err.stack);
          results.push(`[第 ${i + 1} 张图片识别失败: ${err.message}]`);
        }

        setProgress(Math.round(((i + 1) / imagesToRecognize.length) * 100));
      }

      const finalText = results.join('\n\n');
      setRecognizedText(finalText);
      setStep('result');
      
      if (successCount > 0) {
        toast({
          title: '识别完成',
          description: `成功识别 ${successCount}/${imagesToRecognize.length} 张图片${enableHandwritingRemoval ? '（已去手写）' : ''}`,
          status: 'success',
          duration: 3000,
        });
      } else {
        toast({
          title: '识别失败',
          description: '所有图片均未能识别，请检查图片清晰度或重试',
          status: 'error',
          duration: 4000,
        });
      }

    } catch (error) {
      console.error('[AlbumImport] OCR流程错误:', error);
      toast({
        title: '系统错误',
        description: error.message || '识别服务异常',
        status: 'error',
        duration: 4000,
      });
    } finally {
      setIsRecognizing(false);
    }
  };

  const handleRetake = () => {
    setSelectedImages([]);
    setRecognizedText('');
    setProcessedImages([]);
    setEnableHandwritingRemoval(false);
    setStep('select');
  };

  const handleConfirmResult = () => {
    if (onTextExtracted) {
      onTextExtracted(recognizedText);
    }
  };

  return (
    <Box h="100%" display="flex" flexDirection="column" bg={bgColor} borderRadius="lg" overflow="hidden">
      <HStack p={4} borderBottom="1px" borderColor={borderColor} justify="space-between" bg="white">
        <HStack>
          <IconButton
            icon={<ArrowBackIcon />}
            size="sm"
            variant="ghost"
            onClick={onBack}
            aria-label="返回"
            mr={1}
          />
          <AttachmentIcon color="pink.500" />
          <Text fontWeight="bold">相册导入识别</Text>
          {selectedImages.length > 0 && (
            <Badge colorScheme="pink" ml={2} borderRadius="full">
              {selectedImages.length} / {OCR_CONFIG.MAX_IMAGES}
            </Badge>
          )}
        </HStack>
      </HStack>

      <Box flex="1" position="relative" bg={step === 'select' ? bgColor : "black"} display="flex" flexDirection="column" overflow="hidden">
        
        {step === 'select' && (
          <Center flexDirection="column" p={8} w="100%" h="100%">
            <input
              type="file"
              ref={fileInputRef}
              accept="image/*"
              multiple
              style={{ display: 'none' }}
              onChange={handleFileChange}
            />
            <VStack spacing={6} w="100%" maxW="400px">
              <Box 
                p={10} 
                border="3px dashed" 
                borderColor="gray.300" 
                borderRadius="xl"
                bg="white"
                cursor="pointer"
                onClick={triggerFileSelect}
                _hover={{ borderColor: 'pink.400', bg: 'pink.50' }}
                transition="all 0.2s"
                w="100%"
                textAlign="center"
              >
                <VStack spacing={4}>
                  <Icon as={AttachmentIcon} w={12} h={12} color="gray.400" />
                  <Text color="gray.500" fontWeight="medium">点击选择图片</Text>
                  <Text fontSize="xs" color="gray.400">支持 JPG, PNG 格式 (最多8张)</Text>
                </VStack>
              </Box>
            </VStack>
          </Center>
        )}

        {step === 'preview' && (
          <Box p={4} overflowY="auto" h="100%" bg="gray.100">
            <SimpleGrid columns={{ base: 2, md: 3 }} spacing={4}>
              {selectedImages.map((img, idx) => (
                <Box key={idx} position="relative" borderRadius="md" overflow="hidden" boxShadow="md" bg="white">
                  <Image
                    src={img}
                    alt={`Preview ${idx}`}
                    w="100%"
                    h="150px"
                    objectFit="cover"
                  />
                  <IconButton
                    icon={<DeleteIcon />}
                    size="xs"
                    colorScheme="red"
                    position="absolute"
                    top={1}
                    right={1}
                    onClick={() => handleRemoveImage(idx)}
                    aria-label="删除图片"
                  />
                  <Badge 
                    position="absolute" 
                    bottom={1} 
                    left={1} 
                    bg="rgba(0,0,0,0.6)" 
                    color="white"
                    fontSize="xs"
                  >
                    {idx + 1}
                  </Badge>
                </Box>
              ))}
              {selectedImages.length < OCR_CONFIG.MAX_IMAGES && (
                <Center 
                  h="150px" 
                  bg="white" 
                  borderRadius="md" 
                  border="2px dashed" 
                  borderColor="gray.300"
                  cursor="pointer"
                  onClick={triggerFileSelect}
                  _hover={{ borderColor: 'pink.400', bg: 'pink.50' }}
                >
                  <VStack spacing={1}>
                    <AddIcon color="gray.400" />
                    <Text fontSize="xs" color="gray.500">继续添加</Text>
                  </VStack>
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept="image/*"
                    multiple
                    style={{ display: 'none' }}
                    onChange={handleFileChange}
                  />
                </Center>
              )}
            </SimpleGrid>
          </Box>
        )}

        {step === 'result' && (
          <Box w="100%" h="100%" bg="white" p={4} overflowY="auto">
            <Text fontSize="sm" color="gray.500" mb={2}>识别结果 (可编辑):</Text>
            <Textarea
              value={recognizedText}
              onChange={(e) => setRecognizedText(e.target.value)}
              h="calc(100% - 40px)"
              resize="none"
              p={4}
              bg="gray.50"
              border="1px solid"
              borderColor="gray.200"
              _focus={{ borderColor: 'pink.400', boxShadow: 'none' }}
              fontSize="md"
            />
          </Box>
        )}

        {(isRecognizing || isProcessingHandwriting) && (
          <Box 
            position="absolute" 
            top="0" left="0" right="0" bottom="0" 
            bg="rgba(0,0,0,0.8)" 
            display="flex" 
            alignItems="center" 
            justifyContent="center"
            zIndex="10"
            flexDirection="column"
            p={8}
          >
            <Spinner size="xl" color="pink.400" thickness="4px" mb={4} />
            <Text color="white" fontWeight="bold" mb={2}>
              {isProcessingHandwriting ? `正在去手写处理... ${handwritingProgress}%` : `正在识别中... ${progress}%`}
            </Text>
            <Progress 
              value={isProcessingHandwriting ? handwritingProgress : progress} 
              size="sm" 
              colorScheme="pink" 
              w="100%" 
              borderRadius="full" 
            />
            <Text color="gray.300" fontSize="sm" mt={2}>
              {isProcessingHandwriting 
                ? `正在处理第 ${Math.ceil((handwritingProgress / 100) * selectedImages.length)} / ${selectedImages.length} 张图片`
                : `正在识别第 ${Math.ceil((progress / 100) * selectedImages.length)} / ${selectedImages.length} 张图片`
              }
            </Text>
          </Box>
        )}
      </Box>

      <Box p={4} bg="white" borderTop="1px" borderColor={borderColor}>
        {step === 'preview' && (
          <VStack spacing={3} width="100%">
            <HStack w="100%" justify="space-between" p={3} bg="blue.50" borderRadius="md">
              <VStack align="start" spacing={0}>
                <Text fontSize="sm" fontWeight="bold" color="blue.700">AI去手写处理</Text>
                <Text fontSize="xs" color="blue.600">去除图片中的手写笔记和涂改痕迹</Text>
              </VStack>
              <Tooltip label={enableHandwritingRemoval ? "已开启去手写" : "点击开启去手写"} hasArrow>
                <Checkbox
                  size="lg"
                  colorScheme="blue"
                  isChecked={enableHandwritingRemoval}
                  onChange={(e) => setEnableHandwritingRemoval(e.target.checked)}
                >
                  <Text fontSize="sm">开启</Text>
                </Checkbox>
              </Tooltip>
            </HStack>
            
            <Alert status="info" fontSize="xs" py={2} borderRadius="md">
              <AlertIcon boxSize="12px" />
              已选择 {selectedImages.length} 张图片{enableHandwritingRemoval && '，将先进行去手写处理后再识别文字'}
            </Alert>
            
            <HStack justify="space-between" spacing={4} w="100%">
              <Button
                leftIcon={<RepeatIcon />}
                onClick={handleRetake}
                variant="outline"
                flex={1}
              >
                清空
              </Button>
              <Button
                leftIcon={<CheckIcon />}
                colorScheme="pink"
                onClick={handleRecognize}
                flex={1}
                isLoading={isRecognizing || isProcessingHandwriting}
                loadingText={isProcessingHandwriting ? "去手写中" : "识别中"}
              >
                开始识别
              </Button>
            </HStack>
          </VStack>
        )}

        {step === 'result' && (
          <HStack justify="space-between" spacing={4}>
             <Button
              leftIcon={<RepeatIcon />}
              onClick={handleRetake}
              variant="ghost"
              colorScheme="gray"
            >
              重新选择
            </Button>
            <Button
              leftIcon={<CheckIcon />}
              colorScheme="blue"
              onClick={handleConfirmResult}
              flex="1"
            >
              导入文本
            </Button>
          </HStack>
        )}
        
        {step === 'select' && (
             <Button
              w="100%"
              onClick={triggerFileSelect}
              colorScheme="pink"
              leftIcon={<AttachmentIcon />}
            >
              选择本地图片
            </Button>
        )}
      </Box>
    </Box>
  );
};

export default AlbumImport;
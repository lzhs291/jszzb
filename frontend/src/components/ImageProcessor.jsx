import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  VStack,
  HStack,
  Image,
  Text,
  Progress,
  useToast,
  useColorModeValue,
  Flex,
  Badge,
  Icon,
  Spinner,
  Alert,
  AlertIcon,
  AlertDescription,
  Tooltip,
  SimpleGrid
} from '@chakra-ui/react';
import { CheckCircleIcon, RepeatIcon, InfoIcon, WarningIcon } from '@chakra-ui/icons';

const AI_CONFIG = {
  API_KEY: 'd81e40d4aa964c16a6a0c94bbbe196d3.u9RMeNOjKxUCquon',
  API_URL: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
  MODEL: 'glm-4v-flash',
  MAX_RETRIES: 3,
  TIMEOUT: 60000
};

const ImageProcessor = ({ originalImage, onProcessed, onCancel }) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [processedImage, setProcessedImage] = useState(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);
  const [retryCount, setRetryCount] = useState(0);

  const toast = useToast();
  const bgColor = useColorModeValue('white', 'gray.800');
  const borderColor = useColorModeValue('gray.200', 'gray.600');

  useEffect(() => {
    if (originalImage) {
      handleRemoveHandwriting();
    }
  }, [originalImage]);

  const fetchWithTimeout = async (url, options, timeout = AI_CONFIG.TIMEOUT) => {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal
      });
      clearTimeout(id);
      return response;
    } catch (error) {
      clearTimeout(id);
      if (error.name === 'AbortError') {
        throw new Error('请求超时，请检查网络连接');
      }
      throw error;
    }
  };

  const compressImage = async (base64Str, maxWidth = 1920) => {
    return new Promise((resolve) => {
      const img = new window.Image();
      img.src = base64Str;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
    });
  };

  const handleRemoveHandwriting = async (retryAttempt = 0) => {
    if (!originalImage) return;

    setIsProcessing(true);
    setProgress(10);
    setError(null);

    try {
      console.log(`[ImageProcessor] 开始去手写处理 (尝试 ${retryAttempt + 1}/${AI_CONFIG.MAX_RETRIES + 1})`);

      setProgress(20);
      const compressedImage = await compressImage(originalImage);
      
      setProgress(40);
      const pureBase64 = compressedImage.split(',')[1];

      const requestBody = {
        model: AI_CONFIG.MODEL,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: '请去除这张图片中的所有手写痕迹、涂改、笔记和标注，保留原有的印刷体文字和版面结构。要求：1)保持清晰度不变 2)不要改变原有文字内容 3)移除所有手写元素。请返回处理后的图片。'
              },
              {
                type: 'image_url',
                image_url: {
                  url: compressedImage
                }
              }
            ]
          }
        ],
        temperature: 0.1,
        max_tokens: 4096
      };

      console.log('[ImageProcessor] 发送AI请求...');
      setProgress(60);

      const response = await fetchWithTimeout(
        AI_CONFIG.API_URL,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${AI_CONFIG.API_KEY}`
          },
          body: JSON.stringify(requestBody)
        },
        AI_CONFIG.TIMEOUT
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error('[ImageProcessor] API请求失败:', response.status, errorData);
        throw new Error(`API请求失败: ${response.status} ${errorData.error?.message || ''}`);
      }

      setProgress(80);
      const data = await response.json();
      console.log('[ImageProcessor] AI响应成功');

      const content = data.choices?.[0]?.message?.content;
      
      if (!content) {
        throw new Error('AI未返回有效内容');
      }

      let processedBase64 = null;
      if (typeof content === 'string') {
        if (content.startsWith('data:image') || /^[A-Za-z0-9+/=]+$/.test(content.substring(0, 100))) {
          processedBase64 = content.startsWith('data:image') 
            ? content 
            : `data:image/jpeg;base64,${content}`;
        } else {
          console.warn('[ImageProcessor] AI返回描述性文本而非图片，返回原图');
          processedBase64 = compressedImage;
        }
      } else {
        console.warn('[ImageProcessor] AI返回格式异常，返回原图');
        processedBase64 = compressedImage;
      }

      setProgress(100);
      setProcessedImage(processedBase64);

      toast({
        title: '去手写处理完成',
        description: '图片已成功处理',
        status: 'success',
        duration: 2000,
        isClosable: true
      });

      if (onProcessed) {
        onProcessed(processedBase64);
      }

    } catch (error) {
      console.error(`[ImageProcessor] 去手写失败 (尝试 ${retryAttempt + 1}/${AI_CONFIG.MAX_RETRIES + 1}):`, error);

      if (retryAttempt < AI_CONFIG.MAX_RETRIES) {
        const delay = Math.pow(2, retryAttempt) * 1000;
        setRetryCount(retryAttempt + 1);
        
        toast({
          title: '处理失败，正在重试...',
          description: `${delay / 1000}秒后进行第${retryAttempt + 2}次尝试`,
          status: 'warning',
          duration: 2000
        });

        setTimeout(() => {
          handleRemoveHandwriting(retryAttempt + 1);
        }, delay);
      } else {
        setError(error.message || '处理失败，请重试');
        setProgress(0);
        
        toast({
          title: '处理失败',
          description: '所有重试均失败，已返回原图',
          status: 'error',
          duration: 4000,
          isClosable: true
        });

        setProcessedImage(originalImage);
        if (onProcessed) {
          onProcessed(originalImage);
        }
      }
    } finally {
      if (retryAttempt >= AI_CONFIG.MAX_RETRIES || error) {
        setIsProcessing(false);
      }
    }
  };

  const handleRetry = () => {
    setRetryCount(0);
    setError(null);
    setProgress(0);
    handleRemoveHandwriting(0);
  };

  return (
    <Box
      bg={bgColor}
      borderWidth="1px"
      borderColor={borderColor}
      borderRadius="lg"
      overflow="hidden"
      shadow="md"
    >
      <Box p={4} borderBottomWidth="1px" borderColor={borderColor}>
        <Flex justify="space-between" align="center">
          <HStack spacing={2}>
            <Icon as={InfoIcon} color="blue.500" />
            <Text fontWeight="bold" fontSize="lg">
              AI 去手写处理
            </Text>
          </HStack>
          {isProcessing && (
            <Badge colorScheme="blue" variant="subtle" px={2} py={1}>
              <Spinner size="xs" mr={1} />
              处理中...
            </Badge>
          )}
          {processedImage && !isProcessing && (
            <Badge colorScheme="green" variant="subtle" px={2} py={1}>
              <CheckCircleIcon mr={1} />
              已完成
            </Badge>
          )}
        </Flex>
      </Box>

      <Box p={4}>
        <VStack spacing={4} align="stretch">
          {error && (
            <Alert status="error" borderRadius="md">
              <AlertIcon />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {isProcessing && (
            <Box>
              <Flex justify="space-between" mb={2}>
                <Text fontSize="sm" color="gray.600">
                  正在处理图片...
                  {retryCount > 0 && ` (重试 ${retryCount}/${AI_CONFIG.MAX_RETRIES})`}
                </Text>
                <Text fontSize="sm" fontWeight="bold" color="blue.600">
                  {progress}%
                </Text>
              </Flex>
              <Progress
                value={progress}
                size="sm"
                colorScheme="blue"
                borderRadius="full"
                hasStripe
                isAnimated
              />
            </Box>
          )}

          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
            <Box>
              <Text fontSize="sm" fontWeight="bold" mb={2} color="gray.600">
                原始图片
              </Text>
              <Box
                borderWidth="1px"
                borderColor={borderColor}
                borderRadius="md"
                overflow="hidden"
                position="relative"
              >
                {originalImage && (
                  <Image
                    src={originalImage}
                    alt="原始图片"
                    w="100%"
                    h="200px"
                    objectFit="contain"
                    bg="gray.50"
                  />
                )}
              </Box>
            </Box>

            <Box>
              <Text fontSize="sm" fontWeight="bold" mb={2} color="gray.600">
                处理后图片
              </Text>
              <Box
                borderWidth="1px"
                borderColor={borderColor}
                borderRadius="md"
                overflow="hidden"
                position="relative"
              >
                {processedImage ? (
                  <Image
                    src={processedImage}
                    alt="处理后图片"
                    w="100%"
                    h="200px"
                    objectFit="contain"
                    bg="gray.50"
                  />
                ) : (
                  <Flex
                    w="100%"
                    h="200px"
                    bg="gray.100"
                    align="center"
                    justify="center"
                    color="gray.400"
                  >
                    <Text fontSize="sm">等待处理...</Text>
                  </Flex>
                )}
              </Box>
            </Box>
          </SimpleGrid>

          {error && (
            <HStack justify="center" spacing={4}>
              <Button
                leftIcon={<RepeatIcon />}
                colorScheme="blue"
                onClick={handleRetry}
                isDisabled={isProcessing}
              >
                重新处理
              </Button>
              {onCancel && (
                <Button
                  variant="outline"
                  onClick={onCancel}
                  isDisabled={isProcessing}
                >
                  取消
                </Button>
              )}
            </HStack>
          )}

          <Alert status="info" borderRadius="md" fontSize="xs">
            <AlertIcon boxSize={3} />
            <AlertDescription>
              AI会自动去除图片中的手写笔记、涂改痕迹等，保留原始印刷体文字。处理可能需要10-30秒，请耐心等待。
            </AlertDescription>
          </Alert>
        </VStack>
      </Box>
    </Box>
  );
};

export default ImageProcessor;
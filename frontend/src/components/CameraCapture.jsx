import React, { useState, useRef, useEffect } from 'react';
import {
  Box,
  Button,
  VStack,
  HStack,
  Image,
  Text,
  IconButton,
  useColorModeValue,
  Center,
  Spinner,
  SimpleGrid,
  Badge,
  useToast,
  Textarea,
  Progress,
  Fade,
  Icon,
  Checkbox,
  Tooltip,
  Alert,
  AlertIcon
} from '@chakra-ui/react';
import {
  ArrowBackIcon,
  CheckIcon,
  RepeatIcon,
  DeleteIcon,
  CloseIcon,
  ChevronLeftIcon,
  InfoIcon
} from '@chakra-ui/icons';
import { FaCamera } from 'react-icons/fa';
import { removeHandwritingWithAI, batchRemoveHandwriting } from '../utils/imageProcessing';

const OCR_CONFIG = {
  API_KEY: 'd81e40d4aa964c16a6a0c94bbbe196d3.u9RMeNOjKxUCquon',
  API_URL: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
  MODEL: 'glm-4v-flash',
  MAX_IMAGES: 8,
  TIMEOUT: 30000
};

const compressImage = (base64Str) => {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.src = base64Str;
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
  });
};

const CameraCapture = ({ onConfirm, onCancel, onBack }) => {
  const [stream, setStream] = useState(null);
  const [images, setImages] = useState([]);
  const [step, setStep] = useState('camera');
  const [recognizedText, setRecognizedText] = useState('');
  const [isRecognizing, setIsRecognizing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [flash, setFlash] = useState(false);
  const [error, setError] = useState(null);
  const [enableHandwritingRemoval, setEnableHandwritingRemoval] = useState(false);
  const [isProcessingHandwriting, setIsProcessingHandwriting] = useState(false);
  const [handwritingProgress, setHandwritingProgress] = useState(0);
  const [processedImages, setProcessedImages] = useState([]);

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const toast = useToast();
  
  const bgColor = useColorModeValue('gray.900', 'black');

  const startCamera = async () => {
    try {
      const constraints = {
        video: { 
          facingMode: 'environment',
          width: { ideal: 1920 },
          height: { ideal: 1080 }
        },
        audio: false
      };
      
      const mediaStream = await navigator.mediaDevices.getUserMedia(constraints);
      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
      setError(null);
    } catch (err) {
      console.error('[CameraCapture] 摄像头启动失败:', err);
      setError('无法访问摄像头，请检查权限设置');
      toast({
        title: '无法启动摄像头',
        description: err.message,
        status: 'error',
        duration: 4000
      });
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
  };

  useEffect(() => {
    if (step === 'camera') {
      startCamera();
    } else {
      stopCamera();
    }
    return () => stopCamera();
  }, [step]);

  const handleCapture = async () => {
    if (!videoRef.current || !canvasRef.current) return;
    
    if (images.length >= OCR_CONFIG.MAX_IMAGES) {
      toast({
        title: '数量限制',
        description: `最多拍摄 ${OCR_CONFIG.MAX_IMAGES} 张照片`,
        status: 'warning'
      });
      return;
    }

    setFlash(true);
    setTimeout(() => setFlash(false), 150);

    const video = videoRef.current;
    const canvas = canvasRef.current;
    
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    
    const rawBase64 = canvas.toDataURL('image/jpeg', 0.8);
    const compressed = await compressImage(rawBase64);
    
    setImages(prev => [...prev, compressed]);
  };

  const handleProcessHandwriting = async () => {
    if (images.length === 0) return;

    setIsProcessingHandwriting(true);
    setHandwritingProgress(0);

    try {
      toast({
        title: '开始去手写处理',
        description: `正在处理 ${images.length} 张图片...`,
        status: 'info',
        duration: 2000,
      });

      const processedResults = await batchRemoveHandwriting(
        images,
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
      console.error('[CameraCapture] 去手写处理失败:', error);
      toast({
        title: '去手写处理失败',
        description: '部分图片处理失败，将使用原图进行识别',
        status: 'warning',
        duration: 4000,
      });
      setProcessedImages([...images]);
    } finally {
      setIsProcessingHandwriting(false);
    }
  };

  const handleRecognize = async () => {
    if (images.length === 0) return;

    if (enableHandwritingRemoval && processedImages.length === 0) {
      await handleProcessHandwriting();
    }

    setIsRecognizing(true);
    setProgress(0);
    setRecognizedText('');
    
    const results = [];
    let successCount = 0;

    const imagesToRecognize = processedImages.length > 0 ? processedImages : images;

    try {
      for (let i = 0; i < imagesToRecognize.length; i++) {
        const imageBase64 = imagesToRecognize[i];
        
        try {
          console.log(`[CameraCapture] 开始识别第 ${i + 1}/${imagesToRecognize.length} 张图片`);
          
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
          
          console.log('[CameraCapture] 请求配置:', {
            model: requestBody.model,
            apiUrl: OCR_CONFIG.API_URL,
            messageFormat: 'multimodal (text + image_url)',
            imageSize: `${imageBase64.length} chars`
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
            const errorData = await response.json().catch(() => ({}));
            console.error(`[CameraCapture] API请求失败:`, response.status, errorData);
            throw new Error(`API请求失败: ${response.status} ${errorData.error?.message || ''}`);
          }

          const data = await response.json();
          console.log(`[CameraCapture] 第 ${i + 1} 张图片API响应:`, data);
          
          const text = data.choices?.[0]?.message?.content || '';

          if (text && text.trim()) {
            results.push(text.trim());
            successCount++;
            console.log(`[CameraCapture] 第 ${i + 1} 张图片识别成功，文字长度: ${text.length}`);
          } else {
            console.warn(`[CameraCapture] 第 ${i + 1} 张图片返回内容为空`);
            results.push(`[图片 ${i + 1} 未识别到文字]`);
          }
        } catch (err) {
          console.error(`[CameraCapture] 第 ${i + 1} 张图片识别失败:`, err);
          results.push(`[图片 ${i + 1} 识别失败: ${err.message}]`);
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
          description: '所有图片均未能识别，请检查图片清晰度或网络连接',
          status: 'error',
          duration: 5000,
          isClosable: true,
        });
      }

    } catch (error) {
      console.error('[CameraCapture] 识别流程异常:', error);
      toast({
        title: '系统错误',
        description: error.message || '识别服务异常，请稍后重试',
        status: 'error',
        duration: 5000,
        isClosable: true,
      });
    } finally {
      setIsRecognizing(false);
    }
  };

  const handleRetake = () => {
    setImages([]);
    setRecognizedText('');
    setProcessedImages([]);
    setEnableHandwritingRemoval(false);
    setStep('camera');
  };

  const handleConfirmResult = () => {
    if (onConfirm) onConfirm(recognizedText);
  };

  if (step === 'camera') {
    return (
      <Box position="relative" w="100%" h="100%" bg="black" overflow="hidden">
        <HStack 
          position="absolute" top={0} left={0} right={0} 
          p={4} zIndex={10} justify="space-between"
          bgGradient="linear(to-b, blackAlpha.700, transparent)"
        >
          <IconButton
            icon={<ChevronLeftIcon boxSize={6} />}
            variant="ghost"
            color="white"
            onClick={onBack}
            aria-label="返回"
          />
          <Badge colorScheme="pink" variant="solid" borderRadius="full" px={3}>
            {images.length} / {OCR_CONFIG.MAX_IMAGES}
          </Badge>
          <IconButton
            icon={<CloseIcon />}
            variant="ghost"
            color="white"
            onClick={onCancel}
            aria-label="关闭"
          />
        </HStack>

        <Box w="100%" h="100%" display="flex" alignItems="center" justifyContent="center">
          {error ? (
            <VStack color="white" spacing={4}>
              <Text>{error}</Text>
              <Button onClick={startCamera} size="sm" colorScheme="pink">重试</Button>
            </VStack>
          ) : (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          )}
        </Box>

        <canvas ref={canvasRef} style={{ display: 'none' }} />

        <Fade in={flash} unmountOnExit>
          <Box position="absolute" top={0} left={0} right={0} bottom={0} bg="white" zIndex={20} />
        </Fade>

        <Box 
          position="absolute" bottom={0} left={0} right={0} 
          p={8} zIndex={10}
          bgGradient="linear(to-t, blackAlpha.900, transparent)"
        >
          <HStack justify="space-between" align="center">
            <Box w="60px" h="60px" display="flex" alignItems="center" justifyContent="center">
              {images.length > 0 && (
                <Box 
                  position="relative" 
                  onClick={() => setStep('preview')}
                  cursor="pointer"
                  border="2px solid white"
                  borderRadius="md"
                  overflow="hidden"
                  w="48px" h="48px"
                >
                  <Image src={images[images.length - 1]} w="100%" h="100%" objectFit="cover" />
                  <Badge 
                    position="absolute" top={-1} right={-1} 
                    bg="pink.500" color="white" 
                    fontSize="xs" borderRadius="full" boxSize="16px"
                    display="flex" alignItems="center" justifyContent="center"
                  >
                    {images.length}
                  </Badge>
                </Box>
              )}
            </Box>

            <IconButton
              icon={<Box w="64px" h="64px" borderRadius="full" border="4px solid white" bg="whiteAlpha.300" />}
              variant="unstyled"
              aria-label="拍照"
              onClick={handleCapture}
              _active={{ transform: 'scale(0.95)' }}
              isDisabled={images.length >= OCR_CONFIG.MAX_IMAGES}
            />

            <Box w="60px" h="60px" display="flex" alignItems="center" justifyContent="center">
              {images.length > 0 && (
                <IconButton
                  icon={<CheckIcon boxSize={6} />}
                  colorScheme="pink"
                  borderRadius="full"
                  size="lg"
                  onClick={() => setStep('preview')}
                  aria-label="完成拍摄"
                />
              )}
            </Box>
          </HStack>
        </Box>
      </Box>
    );
  }

  if (step === 'preview') {
    return (
      <Box h="100%" display="flex" flexDirection="column" bg="white">
        <HStack p={4} borderBottom="1px" borderColor="gray.200" justify="space-between">
          <IconButton
            icon={<ArrowBackIcon />}
            variant="ghost"
            onClick={() => setStep('camera')}
            aria-label="继续拍摄"
          />
          <Text fontWeight="bold">已拍 {images.length} 张</Text>
          <Button
            size="sm"
            colorScheme="pink"
            onClick={handleRecognize}
            leftIcon={<CheckIcon />}
            isDisabled={isRecognizing || isProcessingHandwriting}
          >
            开始识别
          </Button>
        </HStack>

        <Box flex="1" overflowY="auto" p={4} bg="gray.50">
          <VStack spacing={4} align="stretch" mb={4}>
            <Alert status="info" borderRadius="md" fontSize="sm">
              <AlertIcon />
              <Box flex="1">
                <Text fontWeight="bold" mb={1}>AI去手写功能</Text>
                <Text fontSize="xs">
                  开启后将自动移除图片中的手写笔记、涂改等痕迹，保留印刷体文字，提升识别准确率
                </Text>
              </Box>
            </Alert>
            
            <HStack 
              p={4} 
              bg="blue.50" 
              borderRadius="md" 
              justify="space-between"
              border="2px solid"
              borderColor={enableHandwritingRemoval ? "blue.400" : "transparent"}
            >
              <VStack align="start" spacing={1}>
                <Text fontWeight="bold" color="blue.700">启用去手写处理</Text>
                <Text fontSize="xs" color="blue.600">处理后再进行文字识别</Text>
              </VStack>
              <Tooltip label={enableHandwritingRemoval ? "已开启" : "点击开启"} hasArrow>
                <Checkbox
                  size="lg"
                  colorScheme="blue"
                  isChecked={enableHandwritingRemoval}
                  onChange={(e) => setEnableHandwritingRemoval(e.target.checked)}
                >
                  <Text fontSize="sm" fontWeight="medium">开启</Text>
                </Checkbox>
              </Tooltip>
            </HStack>
          </VStack>

          <SimpleGrid columns={2} spacing={4}>
            {images.map((img, idx) => (
              <Box key={idx} position="relative" borderRadius="lg" overflow="hidden" shadow="md">
                <Image src={img} w="100%" h="160px" objectFit="cover" />
                <IconButton
                  icon={<DeleteIcon />}
                  size="sm"
                  colorScheme="red"
                  position="absolute"
                  top={1}
                  right={1}
                  onClick={() => {
                    const newImages = images.filter((_, i) => i !== idx);
                    setImages(newImages);
                    if (newImages.length === 0) setStep('camera');
                  }}
                  aria-label="删除"
                />
                <Badge position="absolute" bottom={1} left={1} bg="blackAlpha.600" color="white">
                  {idx + 1}
                </Badge>
              </Box>
            ))}
            {images.length < OCR_CONFIG.MAX_IMAGES && (
              <Center 
                h="160px" 
                bg="white" 
                borderRadius="lg" 
                border="2px dashed" 
                borderColor="gray.300"
                cursor="pointer"
                onClick={() => setStep('camera')}
                _hover={{ borderColor: 'pink.400', bg: 'pink.50' }}
              >
                <VStack>
                  <Icon as={FaCamera} color="gray.400" boxSize={6} />
                  <Text fontSize="sm" color="gray.500">继续拍摄</Text>
                </VStack>
              </Center>
            )}
          </SimpleGrid>
        </Box>
        
        {(isRecognizing || isProcessingHandwriting) && (
          <Box 
            position="absolute" top={0} left={0} right={0} bottom={0}
            bg="rgba(0,0,0,0.85)" zIndex={20}
            display="flex" flexDirection="column" alignItems="center" justifyContent="center"
            p={8}
          >
            <Spinner color="pink.400" size="xl" thickness="4px" mb={6} />
            <Text color="white" fontSize="lg" fontWeight="bold" mb={2}>
              {isProcessingHandwriting ? '正在去手写处理...' : '正在智能识别中...'}
            </Text>
            <Progress 
              value={isProcessingHandwriting ? handwritingProgress : progress} 
              w="100%" 
              colorScheme="pink" 
              borderRadius="full" 
              size="sm" 
            />
            <Text color="gray.400" fontSize="sm" mt={4}>
              {isProcessingHandwriting 
                ? `正在处理第 ${Math.ceil((handwritingProgress / 100) * images.length)} / ${images.length} 张图片`
                : `正在识别第 ${Math.ceil((progress / 100) * images.length)} / ${images.length} 张图片`
              }
            </Text>
          </Box>
        )}
      </Box>
    );
  }

  if (step === 'result') {
    return (
      <Box h="100%" display="flex" flexDirection="column" bg="white">
        <HStack p={4} borderBottom="1px" borderColor="gray.200" justify="space-between">
          <Button leftIcon={<RepeatIcon />} variant="ghost" onClick={handleRetake}>
            重新拍摄
          </Button>
          <Text fontWeight="bold">识别结果</Text>
          <Button colorScheme="blue" onClick={handleConfirmResult}>
            确认导入
          </Button>
        </HStack>
        <Box flex="1" p={4}>
          <Textarea
            value={recognizedText}
            onChange={(e) => setRecognizedText(e.target.value)}
            h="100%"
            resize="none"
            p={4}
            bg="gray.50"
            border="1px solid"
            borderColor="gray.200"
            _focus={{ borderColor: 'pink.400', boxShadow: 'none' }}
          />
        </Box>
      </Box>
    );
  }

  return null;
};

export default CameraCapture;
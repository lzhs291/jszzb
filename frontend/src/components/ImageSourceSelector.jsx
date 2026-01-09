import React, { useState } from 'react';
import {
  Box,
  VStack,
  HStack,
  Heading,
  Text,
  useColorModeValue,
  SimpleGrid,
  Icon,
  IconButton,
  Center,
  Badge
} from '@chakra-ui/react';
import { CloseIcon } from '@chakra-ui/icons';
import { FaCamera, FaImages } from 'react-icons/fa';
import CameraCapture from './CameraCapture';
import AlbumImport from './AlbumImport';

const ImageSourceSelector = ({ onTextExtracted, onCancel }) => {
  const [mode, setMode] = useState('select'); // 'select' | 'camera' | 'album'

  const bgColor = useColorModeValue('gray.50', 'gray.900');
  const cardBg = useColorModeValue('white', 'gray.800');
  const hoverBg = useColorModeValue('pink.50', 'gray.700');
  const borderColor = useColorModeValue('gray.200', 'gray.700');

  // 处理识别成功
  const handleSuccess = (text) => {
    if (onTextExtracted) {
      onTextExtracted(text);
    }
  };

  // 处理返回选择界面
  const handleBack = () => {
    setMode('select');
  };

  // 渲染拍照组件
  if (mode === 'camera') {
    return (
      <CameraCapture
        onConfirm={handleSuccess}
        onCancel={onCancel}
        onBack={handleBack}
      />
    );
  }

  // 渲染相册导入组件
  if (mode === 'album') {
    return (
      <AlbumImport
        onTextExtracted={handleSuccess}
        onBack={handleBack}
      />
    );
  }

  // 渲染选择界面
  return (
    <Box h="100%" display="flex" flexDirection="column" bg={bgColor} borderRadius="lg" overflow="hidden">
      {/* 顶部标题栏 */}
      <HStack p={4} borderBottom="1px" borderColor={borderColor} justify="space-between" bg="white">
        <Heading size="md" fontSize="lg" color="pink.500">
          选择识别方式
        </Heading>
        {onCancel && (
          <IconButton
            icon={<CloseIcon />}
            size="sm"
            variant="ghost"
            onClick={onCancel}
            aria-label="关闭"
          />
        )}
      </HStack>

      {/* 主内容区 */}
      <Center flex="1" p={6}>
        <VStack spacing={8} w="100%" maxW="500px">
          <VStack spacing={2}>
            <Text fontSize="lg" color="gray.600" textAlign="center" fontWeight="medium">
              AI 智能文字识别
            </Text>
            <Text fontSize="sm" color="gray.500" textAlign="center">
              请选择图片来源，支持批量识别多张图片
            </Text>
          </VStack>

          <SimpleGrid columns={{ base: 1, md: 2 }} spacing={6} w="100%">
            {/* 拍照选项 */}
            <Box
              as="button"
              onClick={() => setMode('camera')}
              p={8}
              bg={cardBg}
              borderRadius="xl"
              border="2px solid"
              borderColor="transparent"
              shadow="md"
              transition="all 0.2s"
              _hover={{
                borderColor: 'pink.400',
                transform: 'translateY(-2px)',
                shadow: 'lg',
                bg: hoverBg
              }}
              _active={{
                transform: 'translateY(0)',
              }}
              display="flex"
              flexDirection="column"
              alignItems="center"
              justifyContent="center"
              gap={4}
              position="relative"
            >
              <Center w="64px" h="64px" bg="pink.100" borderRadius="full">
                <Icon as={FaCamera} w={8} h={8} color="pink.500" />
              </Center>
              <VStack spacing={1}>
                <Text fontWeight="bold" fontSize="lg">拍照识别</Text>
                <Text fontSize="sm" color="gray.500">摄像头拍摄 (最多8张)</Text>
              </VStack>
            </Box>

            {/* 相册选项 */}
            <Box
              as="button"
              onClick={() => setMode('album')}
              p={8}
              bg={cardBg}
              borderRadius="xl"
              border="2px solid"
              borderColor="transparent"
              shadow="md"
              transition="all 0.2s"
              _hover={{
                borderColor: 'blue.400',
                transform: 'translateY(-2px)',
                shadow: 'lg',
                bg: useColorModeValue('blue.50', 'gray.700')
              }}
              _active={{
                transform: 'translateY(0)',
              }}
              display="flex"
              flexDirection="column"
              alignItems="center"
              justifyContent="center"
              gap={4}
            >
              <Center w="64px" h="64px" bg="blue.100" borderRadius="full">
                <Icon as={FaImages} w={8} h={8} color="blue.500" />
              </Center>
              <VStack spacing={1}>
                <Text fontWeight="bold" fontSize="lg">相册导入</Text>
                <Text fontSize="sm" color="gray.500">批量选择图片 (最多8张)</Text>
              </VStack>
            </Box>
          </SimpleGrid>
        </VStack>
      </Center>
      
      {/* 底部提示 */}
      <Box p={4} bg="gray.50" borderTop="1px" borderColor={borderColor}>
         <HStack justify="center" spacing={4} color="gray.500" fontSize="xs">
            <Text>• 支持 JPG/PNG</Text>
            <Text>• AI 自动纠错</Text>
            <Text>• 保持段落结构</Text>
         </HStack>
      </Box>
    </Box>
  );
};

export default ImageSourceSelector;
// jiangsu-exam-memory-system-051131/frontend/src/components/PaymentSection.jsx

import React from 'react';
import {
  Box,
  Container,
  Heading,
  Text,
  VStack,
  HStack,
  Card,
  CardHeader,
  CardBody,
  useColorModeValue,
  Icon,
  Button,
  useClipboard,
  useToast
} from '@chakra-ui/react';
import { StarIcon, InfoIcon, CopyIcon } from '@chakra-ui/icons';
import { FaWeixin } from 'react-icons/fa';

/**
 * 付费方式展示组件 - 极简版
 * 功能：仅展示激活码价格和管理员联系方式
 * 江苏专转本名词解释智能背诵系统 By HAISNAP
 */
const PaymentSection = () => {
  const { onCopy } = useClipboard('lzhs0421');
  const toast = useToast();
  const bgColor = useColorModeValue('white', 'gray.800');
  const cardBg = useColorModeValue('white', 'gray.800');

  const handleCopy = () => {
    onCopy();
    toast({
      title: '微信号已复制',
      status: 'success',
      duration: 2000,
    });
  };

  return (
    <Box bg={useColorModeValue('gray.50', 'gray.900')} py={8}>
      <Container maxW="container.md">
        <Card bg={cardBg} shadow="xl" borderRadius="xl" overflow="hidden">
          <CardHeader bg="pink.500" py={6}>
            <VStack spacing={2}>
              <Heading size="lg" color="white">
                <Icon as={StarIcon} mr={2} />
                获取终身激活码
              </Heading>
              <Text color="whiteAlpha.900" fontSize="md">
                一次性付费 · 终身使用 · 无需续费
              </Text>
            </VStack>
          </CardHeader>
          <CardBody p={8}>
            <VStack spacing={8} align="center">
              <Box textAlign="center">
                <Text fontSize="lg" color="gray.600" mb={2}>
                  激活码价格
                </Text>
                <Text fontSize="5xl" fontWeight="bold" color="pink.500" lineHeight="1">
                  ¥10
                </Text>
                <Text fontSize="sm" color="gray.400" mt={2}>
                  仅需一杯奶茶钱，解锁全部背诵功能
                </Text>
              </Box>

              <Box w="100%" h="1px" bg="gray.100" />

              <VStack spacing={4} w="100%">
                <HStack spacing={2}>
                  <Icon as={InfoIcon} color="blue.500" />
                  <Text fontWeight="bold" fontSize="lg" color="gray.700">
                    购买方式
                  </Text>
                </HStack>
                
                <Box 
                  p={6} 
                  bg="gray.50" 
                  borderRadius="lg" 
                  w="100%" 
                  textAlign="center"
                  border="1px dashed"
                  borderColor="gray.300"
                >
                  <Text fontSize="md" color="gray.700" mb={4}>
                    请添加管理员微信购买激活码
                  </Text>
                  <HStack justify="center" spacing={4} mb={4}>
                    <Icon as={FaWeixin} color="green.500" boxSize={8} />
                    <Text fontSize="2xl" fontWeight="bold" color="gray.800">
                      lzhs0421
                    </Text>
                  </HStack>
                  <Button 
                    leftIcon={<CopyIcon />} 
                    colorScheme="green" 
                    size="sm"
                    onClick={handleCopy}
                  >
                    复制微信号
                  </Button>
                </Box>
              </VStack>

              <Text fontSize="xs" color="gray.400" textAlign="center">
                添加时请备注“转本背诵”，转账后管理员会发送激活码。<br/>
                人工发码，通常在 10 分钟内响应。
              </Text>
            </VStack>
          </CardBody>
        </Card>
      </Container>
    </Box>
  );
};

export default PaymentSection;
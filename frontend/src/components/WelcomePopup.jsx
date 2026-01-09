import React, { useState, useEffect } from 'react';
import {
  Modal,
  ModalOverlay,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  ModalCloseButton,
  Button,
  VStack,
  Text,
  Box,
  Divider,
  List,
  ListItem,
  ListIcon,
  Kbd,
  HStack,
  useColorModeValue,
  Icon
} from '@chakra-ui/react';
import { InfoIcon, ArrowLeftIcon, ArrowRightIcon } from '@chakra-ui/icons';

const WelcomePopup = () => {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const hasSeenWelcome = localStorage.getItem('jiangsu_exam_has_seen_welcome');
    if (!hasSeenWelcome) {
      setIsOpen(true);
    }
  }, []);

  const handleClose = () => {
    localStorage.setItem('jiangsu_exam_has_seen_welcome', 'true');
    setIsOpen(false);
  };

  const bgGradient = useColorModeValue('linear(to-br, pink.50, purple.50)', 'linear(to-br, gray.800, gray.900)');
  const iconColor = useColorModeValue('pink.500', 'pink.300');

  return (
    <Modal isOpen={isOpen} onClose={handleClose} isCentered size="lg">
      <ModalOverlay backdropFilter="blur(4px)" />
      <ModalContent mx={4}>
        <ModalHeader 
          bgGradient={bgGradient} 
          borderTopRadius="md" 
          py={6}
          textAlign="center"
        >
          <VStack spacing={2}>
            <Icon as={InfoIcon} boxSize={8} color={iconColor} />
            <Text fontSize="2xl" fontWeight="bold" color={iconColor}>
              🎉 欢迎使用江苏专转本名词解释系统
            </Text>
          </VStack>
        </ModalHeader>
        <ModalCloseButton />
        
        <ModalBody py={6}>
          <VStack spacing={6} align="stretch">
            <Box>
              <Text fontSize="lg" fontWeight="bold" mb={3} color="gray.700">
                ⌨️ 快捷键说明
              </Text>
              <List spacing={3}>
                <ListItem>
                  <HStack>
                    <ListIcon as={ArrowLeftIcon} color="blue.500" />
                    <Text>提交答案：</Text>
                    <Kbd>←</Kbd>
                    <Text fontSize="sm" color="gray.600">（或 Ctrl+Enter）</Text>
                  </HStack>
                </ListItem>
                <ListItem>
                  <HStack>
                    <ListIcon as={ArrowRightIcon} color="green.500" />
                    <Text>跳过题目：</Text>
                    <Kbd>→</Kbd>
                  </HStack>
                </ListItem>
                <ListItem>
                  <HStack spacing={2}>
                    <Text>📖</Text>
                    <Text>上一题：</Text>
                    <Kbd>↑</Kbd>
                  </HStack>
                </ListItem>
                <ListItem>
                  <HStack spacing={2}>
                    <Text>📖</Text>
                    <Text>下一题：</Text>
                    <Kbd>↓</Kbd>
                  </HStack>
                </ListItem>
                <ListItem>
                  <HStack spacing={2}>
                    <Text>⏭️</Text>
                    <Text>下一题（结果页）：</Text>
                    <Kbd>Enter</Kbd>
                  </HStack>
                </ListItem>
                <ListItem>
                  <HStack spacing={2}>
                    <Text>⏸️</Text>
                    <Text>稍后重测：</Text>
                    <Kbd>Space</Kbd>
                    <Text fontSize="sm" color="gray.600">（仅结果页可用）</Text>
                  </HStack>
                </ListItem>
              </List>
            </Box>

            <Divider borderColor="gray.300" />

            <Box 
              p={4} 
              bg="blue.50" 
              borderRadius="md" 
              borderLeft="4px solid" 
              borderColor="blue.400"
            >
              <VStack align="start" spacing={2}>
                <HStack>
                  <Text fontSize="lg" fontWeight="bold" color="blue.700">
                    📱 站长微信
                  </Text>
                </HStack>
                <Text fontSize="md" color="gray.700">
                  <Text as="span" fontWeight="bold" color="blue.600">
                    guadong0421
                  </Text>
                </Text>
                <Text fontSize="sm" color="gray.600">
                  有问题可以反馈哈 😊
                </Text>
              </VStack>
            </Box>

            <Box 
              p={3} 
              bg="orange.50" 
              borderRadius="md" 
              fontSize="sm"
              textAlign="center"
            >
              <Text color="orange.700" fontWeight="medium">
                💡 提示：您可以随时通过「用户设置」查看本说明
              </Text>
            </Box>
          </VStack>
        </ModalBody>

        <ModalFooter borderTop="1px solid" borderColor="gray.200">
          <Button 
            colorScheme="pink" 
            size="lg" 
            onClick={handleClose}
            w="full"
          >
            我知道了，开始学习 🚀
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
};

export default WelcomePopup;
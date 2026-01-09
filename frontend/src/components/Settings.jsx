import React, { useState, useEffect } from 'react';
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
  Switch,
  Slider,
  SliderTrack,
  SliderFilledTrack,
  SliderThumb,
  SliderMark,
  Button,
  useToast,
  useColorModeValue,
  Divider,
  Badge,
  SimpleGrid,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  Alert,
  AlertIcon,
  AlertDescription,
  Flex,
  Icon
} from '@chakra-ui/react';
import { SettingsIcon, CheckCircleIcon, RepeatIcon, BellIcon } from '@chakra-ui/icons';
import {
  getSettings,
  saveSettings,
  updateSetting,
  getStorageInfo,
  clearAllData,
  exportAllData,
  importData
} from '../utils/storage';

const Settings = ({ onSettingsChange }) => {
  const [settings, setSettings] = useState({
    dailyGoal: 10,
    relearnEnabled: true,
    autoReview: true,
    soundEnabled: true,
    darkMode: false
  });
  const [storageInfo, setStorageInfo] = useState({});
  const [hasChanges, setHasChanges] = useState(false);

  const toast = useToast();
  const bgColor = useColorModeValue('gray.50', 'gray.900');
  const cardBg = useColorModeValue('white', 'gray.800');

  useEffect(() => {
    loadSettings();
    loadStorageInfo();
  }, []);

  const loadSettings = () => {
    const currentSettings = getSettings();
    setSettings(currentSettings);
  };

  const loadStorageInfo = () => {
    const info = getStorageInfo();
    setStorageInfo(info);
  };

  const handleSettingChange = (key, value) => {
    setSettings(prev => ({
      ...prev,
      [key]: value
    }));
    setHasChanges(true);
  };

  const handleSaveSettings = () => {
    const success = saveSettings(settings);
    
    if (success) {
      toast({
        title: '设置已保存',
        description: '你的偏好设置已成功更新',
        status: 'success',
        duration: 2000,
        isClosable: true
      });
      setHasChanges(false);
      
      if (onSettingsChange) {
        onSettingsChange();
      }
    } else {
      toast({
        title: '保存失败',
        status: 'error',
        duration: 2000
      });
    }
  };

  const handleResetSettings = () => {
    const defaultSettings = {
      dailyGoal: 10,
      relearnEnabled: true,
      autoReview: true,
      soundEnabled: true,
      darkMode: false
    };
    setSettings(defaultSettings);
    setHasChanges(true);
    
    toast({
      title: '设置已重置',
      description: '所有设置已恢复默认值',
      status: 'info',
      duration: 2000
    });
  };

  const handleExportData = () => {
    const data = exportAllData();
    const jsonStr = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `专转本名词库备份_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast({
      title: '数据导出成功',
      description: '备份文件已下载到本地',
      status: 'success',
      duration: 3000
    });
  };

  const handleImportData = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json';
    
    input.onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const data = JSON.parse(event.target.result);
          const success = importData(data);
          
          if (success) {
            toast({
              title: '数据导入成功',
              description: '备份数据已恢复',
              status: 'success',
              duration: 3000
            });
            loadSettings();
            loadStorageInfo();
            if (onSettingsChange) onSettingsChange();
          } else {
            throw new Error('导入失败');
          }
        } catch (error) {
          toast({
            title: '导入失败',
            description: '文件格式错误或数据损坏',
            status: 'error',
            duration: 3000
          });
        }
      };
      reader.readAsText(file);
    };
    
    input.click();
  };

  const handleClearAllData = () => {
    if (window.confirm('确定要清空所有数据吗？此操作不可恢复！建议先导出备份。')) {
      const success = clearAllData();
      
      if (success) {
        toast({
          title: '数据已清空',
          description: '所有学习记录和名词库已删除',
          status: 'warning',
          duration: 3000
        });
        loadSettings();
        loadStorageInfo();
        if (onSettingsChange) onSettingsChange();
      }
    }
  };

  const sliderMarks = [
    { value: 5, label: '5' },
    { value: 10, label: '10' },
    { value: 20, label: '20' },
    { value: 30, label: '30' },
    { value: 50, label: '50' }
  ];

  return (
    <Box minH="100vh" bg={bgColor} py={8}>
      <Container maxW="container.xl">
        <VStack spacing={8} align="stretch">
          <Flex justify="space-between" align="center">
            <HStack spacing={3}>
              <SettingsIcon boxSize={6} color="purple.500" />
              <Heading size="lg" color="purple.500">
                用户设置
              </Heading>
            </HStack>
            {hasChanges && (
              <Badge colorScheme="orange" fontSize="md" px={3} py={1} borderRadius="full">
                有未保存的更改
              </Badge>
            )}
          </Flex>

          <SimpleGrid columns={{ base: 1, md: 2, lg: 4 }} spacing={4}>
            <Stat p={4} bg={cardBg} borderRadius="md" shadow="sm" borderTop="3px solid" borderColor="blue.400">
              <StatLabel>名词总数</StatLabel>
              <StatNumber color="blue.500">{storageInfo.termCount || 0}</StatNumber>
              <StatHelpText>已导入名词库</StatHelpText>
            </Stat>
            <Stat p={4} bg={cardBg} borderRadius="md" shadow="sm" borderTop="3px solid" borderColor="green.400">
              <StatLabel>已学习</StatLabel>
              <StatNumber color="green.500">{storageInfo.studiedTermCount || 0}</StatNumber>
              <StatHelpText>练习过的词条</StatHelpText>
            </Stat>
            <Stat p={4} bg={cardBg} borderRadius="md" shadow="sm" borderTop="3px solid" borderColor="purple.400">
              <StatLabel>已掌握</StatLabel>
              <StatNumber color="purple.500">{storageInfo.masteredTermCount || 0}</StatNumber>
              <StatHelpText>完全掌握的词</StatHelpText>
            </Stat>
            <Stat p={4} bg={cardBg} borderRadius="md" shadow="sm" borderTop="3px solid" borderColor="orange.400">
              <StatLabel>需加强</StatLabel>
              <StatNumber color="orange.500">{storageInfo.weakTermCount || 0}</StatNumber>
              <StatHelpText>掌握度较低</StatHelpText>
            </Stat>
          </SimpleGrid>

          <Card bg={cardBg} shadow="lg">
            <CardHeader>
              <Heading size="md">
                <Icon as={RepeatIcon} mr={2} color="pink.500" />
                学习计划设置
              </Heading>
            </CardHeader>
            <CardBody>
              <VStack spacing={8} align="stretch">
                <Box>
                  <Flex justify="space-between" mb={4}>
                    <Text fontWeight="bold" fontSize="lg">每日背词目标</Text>
                    <Badge colorScheme="pink" fontSize="xl" px={4} py={1} borderRadius="full">
                      {settings.dailyGoal} 个
                    </Badge>
                  </Flex>
                  <Slider
                    value={settings.dailyGoal}
                    onChange={(val) => handleSettingChange('dailyGoal', val)}
                    min={5}
                    max={50}
                    step={5}
                    colorScheme="pink"
                  >
                    {sliderMarks.map(mark => (
                      <SliderMark
                        key={mark.value}
                        value={mark.value}
                        mt={4}
                        ml={-2}
                        fontSize="sm"
                        color="gray.500"
                      >
                        {mark.label}
                      </SliderMark>
                    ))}
                    <SliderTrack bg="pink.100">
                      <SliderFilledTrack bg="pink.400" />
                    </SliderTrack>
                    <SliderThumb boxSize={6} bg="pink.500">
                      <Box color="white" fontSize="xs" fontWeight="bold">
                        {settings.dailyGoal}
                      </Box>
                    </SliderThumb>
                  </Slider>
                  <Text fontSize="sm" color="gray.600" mt={8}>
                    系统将根据此目标为你推荐每日练习内容
                  </Text>
                </Box>

                <Divider />

                <Flex justify="space-between" align="center">
                  <VStack align="start" spacing={1}>
                    <Text fontWeight="bold" fontSize="lg">允许重新练习</Text>
                    <Text fontSize="sm" color="gray.600">
                      允许对已掌握的名词进行复习
                    </Text>
                  </VStack>
                  <Switch
                    size="lg"
                    colorScheme="pink"
                    isChecked={settings.relearnEnabled}
                    onChange={(e) => handleSettingChange('relearnEnabled', e.target.checked)}
                  />
                </Flex>

                <Divider />

                <Flex justify="space-between" align="center">
                  <VStack align="start" spacing={1}>
                    <HStack>
                      <BellIcon color="orange.500" />
                      <Text fontWeight="bold" fontSize="lg">自动复习提醒</Text>
                    </HStack>
                    <Text fontSize="sm" color="gray.600">
                      基于艾宾浩斯记忆曲线自动提醒复习
                    </Text>
                  </VStack>
                  <Switch
                    size="lg"
                    colorScheme="orange"
                    isChecked={settings.autoReview}
                    onChange={(e) => handleSettingChange('autoReview', e.target.checked)}
                  />
                </Flex>

                <Divider />

                <Flex justify="space-between" align="center">
                  <VStack align="start" spacing={1}>
                    <Text fontWeight="bold" fontSize="lg">音效开关</Text>
                    <Text fontSize="sm" color="gray.600">
                      答题正确或错误时播放提示音
                    </Text>
                  </VStack>
                  <Switch
                    size="lg"
                    colorScheme="blue"
                    isChecked={settings.soundEnabled}
                    onChange={(e) => handleSettingChange('soundEnabled', e.target.checked)}
                  />
                </Flex>
              </VStack>
            </CardBody>
          </Card>

          <Card bg={cardBg} shadow="lg">
            <CardHeader>
              <Heading size="md">数据管理</Heading>
            </CardHeader>
            <CardBody>
              <VStack spacing={4} align="stretch">
                <Alert status="info" borderRadius="md">
                  <AlertIcon />
                  <AlertDescription fontSize="sm">
                    所有数据当前存储在浏览器本地，建议定期导出备份以防数据丢失
                  </AlertDescription>
                </Alert>

                <SimpleGrid columns={{ base: 1, md: 2 }} spacing={4}>
                  <Button
                    colorScheme="blue"
                    size="lg"
                    leftIcon={<CheckCircleIcon />}
                    onClick={handleExportData}
                  >
                    导出备份数据
                  </Button>
                  <Button
                    colorScheme="green"
                    size="lg"
                    variant="outline"
                    onClick={handleImportData}
                  >
                    导入备份数据
                  </Button>
                </SimpleGrid>

                <Divider />

                <Button
                  colorScheme="red"
                  size="lg"
                  variant="outline"
                  onClick={handleClearAllData}
                >
                  清空所有数据
                </Button>
              </VStack>
            </CardBody>
          </Card>

          <HStack spacing={4} justify="flex-end">
            <Button
              variant="ghost"
              size="lg"
              onClick={handleResetSettings}
              isDisabled={!hasChanges}
            >
              恢复默认
            </Button>
            <Button
              colorScheme="pink"
              size="lg"
              onClick={handleSaveSettings}
              isDisabled={!hasChanges}
              leftIcon={<CheckCircleIcon />}
            >
              保存设置
            </Button>
          </HStack>
        </VStack>
      </Container>
    </Box>
  );
};

export default Settings;
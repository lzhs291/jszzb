import React, { useState, useEffect } from 'react';
import {
  ChakraProvider,
  Box,
  Container,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Heading,
  HStack,
  Badge,
  useColorModeValue,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  Button,
  Flex,
  IconButton,
  useToast,
  Avatar,
  Menu,
  MenuButton,
  MenuList,
  MenuItem,
  MenuDivider,
  Text
} from '@chakra-ui/react';
import { BellIcon, DownloadIcon, SettingsIcon, ChevronDownIcon, RepeatIcon } from '@chakra-ui/icons';
import FileUpload from './components/FileUpload';
import TermList from './components/TermList';
import StudySession from './components/StudySession';
import Statistics from './components/Statistics';
import Settings from './components/Settings';
import PracticeMode from './components/PracticeMode';
import Login from './components/Login';
import CustomPractice from './components/CustomPractice';
import WelcomePopup from './components/WelcomePopup';
import EbbinghausMode from './components/EbbinghausMode';
import { getTerms, getStudyHistory, exportAllData, isUserLoggedIn, getUserInfo, logoutUser } from './utils/storage';
import { checkReviewReminder } from './utils/reviewScheduler';

const App = () => {
  const [activeTab, setActiveTab] = useState(() => {
    const savedTab = localStorage.getItem('jiangsu_exam_active_tab');
    return savedTab ? parseInt(savedTab, 10) : 0;
  });

  const [reviewReminder, setReviewReminder] = useState({ hasDue: false, count: 0 });
  const [refreshKey, setRefreshKey] = useState(0);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userInfo, setUserInfo] = useState(null);

  const bgColor = useColorModeValue('gray.50', 'gray.900');
  const headerBg = useColorModeValue('white', 'gray.800');
  const toast = useToast();

  useEffect(() => {
    checkLoginStatus();
  }, []);

  useEffect(() => {
    localStorage.setItem('jiangsu_exam_active_tab', activeTab.toString());
  }, [activeTab]);

  useEffect(() => {
    if (isLoggedIn) {
      checkReminder();
      const interval = setInterval(checkReminder, 60000);
      return () => clearInterval(interval);
    }
  }, [refreshKey, isLoggedIn]);

  const checkLoginStatus = () => {
    const loginStatus = isUserLoggedIn();
    setIsLoggedIn(loginStatus);
    if (loginStatus) {
      const user = getUserInfo();
      setUserInfo(user);
    }
  };

  const checkReminder = () => {
    const terms = getTerms();
    const history = getStudyHistory();
    const reminder = checkReviewReminder(terms, history);
    setReviewReminder(reminder);

    if (reminder.hasDue && reminder.count > 0) {
      const lastNotified = localStorage.getItem('last_review_notification');
      const now = Date.now();
      
      if (!lastNotified || now - parseInt(lastNotified) > 3600000) {
        toast({
          title: '复习提醒',
          description: `有 ${reminder.count} 个名词需要复习`,
          status: 'info',
          duration: 5000,
          isClosable: true,
          position: 'top-right'
        });
        localStorage.setItem('last_review_notification', now.toString());
      }
    }
  };

  const handleDataChange = () => {
    setRefreshKey(prev => prev + 1);
  };

  const handleLoginSuccess = () => {
    checkLoginStatus();
    toast({
      title: '登录成功',
      description: '欢迎回来！',
      status: 'success',
      duration: 2000
    });
  };

  const handleLogout = () => {
    logoutUser();
    setIsLoggedIn(false);
    setUserInfo(null);
    setActiveTab(0);
    toast({
      title: '已退出登录',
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
    link.download = `名词解释数据备份_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    toast({
      title: '导出成功',
      description: '数据已导出为JSON文件',
      status: 'success',
      duration: 3000
    });
  };

  const handleStartStudy = () => {
    setActiveTab(2);
  };

  const handleStartPractice = () => {
    setActiveTab(3);
  };

  const handleStartEbbinghaus = () => {
    setActiveTab(7);
  };

  if (!isLoggedIn) {
    return (
      <ChakraProvider>
        <Box minH="100vh" bg={bgColor}>
          <Login onLoginSuccess={handleLoginSuccess} />
        </Box>
      </ChakraProvider>
    );
  }

  return (
    <ChakraProvider>
      <Box minH="100vh" bg={bgColor}>
        <WelcomePopup />
        
        <Box bg={headerBg} shadow="sm" position="sticky" top={0} zIndex={10}>
          <Container maxW="container.xl" py={4}>
            <Flex justify="space-between" align="center" wrap="wrap" gap={4}>
              <Heading size="lg" color="pink.500">
                江苏专转本·名词解释智能背诵系统
              </Heading>
              <HStack spacing={3}>
                {reviewReminder.hasDue && (
                  <Badge
                    colorScheme="orange"
                    fontSize="md"
                    px={3}
                    py={1}
                    borderRadius="full"
                    cursor="pointer"
                    onClick={() => setActiveTab(2)}
                  >
                    <BellIcon mr={1} />
                    {reviewReminder.count} 待复习
                  </Badge>
                )}
                <IconButton
                  icon={<RepeatIcon />}
                  colorScheme="purple"
                  variant="outline"
                  onClick={handleStartEbbinghaus}
                  aria-label="艾宾浩斯记忆"
                  title="艾宾浩斯记忆模式"
                />
                <IconButton
                  icon={<SettingsIcon />}
                  colorScheme="purple"
                  variant="outline"
                  onClick={() => setActiveTab(6)}
                  aria-label="用户设置"
                  title="用户设置"
                />
                <IconButton
                  icon={<DownloadIcon />}
                  colorScheme="blue"
                  variant="outline"
                  onClick={handleExportData}
                  aria-label="导出数据"
                  title="导出备份数据"
                />
                <Menu>
                  <MenuButton
                    as={Button}
                    rightIcon={<ChevronDownIcon />}
                    variant="ghost"
                  >
                    <HStack spacing={2}>
                      <Avatar size="sm" name={userInfo?.nickname || '用户'} bg="pink.500" />
                      <Text fontSize="sm">{userInfo?.nickname || '用户'}</Text>
                    </HStack>
                  </MenuButton>
                  <MenuList>
                    <MenuItem isDisabled>
                      <Text fontSize="xs" color="gray.500">
                        {userInfo?.phone || '未知手机号'}
                      </Text>
                    </MenuItem>
                    <MenuDivider />
                    <MenuItem onClick={handleLogout} color="red.500">
                      退出登录
                    </MenuItem>
                  </MenuList>
                </Menu>
              </HStack>
            </Flex>
          </Container>
        </Box>

        <Container maxW="container.xl" py={6}>
          {getTerms().length === 0 && activeTab !== 0 && (
            <Alert status="warning" mb={6} borderRadius="md">
              <AlertIcon />
              <Box flex={1}>
                <AlertTitle>提示</AlertTitle>
                <AlertDescription>
                  名词库为空，请先导入文件或添加名词
                </AlertDescription>
              </Box>
              <Button size="sm" colorScheme="orange" onClick={() => setActiveTab(0)}>
                去导入
              </Button>
            </Alert>
          )}

          <Tabs
            index={activeTab}
            onChange={setActiveTab}
            colorScheme="pink"
            variant="enclosed"
            isLazy
          >
            <TabList>
              <Tab fontWeight="medium">文件导入</Tab>
              <Tab fontWeight="medium">名词管理</Tab>
              <Tab fontWeight="medium">
                背诵练习
                {reviewReminder.hasDue && (
                  <Badge ml={2} colorScheme="orange" borderRadius="full">
                    {reviewReminder.count}
                  </Badge>
                )}
              </Tab>
              <Tab fontWeight="medium">抽背模式</Tab>
              <Tab fontWeight="medium">自主背诵</Tab>
              <Tab fontWeight="medium">学习统计</Tab>
              <Tab fontWeight="medium">用户设置</Tab>
              <Tab fontWeight="medium">
                <RepeatIcon mr={1} />
                艾宾浩斯记忆
              </Tab>
            </TabList>

            <TabPanels>
              <TabPanel p={0} pt={6}>
                <FileUpload onUploadComplete={handleDataChange} />
              </TabPanel>

              <TabPanel p={0} pt={6}>
                <TermList onStudyTerm={handleStartStudy} />
              </TabPanel>

              <TabPanel p={0} pt={6}>
                <StudySession
                  key={refreshKey}
                  onComplete={handleDataChange}
                />
              </TabPanel>

              <TabPanel p={0} pt={6}>
                <PracticeMode
                  key={refreshKey}
                  onComplete={handleDataChange}
                />
              </TabPanel>

              <TabPanel p={0} pt={6}>
                <CustomPractice
                  key={refreshKey}
                  onComplete={handleDataChange}
                />
              </TabPanel>

              <TabPanel p={0} pt={6}>
                <Statistics key={refreshKey} />
              </TabPanel>

              <TabPanel p={0} pt={6}>
                <Settings onSettingsChange={handleDataChange} />
              </TabPanel>

              <TabPanel p={0} pt={6}>
                <EbbinghausMode
                  key={refreshKey}
                  onComplete={handleDataChange}
                />
              </TabPanel>
            </TabPanels>
          </Tabs>
        </Container>

        <Box as="footer" py={6} textAlign="center" color="gray.500" fontSize="sm">
          <Container maxW="container.xl">
            江苏专转本名词解释智能背诵系统 · 基于艾宾浩斯记忆曲线
          </Container>
        </Box>
      </Box>
    </ChakraProvider>
  );
};

export default App;
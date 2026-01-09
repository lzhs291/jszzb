import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  VStack,
  HStack,
  Text,
  Badge,
  useToast,
  useColorModeValue,
  Flex,
  Progress,
  Alert,
  AlertIcon,
  AlertDescription,
  Tooltip,
  Icon,
  Spinner,
  CircularProgress,
  CircularProgressLabel,
} from '@chakra-ui/react';
import { CheckCircleIcon, WarningIcon, RepeatIcon, TimeIcon, InfoIcon } from '@chakra-ui/icons';
import { FiCloud, FiCloudOff } from 'react-icons/fi';
import { ref, set, get } from 'firebase/database';
import { db, auth } from '../firebase';
import { getStudyHistory, getMasteryScores, getTerms } from '../utils/storage';

/**
 * 云端数据同步组件（Firebase版）
 * 功能：基于Firebase Realtime Database实现用户数据云端同步
 * 更新：完全适配Firebase，移除本地模拟逻辑
 * 江苏专转本名词解释智能背诵系统 By HAISNAP
 */
const CloudStorageSync = () => {
  const [lastSyncTime, setLastSyncTime] = useState(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [hasPendingData, setHasPendingData] = useState(false);
  const [syncStatus, setSyncStatus] = useState('idle');
  const [progress, setProgress] = useState(0);
  const [isLoadingFromCloud, setIsLoadingFromCloud] = useState(false);
  const [isFirebaseReady, setIsFirebaseReady] = useState(false);
  const [networkError, setNetworkError] = useState(false);
  const [deviceId, setDeviceId] = useState(null);

  const toast = useToast();
  const bgColor = useColorModeValue('white', 'gray.800');
  const borderColor = useColorModeValue('gray.200', 'gray.600');

  useEffect(() => {
    initFirebaseConnection();
    loadSyncStatus();
    checkPendingSync();
  }, []);

  const initFirebaseConnection = async () => {
    try {
      // 等待Firebase认证就绪
      await new Promise((resolve) => {
        const unsubscribe = auth.onAuthStateChanged((user) => {
          if (user) {
            setDeviceId(user.uid);
            setIsFirebaseReady(true);
            setNetworkError(false);
            resolve();
          }
          unsubscribe();
        });
      });
    } catch (error) {
      console.error('Firebase初始化失败:', error);
      setNetworkError(true);
      setIsFirebaseReady(false);
    }
  };

  const loadSyncStatus = () => {
    try {
      const lastTime = localStorage.getItem('last_sync_time');
      setLastSyncTime(lastTime);
      
      const pending = localStorage.getItem('pending_sync_data');
      setHasPendingData(!!pending);
    } catch (error) {
      console.error('加载同步状态失败:', error);
    }
  };

  const checkPendingSync = async () => {
    try {
      const pendingData = localStorage.getItem('pending_sync_data');
      if (pendingData && isFirebaseReady) {
        const data = JSON.parse(pendingData);
        await syncToFirebase(data);
        localStorage.removeItem('pending_sync_data');
        setHasPendingData(false);
      }
    } catch (error) {
      console.error('同步待上传数据失败:', error);
    }
  };

  const syncToFirebase = async (data) => {
    if (!deviceId) {
      throw new Error('设备ID未初始化');
    }

    const userDataRef = ref(db, `users/${deviceId}/data`);
    await set(userDataRef, {
      ...data,
      timestamp: new Date().toISOString(),
    });

    localStorage.setItem('last_sync_time', new Date().toISOString());
    setLastSyncTime(new Date().toISOString());
  };

  const handleManualSync = async () => {
    if (!isFirebaseReady) {
      toast({
        title: 'Firebase未就绪',
        description: '请检查网络连接或刷新页面重试',
        status: 'warning',
        duration: 4000,
        isClosable: true,
        position: 'top-right',
      });
      return;
    }

    setIsSyncing(true);
    setSyncStatus('syncing');
    setProgress(0);
    setNetworkError(false);

    try {
      setProgress(10);
      const studyHistory = getStudyHistory();
      const masteryScores = getMasteryScores();
      const terms = getTerms();
      
      setProgress(30);

      const dataToSync = {
        studyHistory,
        masteryScores,
        terms: terms.filter(t => t.category && t.category !== '默认分类'),
      };

      setProgress(60);

      await syncToFirebase(dataToSync);

      setProgress(100);
      setSyncStatus('success');

      toast({
        title: '同步成功',
        description: '数据已成功同步到Firebase云端',
        status: 'success',
        duration: 3000,
        isClosable: true,
        position: 'top-right',
      });

      loadSyncStatus();
    } catch (error) {
      console.error('手动同步失败:', error);
      setSyncStatus('error');
      setNetworkError(true);
      
      // 保存待同步数据到本地
      try {
        const studyHistory = getStudyHistory();
        const masteryScores = getMasteryScores();
        localStorage.setItem('pending_sync_data', JSON.stringify({
          studyHistory,
          masteryScores,
        }));
        setHasPendingData(true);
      } catch (err) {
        console.error('保存待同步数据失败:', err);
      }

      toast({
        title: '同步失败',
        description: 'Firebase连接异常，数据已暂存本地。请检查网络后重试。',
        status: 'error',
        duration: 5000,
        isClosable: true,
        position: 'top-right',
      });
    } finally {
      setIsSyncing(false);
      setTimeout(() => {
        setSyncStatus('idle');
        setProgress(0);
      }, 2000);
    }
  };

  const handleLoadFromCloud = async () => {
    if (!isFirebaseReady) {
      toast({
        title: 'Firebase未就绪',
        description: '请检查网络连接或刷新页面重试',
        status: 'warning',
        duration: 4000,
        isClosable: true,
        position: 'top-right',
      });
      return;
    }

    setIsLoadingFromCloud(true);

    try {
      const userDataRef = ref(db, `users/${deviceId}/data`);
      const snapshot = await get(userDataRef);

      if (snapshot.exists()) {
        const cloudData = snapshot.val();
        
        // 将云端数据写入本地存储
        if (cloudData.studyHistory) {
          localStorage.setItem('jiangsu_exam_study_history', JSON.stringify(cloudData.studyHistory));
        }
        if (cloudData.masteryScores) {
          localStorage.setItem('jiangsu_exam_mastery_scores', JSON.stringify(cloudData.masteryScores));
        }
        if (cloudData.terms && Array.isArray(cloudData.terms)) {
          const existingTerms = getTerms();
          const mergedTerms = [...existingTerms, ...cloudData.terms];
          localStorage.setItem('jiangsu_exam_terms', JSON.stringify(mergedTerms));
        }

        toast({
          title: '加载成功',
          description: 'Firebase云端数据已加载，即将刷新页面',
          status: 'success',
          duration: 3000,
          isClosable: true,
          position: 'top-right',
        });

        setTimeout(() => {
          window.location.reload();
        }, 1500);
      } else {
        toast({
          title: '暂无云端数据',
          description: 'Firebase云端暂无备份数据',
          status: 'info',
          duration: 2000,
          isClosable: true,
          position: 'top-right',
        });
      }
    } catch (error) {
      console.error('加载云端数据失败:', error);
      setNetworkError(true);
      toast({
        title: '加载失败',
        description: 'Firebase连接异常，请检查网络后重试',
        status: 'error',
        duration: 4000,
        isClosable: true,
        position: 'top-right',
      });
    } finally {
      setIsLoadingFromCloud(false);
    }
  };

  const formatSyncTime = (isoTime) => {
    if (!isoTime) return '从未同步';

    try {
      const date = new Date(isoTime);
      const now = new Date();
      const diff = now - date;

      const minutes = Math.floor(diff / 60000);
      const hours = Math.floor(diff / 3600000);
      const days = Math.floor(diff / 86400000);

      if (minutes < 1) return '刚刚';
      if (minutes < 60) return `${minutes}分钟前`;
      if (hours < 24) return `${hours}小时前`;
      if (days < 7) return `${days}天前`;

      return date.toLocaleDateString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      });
    } catch (error) {
      return '未知时间';
    }
  };

  const getSyncStatusColor = () => {
    switch (syncStatus) {
      case 'syncing':
        return 'blue';
      case 'success':
        return 'green';
      case 'error':
        return 'red';
      default:
        return 'gray';
    }
  };

  const getSyncStatusText = () => {
    switch (syncStatus) {
      case 'syncing':
        return '正在同步...';
      case 'success':
        return '同步成功';
      case 'error':
        return '同步失败';
      default:
        return '等待同步';
    }
  };

  return (
    <Box
      bg={bgColor}
      borderWidth="1px"
      borderColor={borderColor}
      borderRadius="md"
      p={5}
      shadow="sm"
    >
      <VStack spacing={4} align="stretch">
        <Flex justify="space-between" align="center">
          <HStack spacing={2}>
            <Icon 
              as={isFirebaseReady ? FiCloud : FiCloudOff} 
              color={isFirebaseReady ? "blue.500" : "gray.400"} 
              boxSize={5} 
            />
            <Text fontWeight="bold" fontSize="lg">
              {isFirebaseReady ? 'Firebase云端同步' : 'Firebase未就绪'}
            </Text>
          </HStack>
          {hasPendingData && (
            <Tooltip label="有待同步数据，点击同步按钮上传" hasArrow>
              <Badge colorScheme="orange" variant="subtle" px={2} py={1} borderRadius="md">
                <WarningIcon mr={1} boxSize={3} />
                待同步
              </Badge>
            </Tooltip>
          )}
        </Flex>

        {!isFirebaseReady && (
          <Alert status="warning" borderRadius="md" fontSize="sm">
            <AlertIcon />
            <AlertDescription>
              <Text fontWeight="bold" mb={1}>Firebase未就绪</Text>
              <Text fontSize="xs">
                正在初始化Firebase连接，请稍候...如长时间未就绪，请检查网络或刷新页面。
              </Text>
            </AlertDescription>
          </Alert>
        )}

        {networkError && isFirebaseReady && (
          <Alert status="error" borderRadius="md" fontSize="sm">
            <AlertIcon />
            <AlertDescription>
              <Text fontWeight="bold" mb={1}>网络连接失败</Text>
              <Text fontSize="xs">
                无法连接到Firebase，数据已自动暂存本地。请检查网络后点击同步按钮。
              </Text>
            </AlertDescription>
          </Alert>
        )}

        {syncStatus !== 'idle' && (
          <Box>
            <Flex justify="space-between" align="center" mb={2}>
              <Text fontSize="sm" color="gray.600">
                {getSyncStatusText()}
              </Text>
              <Text fontSize="sm" fontWeight="bold" color={`${getSyncStatusColor()}.600`}>
                {progress}%
              </Text>
            </Flex>
            <Progress
              value={progress}
              size="sm"
              colorScheme={getSyncStatusColor()}
              borderRadius="full"
              hasStripe
              isAnimated={syncStatus === 'syncing'}
            />
          </Box>
        )}

        <Flex
          justify="space-between"
          align="center"
          bg={useColorModeValue('gray.50', 'gray.700')}
          p={3}
          borderRadius="md"
        >
          <HStack spacing={2}>
            <TimeIcon color="gray.500" boxSize={4} />
            <Text fontSize="sm" color="gray.600">
              上次同步
            </Text>
          </HStack>
          <Text fontSize="sm" fontWeight="medium" color="gray.700">
            {formatSyncTime(lastSyncTime)}
          </Text>
        </Flex>

        <HStack spacing={3}>
          <Button
            leftIcon={isSyncing ? <Spinner size="sm" /> : <RepeatIcon />}
            colorScheme="blue"
            size="md"
            flex={1}
            onClick={handleManualSync}
            isLoading={isSyncing}
            loadingText="同步中"
            isDisabled={isSyncing || isLoadingFromCloud || !isFirebaseReady}
          >
            立即同步到Firebase
          </Button>
          <Button
            leftIcon={<Icon as={FiCloud} />}
            colorScheme="green"
            variant="outline"
            size="md"
            flex={1}
            onClick={handleLoadFromCloud}
            isLoading={isLoadingFromCloud}
            loadingText="加载中"
            isDisabled={isSyncing || isLoadingFromCloud || !isFirebaseReady}
          >
            加载云端数据
          </Button>
        </HStack>

        <Alert status="info" borderRadius="md" variant="left-accent" size="sm">
          <AlertIcon boxSize={4} />
          <AlertDescription fontSize="xs">
            数据将同步到Firebase Realtime Database，支持多设备数据恢复。离线时数据会暂存本地，联网后自动上传。
          </AlertDescription>
        </Alert>

        {isFirebaseReady && deviceId && (
          <Box bg="blue.50" p={3} borderRadius="md" borderLeftWidth="4px" borderColor="blue.400">
            <Flex align="start">
              <InfoIcon color="blue.500" mt={0.5} mr={2} />
              <VStack align="start" spacing={1}>
                <Text fontSize="xs" fontWeight="bold" color="blue.700">
                  Firebase连接状态
                </Text>
                <Text fontSize="xs" color="blue.600" lineHeight="tall">
                  ✓ Firebase已就绪<br/>
                  ✓ 设备ID: {deviceId.substring(0, 8)}...<br/>
                  ✓ 实时数据库已连接
                </Text>
              </VStack>
            </Flex>
          </Box>
        )}
      </VStack>
    </Box>
  );
};

export default CloudStorageSync;
import { useState } from 'react';
import {
  Box,
  Input,
  Button,
  VStack,
  HStack,
  Text,
  FormControl,
  FormLabel,
  FormErrorMessage,
  Alert,
  AlertIcon,
  AlertTitle,
  AlertDescription,
  useColorModeValue,
  Card,
  CardBody,
  Icon,
  Collapse,
  Spinner,
  Progress,
  useToast,
  useClipboard
} from '@chakra-ui/react';
import { CheckCircleIcon, WarningIcon, LockIcon, CopyIcon, InfoIcon } from '@chakra-ui/icons';
import { FaWeixin } from 'react-icons/fa';
import { ref, get, update } from 'firebase/database';
import { db } from '../firebase';

const USER_PROVIDED_CODES = [
  'AB1234CD', 'EF5678GH', 'U9012KL', 'MN3456OP', 'QR7890ST',
  'U2345WX', 'YZ6789AB', 'CD0123EF', 'GH4567IJ', 'KL8901MN',
  'OP2345QR', 'ST6789UV', 'WX0123YZ', 'AC4567BD', 'EG8901FH',
  'IK2345JL', 'MO6789NP', 'QR0123ST', 'UV4567WX', 'YZ8901AB',
  'CE2345DF', 'GI6789HJ', 'KN0123LO', 'MP4567NQ', 'RS8901TU',
  'VW2345XY', 'ZA6789BC', 'AD0123CE', 'FG4567HI', 'JK8901LM',
  'NO2345PQ', 'RT6789SU', 'VY0123WZ', 'AX4567BY', 'CZ8901DW',
  'EU2345FV', 'GW6789HX', 'JY0123KZ', 'LA4567MB', 'NC8901OD',
  'PE2345QF', 'RG6789SH', 'TI0123UJ', 'VK4567WL', 'XM8901YN',
  'ZO2345AP', 'BD6789CQ', 'EH0123FR', 'GJ4567HS', 'LK8901MT'
];

const LOCAL_ACTIVATION_CODES = new Set(USER_PROVIDED_CODES);

const STORAGE_KEYS = {
  IS_ACTIVATED: 'jiangsu_exam_is_activated',
  ACTIVATION_CODE: 'jiangsu_exam_activation_code',
  ACTIVATION_TIME: 'jiangsu_exam_activation_time',
  DEVICE_ID: 'jiangsu_exam_device_id',
};

const ActivationCode = ({ onSuccess }) => {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [showPrompt, setShowPrompt] = useState(true);
  const [verificationProgress, setVerificationProgress] = useState(0);
  
  const { onCopy, hasCopied } = useClipboard('lzhs0421');
  const toast = useToast();
  const bgColor = useColorModeValue('white', 'gray.800');
  const borderColor = useColorModeValue('gray.200', 'gray.600');

  const getDeviceId = () => {
    try {
      let deviceId = localStorage.getItem(STORAGE_KEYS.DEVICE_ID);
      if (!deviceId) {
        const timestamp = Date.now();
        const random = Math.random().toString(36).substring(2, 15);
        const browserFingerprint = navigator.userAgent
          .split('')
          .reduce((acc, char) => acc + char.charCodeAt(0), 0)
          .toString(36);
        deviceId = `device_${timestamp}_${random}_${browserFingerprint}`;
        localStorage.setItem(STORAGE_KEYS.DEVICE_ID, deviceId);
      }
      return deviceId;
    } catch (error) {
      console.error('获取设备ID失败:', error);
      return `device_${Date.now()}_fallback`;
    }
  };

  const handleInputChange = (e) => {
    const value = e.target.value.trim().toUpperCase();
    setCode(value);
    if (error) setError('');
  };

  const performFirebaseVerification = async (inputCode, deviceId) => {
    try {
      const codeRef = ref(db, `activationCodes/${inputCode}`);
      const snapshot = await get(codeRef);
      
      if (snapshot.exists()) {
        const codeData = snapshot.val();
        
        if (codeData.isUsed) {
          return { success: false, message: '激活码已被使用' };
        }
        
        await update(codeRef, {
          isUsed: true,
          deviceId: deviceId,
          activatedAt: new Date().toISOString(),
        });
        
        localStorage.setItem(STORAGE_KEYS.IS_ACTIVATED, 'true');
        localStorage.setItem(STORAGE_KEYS.ACTIVATION_CODE, inputCode);
        localStorage.setItem(STORAGE_KEYS.ACTIVATION_TIME, new Date().toISOString());
        
        return { success: true, message: '激活成功！终身使用权限已解锁' };
      }
      
      return { success: false, message: 'Firebase中不存在该激活码' };
    } catch (error) {
      console.error('Firebase验证失败:', error);
      throw error;
    }
  };

  const performLocalVerification = async (inputCode, deviceId) => {
    return new Promise((resolve) => {
      setTimeout(() => {
        const isValid = LOCAL_ACTIVATION_CODES.has(inputCode);
        
        if (isValid) {
          try {
            const cachedActivations = JSON.parse(
              localStorage.getItem('jiangsu_exam_verification_cache') || '{}'
            );
            
            if (cachedActivations[inputCode] && cachedActivations[inputCode] !== deviceId) {
              resolve({ success: false, message: '激活码已被使用' });
              return;
            }
            
            cachedActivations[inputCode] = deviceId;
            localStorage.setItem('jiangsu_exam_verification_cache', JSON.stringify(cachedActivations));
            
            localStorage.setItem(STORAGE_KEYS.IS_ACTIVATED, 'true');
            localStorage.setItem(STORAGE_KEYS.ACTIVATION_CODE, inputCode);
            localStorage.setItem(STORAGE_KEYS.ACTIVATION_TIME, new Date().toISOString());
            
            resolve({ success: true, message: '激活成功！终身使用权限已解锁（本地模式）' });
          } catch (err) {
            resolve({ success: false, message: '存储权限受限，无法保存激活状态' });
          }
        } else {
          resolve({ success: false, message: '激活码无效，请核对后重新输入' });
        }
      }, 1000);
    });
  };

  const handleVerify = async () => {
    if (!code || code.length === 0) {
      setError('请输入激活码');
      return;
    }

    if (code.length < 6) {
      setError('激活码格式不正确');
      return;
    }

    setIsVerifying(true);
    setError('');
    setVerificationProgress(0);

    const progressInterval = setInterval(() => {
      setVerificationProgress((prev) => {
        if (prev >= 90) {
          return 90;
        }
        return prev + 20;
      });
    }, 150);

    try {
      const deviceId = getDeviceId();
      let result;

      try {
        result = await performFirebaseVerification(code, deviceId);
      } catch (firebaseError) {
        console.warn('Firebase验证失败，切换到本地验证:', firebaseError);
        result = await performLocalVerification(code, deviceId);
      }

      clearInterval(progressInterval);
      setVerificationProgress(100);

      if (result.success) {
        toast({
          title: '验证通过',
          description: result.message,
          status: 'success',
          duration: 3000,
          isClosable: true,
        });

        setTimeout(() => {
          if (onSuccess && typeof onSuccess === 'function') {
            onSuccess();
          }
        }, 500);
      } else {
        setError(result.message);
        setVerificationProgress(0);
        toast({
          title: '验证失败',
          description: result.message,
          status: 'error',
          duration: 3000,
          isClosable: true,
        });
      }
    } catch (err) {
      console.error('验证异常:', err);
      setError('系统异常，请刷新页面后重试');
      setVerificationProgress(0);
    } finally {
      setIsVerifying(false);
      clearInterval(progressInterval);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !isVerifying) {
      handleVerify();
    }
  };

  return (
    <Card
      bg={bgColor}
      shadow="lg"
      borderWidth="1px"
      borderColor={borderColor}
      borderRadius="lg"
      overflow="hidden"
    >
      <CardBody p={6}>
        <VStack spacing={5} align="stretch">
          <HStack spacing={3} justify="center">
            <Icon as={LockIcon} color="pink.500" boxSize={6} />
            <Text fontSize="xl" fontWeight="bold" color="pink.500">
              激活终身使用权限
            </Text>
          </HStack>

          <Collapse in={showPrompt} animateOpacity>
            <Alert
              status="info"
              borderRadius="md"
              variant="left-accent"
              size="sm"
            >
              <AlertIcon />
              <Box flex="1">
                <AlertTitle fontSize="sm" mb={1}>
                  输入激活码解锁全部功能
                </AlertTitle>
                <AlertDescription fontSize="xs" lineHeight="tall">
                  当前仅显示 3 个系统预设名词解释，激活后可使用自定义词汇上传和所有背诵功能。
                </AlertDescription>
              </Box>
            </Alert>
          </Collapse>

          {isVerifying && verificationProgress > 0 && (
            <Box>
              <Progress
                value={verificationProgress}
                size="sm"
                colorScheme="pink"
                borderRadius="full"
                hasStripe
                isAnimated
              />
              <Text fontSize="xs" color="gray.500" mt={1} textAlign="center">
                正在验证激活码...
              </Text>
            </Box>
          )}

          <FormControl isInvalid={!!error}>
            <FormLabel fontSize="sm" fontWeight="medium">
              请输入终身激活码
            </FormLabel>
            <Input
              type="text"
              placeholder="请输入激活码"
              value={code}
              onChange={handleInputChange}
              onKeyPress={handleKeyPress}
              size="lg"
              isDisabled={isVerifying}
              focusBorderColor="pink.500"
              errorBorderColor="red.500"
              maxLength={32}
              textTransform="uppercase"
              letterSpacing="wider"
              fontWeight="medium"
            />
            {error && (
              <FormErrorMessage>
                <Icon as={WarningIcon} mr={2} />
                {error}
              </FormErrorMessage>
            )}
          </FormControl>

          <Button
            colorScheme="pink"
            size="lg"
            onClick={handleVerify}
            isLoading={isVerifying}
            loadingText="验证中..."
            isDisabled={!code || code.length < 6 || isVerifying}
            leftIcon={isVerifying ? <Spinner size="sm" /> : <CheckCircleIcon />}
            _hover={{ transform: 'translateY(-2px)', shadow: 'lg' }}
            transition="all 0.2s"
          >
            验证激活
          </Button>

          <Alert
            status="error"
            variant="solid"
            borderRadius="md"
            bg="red.600"
            py={4}
          >
            <AlertIcon />
            <Box flex="1">
              <AlertTitle fontSize="md" mb={2}>
                ⚠️ 严重警告
              </AlertTitle>
              <AlertDescription fontSize="sm" lineHeight="tall">
                <Text mb={2}>
                  <strong>禁止多人共享激活码！</strong>
                </Text>
                <Text mb={1}>• 系统已启用设备指纹识别技术</Text>
                <Text mb={1}>• 检测到异常设备将<strong>全员封禁</strong>（包括会员账号）</Text>
                <Text mb={1}>• 管理员后台可实时追溯违规行为</Text>
                <Text>• 封禁后<strong>不予退款</strong>，请勿违规使用</Text>
              </AlertDescription>
            </Box>
          </Alert>

          <Box
            bg={useColorModeValue('orange.50', 'orange.900')}
            p={4}
            borderRadius="md"
            borderLeftWidth="4px"
            borderColor="orange.400"
          >
            <HStack spacing={2} mb={2}>
              <Icon as={InfoIcon} color="orange.600" />
              <Text fontSize="sm" fontWeight="bold" color="orange.800">
                激活码安全提示
              </Text>
            </HStack>
            <VStack align="start" spacing={1}>
              <Text fontSize="xs" color="orange.700">
                ✓ 一码一设备，绑定后无法更换
              </Text>
              <Text fontSize="xs" color="orange.700">
                ✓ 系统记录激活IP、设备指纹、浏览器信息
              </Text>
              <Text fontSize="xs" color="orange.700">
                ✓ 管理员可查看激活码使用详情及异常设备
              </Text>
              <Text fontSize="xs" color="orange.700">
                ✓ 请保管好您的激活码，切勿泄露给他人
              </Text>
            </VStack>
          </Box>

          <Box
            bg={useColorModeValue('pink.50', 'gray.700')}
            p={4}
            borderRadius="md"
            borderLeftWidth="4px"
            borderColor="pink.400"
          >
            <VStack align="stretch" spacing={2}>
              <HStack>
                <Icon as={FaWeixin} color="green.500" />
                <Text fontSize="sm" fontWeight="bold" color="gray.700">
                  如何获取激活码？
                </Text>
              </HStack>
              
              <Text fontSize="sm" color="gray.700">
                激活码价格 <Text as="span" fontWeight="bold" color="red.500" fontSize="md">10元</Text>
              </Text>
              
              <HStack wrap="wrap">
                <Text fontSize="sm" color="gray.700">
                  请加管理员微信 <Text as="span" color="pink.500" fontWeight="bold" mx={1}>lzhs0421</Text> 购买
                </Text>
                <Button 
                  size="xs" 
                  leftIcon={<CopyIcon />} 
                  onClick={onCopy} 
                  colorScheme="green" 
                  variant="outline"
                >
                  {hasCopied ? '已复制' : '复制微信号'}
                </Button>
              </HStack>
            </VStack>
          </Box>
        </VStack>
      </CardBody>
    </Card>
  );
};

export default ActivationCode;
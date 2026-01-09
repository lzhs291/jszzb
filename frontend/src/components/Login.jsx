import React, { useState } from 'react';
import {
  Box,
  Container,
  Heading,
  Text,
  VStack,
  HStack,
  Input,
  Button,
  FormControl,
  FormLabel,
  FormErrorMessage,
  Card,
  CardBody,
  useToast,
  useColorModeValue,
  InputGroup,
  InputLeftElement,
  InputRightElement,
  IconButton,
  Tabs,
  TabList,
  TabPanels,
  Tab,
  TabPanel,
  Divider,
  Alert,
  AlertIcon,
  AlertDescription
} from '@chakra-ui/react';
import { PhoneIcon, LockIcon, ViewIcon, ViewOffIcon } from '@chakra-ui/icons';
import { loginUser, registerUser } from '../utils/storage';

const Login = ({ onLoginSuccess }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const toast = useToast();
  const bgColor = useColorModeValue('gray.50', 'gray.900');
  const cardBg = useColorModeValue('white', 'gray.800');

  const validatePhone = (value) => {
    const phoneRegex = /^1[3-9]\d{9}$/;
    if (!value) return '请输入手机号';
    if (!phoneRegex.test(value)) return '手机号格式不正确';
    return '';
  };

  const validatePassword = (value) => {
    if (!value) return '请输入密码';
    if (value.length < 6) return '密码长度不能少于6位';
    return '';
  };

  const validateConfirmPassword = (value) => {
    if (!isLogin && value !== password) return '两次密码输入不一致';
    return '';
  };

  const handlePhoneChange = (e) => {
    const value = e.target.value;
    setPhone(value);
    setErrors({ ...errors, phone: validatePhone(value) });
  };

  const handlePasswordChange = (e) => {
    const value = e.target.value;
    setPassword(value);
    setErrors({ ...errors, password: validatePassword(value) });
  };

  const handleConfirmPasswordChange = (e) => {
    const value = e.target.value;
    setConfirmPassword(value);
    setErrors({ ...errors, confirmPassword: validateConfirmPassword(value) });
  };

  const handleLogin = async () => {
    const phoneError = validatePhone(phone);
    const passwordError = validatePassword(password);

    if (phoneError || passwordError) {
      setErrors({ phone: phoneError, password: passwordError });
      return;
    }

    setIsLoading(true);

    setTimeout(() => {
      const result = loginUser(phone, password);

      if (result.success) {
        toast({
          title: '登录成功',
          description: `欢迎回来，${result.user.nickname}！`,
          status: 'success',
          duration: 2000,
          isClosable: true
        });

        if (onLoginSuccess) {
          onLoginSuccess();
        }
      } else {
        toast({
          title: '登录失败',
          description: result.message,
          status: 'error',
          duration: 3000,
          isClosable: true
        });
      }

      setIsLoading(false);
    }, 800);
  };

  const handleRegister = async () => {
    const phoneError = validatePhone(phone);
    const passwordError = validatePassword(password);
    const confirmPasswordError = validateConfirmPassword(confirmPassword);

    if (phoneError || passwordError || confirmPasswordError) {
      setErrors({
        phone: phoneError,
        password: passwordError,
        confirmPassword: confirmPasswordError
      });
      return;
    }

    setIsLoading(true);

    setTimeout(() => {
      const result = registerUser(phone, password, nickname);

      if (result.success) {
        toast({
          title: '注册成功',
          description: '请使用手机号和密码登录',
          status: 'success',
          duration: 2000,
          isClosable: true
        });

        setIsLogin(true);
        setPassword('');
        setConfirmPassword('');
        setNickname('');
      } else {
        toast({
          title: '注册失败',
          description: result.message,
          status: 'error',
          duration: 3000,
          isClosable: true
        });
      }

      setIsLoading(false);
    }, 800);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (isLogin) {
      handleLogin();
    } else {
      handleRegister();
    }
  };

  const resetForm = () => {
    setPhone('');
    setPassword('');
    setConfirmPassword('');
    setNickname('');
    setErrors({});
    setShowPassword(false);
  };

  const switchTab = (index) => {
    setIsLogin(index === 0);
    resetForm();
  };

  return (
    <Box minH="100vh" bg={bgColor} display="flex" alignItems="center" justifyContent="center" py={8}>
      <Container maxW="container.sm">
        <VStack spacing={8}>
          <VStack spacing={2}>
            <Heading size="xl" color="pink.500" textAlign="center">
              江苏专转本名词解释系统
            </Heading>
            <Text fontSize="md" color="gray.600" textAlign="center">
              智能背诵 · 艾宾浩斯记忆曲线
            </Text>
          </VStack>

          <Card bg={cardBg} shadow="2xl" w="100%" borderRadius="xl">
            <CardBody p={8}>
              <Tabs 
                isFitted 
                variant="enclosed" 
                colorScheme="pink"
                index={isLogin ? 0 : 1}
                onChange={switchTab}
              >
                <TabList mb={6}>
                  <Tab fontWeight="bold" fontSize="lg">登录</Tab>
                  <Tab fontWeight="bold" fontSize="lg">注册</Tab>
                </TabList>

                <TabPanels>
                  <TabPanel p={0}>
                    <form onSubmit={handleSubmit}>
                      <VStack spacing={6}>
                        <FormControl isInvalid={!!errors.phone}>
                          <FormLabel fontWeight="medium">手机号</FormLabel>
                          <InputGroup size="lg">
                            <InputLeftElement pointerEvents="none">
                              <PhoneIcon color="gray.400" />
                            </InputLeftElement>
                            <Input
                              type="tel"
                              placeholder="请输入手机号"
                              value={phone}
                              onChange={handlePhoneChange}
                              maxLength={11}
                            />
                          </InputGroup>
                          {errors.phone && (
                            <FormErrorMessage>{errors.phone}</FormErrorMessage>
                          )}
                        </FormControl>

                        <FormControl isInvalid={!!errors.password}>
                          <FormLabel fontWeight="medium">密码</FormLabel>
                          <InputGroup size="lg">
                            <InputLeftElement pointerEvents="none">
                              <LockIcon color="gray.400" />
                            </InputLeftElement>
                            <Input
                              type={showPassword ? 'text' : 'password'}
                              placeholder="请输入密码"
                              value={password}
                              onChange={handlePasswordChange}
                            />
                            <InputRightElement>
                              <IconButton
                                variant="ghost"
                                size="sm"
                                icon={showPassword ? <ViewOffIcon /> : <ViewIcon />}
                                onClick={() => setShowPassword(!showPassword)}
                                aria-label="切换密码显示"
                              />
                            </InputRightElement>
                          </InputGroup>
                          {errors.password && (
                            <FormErrorMessage>{errors.password}</FormErrorMessage>
                          )}
                        </FormControl>

                        <Button
                          type="submit"
                          colorScheme="pink"
                          size="lg"
                          w="100%"
                          isLoading={isLoading}
                          loadingText="登录中..."
                        >
                          立即登录
                        </Button>
                      </VStack>
                    </form>
                  </TabPanel>

                  <TabPanel p={0}>
                    <form onSubmit={handleSubmit}>
                      <VStack spacing={6}>
                        <FormControl isInvalid={!!errors.phone}>
                          <FormLabel fontWeight="medium">手机号</FormLabel>
                          <InputGroup size="lg">
                            <InputLeftElement pointerEvents="none">
                              <PhoneIcon color="gray.400" />
                            </InputLeftElement>
                            <Input
                              type="tel"
                              placeholder="请输入手机号"
                              value={phone}
                              onChange={handlePhoneChange}
                              maxLength={11}
                            />
                          </InputGroup>
                          {errors.phone && (
                            <FormErrorMessage>{errors.phone}</FormErrorMessage>
                          )}
                        </FormControl>

                        <FormControl>
                          <FormLabel fontWeight="medium">昵称（可选）</FormLabel>
                          <Input
                            size="lg"
                            placeholder="请输入昵称，不填写将自动生成"
                            value={nickname}
                            onChange={(e) => setNickname(e.target.value)}
                            maxLength={20}
                          />
                        </FormControl>

                        <FormControl isInvalid={!!errors.password}>
                          <FormLabel fontWeight="medium">密码</FormLabel>
                          <InputGroup size="lg">
                            <InputLeftElement pointerEvents="none">
                              <LockIcon color="gray.400" />
                            </InputLeftElement>
                            <Input
                              type={showPassword ? 'text' : 'password'}
                              placeholder="请输入密码（不少于6位）"
                              value={password}
                              onChange={handlePasswordChange}
                            />
                            <InputRightElement>
                              <IconButton
                                variant="ghost"
                                size="sm"
                                icon={showPassword ? <ViewOffIcon /> : <ViewIcon />}
                                onClick={() => setShowPassword(!showPassword)}
                                aria-label="切换密码显示"
                              />
                            </InputRightElement>
                          </InputGroup>
                          {errors.password && (
                            <FormErrorMessage>{errors.password}</FormErrorMessage>
                          )}
                        </FormControl>

                        <FormControl isInvalid={!!errors.confirmPassword}>
                          <FormLabel fontWeight="medium">确认密码</FormLabel>
                          <InputGroup size="lg">
                            <InputLeftElement pointerEvents="none">
                              <LockIcon color="gray.400" />
                            </InputLeftElement>
                            <Input
                              type={showPassword ? 'text' : 'password'}
                              placeholder="请再次输入密码"
                              value={confirmPassword}
                              onChange={handleConfirmPasswordChange}
                            />
                          </InputGroup>
                          {errors.confirmPassword && (
                            <FormErrorMessage>{errors.confirmPassword}</FormErrorMessage>
                          )}
                        </FormControl>

                        <Button
                          type="submit"
                          colorScheme="pink"
                          size="lg"
                          w="100%"
                          isLoading={isLoading}
                          loadingText="注册中..."
                        >
                          立即注册
                        </Button>
                      </VStack>
                    </form>
                  </TabPanel>
                </TabPanels>
              </Tabs>

              <Divider my={6} />

              <Alert status="info" borderRadius="md" fontSize="sm" mb={4}>
                <AlertIcon />
                <AlertDescription>
                  数据存储在浏览器本地，请妥善保管账号密码
                </AlertDescription>
              </Alert>

              <Alert status="error" borderRadius="md" fontSize="sm" variant="left-accent">
                <AlertIcon />
                <AlertDescription>
                  <Text fontWeight="bold" color="red.600">
                    ⚠️ 该网站禁止外传，后台监控，如发现外传行为，会封禁账号
                  </Text>
                </AlertDescription>
              </Alert>
            </CardBody>
          </Card>

          <Text fontSize="xs" color="gray.500" textAlign="center">
            江苏专转本名词解释智能背诵系统 · 基于艾宾浩斯记忆曲线
          </Text>
        </VStack>
      </Container>
    </Box>
  );
};

export default Login;
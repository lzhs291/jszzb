import React, { useEffect, useState } from 'react';
import {
  Box,
  Container,
  Heading,
  Text,
  Grid,
  GridItem,
  Stat,
  StatLabel,
  StatNumber,
  StatHelpText,
  Progress,
  Card,
  CardHeader,
  CardBody,
  Flex,
  Badge,
  VStack,
  HStack,
  Divider,
  useColorModeValue
} from '@chakra-ui/react';
import { CheckCircleIcon, TimeIcon, RepeatIcon, StarIcon } from '@chakra-ui/icons';
import { getTerms, getStudyHistory, getCategories } from '../utils/storage';
import { getTermMasteryStatus } from '../utils/reviewScheduler';

const Statistics = () => {
  const [stats, setStats] = useState({
    totalTerms: 0,
    studiedTerms: 0,
    masteredTerms: 0,
    totalStudyCount: 0,
    avgScore: 0,
    categoryStats: [],
    levelStats: { easy: 0, medium: 0, hard: 0 },
    recentStudies: []
  });

  const bgColor = useColorModeValue('gray.50', 'gray.900');
  const cardBg = useColorModeValue('white', 'gray.800');

  useEffect(() => {
    loadStatistics();
  }, []);

  const loadStatistics = () => {
    const terms = getTerms();
    const history = getStudyHistory();
    const categories = getCategories();

    let totalStudyCount = 0;
    let totalScore = 0;
    let scoreCount = 0;
    let masteredCount = 0;
    const levelCount = { easy: 0, medium: 0, hard: 0 };
    const categoryCount = {};
    const recentList = [];

    categories.forEach(cat => {
      categoryCount[cat] = { total: 0, studied: 0, mastered: 0 };
    });

    terms.forEach(term => {
      categoryCount[term.category].total++;

      const records = history[term.id] || [];
      if (records.length > 0) {
        categoryCount[term.category].studied++;
        totalStudyCount += records.length;

        records.forEach(record => {
          totalScore += record.score;
          scoreCount++;
          levelCount[record.level]++;

          recentList.push({
            termName: term.term,
            timestamp: record.timestamp,
            score: record.score,
            level: record.level
          });
        });

        const status = getTermMasteryStatus(term.id, history);
        if (status.status === 'mastered') {
          masteredCount++;
          categoryCount[term.category].mastered++;
        }
      }
    });

    recentList.sort((a, b) => b.timestamp - a.timestamp);

    const categoryStats = Object.entries(categoryCount).map(([name, data]) => ({
      name,
      ...data,
      progress: data.total > 0 ? (data.studied / data.total) * 100 : 0
    }));

    setStats({
      totalTerms: terms.length,
      studiedTerms: Object.keys(history).length,
      masteredTerms: masteredCount,
      totalStudyCount,
      avgScore: scoreCount > 0 ? (totalScore / scoreCount) : 0,
      categoryStats,
      levelStats: levelCount,
      recentStudies: recentList.slice(0, 10)
    });
  };

  const getLevelColor = (level) => {
    const colors = { easy: 'green', medium: 'orange', hard: 'red' };
    return colors[level] || 'gray';
  };

  const getLevelText = (level) => {
    const texts = { easy: '简单档', medium: '中等档', hard: '困难档' };
    return texts[level] || level;
  };

  const formatTime = (timestamp) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now - date;
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    
    if (days === 0) return '今天';
    if (days === 1) return '昨天';
    if (days < 7) return `${days}天前`;
    return date.toLocaleDateString('zh-CN');
  };

  return (
    <Box minH="100vh" bg={bgColor} py={8}>
      <Container maxW="container.xl">
        <VStack spacing={8} align="stretch">
          <Heading size="lg" color="pink.500">
            <StarIcon mr={2} />
            学习统计
          </Heading>

          <Grid templateColumns={{ base: '1fr', md: 'repeat(4, 1fr)' }} gap={6}>
            <GridItem>
              <Card bg={cardBg} shadow="md">
                <CardBody>
                  <Stat>
                    <StatLabel>总名词数</StatLabel>
                    <StatNumber color="blue.500">{stats.totalTerms}</StatNumber>
                    <StatHelpText>
                      <CheckCircleIcon mr={1} />
                      名词库总量
                    </StatHelpText>
                  </Stat>
                </CardBody>
              </Card>
            </GridItem>

            <GridItem>
              <Card bg={cardBg} shadow="md">
                <CardBody>
                  <Stat>
                    <StatLabel>已学习</StatLabel>
                    <StatNumber color="green.500">{stats.studiedTerms}</StatNumber>
                    <StatHelpText>
                      覆盖率 {stats.totalTerms > 0 ? Math.round((stats.studiedTerms / stats.totalTerms) * 100) : 0}%
                    </StatHelpText>
                  </Stat>
                </CardBody>
              </Card>
            </GridItem>

            <GridItem>
              <Card bg={cardBg} shadow="md">
                <CardBody>
                  <Stat>
                    <StatLabel>已掌握</StatLabel>
                    <StatNumber color="purple.500">{stats.masteredTerms}</StatNumber>
                    <StatHelpText>
                      完成度 {stats.totalTerms > 0 ? Math.round((stats.masteredTerms / stats.totalTerms) * 100) : 0}%
                    </StatHelpText>
                  </Stat>
                </CardBody>
              </Card>
            </GridItem>

            <GridItem>
              <Card bg={cardBg} shadow="md">
                <CardBody>
                  <Stat>
                    <StatLabel>平均得分</StatLabel>
                    <StatNumber color="orange.500">{Math.round(stats.avgScore * 100)}分</StatNumber>
                    <StatHelpText>
                      <RepeatIcon mr={1} />
                      {stats.totalStudyCount}次练习
                    </StatHelpText>
                  </Stat>
                </CardBody>
              </Card>
            </GridItem>
          </Grid>

          <Grid templateColumns={{ base: '1fr', lg: 'repeat(2, 1fr)' }} gap={6}>
            <GridItem>
              <Card bg={cardBg} shadow="md">
                <CardHeader>
                  <Heading size="md">分类学习进度</Heading>
                </CardHeader>
                <CardBody>
                  <VStack spacing={4} align="stretch">
                    {stats.categoryStats.length > 0 ? (
                      stats.categoryStats.map((cat, idx) => (
                        <Box key={idx}>
                          <Flex justify="space-between" mb={2}>
                            <Text fontWeight="medium">{cat.name}</Text>
                            <Text fontSize="sm" color="gray.600">
                              {cat.studied}/{cat.total} (已掌握 {cat.mastered})
                            </Text>
                          </Flex>
                          <Progress
                            value={cat.progress}
                            colorScheme="pink"
                            size="sm"
                            borderRadius="full"
                          />
                        </Box>
                      ))
                    ) : (
                      <Text color="gray.500" textAlign="center">暂无数据</Text>
                    )}
                  </VStack>
                </CardBody>
              </Card>
            </GridItem>

            <GridItem>
              <Card bg={cardBg} shadow="md">
                <CardHeader>
                  <Heading size="md">档位练习分布</Heading>
                </CardHeader>
                <CardBody>
                  <VStack spacing={4} align="stretch">
                    {Object.entries(stats.levelStats).map(([level, count]) => (
                      <Flex key={level} align="center" justify="space-between">
                        <HStack>
                          <Badge colorScheme={getLevelColor(level)} fontSize="md" px={3} py={1}>
                            {getLevelText(level)}
                          </Badge>
                        </HStack>
                        <Text fontWeight="bold" fontSize="xl">
                          {count}次
                        </Text>
                      </Flex>
                    ))}
                    {stats.totalStudyCount === 0 && (
                      <Text color="gray.500" textAlign="center">暂无练习记录</Text>
                    )}
                  </VStack>
                </CardBody>
              </Card>
            </GridItem>
          </Grid>

          <Card bg={cardBg} shadow="md">
            <CardHeader>
              <Heading size="md">
                <TimeIcon mr={2} />
                最近学习记录
              </Heading>
            </CardHeader>
            <CardBody>
              <VStack spacing={3} align="stretch" divider={<Divider />}>
                {stats.recentStudies.length > 0 ? (
                  stats.recentStudies.map((study, idx) => (
                    <Flex key={idx} justify="space-between" align="center">
                      <HStack spacing={3}>
                        <Badge colorScheme={getLevelColor(study.level)}>
                          {getLevelText(study.level)}
                        </Badge>
                        <Text fontWeight="medium">{study.termName}</Text>
                      </HStack>
                      <HStack>
                        <Text color={study.score >= 0.8 ? 'green.500' : 'orange.500'} fontWeight="bold">
                          {Math.round(study.score * 100)}分
                        </Text>
                        <Text fontSize="sm" color="gray.500">
                          {formatTime(study.timestamp)}
                        </Text>
                      </HStack>
                    </Flex>
                  ))
                ) : (
                  <Text color="gray.500" textAlign="center" py={4}>
                    还没有学习记录，快去开始背诵吧！
                  </Text>
                )}
              </VStack>
            </CardBody>
          </Card>
        </VStack>
      </Container>
    </Box>
  );
};

export default Statistics;
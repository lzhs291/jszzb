// jiangsu-exam-memory-system-051131/frontend/src/app.tsx

import { Component, PropsWithChildren } from 'react';
import Taro from '@tarojs/taro';
import { ChakraProvider, extendTheme } from '@chakra-ui/react';
import './app.scss';

/**
 * Taro小程序入口文件
 * 江苏专转本名词解释智能背诵系统 - 微信小程序版
 * 配置页面路由、tabBar和全局样式
 */

// 扩展Chakra UI主题配置
const theme = extendTheme({
  config: {
    initialColorMode: 'light',
    useSystemColorMode: false,
  },
  colors: {
    pink: {
      50: '#FFE5F0',
      100: '#FFB8D9',
      200: '#FF8AC2',
      300: '#FF5CAB',
      400: '#FF2E94',
      500: '#ED64A6',
      600: '#CC0064',
      700: '#99004B',
      800: '#660032',
      900: '#330019',
    },
  },
  styles: {
    global: {
      'html, body': {
        fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        lineHeight: 'tall',
        color: 'gray.800',
      },
      '*': {
        boxSizing: 'border-box',
      },
    },
  },
  components: {
    Button: {
      defaultProps: {
        colorScheme: 'pink',
      },
    },
  },
});

class App extends Component<PropsWithChildren> {
  componentDidMount() {
    this.checkLoginStatus();
    this.setupGlobalConfig();
  }

  /**
   * 检查用户登录状态
   */
  checkLoginStatus = async () => {
    try {
      const token = Taro.getStorageSync('jiangsu_exam_user_token');
      if (!token) {
        const currentPages = Taro.getCurrentPages();
        const currentPage = currentPages[currentPages.length - 1];
        
        if (currentPage && currentPage.route !== 'pages/login/login') {
          Taro.reLaunch({
            url: '/pages/login/login',
          });
        }
      }
    } catch (error) {
      console.error('检查登录状态失败:', error);
    }
  };

  /**
   * 设置全局配置
   */
  setupGlobalConfig = () => {
    try {
      Taro.setNavigationBarColor({
        frontColor: '#ffffff',
        backgroundColor: '#ED64A6',
      });
    } catch (error) {
      console.error('设置导航栏颜色失败:', error);
    }
  };

  componentDidShow() {
    // 页面显示时的逻辑
  }

  componentDidHide() {
    // 页面隐藏时的逻辑
  }

  render() {
    return (
      <ChakraProvider theme={theme}>
        {this.props.children}
      </ChakraProvider>
    );
  }
}

export default App;
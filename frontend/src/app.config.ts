// jiangsu-exam-memory-system-051131/frontend/src/app.config.ts

/**
 * Taro小程序配置文件
 * 定义页面路由、tabBar配置、窗口样式等
 * 江苏专转本名词解释智能背诵系统 - 微信小程序版 By HAISNAP
 */

export default defineAppConfig({
  // 页面路由配置（pages数组第一项为首页）
  pages: [
    'pages/index/index',
    'pages/practice/index',
    'pages/settings/index',
    'pages/login/login'
  ],

  // 窗口全局配置
  window: {
    backgroundTextStyle: 'light',
    navigationBarBackgroundColor: '#ED64A6',
    navigationBarTitleText: '江苏专转本名词解释系统',
    navigationBarTextStyle: 'white',
    backgroundColor: '#F7FAFC',
    enablePullDownRefresh: false
  },

  // TabBar配置（使用Unicode字符替代本地图标）
  tabBar: {
    color: '#718096',
    selectedColor: '#ED64A6',
    backgroundColor: '#FFFFFF',
    borderStyle: 'white',
    list: [
      {
        pagePath: 'pages/index/index',
        text: '首页',
        // 使用Unicode字符替代本地图标
        iconPath: '',
        selectedIconPath: ''
      },
      {
        pagePath: 'pages/practice/index',
        text: '练习',
        iconPath: '',
        selectedIconPath: ''
      },
      {
        pagePath: 'pages/settings/index',
        text: '设置',
        iconPath: '',
        selectedIconPath: ''
      }
    ],
    // 使用自定义tabBar组件（通过Unicode字符实现图标）
    custom: false
  },

  // 小程序接口权限相关设置
  permission: {
    'scope.userLocation': {
      desc: '用于提供更好的学习体验'
    }
  },

  // 分包配置（预留）
  subpackages: [],

  // 预加载规则（预留）
  preloadRule: {},

  // 网络超时配置
  networkTimeout: {
    request: 30000,
    downloadFile: 30000
  },

  // 调试模式（开发环境启用）
  debug: process.env.NODE_ENV === 'development',

  // 小程序基础库版本要求
  requiredBackgroundModes: ['audio'],

  // 小程序导航栏配置
  navigationStyle: 'default',

  // 启用组件框架
  usingComponents: {},

  // 小程序云开发配置（预留）
  cloud: false,

  // 小程序插件配置（预留）
  plugins: {},

  // 启用半屏小程序（预留）
  resizable: false,

  // 启用组件2（预留）
  componentFramework: 'react',

  // 其他配置
  lazyCodeLoading: 'requiredComponents'
});
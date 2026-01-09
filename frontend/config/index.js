// config/index.js
const config = {
  projectName: 'todo-app',
  date: '2024-10-23',
  designWidth: 750,
  deviceRatio: {
    640: 2.34 / 2,
    750: 1,
    828: 1.81 / 2,
    375: 2 / 1
  },
  sourceRoot: 'src',
  outputRoot: 'public',
  plugins: [],
  defineConstants: {},
  alias: {},
  copy: {
    patterns: [],
    options: {}
  },
  framework: 'react',
  compiler: {
    type: 'webpack5',        // ① 必须切到 webpack5
    prebundle: { enable: true } // ② 建议一起打开依赖预编译
  },
  cache: {
    enable: true             // ③ 打开持久化缓存
  },
  mini: {},
  h5: {
    publicPath: '/',
    staticDirectory: 'static',
    postcss: {
      pxtransform: {
        enable: false  // H5 端禁用 px 转换
      }
    }
  }
};

module.exports = function (merge) {
  if (process.env.NODE_ENV === 'development') {
    return merge({}, config, require('./dev'));
  }
  return merge({}, config, require('./prod'));
};
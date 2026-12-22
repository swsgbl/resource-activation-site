/**
 * 中文文案（仅包含由 JS 动态生成的字符串）。
 * 页面里的静态中文直接写在 HTML 中，是中文的唯一来源，不在此重复。
 */

export const zh = {
  theme: {
    label: '主题：{mode}',
    auto: '跟随系统',
    light: '浅色',
    dark: '深色',
  },
  catalog: {
    count: '{count} 款工具',
  },

  status: {
    checking: '检测中…',
    online: '在线',
    offline: '无法连接',
    latency: '响应 {ms}',
    lastCheck: '上次检测：{time}',
    never: '尚未检测',
    load: '页面加载',
    health: '服务健康',
    network: '网络',
    onlineNet: '已连接',
    offlineNet: '已离线',
    effective: '连接类型：{type}',
    unknown: '未知',
    notMeasured: '未测量',
    themeValue: '主题：{mode}',
  },

  feedback: {
    error: {
      required: '请填写此项',
      tooLong: '最多 {max} 个字符',
    },
    sent: '已打开邮件应用，请确认发送。',
    copied: '反馈内容已复制，可粘贴到邮件或聊天工具。',
    copyFail: '复制失败，请手动选择文本复制。',
  },

  assistant: {
    open: '打开 AI 助手',
    close: '关闭',
    title: 'AI 助手',
    settings: '设置',
    clear: '清空对话',
    setupTitle: '连接你自己的 DeepSeek API',
    setupHint: '本站不在代码里保存任何密钥。请填写你自己的 DeepSeek API Key，请求由你的浏览器直接发送给 DeepSeek。',
    getKey: '获取 API Key',
    keyLabel: 'API Key',
    keyPlaceholder: 'sk-…',
    remember: '在此浏览器记住密钥',
    start: '开始对话',
    keyRequired: '请先填写 API Key',
    model: '模型',
    privacy: '密钥默认只在当前页面有效；勾选“记住”后保存在你的浏览器本地，不会上传到本站。',
    inputPlaceholder: '输入问题，Enter 发送，Shift+Enter 换行',
    send: '发送',
    stop: '停止生成',
    welcome: '你好！我可以帮你查找工具、解释系统问题或推荐开发资源。',
    empty: '请输入内容',
    disclaimer: '回答由 AI 生成，可能不准确，请自行核实。',
    error: {
      network: '网络异常，请稍后重试。',
      key: 'API Key 无效，请检查后重试。',
      balance: 'DeepSeek 账户余额不足。',
      rate: '请求过于频繁，请稍后再试。',
      server: '服务暂时不可用（{status}）。',
      aborted: '已停止生成。',
    },
  },
};

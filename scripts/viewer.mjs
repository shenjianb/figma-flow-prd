// Translate only the bundled viewer template, before inserting any user data.
const english={
  'zh-CN':'en','文档目录':'Contents','展开目录':'Show contents','展开或收起目录':'Toggle contents',
  '搜索文档文字':'Search document text','搜索文档':'Search document','目录':'Contents',
  '可缩放的文档画布':'Document canvas','正在加载文档…':'Loading…','画布工具':'Canvas controls',
  '返回上一处':'Back','拖动画布':'Pan','按住空格':'Hold Space','缩小':'Zoom out','放大':'Zoom in',
  '当前缩放比例':'Zoom level','显示全貌':'Fit to window','原始尺寸':'Actual size',
  '关闭引用提示':'Close','打开引用文档':'Open reference','目标：':'Target: ','打开 Figma':'Open Figma',
  '当前预览不支持交互，请下载后用浏览器打开。':'Download and open in a browser to interact.',
  '全貌':'Overview','点击左侧目录开始阅读':'Select a section to start reading','已定位':'Located',
  '文字规则':'Rules','其他节点':'Other node','跨文档引用':'External reference',
  '本次离线页面未包含此目标，可联网打开 Figma 原文。':'This reference opens in Figma and requires a connection.',
  '本次离线页面未包含此目标。导出时填写 Figma 文件链接后，可生成原文入口。':'This target is outside the exported section. Include a Figma link when exporting.',
  '查看：跳转到本页文字规则':'Go to rule','查看：打开跨文档引用':'Open reference',
  '已返回上一处':'Returned to previous view','搜索结果':'Search results','没有找到匹配文字':'No matches',
  '已复制选中的文字':'Copied selection','当前使用系统后备字体':'Using fallback fonts','文档':'Document'
}
export function localize(ui){
  const start=ui.indexOf('const VIEWER_TEMPLATE='),end=ui.indexOf('const DEFAULT_FONTS=')
  if(start<0||end<start)throw Error('Unexpected publisher template')
  let template=ui.slice(start,end)
  for(const term of Object.keys(english).sort((a,b)=>b.length-a.length))
    template=template.replaceAll(term,english[term])
  return ui.slice(0,start)+template+ui.slice(end)
}

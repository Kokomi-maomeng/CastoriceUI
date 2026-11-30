# CastoriceUI v6.6.4

## 中文

- 告警可以按当前筛选结果批量确认，范围覆盖所有匹配页。
- 告警、审计和账号列表每页显示最多 50 条。右下角分页卡片随内容展开，最多显示五个页码位置。向上滚动显示回顶部按钮，向下滚动或到达页顶恢复页码。
- 修正旧版 WebKit 缩小窗口时可能残留桌面侧栏间距的问题。
- 网络探测卡片提供完整地址和复制入口。网络告警卡片区分探测缺少数据、告警历史为空、记录已确认但告警仍在发生等状态。
- 搜索提示提高对比度。首次初始化和账号管理提供对应配置文档链接。
- 保存提示随登录会话清除。服务器保留当前上传图标及其原始文件名，已登录的设置页显示正在使用的 PNG。
- 登录背景的加载提示覆盖取图和浏览器准备过程。静态图片各边最大 4096 像素，最多 1200 万总像素，加载失败时可使用有效的旧缓存。
- 面板使用内嵌图标，登录、初始化和表单提示中的图标与文字首行对齐。
- 安装包包含 `violet-gradient.png`，首次启动时加入配置中的服务器背景目录。选择服务器图片时可使用它，手动删除后会保留删除状态。

## English

- Bulk acknowledgment follows the active alert filters across all matching pages.
- Alerts, audit logs and accounts show up to 50 records per page. The bottom-right control expands to fit up to five page positions. Scroll up for a shortcut to the top, and scroll down or reach the top to see the count.
- Older WebKit versions now update the sidebar spacing when a desktop window narrows to the mobile layout.
- Probe cards show the complete address and offer a copy button. Network alerts distinguish unavailable observations, empty history, and active incidents that were acknowledged.
- Search hints have higher contrast. Setup and account management link to their configuration instructions.
- Notifications expire with the login session. Settings shows the stored file name of the active uploaded PNG.
- The login background spinner covers retrieval and browser preparation. Static images must fit within 4096 pixels per side and 12 million pixels. An eligible cached image can be used if loading fails.
- Inline icons render with the panel. Icons in sign-in, setup and form notices align with the first line of text.
- The release includes `violet-gradient.png` as an optional server background. The backend adds it once to the configured gallery, and later restarts and upgrades honor manual removal.

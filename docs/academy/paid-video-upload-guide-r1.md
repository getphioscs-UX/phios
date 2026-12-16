# Academy 实操课程：正式影片上传与发布

当前18张正式封面已核验；九项既有 Live 商品和一次性 MYR Price 已核验。课程介绍可公开，影片与 Checkout 尚未开放。公开封面、商品存在、购买权益、实际可播放是四件独立的事。

## 使用现有基础设施

- 公开封面：现有 `phios-public-assets/images/academy/video-covers/`，不重新上传或覆盖本轮已验收封面。
- 付费影片：现有**私有** `phios-private-manuscripts`，Production 绑定 `MANUSCRIPTS`。不要放进 public assets，也不要启用该私有 Bucket 的公开域名。
- 当前准备采用浏览器原生 MP4 播放与私有 R2 Range 读取，不新增 Cloudflare Stream、Bucket 或收费转码服务。本轮没有上传影片或新增服务；如后续需要转码、字幕处理或扩大存储，先按真实文件量与现有套餐核价。

## Owner 上传材料

每门课程分别准备已完成的中文、英文版本；未完成的语言保持缺失，不填虚构时长。

1. 视频建议使用 MP4，H.264 视频、AAC 音频，并启用 fast-start；先在手机与桌面浏览器实际播放、拖动验证。
2. 课程 ID 沿用 `AC-AST-BASIC` 等既有九项身份。版本目录如 `v1`，已发布对象不要原地覆盖。
3. 中文对象：`academy/AC-AST-BASIC/zh/v1/full.mp4`；英文对象：`academy/AC-AST-BASIC/en/v1/full.mp4`。其他课程只替换课程 ID。
4. 上传到上述私有 Bucket，登记真实 bytes、SHA256、时长和 MIME `video/mp4`。R2 自定义元数据：`courseId=AC-AST-BASIC`、`locale=zh-Hans` 或 `en`、`sha256=完整文件SHA256`。
5. 保留原始文件与校验值。字幕、章节、试看如未实际交付，不登记为可用；本轮没有字幕、章节或学习进度保存验收，不显示假进度。

此处是文件命名和交付准备指南，不是视频上传或生产配置操作已完成的回执。

## 实际接收与发布

复用现有课程目录与 Commerce Registry，不创建第二套目录。技术接收在原 Production 服务端媒体配置 `PHIOS_ACADEMY_PRIVATE_VIDEO_MANIFEST` 中按课程 ID 关联私有版本；该配置只保存公开身份、对象定位和出版证据，不保存客户身份或购买权限。

例子仅表示格式，**不能直接作为已发布记录安装**：

```json
{
  "AC-AST-BASIC": {
    "courseId": "AC-AST-BASIC",
    "assetId": "AC-AST-BASIC-VIDEO-v1",
    "publicationDecision": "OWNER_ACCEPTED_PRIVATE_VIDEO",
    "versions": {
      "en": {
        "locale": "en",
        "objectKey": "academy/AC-AST-BASIC/en/v1/full.mp4",
        "version": "v1",
        "contentType": "video/mp4",
        "sha256": "待真实文件核验，不得使用本示例",
        "bytes": 0,
        "durationSeconds": 0,
        "published": false
      }
    }
  }
}
```

还须集中完成：Owner 确认单语独立购买或一课含已发布双语的口径；税务处理确认；真实视频与对应语言验收；QA 商品映射和签名付款／退款验收；准确源码、CI、发布审批及逐商品开放。现有 Live Price 的税务行为为 `unspecified`，本轮未修改它。不能用封面、Stripe 的 active 状态或前端 Checkout 按钮代替这些条件。

确认后，在现有课程目录登记 `languageEntitlementStatus`、明确的 `languageEntitlementMode` 和 `includedVideoLocales`、已接受的媒体身份；在既有商业准备记录登记税务接受状态。购买语言及媒体身份写入原不可变订单 `context_json.academyAccess`，原 Webhook 确认付款后才写入原 `digital_entitlements`。课程仍需解除精确商品关闭原因并完成发行审批，不能仅安装媒体配置就自动收款。

## 客户重开与私有播放

客户从课程详情进入 Account 的“我的学习”，再次登录后读取同一持久化 SQL 权益。播放只使用同源 `/api/academy-video?course=AC-AST-BASIC&locale=en`；服务端每次重新核验登录会话、订单、付款、课程、语言、退款／撤权及有效期，再从私有 R2 返回 MP4 或 Range。不要分享永久公开付费影片地址。

没有购买、语言不包含、会话撤回、订单退款或课程媒体未发布时不播放。购买记录仍可显示，交付不可用应提示重开或支持。当前没有学习进度写入，因此不能声称“已学百分比”或恢复上次播放秒数。

## 本轮保留的边界

课程只授予本课程视频权益，不授予报告、私人阅读、四问、会员或 LLM 预算。72门免费课、30个 Navigation 原课程身份、Books、Financial 与其他商业商品不变。所有视频上传、真实付款、生产安装及部署依原准确版本权限执行。

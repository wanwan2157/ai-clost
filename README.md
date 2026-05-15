# StyleMate / AI Closet Web

StyleMate 是一个基于 Web 的 AI 智能衣橱 MVP。项目围绕“衣物录入、衣橱管理、搭配推荐、AI 助手、虚拟试衣、天气驱动推荐”这几条主链路展开，适合作为智能衣橱原型、课程项目、产品 Demo 或后续接入真实模型与数据库的基础工程。

当前版本使用 Next.js App Router + TypeScript 构建，数据暂时保存在本地 JSON 文件中，AI 能力支持启发式回退，并可选接入 OpenAI Vision、DashScope/Qwen、聚合黄历色彩信号和本地 OOTDiffusion。

## 目录

- [功能概览](#功能概览)
- [技术栈](#技术栈)
- [快速开始](#快速开始)
- [环境变量](#环境变量)
- [页面路由](#页面路由)
- [核心业务流程](#核心业务流程)
- [API 接口](#api-接口)
- [数据存储](#数据存储)
- [目录结构](#目录结构)
- [关键文件速查](#关键文件速查)
- [开发命令](#开发命令)
- [测试与质量检查](#测试与质量检查)
- [AI 能力说明](#ai-能力说明)
- [常见问题](#常见问题)
- [后续可扩展方向](#后续可扩展方向)

## 功能概览

### 1. 智能衣橱管理

- 上传衣物照片并保存为衣橱单品。
- 支持衣物基础字段：名称、类别、颜色、图案、季节、保暖度、品牌、材质、标签、备注。
- 衣物列表支持搜索、筛选、排序和详情查看。
- 可删除错误或重复衣物，删除后会清理相关搭配引用。

### 2. AI 衣物录入与智能拆分

- 支持对单件衣物图片进行 AI Autofill，自动生成类别、颜色、季节、材质等元信息。
- 支持全身图或上下装同图的智能拆分。
- Qwen 可用时优先使用视觉模型；不可用时回退到默认上下区域裁剪。

### 3. 搭配推荐

- 根据场景生成搭配建议，支持通勤、约会、周末、运动、派对、旅行、日常等场景。
- 推荐结果会结合衣橱单品、用户风格关键词、天气、颜色信号和历史互动进行排序。
- 支持喜欢、不喜欢、保存、分享、今日已穿等互动反馈。

### 4. AI 助手

- Chat Assistant：文本问答入口，可以询问穿搭建议，例如“今晚约会穿什么？”。
- Video Assistant：相机与语音增强入口，可以基于当前视频帧做衣物识别、穿搭检查和语音问答。
- 助手回答会尽量基于用户已有衣橱，而不是凭空推荐不存在的单品。

### 5. AI Studio

- Garment Intake：衣物处理预览、AI 元数据识别、智能拆分并保存到衣橱。
- Virtual Try-On：基于已选衣物生成试穿预览。
- Qwen Virtual Try-On：可选接入 DashScope/Qwen 图像编辑模型，生成更真实的试穿图。
- Daily Engine：结合城市天气和风格信号生成每日推荐。

### 6. 天气与风格信号

- 天气默认通过 Open-Meteo 获取实时数据。
- 支持手动输入温度和降雨状态作为回退。
- 可选通过 `JUHE_ALMANAC_API_KEY` 接入黄历/幸运色信号；未配置时使用本地派生逻辑。

## 技术栈

- 框架：Next.js 16 App Router
- 语言：TypeScript
- UI：React 19
- 样式：Tailwind CSS 4 + 全局 CSS 变量
- 图标：lucide-react
- 数据校验：Zod
- 测试：Vitest
- 代码检查：ESLint 9 + eslint-config-next
- 本地持久化：`data/closet.json`

主要依赖见 [package.json](./package.json)。

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境变量

复制示例文件：

```bash
cp .env.example .env
```

Windows PowerShell 可以使用：

```powershell
Copy-Item .env.example .env
```

如果只想跑本地 Demo，可以先不填写 API Key。没有外部 AI Key 时，项目会使用启发式逻辑或预览模式回退。

### 3. 启动开发服务器

```bash
npm run dev
```

默认访问：

```text
http://localhost:3000
```

### 4. 构建生产版本

```bash
npm run build
npm run start
```

## 环境变量

参考 [.env.example](./.env.example)。

| 变量名 | 是否必需 | 作用 |
| --- | --- | --- |
| `OPENAI_API_KEY` | 可选 | 启用 OpenAI Vision，用于视频帧分析、衣物识别等能力 |
| `OPENAI_VISION_MODEL` | 可选 | OpenAI 视觉模型名，默认示例为 `gpt-4o-mini` |
| `OPENAI_TEXT_MODEL` | 可选 | OpenAI 文本模型名，默认示例为 `gpt-4o-mini` |
| `DASHSCOPE_API_KEY` | 可选 | 启用 DashScope/Qwen，用于推荐文案、视觉识别、智能拆分、图像试衣 |
| `QWEN_TEXT_MODEL` | 可选 | Qwen 文本模型名，默认示例为 `qwen-plus` |
| `QWEN_VL_MODEL` | 可选 | Qwen 视觉模型名，默认示例为 `qwen-vl-max` |
| `QWEN_IMAGE_EDIT_MODEL` | 可选 | Qwen 图像编辑模型名，默认示例为 `qwen-image-edit` |
| `JUHE_ALMANAC_API_KEY` | 可选 | 接入黄历/幸运色信号，用于每日风格提示 |
| `OOTD_REPO_ROOT` | 可选 | 本地 OOTDiffusion 仓库路径，默认按 `../OOTDiffusion-main` 解析 |

没有配置外部服务时：

- 衣物处理会使用本地启发式结果。
- 智能拆分会使用默认裁剪区域。
- 虚拟试衣会使用 SVG/预览图回退。
- 每日天气会在实时天气失败时使用手动值或默认值。

## 页面路由

| 路由 | 页面 | 说明 |
| --- | --- | --- |
| `/` | 首页 Dashboard | 汇总衣橱统计、天气、今日推荐、长期未穿单品 |
| `/wardrobe` | 衣橱 | 查看、搜索、筛选、上传和删除衣物 |
| `/wardrobe/[id]` | 衣物详情 | 查看单件衣物、穿着记录和相关搭配 |
| `/outfits` | 搭配推荐 | 按场景浏览推荐搭配并记录反馈 |
| `/profile` | 个人资料 | 编辑姓名、城市、风格关键词 |
| `/studio` | AI Studio | 衣物处理、智能拆分、虚拟试衣、每日推荐 |
| `/chat-assistant` | 聊天助手 | 文本穿搭问答 |
| `/video-assistant` | 视频助手 | 相机、语音、视频帧分析 |
| `/assistant` | 重定向 | 自动跳转到 `/chat-assistant` |
| `/manual` | 使用手册 | 面向用户的操作指南 |

## 核心业务流程

### 衣物上传流程

```text
UploadPanel
  -> POST /api/garments
  -> createGarments()
  -> writeStore()
  -> data/closet.json
```

相关文件：

- [src/components/wardrobe/upload-panel.tsx](./src/components/wardrobe/upload-panel.tsx)
- [src/app/api/garments/route.ts](./src/app/api/garments/route.ts)
- [src/lib/queries.ts](./src/lib/queries.ts)
- [src/lib/store.ts](./src/lib/store.ts)

### 衣物 AI 处理流程

```text
AIStudio / UploadPanel
  -> POST /api/ai/garment-process
  -> processGarmentPhoto()
  -> Qwen/OpenAI/heuristic metadata
  -> preview result
```

相关文件：

- [src/components/studio/ai-studio.tsx](./src/components/studio/ai-studio.tsx)
- [src/app/api/ai/garment-process/route.ts](./src/app/api/ai/garment-process/route.ts)
- [src/lib/ai-engine.ts](./src/lib/ai-engine.ts)
- [src/lib/mock-art.ts](./src/lib/mock-art.ts)

### 智能拆分流程

```text
AIStudio
  -> POST /api/ai/garment-split
  -> analyzeGarmentSplitWithQwen()
  -> fallback buildTopBottomSplitCrops()
  -> save split garments
```

相关文件：

- [src/app/api/ai/garment-split/route.ts](./src/app/api/ai/garment-split/route.ts)
- [src/lib/ai-engine.ts](./src/lib/ai-engine.ts)
- [src/lib/client-image.ts](./src/lib/client-image.ts)

### 搭配推荐流程

```text
OutfitsPage / Dashboard / Assistant
  -> getRecommendations()
  -> buildOutfitRecommendations()
  -> rerankOutfitRecommendations()
  -> UI feedback state
```

相关文件：

- [src/app/outfits/page.tsx](./src/app/outfits/page.tsx)
- [src/app/api/recommendations/route.ts](./src/app/api/recommendations/route.ts)
- [src/lib/queries.ts](./src/lib/queries.ts)
- [src/lib/recommendations.ts](./src/lib/recommendations.ts)

### AI 助手流程

```text
VideoStylist
  -> POST /api/assistant/search
  -> assistantSearch()
  -> analyzeLiveFrame()
  -> buildOutfitRecommendations()
  -> refineAssistantReplyWithAI()
```

相关文件：

- [src/components/assistant/video-stylist.tsx](./src/components/assistant/video-stylist.tsx)
- [src/app/api/assistant/search/route.ts](./src/app/api/assistant/search/route.ts)
- [src/lib/frame-analysis.ts](./src/lib/frame-analysis.ts)
- [src/lib/ai-stylist.ts](./src/lib/ai-stylist.ts)

### 虚拟试衣流程

```text
AIStudio
  -> POST /api/ai/virtual-tryon
  -> buildTryOnWithOotd()
  -> buildTryOnFallback()
```

Qwen 图像编辑试衣：

```text
AIStudio
  -> POST /api/ai/qwen-tryon
  -> DashScope multimodal-generation
  -> generated image URL
```

相关文件：

- [src/app/api/ai/virtual-tryon/route.ts](./src/app/api/ai/virtual-tryon/route.ts)
- [src/app/api/ai/qwen-tryon/route.ts](./src/app/api/ai/qwen-tryon/route.ts)
- [src/lib/ootd-adapter.ts](./src/lib/ootd-adapter.ts)
- [src/lib/ai-engine.ts](./src/lib/ai-engine.ts)

### 每日推荐流程

```text
AIStudio
  -> POST /api/ai/daily-engine
  -> resolveDailyWeather()
  -> resolveStyleSignal()
  -> buildDailyEngine()
  -> recommendations + reminders
```

相关文件：

- [src/app/api/ai/daily-engine/route.ts](./src/app/api/ai/daily-engine/route.ts)
- [src/lib/weather.ts](./src/lib/weather.ts)
- [src/lib/style-signal.ts](./src/lib/style-signal.ts)
- [src/lib/ai-engine.ts](./src/lib/ai-engine.ts)

### 互动反馈流程

```text
Like / Save / Share / Dislike / Wore
  -> POST /api/interactions
  -> recordInteraction()
  -> buildInteractionState()
  -> recommendation rerank
```

相关文件：

- [src/hooks/use-interactions.ts](./src/hooks/use-interactions.ts)
- [src/app/api/interactions/route.ts](./src/app/api/interactions/route.ts)
- [src/lib/queries.ts](./src/lib/queries.ts)
- [src/lib/store.ts](./src/lib/store.ts)

## API 接口

### 衣橱

#### `GET /api/garments`

返回所有衣物卡片数据。

#### `POST /api/garments`

批量创建衣物。

请求体示例：

```json
{
  "garments": [
    {
      "name": "White linen shirt",
      "category": "TOP",
      "color": "White",
      "colorHex": "#f8f4ec",
      "pattern": "SOLID",
      "season": "SUMMER",
      "warmth": 2,
      "brand": "COS",
      "material": "Linen",
      "tags": ["minimal", "summer"],
      "notes": "Lightweight commute shirt",
      "imageUrl": "/garments/g-white-linen-shirt.jpg"
    }
  ]
}
```

#### `GET /api/garments/[id]`

返回单件衣物详情，包括相关搭配和穿着历史。

#### `DELETE /api/garments/[id]`

删除单件衣物，并清理相关搭配引用。

### 推荐

#### `GET /api/recommendations?occasion=COMMUTE`

按场景返回搭配推荐。`occasion` 支持：

```text
COMMUTE, DATE, WEEKEND, SPORT, PARTY, TRAVEL, EVERYDAY
```

### 用户资料

#### `GET /api/profile`

返回当前用户资料。

#### `PUT /api/profile`

更新当前用户资料。

请求体示例：

```json
{
  "name": "Mia",
  "city": "Shanghai",
  "styleKeywords": ["minimal", "soft tailoring", "easy polish"]
}
```

### 互动反馈

#### `GET /api/interactions`

返回当前互动状态。

#### `POST /api/interactions`

记录或切换互动。

请求体示例：

```json
{
  "type": "SAVE",
  "outfitId": "outfit-commute-001",
  "toggle": true
}
```

支持的 `type`：

```text
LIKE, SAVE, SHARE, DISLIKE, WORE
```

### AI 助手

#### `POST /api/assistant/search`

文本或视频帧穿搭问答。

请求体示例：

```json
{
  "query": "今天通勤穿什么？",
  "frameImageUrl": "data:image/jpeg;base64,..."
}
```

`frameImageUrl` 可选；提供后会尝试分析当前视频帧。

### AI Studio

#### `POST /api/ai/garment-process`

处理衣物图片并返回预览、元数据和下一步建议。

请求体示例：

```json
{
  "imageUrl": "data:image/jpeg;base64,...",
  "name": "linen shirt",
  "hint": "summer commute top"
}
```

#### `POST /api/ai/garment-split`

智能拆分一张图里的多件衣物。

请求体示例：

```json
{
  "imageUrl": "data:image/jpeg;base64,...",
  "hint": "top and bottom visible"
}
```

#### `POST /api/ai/body-parse`

生成身体解析预览。

请求体示例：

```json
{
  "pose": "front",
  "topColorHex": "#f8f4ec",
  "bottomColorHex": "#1f2937"
}
```

#### `POST /api/ai/virtual-tryon`

本地 OOTDiffusion 或预览模式虚拟试衣。

请求体示例：

```json
{
  "title": "Commute look",
  "garmentIds": ["g-sky-stripe-shirt", "g-navy-tailored-trousers"],
  "pose": "front",
  "preferRealModel": true,
  "modelImageUrl": "data:image/jpeg;base64,..."
}
```

#### `POST /api/ai/qwen-tryon`

调用 DashScope/Qwen 图像编辑模型生成试穿图。需要 `DASHSCOPE_API_KEY`。

请求体示例：

```json
{
  "personImageUrl": "data:image/jpeg;base64,...",
  "garmentImageUrls": ["data:image/jpeg;base64,..."],
  "garmentDescriptions": ["white linen shirt"],
  "prompt": "Generate a realistic try-on image."
}
```

#### `POST /api/ai/daily-engine`

生成天气驱动的每日推荐。

请求体示例：

```json
{
  "city": "Shanghai",
  "occasion": "COMMUTE",
  "useLiveWeather": true
}
```

手动天气模式：

```json
{
  "city": "Shanghai",
  "occasion": "COMMUTE",
  "useLiveWeather": false,
  "temperatureC": 22,
  "raining": false
}
```

## 数据存储

当前项目没有正式数据库，核心数据保存在：

- [data/closet.json](./data/closet.json)

该文件包含：

- `user`：演示用户资料。
- `garments`：衣物数据。
- `outfits`：预设搭配数据。
- `interactions`：用户互动记录。

读写封装位于：

- [src/lib/store.ts](./src/lib/store.ts)

业务查询与写入封装位于：

- [src/lib/queries.ts](./src/lib/queries.ts)

注意：上传图片目前可能以 Data URL 形式写入 `data/closet.json`，因此该文件可能变大。后续如果接入正式存储，建议将图片上传到对象存储，只在 JSON/数据库中保存 URL。

## 目录结构

```text
.
├── data/
│   └── closet.json              本地演示数据
├── docs/
│   └── report/                  报告图和测试证据
├── public/
│   ├── garments/                示例衣物图片
│   └── *.svg                    静态图标资源
├── scripts/
│   └── test_qwen_image_edit*.py Qwen 图像编辑调试脚本
├── src/
│   ├── app/                     Next.js 页面和 API 路由
│   ├── components/              页面组件、业务组件、UI 组件
│   ├── hooks/                   前端交互 Hook
│   └── lib/                     领域类型、数据层、推荐层、AI 适配层
├── .env.example                 环境变量示例
├── package.json                 依赖和脚本
├── vitest.config.ts             Vitest 配置
└── tsconfig.json                TypeScript 配置
```

## 关键文件速查

### 页面与布局

- [src/app/layout.tsx](./src/app/layout.tsx)：全局 HTML、元信息、Provider、AppShell。
- [src/components/shell/app-shell.tsx](./src/components/shell/app-shell.tsx)：整体布局、导航、主题/语言入口。
- [src/components/providers/preferences-provider.tsx](./src/components/providers/preferences-provider.tsx)：前端主题和语言偏好，写入 `localStorage`。

### 首页

- [src/app/page.tsx](./src/app/page.tsx)：首页路由，读取 Dashboard 数据。
- [src/components/home/home-dashboard.tsx](./src/components/home/home-dashboard.tsx)：首页统计、天气、推荐和重点单品。

### 衣橱

- [src/app/wardrobe/page.tsx](./src/app/wardrobe/page.tsx)：衣橱页面路由。
- [src/components/wardrobe/wardrobe-page.tsx](./src/components/wardrobe/wardrobe-page.tsx)：衣橱列表、筛选、排序、空状态。
- [src/components/wardrobe/upload-panel.tsx](./src/components/wardrobe/upload-panel.tsx)：上传衣物、AI Autofill、提交表单。
- [src/components/wardrobe/garment-tile.tsx](./src/components/wardrobe/garment-tile.tsx)：衣物卡片。
- [src/components/wardrobe/garment-detail-page.tsx](./src/components/wardrobe/garment-detail-page.tsx)：衣物详情页。

### 搭配

- [src/app/outfits/page.tsx](./src/app/outfits/page.tsx)：按场景读取搭配推荐。
- [src/components/outfits/outfits-page.tsx](./src/components/outfits/outfits-page.tsx)：搭配列表和互动按钮。

### AI 助手

- [src/app/chat-assistant/page.tsx](./src/app/chat-assistant/page.tsx)：聊天助手入口。
- [src/app/video-assistant/page.tsx](./src/app/video-assistant/page.tsx)：视频助手入口。
- [src/components/assistant/video-stylist.tsx](./src/components/assistant/video-stylist.tsx)：聊天/视频助手核心组件。
- [src/app/api/assistant/search/route.ts](./src/app/api/assistant/search/route.ts)：助手问答 API。

### AI Studio

- [src/app/studio/page.tsx](./src/app/studio/page.tsx)：AI Studio 页面路由。
- [src/components/studio/ai-studio.tsx](./src/components/studio/ai-studio.tsx)：衣物处理、智能拆分、试衣和每日推荐工作台。
- [src/app/api/ai/garment-process/route.ts](./src/app/api/ai/garment-process/route.ts)：衣物处理 API。
- [src/app/api/ai/garment-split/route.ts](./src/app/api/ai/garment-split/route.ts)：智能拆分 API。
- [src/app/api/ai/virtual-tryon/route.ts](./src/app/api/ai/virtual-tryon/route.ts)：本地 OOTDiffusion/预览试衣 API。
- [src/app/api/ai/qwen-tryon/route.ts](./src/app/api/ai/qwen-tryon/route.ts)：Qwen 图像编辑试衣 API。
- [src/app/api/ai/daily-engine/route.ts](./src/app/api/ai/daily-engine/route.ts)：每日推荐 API。

### 业务与 AI 层

- [src/lib/domain.ts](./src/lib/domain.ts)：领域枚举，如衣物类别、图案、季节、场景、主题、语言。
- [src/lib/types.ts](./src/lib/types.ts)：项目共享 TypeScript 类型。
- [src/lib/content.ts](./src/lib/content.ts)：中英文文案、颜色、场景、类别标签。
- [src/lib/store.ts](./src/lib/store.ts)：本地 JSON 读写和数据标准化。
- [src/lib/queries.ts](./src/lib/queries.ts)：核心业务查询与写入。
- [src/lib/recommendations.ts](./src/lib/recommendations.ts)：推荐生成、评分、去重、个性化重排。
- [src/lib/ai-engine.ts](./src/lib/ai-engine.ts)：衣物处理、人体解析、试衣预览、每日推荐整合。
- [src/lib/ai-stylist.ts](./src/lib/ai-stylist.ts)：AI 文案增强和助手回答优化。
- [src/lib/frame-analysis.ts](./src/lib/frame-analysis.ts)：视频帧分析，支持模型调用与启发式回退。
- [src/lib/ootd-adapter.ts](./src/lib/ootd-adapter.ts)：本地 OOTDiffusion 适配层。
- [src/lib/weather.ts](./src/lib/weather.ts)：Open-Meteo 天气查询和回退逻辑。
- [src/lib/style-signal.ts](./src/lib/style-signal.ts)：每日风格/幸运色信号。
- [src/lib/client-image.ts](./src/lib/client-image.ts)：前端图片读取、裁剪、主色估计和分享卡生成。
- [src/lib/mock-art.ts](./src/lib/mock-art.ts)：生成本地 SVG 预览图。

## 开发命令

| 命令 | 说明 |
| --- | --- |
| `npm run dev` | 启动本地开发服务器 |
| `npm run build` | 构建生产版本 |
| `npm run start` | 启动生产服务器 |
| `npm run lint` | 运行 ESLint |
| `npm run test` | 运行 Vitest 测试 |
| `npm run coverage` | 运行 Vitest 覆盖率并生成 `coverage/` 报告 |

## 测试与质量检查

运行单元测试：

```bash
npm run test
```

运行覆盖率：

```bash
npm run coverage
```

运行代码检查：

```bash
npm run lint
```

运行生产构建：

```bash
npm run build
```

当前测试主要覆盖：

- 推荐查询与业务逻辑。
- AI 引擎启发式逻辑。
- 天气解析与回退。
- 客户端图片处理辅助函数。
- API 路由基础行为。

测试文件示例：

- [src/lib/queries.test.ts](./src/lib/queries.test.ts)
- [src/lib/ai-engine.test.ts](./src/lib/ai-engine.test.ts)
- [src/lib/ai-stylist.test.ts](./src/lib/ai-stylist.test.ts)
- [src/lib/client-image.test.ts](./src/lib/client-image.test.ts)
- [src/lib/weather.test.ts](./src/lib/weather.test.ts)
- [src/app/api/routes.test.ts](./src/app/api/routes.test.ts)

报告相关材料位于：

- [docs/report/testing-evidence-notes.md](./docs/report/testing-evidence-notes.md)
- [docs/report/test-run-output.txt](./docs/report/test-run-output.txt)
- [docs/report/figure1-context-model.puml](./docs/report/figure1-context-model.puml)
- [docs/report/figure2-interaction-model.puml](./docs/report/figure2-interaction-model.puml)
- [docs/report/figure3-structural-model.puml](./docs/report/figure3-structural-model.puml)

## AI 能力说明

### 启发式回退

项目默认保留本地启发式逻辑，因此即使没有 API Key，也能完成大部分 Demo 流程：

- 根据图片提示、颜色、类别规则生成衣物元数据。
- 用 SVG 生成衣物、人体解析、平铺图和试衣预览。
- 用规则生成搭配和助手回答。

### OpenAI Vision

配置 `OPENAI_API_KEY` 后，视频帧分析和部分衣物识别流程可以调用 OpenAI Vision。

相关入口：

- [src/lib/frame-analysis.ts](./src/lib/frame-analysis.ts)
- [src/lib/ai-engine.ts](./src/lib/ai-engine.ts)

### DashScope / Qwen

配置 `DASHSCOPE_API_KEY` 后，可启用：

- 推荐和助手文案增强。
- 衣物图片识别。
- 全身图智能拆分。
- Qwen 图像编辑虚拟试衣。

相关入口：

- [src/lib/ai-stylist.ts](./src/lib/ai-stylist.ts)
- [src/lib/ai-engine.ts](./src/lib/ai-engine.ts)
- [src/app/api/ai/qwen-tryon/route.ts](./src/app/api/ai/qwen-tryon/route.ts)

### OOTDiffusion

`/api/ai/virtual-tryon` 支持优先调用本地 OOTDiffusion 仓库。

配置方式：

```env
OOTD_REPO_ROOT=../OOTDiffusion-main
```

如果本地仓库不可用、输入图片不满足条件或执行失败，会自动回退到预览模式，并在返回结果的 `warnings` 中说明原因。

## 常见问题

### 1. 终端提示已有 Next dev server 正在运行

说明同一项目目录已有开发服务器。可以直接打开终端提示的端口，或结束旧进程后重启：

```powershell
taskkill /PID <PID> /F
npm run dev
```

### 2. 没有 API Key 能不能运行？

可以。项目会使用启发式逻辑和预览模式回退，只是模型识别、Qwen 试衣、AI 文案增强等能力会受限。

### 3. 天气接口失败怎么办？

`resolveDailyWeather()` 会按优先级回退：

1. Open-Meteo 实时天气。
2. 手动输入温度和降雨状态。
3. 默认基线：18 摄氏度、无雨。

### 4. 为什么 `data/closet.json` 变得很大？

上传图片可能以 Base64 Data URL 保存到本地 JSON 中。Demo 阶段这样最简单，但正式环境建议改为对象存储或文件上传服务。

### 5. 修改衣物字段要改哪里？

通常需要同步修改：

- [src/lib/domain.ts](./src/lib/domain.ts)：枚举或领域常量。
- [src/lib/types.ts](./src/lib/types.ts)：共享类型。
- [src/lib/store.ts](./src/lib/store.ts)：存储结构和标准化。
- [src/app/api/garments/route.ts](./src/app/api/garments/route.ts)：Zod 入参校验。
- [src/components/wardrobe/upload-panel.tsx](./src/components/wardrobe/upload-panel.tsx)：前端表单。

### 6. 新增一个页面要改哪里？

一般步骤：

1. 在 `src/app/<route>/page.tsx` 新增 App Router 页面。
2. 在 `src/components/<feature>/` 新增对应业务组件。
3. 如需导航入口，修改 [src/components/shell/app-shell.tsx](./src/components/shell/app-shell.tsx)。
4. 如需数据，优先在 [src/lib/queries.ts](./src/lib/queries.ts) 增加业务函数。

## 后续可扩展方向

- 接入正式数据库，例如 PostgreSQL + Prisma。
- 增加登录、注册和多用户数据隔离。
- 将图片从 JSON 中迁移到对象存储。
- 引入真实服装分割、人体解析、兼容性评分和试衣模型。
- 增加移动端 App 或 PWA 离线能力。
- 为 API 增加鉴权、限流和错误追踪。
- 增加端到端测试，覆盖上传、推荐、反馈和试衣主流程。
- 将推荐逻辑拆成可配置策略，便于 A/B 测试。

## 推荐阅读顺序

第一次接手项目时，建议按下面顺序阅读：

1. [src/app/layout.tsx](./src/app/layout.tsx)
2. [src/components/shell/app-shell.tsx](./src/components/shell/app-shell.tsx)
3. [src/lib/domain.ts](./src/lib/domain.ts)
4. [src/lib/types.ts](./src/lib/types.ts)
5. [src/lib/store.ts](./src/lib/store.ts)
6. [src/lib/queries.ts](./src/lib/queries.ts)
7. [src/lib/recommendations.ts](./src/lib/recommendations.ts)
8. [src/components/wardrobe/wardrobe-page.tsx](./src/components/wardrobe/wardrobe-page.tsx)
9. [src/components/studio/ai-studio.tsx](./src/components/studio/ai-studio.tsx)
10. [src/components/assistant/video-stylist.tsx](./src/components/assistant/video-stylist.tsx)

这样可以比较快地理解“页面层 -> 业务层 -> 推荐层 -> AI 适配层 -> 本地存储”的整体关系。

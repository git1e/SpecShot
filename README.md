# SpecShot · 纯前端证件照工具

Vite + React + TypeScript + Tailwind CSS 实现的单页证件照工具。所有图片处理都在浏览器内完成，
照片不会上传到任何服务器。

## 功能

- **上传与预处理**：支持 JPG / PNG / HEIC(HEIF)，HEIC 自动转 JPG，按 EXIF 方向摆正，导出时清除元数据
- **规格库**：`public/specs.json` 驱动，内置一寸 / 小一寸 / 大一寸 / 二寸 / 小二寸 / 护照 / 港澳通行证 /
  申根签证 / 美国签证 / 日本签证 / 英国签证 / 教师资格证 / 四六级 / 计算机等级 / 公务员 / 考研 /
  社保卡 / 驾驶证 / 简历头像，并支持自定义像素
- **人脸检测**：MediaPipe FaceDetector（BlazeFace），自动计算头部占比与眼睛高度并居中裁剪
- **抠图换底**：`@imgly/background-removal` 本地推理，支持白底 / 蓝底 / 红底 / 灰底 / 自定义 RGB / 透明
- **手动微调**：拖动、滚轮、双指缩放，实时显示头高占比与眼睛位置，可 90° 旋转、显示参考线
- **压缩到指定 KB**：二分查找 JPEG 质量，必要时用 COM 段补足体积，写入 DPI 标记
- **结果校验**：像素尺寸、文件大小、背景色采样、头部高度占比、眼睛高度、水平居中、DPI、EXIF
- **导出**：JPG（命中目标 KB 区间）/ PNG（可透明）/ 排版打印（5 寸、6 寸、A4，带裁切标记）
- **移动端可用**：响应式布局，触摸拖动与双指缩放

## 快速开始

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # 产物在 dist/
npm run preview
```

`predev` / `prebuild` 会把 `@mediapipe/tasks-vision/wasm` 中的 Vision wasm 同步到
`public/mediapipe/wasm`（该目录已加入 `.gitignore`，重新安装依赖后自动生成）。

## 生产环境部署与使用

### 构建与产物

```bash
npm ci                 # 按 lockfile 安装
npm run build          # prebuild 自动同步 wasm，产物输出到 dist/
npm run preview        # 本地验证生产产物（http://localhost:4173）
```

`dist/` 是纯静态站点，没有 Node 服务端依赖，可直接放到任意静态托管（Nginx、OSS/COS + CDN、
Vercel、Netlify、Cloudflare Pages、GitHub Pages 等）。

产物要点：

- `dist/assets/*` 文件名带 hash，可长期强缓存
- `dist/specs.json` 运行时 `fetch`（`cache: 'no-cache'`），改规格只需替换该文件，无需重新构建
- `dist/sw.js` 负责模型缓存，必须让浏览器能拿到新版本，不能长缓存
- `dist/mediapipe/wasm/*.wasm` 约 14MB，必须返回 `Content-Type: application/wasm`

### Nginx 示例

```nginx
server {
  listen 443 ssl http2;
  server_name photo.example.com;
  root /var/www/specshot;
  index index.html;

  # 入口、SW、规格库不缓存，保证发版即生效
  location = /index.html { add_header Cache-Control "no-cache"; }
  location = /sw.js      { add_header Cache-Control "no-cache"; }
  location = /specs.json { add_header Cache-Control "no-cache"; }

  # 带 hash 的静态资源
  location /assets/ { add_header Cache-Control "public, max-age=31536000, immutable"; }

  # MediaPipe wasm 需要正确的 MIME
  location /mediapipe/ {
    types { application/wasm wasm; }
    add_header Cache-Control "public, max-age=2592000";
  }

  location / { try_files $uri $uri/ /index.html; }
}
```

### 部署到子路径

站点挂在子目录（如 `https://example.com/photo/`）时，构建指定 base 即可：

```bash
npm run build -- --base=/photo/
```

`specs.json`、`sw.js`、wasm 路径都通过 `import.meta.env.BASE_URL` 拼接，Service Worker 的 scope
也会跟随子路径，无需改代码。

### 生产环境使用流程

1. 打开站点（首次使用需联网下载人脸模型约 230KB、抠图快速模型约 5MB，此后走本地缓存）
2. 上传照片（JPG / PNG / HEIC，≤30MB），等待顶部「读取 → 人脸 → 抠图 → 压缩」全部变绿
3. 选择规格 → 选择背景 → 拖动 / 双指缩放微调 → 确认校验结果无红色项
4. 「下载 JPG」得到符合像素与 KB 区间的成品；需要冲印时用「排版打印」导出 5 寸 / 6 寸 / A4 拼版图
5. 页面刷新即清空内存中的照片，不落盘、不上传

### 网络与安全上下文要求

| 域名 | 用途 | 是否必须 |
| --- | --- | --- |
| 本站域名 | 静态资源、wasm、规格库 | 必须 |
| `storage.googleapis.com` | 人脸检测模型（约 230KB） | 首次必须 |
| `staticimgly.com` | 抠图模型与推理资源（5MB / 43MB） | 首次必须 |

- **必须 HTTPS**（或 localhost）：Service Worker、模型持久缓存只在安全上下文生效，否则退化为普通 HTTP 缓存
- 内网 / 严格防火墙环境需把上述域名加入白名单，或改为自托管模型（见「已知限制」）
- 当前未开启 COOP/COEP 跨域隔离，ONNX 以单线程运行；开启虽可提速，但会拦截未带 CORP 头的第三方
  CDN 资源，需先把模型与推理资源全部自托管

### 发版与缓存失效

- 前端代码改动：`assets` 文件名变化，无需手动清缓存
- 只改规格库：替换 `specs.json` 即可
- 升级抠图依赖 / 模型：同时提升 `public/sw.js` 中的 `CACHE_NAME`（`specshot-assets-v1` → `v2`），
  否则旧缓存会继续命中
- 升级 `@mediapipe/tasks-vision`：`npm run build` 会重新同步 wasm，同时提升
  `src/lib/face.ts` 中的 `specshot-model-cache-v1` 版本号

### 上线自检清单

- [ ] 真实设备验证：iOS Safari 与 Android Chrome 各上传一张 HEIC、一张 JPG
- [ ] 断网后刷新，确认模型已缓存、抠图仍可用
- [ ] 用图片工具核对导出文件的像素、DPI、体积与规格一致
- [ ] 排版图按 100% 实际大小打印，尺子量 25×35mm 是否准确
- [ ] `curl -I https://<域名>/mediapipe/wasm/vision_wasm_internal.wasm` 返回 `application/wasm`
- [ ] 隐私模式下打开，确认无 JS 报错（SW 不可用时不影响主流程）

### 常见问题

- **抠图一直转圈**：多为 `staticimgly.com` 被网络拦截，看 DevTools Network 是否有失败请求；可切换「快速模型」重试
- **提示未检测到人脸**：`storage.googleapis.com` 不通或 wasm 未随构建发布；此时会退化为居中裁剪，仍可手动微调
- **Service Worker 未注册**：非 HTTPS / 非 localhost，或浏览器隐私模式，属预期降级
- **导出的 JPG 不在目标区间**：目标区间本身不可达（如 144×192 还要求 5KB 以下），校验会标红并显示实际体积
- **打印出来尺寸不对**：打印驱动默认「适合页面」缩放，必须选择 100% / 实际大小

## 目录结构

```
public/
  specs.json              规格库（运行时 fetch，新增规格无需改代码）
  sw.js                   模型 / wasm 的 cache-first 缓存
src/
  App.tsx                 状态编排：解码 → 人脸 → 抠图 → 合成 → 压缩 → 校验
  lib/
    specs.ts              规格库加载与自定义规格
    image.ts              HEIC 转换、EXIF、画布工具、下载
    face.ts               MediaPipe 人脸检测（模型缓存于 Cache Storage）
    matting.ts            @imgly 抠图（按画布缓存结果）
    crop.ts               自动构图与手动微调
    compose.ts            背景合成与背景色采样
    compress.ts           KB 区间压缩、COM 补足、DPI 写入
    validate.ts           导出校验
    layout.ts             排版打印
  components/             UI 组件
```

## 处理流水线

1. `prepareImage()` 解码文件：HEIC → JPG，最长边限制到 2000px，透明像素压平到白底
2. `detectFace()` 得到人脸框与眼睛关键点，换算出发顶、下巴与头部高度
3. `removeBackground()` 在整张工作副本上抠图（只跑一次，后续裁剪/换底复用）
4. `computeCrop()` 依据 `headRatio.target` 与 `eyeLine.target` 计算裁剪框，再叠加用户微调并约束在画面内
5. `renderComposed()` 在规格目标尺寸画布上先铺背景色再绘制人像
6. `encodeJpegWithinRange()` 二分质量，低于下限时插入 JPEG COM 段补足体积，并写入 JFIF DPI
7. `validateExport()` 读取导出结果，采样背景色、比对比例与人脸位置

## 规格库 JSON

```jsonc
{
  "id": "cn-1inch",
  "name": "一寸",
  "group": "common",              // 分组 id，对应 groups
  "widthPx": 295,
  "heightPx": 413,
  "dpi": 300,
  "mm": { "width": 25, "height": 35 },
  "background": { "allowed": ["white", "blue", "red"], "default": "white" },
  "face": {
    "headRatio": { "min": 0.6, "max": 0.7, "target": 0.66 },  // 发顶到下巴 / 照片高度
    "eyeLine": { "min": 0.38, "max": 0.48, "target": 0.43 },   // 眼睛距顶部 / 照片高度
    "centerTolerance": 0.03
  },
  "file": { "format": "jpg", "minKB": 15, "maxKB": 100 },
  "notes": "展示在规格面板底部的说明"
}
```

新增规格只需在 `specs.json` 的 `specs` 数组追加一项；`groups` 里没有的分组会自动创建。

## 模型与缓存

- 人脸检测：`blaze_face_short_range.tflite`（约 230KB），首次下载后写入 Cache Storage `specshot-model-cache-v1`
- MediaPipe wasm：本地托管，由 Service Worker 缓存
- 抠图模型：`isnet_quint8`（约 5MB，默认）/ `isnet_fp16`（约 43MB，精细），从 `staticimgly.com` 加载，
  由 Service Worker `specshot-assets-v1` 缓存，二次使用直接从本地读取
- 模型均为懒加载：只有上传照片并开启抠图时才发起请求

> Service Worker 需要 HTTPS 或 localhost，其他环境会自动降级为浏览器 HTTP 缓存。

## 已知限制

- HEIC 依赖浏览器内解码，超大 HEIC（>30MB）可能较慢
- 抠图质量取决于所选模型，快速模型在复杂背景（发丝、阴影）边缘略粗糙，可切换精细模型
- 头部高度由人脸框高度按经验系数估算，个体差异会造成少量偏差，可用微调修正
- 浏览器端无法控制打印机的缩放，排版图请按 100% 比例打印
- 完全离线 / 内网部署需要自托管模型：把抠图资源目录配到 `@imgly/background-removal` 的 `publicPath`，
  并把 `src/lib/face.ts` 的 `MODEL_URL` 换成本地文件地址

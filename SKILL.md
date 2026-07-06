---
name: product-scene-image-gen
description: |
  Generate marketing-ready scene/lifestyle images from a product reference photo
  by combining product analysis, structured prompt assembly, and the
  matrix_generate_image MCP tool (image-to-image mode). Use this skill whenever
  the user wants a product placed into a real-world scene — Instagram-style
  picnic shot, retail shelf render, holiday gift moment, on-the-go usage shot,
  etc. Triggers on phrases like "生场景图", "把产品放进场景", "product scene",
  "lifestyle shot", "marketing image for this product", "野餐/派对/柜台 场景",
  "把这个产品拍出 IG 风格". Do NOT use for: producing white-background product
  catalog shots (the SOP needs a scene component), editing/retouching an
  existing image, generating purely text-to-image without a product reference,
  or batch generation of unrelated images.
---

# Product Scene Image Gen

End-to-end pipeline that turns one product photo into a small set of marketing
scene images. The model orchestrates the workflow; the bundled Node.js script
handles the deterministic batched image generation + download.

## Inputs to collect

- **产品图（必传）** —— 1 张产品清晰照，建议白底或干净背景，本地路径或 URL
- **场景参考图（可选）** —— 1 张用户想要的氛围/构图/光影参考图，本地路径或 URL
- **场景数量（可选，默认 3）** —— 用户希望生成几个不同场景
- **每场景变体数（可选，默认 2）** —— 每个场景出几张候选
- **平台/调性（可选，默认 `instagram-pinterest-aesthetic`）** —— 从
  `references/scene-matrix.md` 调性字典挑
- **prompt 语言（可选，默认 `en`）** —— `en` 适合海外营销（默认），
  `zh` 适合国内场景（image model 对中文响应弱，仅在用户明确要求时使用）
- **fail_strategy（可选，默认 `keep_best`）** —— 见 Step 6
- **输出目录（可选）** —— 默认 `~/.mavis/scene-image-output/<timestamp>/`

如果产品图非白底、模糊或被裁切，先和用户确认是否换图；勉强用会导致后续
prompt 拼装跑偏。如果产品图来自 picsum 等占位源（不是真产品图），脚本
会在 manifest 里标 `placeholder_input: true`，prompt 里要更详细地文字描述
产品视觉特征，否则模型会自由发挥。

## Procedure

### Step 1 — 解析产品图（模型直接做）

读完产品图后输出**产品画像 schema**：

```
{
  "category": "<品类，如 sushi-tray / bento-box / cake-box / general>",
  "material": "<材质，如 transparent plastic / paper / aluminum>",
  "shape": "<形状，如 rectangular / round / compartmentalized>",
  "capacity": "<容量表述，如 4-row / 6-compartment>",
  "visual_features": ["金色日式花纹", "防雾高透盖", "..."],
  "use_case": ["外卖", "便当", "派对", "..."],
  "color_palette": ["金", "黑", "红", "透明"],
  "texture": ["光滑", "磨砂", "哑光"]
}
```

视觉特征和适配场景会直接影响后续 prompt 的"产品主体"和"场景道具"段。

### Step 2 — 选择场景

按运行模式分两条路：

- **交互场景**（用户在 IM/CLI 对话里手动触发）→ 从
  `references/scene-matrix.md` 按 `category` + `use_case` 匹 3 个候选场景，
  把候选名 + 1 行视觉描述列给用户，让他选 1-3 个。用户不确认就直接跑，会
  和"想要的氛围"错位。

- **程序化跑批场景**（在 eval / 批处理脚本里调用，无用户在场）→ 默认
  按 `use_case` 字段全覆盖匹 3 个场景（`min(matched, 3)`），跳过用户确认。
  触发条件：调用方明确传入 `mode: programmatic` 或 `auto_select: true`。

如果用户给了场景参考图（不管哪种模式）→ 从图中提取：场景类型、光影、
视角、主道具，直接用这些作为 prompt 素材，不走场景字典。

### Step 3 — 拼 prompt（模型直接做）

按 `references/prompt-template.md` 的 5 段结构拼接：

1. **产品主体**（product anchor）：含视觉特征关键词，让模型认出是这个产品
2. **场景道具**（scene props）：主道具 + 次道具
3. **光影**（lighting）：光类型 + 阴影描述
4. **视角**（camera angle）：视角类型 + 构图关键词
5. **风格标签**（aesthetic tags）：平台/调性 + 画质关键词

每个场景出 N 个变体（默认 2），变体之间**只微调第 3-5 段**（光影/视角/
风格），**第 1-2 段保持一致**——这样既保证产品主体不变，又给候选留梯度。

### Step 4 — 批量出图（调脚本）

调用 `scripts/generate_scenes.mjs`：

```bash
node ~/.mavis/skills/product-scene-image-sop/scripts/generate_scenes.mjs \
  --prompts '<JSON array>' \
  --product-url '<产品图 URL 或本地路径转的 CDN URL>' \
  --output-dir '<输出目录>' \
  --aspect-ratio '4:5' \
  --resolution '2K' \
  --prompt-language 'en' \
  --fail-strategy 'keep_best'
```

**关键点**：
- 产品图走 `input_urls`（image-to-image 模式），这是产品一致性的核心
  —— 不传产品图的话，模型会自由发挥出"另一个产品"
- aspect_ratio 默认 `4:5`（IG portrait 推荐），不是 `1:1` —— 出片后直接
  适配 IG feed。需要方形发 Pinterest 时改成 `1:1`
- 脚本会落盘 PNG + 写 `manifest.json`（每张图的 prompt / URL / 时间戳）
- 脚本输出 JSON 到 stdout，模型读这个 JSON 拿本地路径
- **重要**：`matrix_generate_image` 返回的 `output_url` 实际可能是**本地文件
  路径**（如 `/Users/yezery/Desktop/manluen-product-gen/matrix-media-xxx.png`），
  不是公网 CDN URL。脚本已经处理：检测到本地路径自动 `copyFile` 到
  `output-dir`，远程 URL 才走 `fetch` 下载。如果脚本检测到 `output_url` 是
  `https://cdn.hailuoai.com/...` 才是真 CDN，否则在 manifest 标 `is_local: true`

### Step 5 — 自检（模型直接做）

对每张出图按两个维度评估（1-5 分）：

| 维度 | 判定 |
|---|---|
| **产品一致性** | 形状、材质、视觉特征是不是和原图对得上 |
| **场景还原度** | 场景类型、光影、视角是不是和 prompt 描述一致 |

门槛：两个维度都 ≥ 4 才算合格。低于 4 → 进 Step 6 重抽。

### Step 6 — 重抽（最多 3 轮）

针对不合格的图，调整 prompt：

- **产品一致性差** → 在"产品主体"段加强视觉特征关键词，或增加
  `strictly preserve the original product shape and texture` 类约束
- **场景还原度差** → 强化"场景道具"段的具体名词（不要 "some food"，要
  "sushi rolls and sashimi"）

把调整后的 prompt 重新跑 Step 4，最多 3 轮。3 轮后仍不合格 → 按
`fail_strategy` 参数决定：

| 模式 | 行为 |
|---|---|
| `keep_best`（默认） | 把当前最佳图给用户 + 说明哪些维度不达标，让用户决策 |
| `discard` | 不合格图直接丢弃，manifest 标 `discarded: true`，合格图照常交付 |
| `prompt_only` | 跳过实际出图，只把 prompt 清单写进 manifest，用户手动跑 MJ/SD |

`prompt_only` 适合：API 额度用完 / matrix MCP 临时不可用 / 用户想要更精细
控制生成参数。

### Step 7 — 输出图集（模型直接做）

最终给用户：
- 用 `<media />` 标签直接展示合格图
- 每张图附 1 行说明（场景名 + prompt 核心 token）
- manifest.json 路径，方便用户后续追加/调整

## Output contract

- **目录结构**：`<output-dir>/scene-NN.png` + `<output-dir>/manifest.json`
- **manifest.json 字段**：`index, prompt, cdn_url, local_path, product_input_url, timestamp`
- **用户消息**：必须用 `<media src="/absolute/path/to/scene-NN.png" />` 展示
  图片，不能只贴本地路径（用户看不到）

## Failure handling

- **matrix MCP 调用失败** → 重试 1 次（网络波动常见），仍失败 → 把错误
  原样回报用户，问要不要降级（只生成 prompt 让用户手动跑 MJ/SD）
- **产品图非 URL** → 脚本要求 URL 形式。模型需要先调 `matrix_upload_to_cdn`
  把本地路径转成 CDN URL，或让用户提供 URL
- **下载 CDN 图失败** → 单张失败不影响其他张；失败的图在 manifest 里标
  `download_failed: true` 即可，不要整体报错
- **3 轮自检不过** → 不死循环，把当前最佳 + 失败原因给用户，让他决策
- **用户没指定输出目录** → 用 `~/.mavis/scene-image-output/<ISO timestamp>/`

## Platform notes

### macOS / Linux

- Node 18+ 内置 `fetch`，无需 polyfill
- `mavis mcp call` 走 `$PATH` 里的 `mavis` 可执行文件
- matrix_generate_image 返回的 `output_url` 默认落到 `~/Desktop/` 下的
  `matrix-media-<timestamp>-<hash>.png`（用户当前配置的工作区）
- 脚本默认输出目录是绝对路径，建议直接给完整路径避免相对路径歧义

### Windows (win32)

- 本 skill 的脚本是纯 Node.js（`generate_scenes.mjs`），不依赖 shell 特性
- 用 `node` 直接跑即可，`fetch` API 在 Node 18+ 内置
- `mavis mcp call` 在 Windows 上同样可用
- `mkdirSync` / `writeFileSync` 走 Node fs，路径分隔符无影响

## Examples

详见 `references/example-WL05.md` —— 一个真实的"寿司外卖盒 → IG 野餐
场景"跑通过程，作为本 SOP 的 few-shot 参考。
# Prompt 结构化模板

每个场景 prompt 由 **5 个 token 块** 拼接而成，顺序固定。变体之间只微调
第 3-5 段（光影/视角/风格），第 1-2 段（产品主体/场景道具）保持一致——
这是保证"产品不变、场景变体"的核心约束。

## 1. 产品主体（product anchor）

作用：让模型识别这就是那个产品，而不是自由发挥出另一个产品。

格式：`<产品类型> with <视觉特征关键词 1> and <视觉特征关键词 2>`

**强约束后缀**（建议在 product anchor 末尾固定加上）：
`strictly preserving the original product shape, proportions, material, and printed patterns`

例（寿司盒）：
> `a transparent plastic sushi tray with gold Japanese-style patterns on the bottom and an anti-fog clear lid, strictly preserving the original product shape, proportions, material, and printed patterns`

## 2. 场景道具（scene props）

作用：定义场景的"画面内容物"——主角产品 + 周围搭配。

格式：`<主道具> + <次道具 1> + <次道具 2>`

主道具 = 产品所在的核心平面（如 picnic blanket / counter / table）。
次道具 = 强化场景氛围的搭配物（如 chopsticks / soy sauce / cherry blossoms）。

避免抽象词（"some food", "nice things"）—— 用具体名词（"sushi rolls and sashimi"）。

## 3. 光影（lighting）

作用：决定画面的"时间感"和"情绪基调"。

格式：`<光类型> + <阴影/反射描述>`

常见组合：

| 调性 | 光类型 | 阴影描述 |
|---|---|---|
| 落日野餐 | golden hour sunlight | long dramatic shadows |
| 居酒屋 | warm ambient interior lighting | soft glow on wood |
| 樱花季 | soft diffused daylight | gentle petal shadows |
| 商务正式 | clean studio lighting | minimal shadows |
| 节日喜庆 | bright festive lighting | colorful highlights |
| 烟火气 | natural kitchen lighting | realistic shadows |

## 4. 视角（camera angle）

作用：定义"取景框怎么放"。

格式：`<视角类型> + <构图关键词>`

常见组合：

| 视角 | 适用场景 |
|---|---|
| top-down flat lay view | 摆盘、产品矩阵展示 |
| 45-degree angle shot | 单品细节、产品质感 |
| eye-level side view | 柜台、货架、人手拿 |
| close-up macro | 材质纹理、细节质感 |
| over-the-shoulder | 模拟第一人称使用 |

构图关键词：perfectly organized / single product centerpiece / symmetrical arrangement

## 5. 风格标签（aesthetic tags）

作用：给模型一个"风格坐标系"，让它知道往哪个方向渲。

格式：`<平台/调性> + <画质关键词>`

按场景字典里的调性名匹配，详见 `references/scene-matrix.md` 的调性段落。

常见组合：

| 调性 | 风格标签 |
|---|---|
| instagram-pinterest-aesthetic | Instagram aesthetic, Pinterest trending, ultra-detailed, professional food photography |
| b2b-formal | clean studio shot, catalog style, high clarity, neutral background |
| festive | bright vibrant colors, holiday mood, joyful atmosphere |
| cozy-domestic | warm natural lighting, homey texture, lifestyle photography |

---

## 完整 prompt 拼接示例

```
<a product anchor>,
<a scene props>,
<a lighting>,
<a camera angle>,
<aesthetic tags>
```

**示例：WL-05 寿司盒 × 落日野餐场景**

```
a transparent plastic sushi tray with gold Japanese-style patterns on the bottom and an anti-fog clear lid, strictly preserving the original product shape, proportions, material, and printed patterns, placed on a chic linen picnic blanket on lush green grass, surrounded by fresh sushi rolls, chopsticks, and a small soy sauce dish, golden hour sunlight casting long dramatic shadows across the scene, top-down flat lay view with perfectly organized arrangement, Instagram aesthetic, Pinterest trending, ultra-detailed, professional food photography
```

**变体生成规则（同场景不同变体）**：
- 变体 1（基准）：如上
- 变体 2：换光影（如 `soft diffused morning light`）+ 换视角（如 `45-degree angle shot`）
- 变体 3：换道具细节（追加 `cherry blossoms scattered around`）+ 保留光影视角

**反模式**：
- 不要把产品名（"WL-05"）写进 prompt——模型不认识 SKU，写了反而污染主体
- 不要超过 200 个英文单词——模型注意力会衰减
- 不要用否定句（"no people", "no text"）—— image model 对否定词响应弱
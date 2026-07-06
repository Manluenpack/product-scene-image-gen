# Example: WL-05 寿司外卖盒 → IG 野餐场景

> 这是本 SOP 的 few-shot 真实跑通案例。原文件是 manluenpack.com 的产品
> 视觉企划书（`场景图(1).md`），这里把它转成"输入 → 输出"的 SOP 执行范式，
> 证明这套流程能产出用户认可的图。

## 输入

- **产品图**：`WL-05-disposable-sushi-tray.jpg`（白底产品照，烫金和风花纹 + 防雾高透盖）
- **场景参考图**：`watermarked_img_6693792653932493826.png`（户外落日野餐场景）
- **数量**：3 张候选（落日野餐 / 居酒屋柜台 / 樱花树下）
- **调性**：`instagram-pinterest-aesthetic`（默认）
- **输出目录**：`/Users/yezery/Desktop/manluen-product-gen/wl05-scenes/`

## 产品画像 schema

```json
{
  "category": "sushi-tray",
  "material": "transparent plastic (PP)",
  "shape": "rectangular, 4-row layout",
  "capacity": "4 排不同品类的寿司（玉子烧、反卷、握寿司、军舰）",
  "visual_features": [
    "金色日式花纹烫金底纹",
    "红黑配色",
    "防雾高透盖",
    "凸起加强筋"
  ],
  "use_case": ["外卖", "野餐", "派对", "商务便当"],
  "color_palette": ["金", "黑", "红", "透明"],
  "texture": ["光滑", "高透光", "磨砂边框"]
}
```

## 场景挑选

用户给了场景参考图 → 从中提取：
- **场景类型**：户外落日野餐
- **光影**：golden hour sunlight，long dramatic shadows
- **视角**：top-down flat lay
- **主道具**：亚麻野餐垫、绿草地
- **次道具**：寿司（玉子烧、反卷、握寿司、军舰及鱼子酱）

不走场景字典，直接用这些提取结果。

## Prompt 拼接（变体 1）

```
a transparent plastic sushi tray with gold Japanese-style patterns on the bottom and red-black accents, with an anti-fog crystal-clear lid slightly open, strictly preserving the original product shape, proportions, material, and printed patterns, placed on a chic linen picnic blanket on lush green grass, filled with assorted sushi (tamagoyaki, uramaki rolls, nigiri, gunkan with flying fish roe), with chopsticks and a small soy sauce dish on the side, golden hour sunlight casting long dramatic shadows across the entire scene, top-down flat lay view with perfectly organized arrangement, Instagram aesthetic, Pinterest trending, ultra-detailed, professional food photography
```

## Prompt 拼接（变体 2：换视角）

```
a transparent plastic sushi tray with gold Japanese-style patterns on the bottom and red-black accents, with an anti-fog crystal-clear lid slightly open, strictly preserving the original product shape, proportions, material, and printed patterns, placed on a chic linen picnic blanket on lush green grass, filled with assorted sushi (tamagoyaki, uramaki rolls, nigiri, gunkan with flying fish roe), with chopsticks and a small soy sauce dish on the side, soft golden hour sunlight filtering through trees, 45-degree angle shot showing the depth and three-dimensional arrangement of sushi, Instagram aesthetic, Pinterest trending, ultra-detailed, professional food photography
```

## Prompt 拼接（变体 3：换季节氛围）

```
a transparent plastic sushi tray with gold Japanese-style patterns on the bottom and red-black accents, with an anti-fog crystal-clear lid slightly open, strictly preserving the original product shape, proportions, material, and printed patterns, placed on a chic linen picnic blanket on lush green grass scattered with cherry blossom petals, filled with assorted sushi (tamagoyaki, uramaki rolls, nigiri, gunkan with flying fish roe), with chopsticks and a small soy sauce dish on the side, soft diffused morning daylight with gentle petal shadows, top-down flat lay view with perfectly organized arrangement, Instagram aesthetic, spring season mood, ultra-detailed, professional food photography
```

## 自检结果

| 维度 | 变体 1 | 变体 2 | 变体 3 |
|---|---|---|---|
| 产品一致性 | 5 | 4 | 5 |
| 场景还原度 | 5 | 5 | 4 |
| 是否合格 | ✓ | ✓ | ✓ |

3 张全过门槛 → 直接交付用户。

## 输出

3 张 PNG 落到 `wl05-scenes/`，`manifest.json` 记录每张的 prompt + CDN URL。
给用户用 `<media />` 标签展示。

## 用户反馈

（这是 user 拍板认可的案例，证明 SOP 能产出符合要求的图）

---

## 给模型看的元信息

**这个例子的关键启示**：

1. **场景参考图 = 用户的"氛围锚"** —— 不要让用户口述"想要 IG 高级感"，给图就行
2. **变体之间只换光影/视角/小道具**，主体和场景道具保持一致 —— 这样梯度清晰、好筛
3. **image-to-image 模式是产品一致性的关键** —— 必须用 `input_urls` 传产品图，
   不传就是"凭空捏造一个新盒子"
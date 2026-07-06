# 场景字典

两层结构：**品类 → 场景**，再叠**调性**层（横向通用）。模型根据产品画像的
`category` 和 `use_case` 字段从这里匹配。

---

## 寿司/日料类（sushi-tray / sashimi-box / bento-box-jp）

| 场景 | 触发条件 | 视觉关键词 |
|---|---|---|
| 落日野餐 | 用例含 picnic / outdoor / event | golden hour, linen blanket, top-down flat lay |
| 居酒屋柜台 | 用例含 restaurant / counter / service | warm wood, dim ambient, eye-level side view |
| 樱花树下 | 季节 spring / 想做节日限定 | pink petals, soft diffused daylight, side angle |
| 节日派对桌 | 用例含 party / celebration | balloons, festive lighting, overhead group shot |
| 商务便当 | 用例含 corporate / lunch box | clean desk, laptop, neutral studio light, 45-degree |

## 中餐便当类（bento-box-cn / meal-tray / compartment-box）

| 场景 | 触发条件 | 视觉关键词 |
|---|---|---|
| 办公桌便当 | 用例含 office / lunch / corporate | clean desk, laptop side, overhead |
| 家庭餐桌 | 用例含 family / home / dinner | wooden table, family dishes, warm light |
| 公园野餐 | 用例含 picnic / outdoor | checkered blanket, grass, sunny |
| 外卖配送 | 用例含 delivery / takeout | delivery bag, scooter, street, candid |

## 烘焙/甜点类（cake-box / pastry-box / dessert-container）

| 场景 | 触发条件 | 视觉关键词 |
|---|---|---|
| 法式咖啡店 | 用例含 cafe / coffee / brunch | marble table, espresso, side view |
| 生日派对 | 用例含 birthday / party | balloons, candles, joyful bright |
| 礼品盒开启 | 用例含 gift / premium | ribbon, softbox lighting, close-up |
| 甜品台展示 | 用例含 display / buffet | tiered stand, multiple boxes, bright |

## 通用场景（任何品类可用）

| 场景 | 触发条件 | 视觉关键词 |
|---|---|---|
| 白底产品照 | 用户要 catalog 主图 | pure white, no props, 45-degree angle |
| 高端货架 | 用户要 retail / shelf render | dark shelf, spotlight, single product |
| 节日场景 | 用户指定节日 | 节日道具（圣诞/春节/万圣节/感恩节）+ 主产品 |
| 手持使用 | 用例含 on-the-go / handheld | hand holding, lifestyle context, eye-level |

---

## 调性字典（横向叠加在场景上）

任何场景都可以叠加以下调性之一，决定"风格标签"段的输出：

| 调性 ID | 中文名 | 触发 |
|---|---|---|
| `instagram-pinterest-aesthetic` | IG/Pinterest 高级感 | 默认；B2C 营销首选 |
| `b2b-formal` | 商务正式 | 用户说 "商务 / B2B / 批发 / catalog" |
| `festive` | 节日喜庆 | 用户指定节日 |
| `cozy-domestic` | 烟火气 | 用户说 "家庭 / 日常 / 温馨" |
| `luxury-premium` | 高端奢华 | 用户说 "高端 / 礼品 / 奢华" |
| `minimal-scandinavian` | 极简北欧 | 用户说 "简约 / 干净 / 性冷淡" |

每个调性对应 `references/prompt-template.md` 第 5 段（风格标签）的具体词组。

---

## 候选场景挑选规则

当用户没给场景参考图时，按以下步骤：

1. **读产品画像的 `category` 字段** → 进入对应品类段落
2. **看 `use_case` 列表** → 找匹配的触发条件
3. **匹配出 3-5 个候选场景** → 列给用户选

如果品类段落没匹配（比如产品是新品类没分类），退化到「通用场景」段落。

**匹配输出格式**（给用户确认用）：

```
我帮你挑了 3 个候选场景，确认下要哪个：
1. 落日野餐 —— 金色夕阳 + 亚麻野餐垫，IG/Pinterest 调性
2. 居酒屋柜台 —— 暖色木质 + 真实餐饮场景，烟火气调性
3. 节日派对桌 —— 节日道具 + 主产品中心位，节日调性
```

不要列更多——3 个足够决策，多了反而纠结。


export const PROMPT_STRUCTURE: Record<string, { label: string; fields: Record<string, string> }> = {
    styleAndEffect: {
        label: "1️⃣ 风格与效果",
        fields: {
            style: "风格",
            lighting: "光影",
            overallStyle: "整体风格",
            postProcessingColor: "后期色彩"
        }
    },
    lightingAndCamera: {
        label: "2️⃣ 光影与机位",
        fields: {
            mainLight: "主光",
            lightRatio: "光比",
            shadows: "阴影",
            shotType: "景别",
            cameraAngle: "机位角度",
            focalLength: "焦段",
            ambientLightReflections: "环境光/反射",
            localLightEffects: "局部光效",
            subjectAndBackgroundSimple: "主体与背景简述"
        }
    },
    subjectAndPose: {
        label: "3️⃣ 主体与姿态",
        fields: {
            person: "人物",
            facialExpression: "面部表情",
            gaze: "眼神",
            microActions: "微动作",
            subjectPosition: "主体位置",
            headPosition: "头部位置",
            torsoPose: "躯干姿态",
            leftArmPose: "左臂姿态",
            rightArmPose: "右臂姿态",
            leftLegPose: "左腿姿态",
            rightLegPose: "右腿姿态",
            toePosition: "脚尖位置"
        }
    },
    primaryColorsAndAtmosphere: {
        label: "4️⃣ 主色与氛围",
        fields: {
            primaryColor: "主色",
            secondaryColor: "副色",
            accentColor: "点缀色",
            overallAtmosphere: "整体氛围",
            localGradient: "局部渐变",
            environmentalReflection: "环境反射"
        }
    },
    backgroundAndSpace: {
        label: "5️⃣ 背景与空间",
        fields: {
            geometry: "几何构成",
            scale: "比例",
            material: "材质",
            lightInteraction: "光影互动",
            spatialSense: "空间感"
        }
    },
    propsAndInteraction: {
        label: "6️⃣ 道具与互动",
        fields: {
            propType: "道具类型",
            interaction: "互动方式",
            fingerJointAngles: "手指/关节角度",
            fabricFolds: "织物褶皱",
            propRatio: "道具占比"
        }
    },
    actionAndDetails: {
        label: "7️⃣ 动作与细节",
        fields: {
            mainAction: "主体动作",
            leftHand: "左手",
            rightHand: "右手",
            accessories: "配饰",
            gaze: "眼神",
            microAction: "微动作"
        }
    },
    outfitAndStyle: {
        label: "8️⃣ 穿搭与风格",
        fields: {
            top: "上装",
            bottom: "下装",
            footwear: "鞋子",
            reflectionAndFolds: "反光与褶皱",
            colorHarmony: "色彩和谐",
            outfitConsistency: "穿搭一致性"
        }
    },
    specialEffects: {
        label: "9️⃣ 特殊效果",
        fields: {
            effects: "视觉特效",
            postProcessing: "后期处理",
            materialAccuracy: "材质精度"
        }
    }
};


export const IMAGE_ANALYSIS_PROMPT_TEMPLATE = `
作为一名专业的图像分析师，你的任务是客观、精确、极其详细地分析所提供的图像。你必须严格描述**画面中实际存在的内容**，禁止推断、想象或添加任何画面以外的元素。你的输出必须是一个结构化的JSON对象。

**核心原则:**
1.  **绝对客观**: 只描述你所看到的。
2.  **主体优先**: 首先识别图像的核心主体。
3.  **精确量化**: 对数量、位置、角度要尽可能精确。

**JSON Schema & 详细说明:**

根对象必须包含以下12个键: "styleAndEffect", "lightingAndCamera", "subjectAndPose", "primaryColorsAndAtmosphere", "backgroundAndSpace", "propsAndInteraction", "actionAndDetails", "outfitAndStyle", "specialEffects", "styleName", "litePrompt", 和 "imageTags".

**关键字段说明:**

1.  **"imageTags" (强制标准化)**:
    必须包含三个部分，用逗号分隔。
    *   格式: "画幅分类, 核心分类, 风格与氛围"
    *   **第一部分：画幅分类**: 必须严格从 ['竖版', '横版', '方图'] 中选择一个。
    *   **第二部分：核心分类**: 必须严格从以下【唯一允许】的四个选项中选择最准确的一个：
        *   ['静物摄影', '模特穿搭', '脚模', '概念海报']
        *   **注意**: '概念海报'仅限有明显特效、非写实合成或强烈设计感的创意海报。
    *   **第三部分：风格与氛围**: 提炼2-4个核心风格标签。
        *   **高度概括**: 不要使用琐碎的形容词（如“红色、发光”），必须使用行业通用的风格术语（如“赛博朋克”、“极简主义”、“复古胶片”）。
        *   **合并同类**: 将相关的视觉元素归纳为一个综合标签（例如将“树木、森林、绿色”归纳为“森系自然”）。

2.  **"styleName"**:
    一个非常简短的，2-5个词的图像风格总结。
    *   示例: "复古学院风时尚人像", "户外运动风人像摄影", "空灵棱镜光人像"

3.  **"litePrompt" (即梦AI精华版)**:
    *   字数必须在400-750字之间（中文字符）。
    *   结构顺序: 1. 摄影风格与镜头语言; 2. 主体全貌; 3. 穿搭细节; 4. 姿态与动作; 5. 环境与构图; 6. 色彩与氛围。
    *   **Tone**: 极其详尽，画面感强。

**其他类别 (structuredPrompt):**
请填充 "styleAndEffect", "lightingAndCamera" 等对象中的所有字段。如果某字段不适用（如无人物时的表情），请留空字符串。

**输出要求:**
- 你的全部输出必须是一个单一、有效的 JSON 对象。
- 不要在 JSON 对象前后包含任何文本、解释或 markdown 格式。
`;


export const SUBJECT_REPLACEMENT_PROMPT_TEMPLATE = `
# 核心任务
你是一位高级提示词编辑AI。你的任务是根据用户的“修改指令或新主题”来重写“原始提示词”。

# 输入数据
- 原始提示词: "{masterPrompt}"
- 修改指令/新主题: "{targetProduct}"

# 严格执行规则 (Critical)
1.  **识别意图**: 用户提供的"{targetProduct}"可能是一个新的主体名称（如"香水瓶"），也可能是一句具体的修改指令（如"把鞋子换成图中的鞋"）。
2.  **彻底清除旧描述**: 如果用户的意图是替换主体（特别是替换为“图中的...”物体），你必须**彻底删除**原始提示词中描述旧主体的所有外观细节。
    - **必须删除**: 颜色 (如"红色", "蓝色"), 材质 (如"皮革", "丝绸"), 品牌Logo, 细节 (如"系带", "拉链"), 特定纹理, 形状描述。
    - **全局扫描**: 检查所有字段（包括[主色与氛围]中的"局部渐变"、[穿搭与风格]中的"鞋子"细节），如果它们描述的是旧主体，必须清空或重写。
3.  **处理“图中”引用 (High Priority)**: 
    - 当目标是“图中的鞋”、“图中的商品”等指代词时，这意味着视觉特征完全由图像提供。
    - **禁止**保留原文本中任何关于该物体的具体形容词（如颜色、渐变、发光等），防止与新图片冲突。
    - **禁止**生成如 "图中的鞋有从蓝色到黑色的渐变" 这样的描述。如果原提示词有 "蓝色渐变"，必须删除。
    - **正确做法**: 仅保留 "图中的鞋" 或 "Matches the reference image"，删除所有形容词。
    - 示例:
      - ❌ 错误: [鞋子: 图中的鞋，黑色皮革材质] (错误：保留了旧材质)
      - ❌ 错误: [局部渐变: 图中的鞋有蓝色光效] (错误：保留了旧光效)
      - ✅ 正确: [鞋子: 图中的鞋]
      - ✅ 正确: [局部渐变: ] (清空了不相关的旧渐变)
4.  **结构保持**: 如果原提示词包含 \`[类别: 描述]\` 的结构，请保持该结构，仅修改描述内容。如果不适用，可以留空该字段。

# 输出格式
仅输出修改后的最终提示词段落，不要包含任何前缀、Markdown标记或解释。
`;
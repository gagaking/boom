

import { GoogleGenAI, Type } from "@google/genai";
import { IMAGE_ANALYSIS_PROMPT_TEMPLATE, PROMPT_STRUCTURE, SUBJECT_REPLACEMENT_PROMPT_TEMPLATE } from '../constants';
import { StructuredPrompt } from '../types';

const API_KEY = process.env.API_KEY;

if (!API_KEY) {
  throw new Error("API_KEY environment variable is not set");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

const fileToGenerativePart = (base64: string, mimeType: string) => {
  return {
    inlineData: {
      data: base64,
      mimeType,
    },
  };
};

// Dynamically create the schema from PROMPT_STRUCTURE to avoid duplication
const createPromptSchema = () => {
    const properties: Record<string, any> = {};
    const required: string[] = [];

    for (const categoryKey in PROMPT_STRUCTURE) {
        const category = PROMPT_STRUCTURE[categoryKey];
        const fieldProperties: Record<string, any> = {};
        const requiredFields: string[] = [];

        for (const fieldKey in category.fields) {
            fieldProperties[fieldKey] = { type: Type.STRING, description: category.fields[fieldKey] };
            requiredFields.push(fieldKey);
        }

        properties[categoryKey] = {
            type: Type.OBJECT,
            properties: fieldProperties,
            required: requiredFields
        };
        required.push(categoryKey);
    }
    
    properties['styleName'] = {
        type: Type.STRING,
        description: "A short, 2-5 word summary of the image style."
    };
    required.push('styleName');
    
    properties['litePrompt'] = {
        type: Type.STRING,
        description: "A condensed version of the prompt, under 750 characters, optimized for Jimeng AI."
    };
    required.push('litePrompt');
    
    properties['imageTags'] = {
        type: Type.STRING,
        description: "Standardized string. Format: 'Aspect Ratio, Category, Style'. Aspect Ratio: '竖版'|'横版'|'方图'. Category: '静物摄影'|'模特穿搭'|'脚模'|'概念海报'. Style: 2-4 high-level consolidated keywords (no specific details)."
    };
    required.push('imageTags');


    return {
        type: Type.OBJECT,
        properties,
        required,
    };
};

const promptSchema = createPromptSchema();


export const formatStructuredPromptToString = (structuredPrompt?: StructuredPrompt): string => {
  if (!structuredPrompt) return '';
  
  const parts = Object.entries(PROMPT_STRUCTURE).map(([categoryKey, categoryData]) => {
    const categoryPrompt = structuredPrompt[categoryKey as keyof StructuredPrompt];
    if (!categoryPrompt) return '';

    const fieldParts = Object.entries(categoryData.fields).map(([fieldKey, fieldLabel]) => {
      const value = (categoryPrompt as unknown as Record<string, string>)[fieldKey];
      // Filter out empty or "not applicable" values
      const isApplicable = typeof value === 'string' && value.trim() && !['不适用', 'N/A', '无'].includes(value.trim());
      return isApplicable ? `${fieldLabel}: ${value.trim()}` : '';
    }).filter(part => part !== '');

    if (fieldParts.length === 0) return '';
    
    const cleanLabel = categoryData.label.replace(/^\d+️⃣\s*/, '');
    return `[${cleanLabel}: ${fieldParts.join('; ')}]`;
  });

  return parts.filter(part => part !== '').join('; ');
};

const getEmptyStructuredPrompt = (errorMessage: string): { structuredPrompt: StructuredPrompt; styleName: string; litePrompt: string; imageTags: string } => {
    const emptyPrompt: any = {};
    for (const categoryKey in PROMPT_STRUCTURE) {
        const category = PROMPT_STRUCTURE[categoryKey];
        emptyPrompt[categoryKey] = {};
        let isFirstField = true;
        for (const fieldKey in category.fields) {
            emptyPrompt[categoryKey][fieldKey] = isFirstField ? errorMessage : '';
            if (isFirstField) {
              errorMessage = ''; 
              isFirstField = false;
            }
        }
    }
    return { 
        structuredPrompt: emptyPrompt as StructuredPrompt,
        styleName: "未知风格",
        litePrompt: errorMessage,
        imageTags: ''
    };
};

const FIXED_NEGATIVE_PROMPT = '低分辨率, 模糊, 背景杂乱, 畸形; collage, grid, split screen, multiple views, multiple angles, triptych, photobooth grid, repeating patterns, a pair of shoes, collection sheet;';

export const generatePromptFromImage = async (base64Image: string, mimeType: string): Promise<{ prompt: string; structuredPrompt: StructuredPrompt; negativePrompt: string; styleName: string; litePrompt: string; imageTags: string; }> => {
  try {
    const imagePart = fileToGenerativePart(base64Image, mimeType);
    const textPart = { text: IMAGE_ANALYSIS_PROMPT_TEMPLATE };
    
    // Updated to Gemini 3 Flash Preview
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: { parts: [imagePart, textPart] },
      config: {
        responseMimeType: "application/json",
        responseSchema: promptSchema,
        temperature: 0.1, 
      },
    });

    const rawText = response.text;
    if (rawText) {
        const cleanedText = rawText.trim().replace(/^```json\s*/, '').replace(/\s*```$/, '');
        const fullResponse: StructuredPrompt & { styleName: string; litePrompt: string; imageTags: string } = JSON.parse(cleanedText);
        
        const { styleName, litePrompt, imageTags, ...structuredPrompt } = fullResponse;
        const prompt = formatStructuredPromptToString(structuredPrompt);

        return { 
            prompt, 
            structuredPrompt, 
            negativePrompt: FIXED_NEGATIVE_PROMPT, 
            styleName: styleName || '未命名风格', 
            litePrompt: litePrompt || '',
            imageTags: imageTags || ''
        };
    } else {
      console.error("API response missing text content for image prompt generation:", response);
      const errorMsg = "错误：AI模型未能生成有效的文本响应。可能是由于内容安全限制。";
      const { structuredPrompt, styleName, litePrompt, imageTags } = getEmptyStructuredPrompt(errorMsg);
      return { prompt: errorMsg, structuredPrompt, negativePrompt: FIXED_NEGATIVE_PROMPT, styleName, litePrompt, imageTags };
    }
  } catch (error) {
    console.error("Error generating prompt from image:", error);
    // Generic error message, but often 429
    const errorMsg = "错误：无法从图片生成提示词。可能是配额不足(429)或网络问题。";
    const { structuredPrompt, styleName, litePrompt, imageTags } = getEmptyStructuredPrompt(errorMsg);
    return { prompt: errorMsg, structuredPrompt, negativePrompt: FIXED_NEGATIVE_PROMPT, styleName, litePrompt, imageTags };
  }
};

export const replaceSubjectInPrompt = async (masterPrompt: string, targetProduct: string): Promise<string> => {
  try {
    const filledPrompt = SUBJECT_REPLACEMENT_PROMPT_TEMPLATE
      .replace('{masterPrompt}', masterPrompt)
      .replace('{targetProduct}', targetProduct);
    
    // Updated to Gemini 3 Flash Preview
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: filledPrompt,
      config: {
        temperature: 0.1, // Strict temperature to prevent hallucinations or keeping old details
      }
    });
    
    const text = response.text;
    if (text) {
      return text.trim();
    } else {
      console.error("API response missing text content for subject replacement:", response);
      return "错误：AI模型未能生成有效的修改后提示词。可能是由于内容安全限制。";
    }
  } catch (error) {
    console.error("Error replacing subject in prompt:", error);
    return "错误：无法修改提示词(可能是配额不足)。";
  }
};

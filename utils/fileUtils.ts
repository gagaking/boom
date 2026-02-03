
import { ImagePromptPair, ReusedPromptPair, StructuredPrompt } from '../types';
import { PROMPT_STRUCTURE } from '../constants';

// Let TypeScript know that these are available globally from script tags
declare const ExcelJS: any;
declare const JSZip: any;

export const dataURLtoFile = (dataUrl: string, filename: string): File => {
  const arr = dataUrl.split(',');
  const mimeMatch = arr[0].match(/:(.*?);/);
  if (!mimeMatch) throw new Error('Could not parse MIME type from data URL');
  const mime = mimeMatch[1];
  const bstr = atob(arr[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  while (n--) {
    u8arr[n] = bstr.charCodeAt(n);
  }
  return new File([u8arr], filename, { type: mime });
};

export const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const result = reader.result as string;
      // remove prefix: "data:image/jpeg;base64,"
      resolve(result.split(',')[1]);
    };
    reader.onerror = (error) => reject(error);
  });
};

const resizeImage = (dataUrl: string, maxWidth: number): Promise<{ dataUrl: string; width: number; height: number }> => {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d')!;
      const aspectRatio = img.height / img.width;
      
      const width = Math.min(img.width, maxWidth);
      const height = width * aspectRatio;
      
      canvas.width = width;
      canvas.height = height;
      
      ctx.drawImage(img, 0, 0, width, height);
      // Use JPEG for better compression and smaller file size
      // Increased quality to 0.95 for better clarity in excel
      resolve({ dataUrl: canvas.toDataURL('image/jpeg', 0.95), width, height });
    };
    img.src = dataUrl;
  });
};

// Helper to upload to Google Drive using REST API
const uploadToGoogleDrive = async (file: File, token: string, folderId?: string): Promise<string | null> => {
    const metadata: any = {
        name: file.name,
        mimeType: file.type,
    };
    
    if (folderId) {
        metadata.parents = [folderId];
    }
    
    const formData = new FormData();
    formData.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
    formData.append('file', file);

    try {
        const uploadRes = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
            },
            body: formData,
        });

        if (!uploadRes.ok) {
            console.error('Upload failed', await uploadRes.text());
            return null;
        }

        const fileData = await uploadRes.json();
        const fileId = fileData.id;

        // Get webViewLink
        const getRes = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?fields=webViewLink`, {
            headers: {
                'Authorization': `Bearer ${token}`,
            },
        });
        
        if (!getRes.ok) return null;
        const fields = await getRes.json();
        return fields.webViewLink;
    } catch (e) {
        console.error("Error uploading to Drive:", e);
        return null;
    }
};

export const downloadAsXlsx = async (pairs: ImagePromptPair[], driveAccessToken?: string, folderId?: string, forceEmbedUrlImages: boolean = false) => {
  if (pairs.length === 0) {
    alert("没有数据可供下载。");
    return;
  }

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('AI提示词');

  // Simplified columns: Name, Title Desc, Preview, Prompt, Tags
  worksheet.columns = [
    { header: '文件名', key: 'name', width: 35 },
    { header: '标题描述', key: 'styleName', width: 35 },
    { header: '图片预览', key: 'image', width: 50 }, 
    { header: '完整提示词', key: 'prompt', width: 100 },
    { header: '标签', key: 'tags', width: 40 },
  ];

  worksheet.getRow(1).font = { bold: true };
  worksheet.getRow(1).alignment = { vertical: 'middle', horizontal: 'center' };
  
  worksheet.getColumn('prompt').alignment = { wrapText: true, vertical: 'top' };
  worksheet.getColumn('tags').alignment = { wrapText: true, vertical: 'top' };
  worksheet.getColumn('name').alignment = { vertical: 'top' };
  worksheet.getColumn('styleName').alignment = { wrapText: true, vertical: 'top' };

  // Pre-process pairs: Upload local files if token present; skip URL imports for upload
  const pairsWithLinks = driveAccessToken 
    ? await Promise.all(pairs.map(async (p) => {
        // If it's a URL import, we don't upload it to Drive (it's already remote)
        if (p.isUrlImport) {
            return { ...p, driveLink: p.imageUrl }; 
        }
        
        // If it's a local file, upload it
        if (p.image && p.imageDataUrl) {
             const link = await uploadToGoogleDrive(p.image, driveAccessToken, folderId);
             return { ...p, driveLink: link };
        }
        return null;
      })) 
    : null;

  // If no token, just filter valid pairs. 
  const pairsToProcess = driveAccessToken 
        ? pairsWithLinks!.filter(p => p !== null) 
        : pairs;

  for (const pair of pairsToProcess) {
    if (!pair) continue;

    const isUrlImport = pair.isUrlImport;
    const driveLink = (pair as any).driveLink;
    const hasImageData = !!pair.imageDataUrl;
    
    const rowData: any = {
        name: pair.imageName || pair.image?.name || 'image',
        styleName: pair.styleName || '',
        prompt: pair.prompt,
        tags: pair.imageTags || '',
        image: ' '
    };

    const row = worksheet.addRow(rowData);
    row.alignment = { vertical: 'top' };
    
    // Decision Logic for Image Column:
    // 1. Force Embed is ON: Try to embed if data exists.
    // 2. It is NOT a URL import (Local file): Embed if data exists.
    // 3. Otherwise (URL import with force OFF, or missing data): Use Text Link.
    
    const shouldEmbed = hasImageData && (forceEmbedUrlImages || !isUrlImport) && !driveLink;

    if (shouldEmbed) {
        // Embed Image
        const { dataUrl: resizedDataUrl, width: imageWidth, height: imageHeight } = await resizeImage(pair.imageDataUrl!, 600);
        
        const textLines = Math.ceil(Math.max((pair.prompt || '').length, (pair.imageTags || '').length) / 100);
        const textHeight = Math.max(textLines * 15, 60);

        const displayWidth = 250;
        const scaleFactor = displayWidth / imageWidth;
        const displayHeight = imageHeight * scaleFactor;

        row.height = Math.max(displayHeight * 0.75, textHeight);

        const base64String = resizedDataUrl.split(',')[1];
        const imageId = workbook.addImage({
            base64: base64String,
            extension: 'jpeg',
        });
        
        worksheet.addImage(imageId, {
            tl: { col: 2, row: row.number - 1 }, // Column index 2 is 'image'
            ext: { width: displayWidth, height: displayHeight }
        });
        row.getCell('image').alignment = { vertical: 'top', horizontal: 'center' };

    } else {
         // URL Link (Drive mode, URL import mode, or Failed Data)
         const linkUrl = driveLink || pair.imageUrl;
         const cell = row.getCell('image');
         cell.value = { text: linkUrl, hyperlink: linkUrl };
         cell.font = { color: { argb: 'FF0563C1' }, underline: true };
         cell.alignment = { vertical: 'top', horizontal: 'left', wrapText: true };
         row.height = 60;
    }
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'ai-提示词.xlsx';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

const generateHtmlContent = (pairs: ImagePromptPair[]): string => {
  const items = pairs
    .filter(p => p.prompt && !p.prompt.startsWith('Error'))
    .map(p => {
        const negativePromptHtml = p.negativePrompt ? `
            <div class="negative-prompt-container">
                <h4>负面提示词</h4>
                <p class="negative-prompt-text">${p.negativePrompt}</p>
            </div>
        ` : '';
        
        const structuredHtml = p.structuredPrompt ? `
            <details class="structured-prompt-details">
                <summary>展开结构化视图</summary>
                <div class="structured-content">
                    ${Object.entries(PROMPT_STRUCTURE).map(([categoryKey, categoryData]) => {
                        const categoryContent = p.structuredPrompt![categoryKey as keyof StructuredPrompt];
                        if (!categoryContent) return '';
                        
                        const fieldsHtml = Object.entries(categoryData.fields).map(([fieldKey, fieldLabel]) => {
                            const value = categoryContent[fieldKey as keyof typeof categoryContent];
                            return value ? `<li><strong>${fieldLabel}:</strong> <span>${value}</span></li>` : '';
                        }).filter(Boolean).join('');

                        return fieldsHtml ? `<div class="category-group"><h4>${categoryData.label}</h4><ul class="structured-list">${fieldsHtml}</ul></div>` : '';
                    }).join('')}
                </div>
            </details>
        ` : '';
        
        const imgName = p.imageName || p.image?.name || 'Image';
        const imgSrc = p.isUrlImport ? p.imageUrl : `./images/${imgName}`;
        const clickAction = p.isUrlImport ? `window.open('${p.imageUrl}', '_blank')` : `openLightbox('${imgSrc}')`;

        return `
            <div class="item-container">
            <div class="image-container">
                <img src="${imgSrc}" alt="${imgName}" class="thumbnail" onclick="${clickAction}">
                ${p.isUrlImport ? '<div style="text-align:center;font-size:10px;color:#6b7280;margin-top:5px;">URL Image</div>' : ''}
            </div>
            <div class="prompt-container">
                <div class="prompt-text-container">
                    <p class="prompt-text">${p.prompt}</p>
                    ${negativePromptHtml}
                    ${structuredHtml}
                </div>
                <div class="prompt-actions">
                    <span class="filename" title="${imgName}">${imgName}</span>
                    <button class="copy-btn" onclick="copyToClipboard(this)">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16">
                        <path d="M4 1.5H3a2 2 0 0 0-2 2V14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V3.5a2 2 0 0 0-2-2h-1v1h1a1 1 0 0 1 1 1V14a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V3.5a1 1 0 0 1 1-1h1v-1z"/>
                        <path d="M9.5 1a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-3a.5.5 0 0 1-.5-.5v-1a.5.5 0 0 1 .5-.5h3zm-3-1A1.5 1.5 0 0 0 5 1.5v1A1.5 1.5 0 0 0 6.5 4h3A1.5 1.5 0 0 0 11 2.5v-1A1.5 1.5 0 0 0 9.5 0h-3z"/>
                    </svg>
                    <span>复制</span>
                    </button>
                </div>
            </div>
            </div>
        `
    }).join('');

  return `
    <!DOCTYPE html>
    <html lang="zh-CN">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>AI 生成的提示词</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; background-color: #111827; color: #d1d5db; margin: 0; padding: 24px; }
        h1 { color: #fff; border-bottom: 1px solid #374151; padding-bottom: 16px; margin-top: 0; }
        .grid-container { display: flex; flex-direction: column; gap: 24px; }
        .item-container { display: flex; gap: 20px; background-color: #1f2937; border-radius: 12px; overflow: hidden; border: 1px solid #374151; min-height: 250px; }
        .image-container { flex: 0 0 250px; }
        .thumbnail { width: 100%; height: 100%; object-fit: cover; cursor: pointer; transition: transform 0.3s ease; }
        .thumbnail:hover { transform: scale(1.05); }
        .prompt-container { flex: 1; padding: 20px; display: flex; flex-direction: column; justify-content: space-between; }
        .prompt-text-container { max-height: 180px; overflow-y: auto; padding-right: 10px; margin-bottom: 15px; }
        .prompt-text { font-size: 14px; line-height: 1.6; color: #d1d5db; margin: 0; white-space: pre-wrap; word-break: break-all; }
        .prompt-actions { display: flex; justify-content: space-between; align-items: center; border-top: 1px solid #374151; padding-top: 15px; }
        .filename { font-size: 12px; color: #6b7280; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 150px; }
        .copy-btn { background-color: #374151; color: #d1d5db; border: none; border-radius: 6px; padding: 8px 12px; cursor: pointer; transition: background-color 0.2s; font-size: 12px; display: flex; align-items: center; gap: 6px; }
        .copy-btn:hover { background-color: #4b5563; }
        .copy-btn:active { background-color: #525c6a; }
        .copy-btn.copied { background-color: #16a34a; color: white; }
        /* Negative Prompt */
        .negative-prompt-container { margin-top: 12px; padding-top: 12px; border-top: 1px dashed #374151; }
        .negative-prompt-container h4 { font-size: 13px; color: #fca5a5; margin: 0 0 6px 0; }
        .negative-prompt-text { font-size: 13px; line-height: 1.5; color: #fca5a5; opacity: 0.8; margin: 0; white-space: pre-wrap; word-break: break-all; }
        /* Structured Prompt */
        .structured-prompt-details { margin-top: 12px; }
        .structured-prompt-details summary { cursor: pointer; font-size: 12px; color: #9ca3af; outline: none; }
        .structured-prompt-details summary:hover { color: #fff; }
        .structured-content { padding-top: 8px; }
        .category-group { margin-bottom: 12px; }
        .category-group h4 { font-size: 13px; color: #e5e7eb; margin: 0 0 8px 0; padding-bottom: 4px; border-bottom: 1px solid #374151;}
        .structured-list { list-style: none; padding-left: 0; margin: 0; font-size: 12px; }
        .structured-list li { margin-bottom: 6px; display: flex; }
        .structured-list strong { color: #9ca3af; margin-right: 6px; flex-shrink: 0; }
        .structured-list span { color: #d1d5db; }
        /* Scrollbar */
        .prompt-text-container::-webkit-scrollbar { width: 6px; }
        .prompt-text-container::-webkit-scrollbar-track { background: transparent; }
        .prompt-text-container::-webkit-scrollbar-thumb { background-color: #4b5563; border-radius: 20px; }
        /* Lightbox */
        .lightbox { display: none; position: fixed; z-index: 1000; left: 0; top: 0; width: 100%; height: 100%; background-color: rgba(0,0,0,0.85); justify-content: center; align-items: center; cursor: pointer; }
        .lightbox-content { max-width: 90%; max-height: 90%; cursor: default; }
        .lightbox-close { position: absolute; top: 20px; right: 35px; color: #fff; font-size: 40px; font-weight: bold; cursor: pointer; transition: color 0.2s; }
        .lightbox-close:hover { color: #bbb; }
      </style>
    </head>
    <body>
      <h1>AI 生成的提示词</h1>
      <div class="grid-container">${items}</div>
      <div id="lightbox" class="lightbox" onclick="closeLightbox()">
        <span class="lightbox-close" onclick="closeLightbox()">&times;</span>
        <img class="lightbox-content" id="lightbox-img" onclick="event.stopPropagation()">
      </div>
      <script>
        function openLightbox(src) {
          const lightbox = document.getElementById('lightbox');
          const img = document.getElementById('lightbox-img');
          img.src = src;
          lightbox.style.display = 'flex';
        }
        function closeLightbox() {
          document.getElementById('lightbox').style.display = 'none';
        }
        function copyToClipboard(button) {
            const container = button.closest('.prompt-container');
            const positivePrompt = container.querySelector('.prompt-text').innerText;
            const negativePromptEl = container.querySelector('.negative-prompt-text');
            const negativePrompt = negativePromptEl ? negativePromptEl.innerText : '';
            const fullText = positivePrompt + (negativePrompt ? '\\n\\n--neg\\n' + negativePrompt : '');

            navigator.clipboard.writeText(positivePrompt).then(() => {
                const originalText = button.querySelector('span').innerText;
                button.querySelector('span').innerText = '已复制!';
                button.classList.add('copied');
                setTimeout(() => {
                    button.querySelector('span').innerText = originalText;
                    button.classList.remove('copied');
                }, 2000);
            }, (err) => {
                console.error('Could not copy text: ', err);
            });
        }
        document.addEventListener('keydown', function(event) {
          if (event.key === 'Escape') {
            closeLightbox();
          }
        });
      </script>
    </body>
    </html>
  `;
};

const generateReuseCsvContent = (pairs: ImagePromptPair[]): string => {
    const header = ['提示词', '负面提示词'];
    const rows = pairs.map(pair => {
        const prompt = `"${(pair.prompt || '').replace(/"/g, '""')}"`;
        const negativePrompt = `"${(pair.negativePrompt || '').replace(/"/g, '""')}"`;
        return `${prompt},${negativePrompt}`;
    });
    return [header.join(','), ...rows].join('\n');
};

export const downloadAsZip = async (pairs: ImagePromptPair[]) => {
  if (pairs.length === 0) {
    alert("没有可供下载的图片或提示词。");
    return;
  }
  
  const zip = new JSZip();
  const imgFolder = zip.folder("images");

  // Add only LOCAL uploaded images to the zip file.
  for (const pair of pairs) {
    if (pair.image && !pair.isUrlImport) {
        imgFolder.file(pair.image.name, pair.image);
    }
  }

  // Filter for valid pairs to include in the HTML and CSV reports.
  const validPairs = pairs.filter(p => p.prompt && !p.prompt.startsWith('Error'));

  const htmlContent = generateHtmlContent(validPairs);
  zip.file("prompts.html", htmlContent);

  const csvContent = generateReuseCsvContent(validPairs);
  zip.file("prompts-for-reuse.csv", `\uFEFF${csvContent}`);

  zip.generateAsync({ type: "blob" }).then(content => {
    const url = URL.createObjectURL(content);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ai-提示词.zip';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  });
};

export const downloadReusedAsCsv = async (pairs: ReusedPromptPair[]) => {
  if (pairs.length === 0) {
    alert("没有可供下载的结果。");
    return;
  }

  const header = ['子提示词'];
  const rows = pairs.map(pair => {
    const child = `"${pair.childPrompt.replace(/"/g, '""')}"`;
    return child;
  });

  const csvContent = [header.join(','), ...rows].join('\n');
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = '复用提示词.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

export const parseCsv = (file: File): Promise<string[]> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (event) => {
            const text = event.target?.result as string;
            const lines = text.split('\n').map(line => line.trim().replace(/\r$/, '')).filter(line => line.length > 0);
            
            if (lines.length === 0) {
                resolve([]);
                return;
            }

            // Simple header check
            const header = lines[0].toLowerCase();
            if (header.includes('prompt') || header.includes('提示词')) {
              lines.shift();
            }

            // Unquote lines
            const prompts = lines.map(line => {
                // Handle more robust CSV parsing where a line can be "prompt text", "negative prompt text"
                const parts = line.split(',');
                let firstPart = parts[0];
                if (firstPart.startsWith('"') && firstPart.endsWith('"')) {
                    firstPart = firstPart.substring(1, firstPart.length - 1).replace(/""/g, '"');
                }
                return firstPart;
            });

            resolve(prompts.filter(Boolean));
        };
        reader.onerror = (error) => reject(error);
        reader.readAsText(file, 'UTF-8');
    });
};

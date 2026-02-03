


import React, { useState, useCallback, useRef, useEffect } from 'react';
import { ImagePromptPair, LibraryPrompt } from '../types';
import { generatePromptFromImage, replaceSubjectInPrompt } from '../services/geminiService';
import { fileToBase64, downloadAsXlsx, downloadAsZip } from '../utils/fileUtils';
import { UploadIcon, PhotoIcon, TrashIcon, DocumentArrowDownIcon, ZipIcon, PlayIcon, ClipboardIcon, MagicWandIcon, ArrowRightIcon, BookmarkIcon, BookmarkSolidIcon } from './Icons';
import Spinner from './Spinner';

// --- Download Modal Component ---
const DownloadModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (useDrive: boolean, token: string, folderId: string, forceEmbedUrlImages: boolean) => void;
}> = ({ isOpen, onClose, onConfirm }) => {
  const [downloadMode, setDownloadMode] = useState<'local' | 'drive'>('local');
  const [forceEmbedUrlImages, setForceEmbedUrlImages] = useState(false);
  const [token, setToken] = useState('');
  const [folderLink, setFolderLink] = useState('');

  if (!isOpen) return null;

  const getFolderIdFromLink = (link: string) => {
    const match = link.match(/folders\/([a-zA-Z0-9_-]+)/);
    return match ? match[1] : '';
  };

  const handleConfirm = () => {
    const useDrive = downloadMode === 'drive';
    const folderId = useDrive ? getFolderIdFromLink(folderLink) : '';
    onConfirm(useDrive, token, folderId, forceEmbedUrlImages);
  };

  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-[#1F1D2B] border border-white/10 rounded-xl shadow-2xl p-6 w-full max-w-md space-y-4" onClick={e => e.stopPropagation()}>
        <h3 className="text-lg font-semibold text-white">导出 Excel 选项</h3>
        
        <div className="space-y-3">
            {/* Option 1: Local Export */}
            <label className={`flex items-start gap-3 p-3 rounded-lg border transition-all cursor-pointer ${downloadMode === 'local' ? 'bg-violet-600/10 border-violet-500' : 'bg-black/30 border-white/5 hover:bg-black/40'}`}>
                <input 
                    type="radio" 
                    name="downloadMode"
                    checked={downloadMode === 'local'} 
                    onChange={() => setDownloadMode('local')}
                    className="mt-1 w-4 h-4 text-violet-600 bg-gray-700 border-gray-500 focus:ring-violet-500 focus:ring-2"
                />
                <div>
                    <span className={`block text-sm font-medium ${downloadMode === 'local' ? 'text-violet-300' : 'text-slate-200'}`}>
                        直接下载 (XLSX)
                    </span>
                    <div className="mt-2 space-y-2">
                         <span className="block text-xs text-slate-400">
                            默认行为: 本地上传图片会自动嵌入；URL导入图片会保留为链接。
                        </span>
                        <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                             <input 
                                type="checkbox" 
                                checked={forceEmbedUrlImages} 
                                onChange={(e) => setForceEmbedUrlImages(e.target.checked)}
                                className="rounded border-gray-600 bg-gray-700 text-violet-500 focus:ring-violet-500"
                             />
                             <span>同时也嵌入 URL 图片 (如果加载成功)</span>
                        </label>
                    </div>
                </div>
            </label>

            {/* Option 2: Google Drive Upload */}
            <label className={`flex items-start gap-3 p-3 rounded-lg border transition-all cursor-pointer ${downloadMode === 'drive' ? 'bg-violet-600/10 border-violet-500' : 'bg-black/30 border-white/5 hover:bg-black/40'}`}>
                <input 
                    type="radio" 
                    name="downloadMode"
                    checked={downloadMode === 'drive'} 
                    onChange={() => setDownloadMode('drive')}
                    className="mt-1 w-4 h-4 text-violet-600 bg-gray-700 border-gray-500 focus:ring-violet-500 focus:ring-2"
                />
                <div>
                    <span className={`block text-sm font-medium ${downloadMode === 'drive' ? 'text-violet-300' : 'text-slate-200'}`}>
                        上传到 Google Drive 并生成表格
                    </span>
                    <span className="block text-xs text-slate-400 mt-1">
                        自动上传本地图片并填入链接。需要配置 Access Token。
                    </span>
                </div>
            </label>

            {downloadMode === 'drive' && (
                <div className="animate-fadeIn pl-7 space-y-3 pt-1">
                    <div>
                        <label className="text-xs text-slate-400 block mb-1">Google Drive 文件夹链接 (可选)</label>
                        <input 
                            type="text" 
                            value={folderLink}
                            onChange={(e) => setFolderLink(e.target.value)}
                            placeholder="https://drive.google.com/drive/folders/..."
                            className="w-full bg-black/40 text-slate-300 text-sm rounded-lg border border-white/10 focus:ring-2 focus:ring-violet-500/50 focus:border-violet-400 transition py-2 px-3 placeholder-slate-600"
                        />
                    </div>
                    <div>
                        <label className="text-xs text-slate-400 block mb-1">
                            Access Token (必填) 
                            <a href="https://developers.google.com/oauthplayground" target="_blank" rel="noreferrer" className="ml-1 text-violet-400 hover:underline" title="出于安全原因，网页应用无法直接使用账号密码。请点击获取临时 Token。">如何获取?</a>
                        </label>
                        <input 
                            type="text" 
                            value={token}
                            onChange={(e) => setToken(e.target.value)}
                            placeholder="ya29.a0Aa..."
                            className="w-full bg-black/40 text-slate-300 text-sm rounded-lg border border-white/10 focus:ring-2 focus:ring-violet-500/50 focus:border-violet-400 transition py-2 px-3 placeholder-slate-600"
                        />
                    </div>
                </div>
            )}
        </div>

        <div className="flex justify-end gap-3 pt-4">
          <button onClick={onClose} className="py-2 px-4 text-sm font-semibold rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 transition-colors">取消</button>
          <button onClick={handleConfirm} className="py-2 px-4 text-sm font-semibold rounded-lg bg-violet-600 hover:bg-violet-500 text-white transition-colors shadow-lg shadow-violet-900/20">
            {downloadMode === 'drive' ? '上传并下载' : '下载'}
          </button>
        </div>
      </div>
    </div>
  );
};

// Helper to convert Google Drive 'view' links to 'direct' links
const transformGoogleDriveUrl = (url: string): string => {
    if (!url.includes('drive.google.com') && !url.includes('googleusercontent.com')) return url;

    // Extract ID
    // Matches: /file/d/ID/view or id=ID
    const idMatch = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) || url.match(/id=([a-zA-Z0-9_-]+)/);
    
    if (idMatch && idMatch[1]) {
        // Use lh3.googleusercontent.com/d/ID for better direct access (CORS friendly-ish)
        return `https://lh3.googleusercontent.com/d/${idMatch[1]}`;
    }
    return url;
};

// Helper to fetch URL and convert to base64
const urlToBase64 = async (url: string): Promise<string> => {
    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
        const blob = await response.blob();
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result as string);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
        });
    } catch (error) {
        console.error("Error fetching image:", url, error);
        throw new Error('FETCH_ERROR');
    }
};

const GenerateTab: React.FC<{
  imagePromptPairs: ImagePromptPair[];
  setImagePromptPairs: React.Dispatch<React.SetStateAction<ImagePromptPair[]>>;
  onSendToReuse: (prompts: string[]) => void;
  onAddToLibrary: (item: Omit<LibraryPrompt, 'id' | 'createdAt'>) => void;
  libraryPrompts: LibraryPrompt[];
  onClearAll: () => void;
}> = ({ imagePromptPairs, setImagePromptPairs, onSendToReuse, onAddToLibrary, libraryPrompts, onClearAll }) => {
  const [loadingStates, setLoadingStates] = useState<Record<string, boolean>>({});
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [isDownloading, setIsDownloading] = useState<boolean>(false);
  const [copiedState, setCopiedState] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [userContent, setUserContent] = useState<string>('');
  const [promptVersion, setPromptVersion] = useState<'detailed' | 'lite'>('detailed');
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  
  const dropRef = useRef<HTMLDivElement>(null);
  const dragCounter = useRef(0);

  const handleFiles = useCallback(async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    const fileArray = Array.from(files);
    const newPairs: ImagePromptPair[] = [];

    // 1. Handle CSV Files
    const csvFiles = fileArray.filter(f => f.name.endsWith('.csv') || f.type === 'text/csv');
    for (const csvFile of csvFiles) {
        try {
            const text = await csvFile.text();
            const lines = text.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
            
            // Basic header detection: skip if first line doesn't look like a URL
            const startIndex = (lines[0] && !lines[0].startsWith('http')) ? 1 : 0;

            for (let i = startIndex; i < lines.length; i++) {
                // Robust split to handle CSVs with quotes
                let rawUrl = lines[i].split(',')[0];
                // Remove quotes if present
                rawUrl = rawUrl.replace(/^"|"$/g, '').trim();

                if (rawUrl.startsWith('http')) {
                    const id = `url-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
                    const imageName = `Image ${i + 1}`;
                    
                    // Apply transformation for Drive links
                    const processedUrl = transformGoogleDriveUrl(rawUrl);

                    const pair: ImagePromptPair = {
                        id,
                        imageUrl: processedUrl, // Use the transform link for fetching
                        imageName: imageName,
                        prompt: '',
                        styleName: '待下载...',
                        isUrlImport: true
                    };
                    newPairs.push(pair);
                }
            }
        } catch (e) {
            console.error("Error parsing CSV", e);
            alert(`解析 CSV 文件 ${csvFile.name} 失败`);
        }
    }

    // 2. Handle Image Files
    const imageFiles = fileArray.filter(file => file.type.startsWith('image/'));
    if (imageFiles.length > 0) {
        const imagePairsPromises = imageFiles.map(async (file: File): Promise<ImagePromptPair> => {
            const base64 = await fileToBase64(file);
            const dataUrl = `data:${file.type};base64,${base64}`;
            return {
                id: `${file.name}-${Date.now()}-${Math.random()}`,
                image: file,
                imageName: file.name,
                imageUrl: URL.createObjectURL(file),
                imageDataUrl: dataUrl,
                prompt: '',
                styleName: '待分析',
            };
        });
        const imagePairs = await Promise.all(imagePairsPromises);
        newPairs.push(...imagePairs);
    }
    
    if (newPairs.length > 0) {
        setImagePromptPairs(prev => [...prev, ...newPairs]);
        
        // Trigger loading of base64 data for URL imports automatically
        newPairs.forEach(pair => {
            if (pair.isUrlImport) {
                loadUrlImage(pair);
            }
        });
    }

  }, [setImagePromptPairs]);

  const loadUrlImage = async (pair: ImagePromptPair) => {
      setLoadingStates(prev => ({ ...prev, [pair.id]: true }));
      try {
          const dataUrl = await urlToBase64(pair.imageUrl);
          setImagePromptPairs(prev => prev.map(p => p.id === pair.id ? { ...p, imageDataUrl: dataUrl, styleName: '待分析 (就绪)' } : p));
      } catch (error) {
          const isCors = (error as Error).message === 'FETCH_ERROR';
          const errorMsg = isCors
            ? "无法抓取图片 (CORS限制)。" 
            : "图片加载失败。";
          
          // We preserve the URL so it can still be exported, but we can't generate AI prompts without the data.
          setImagePromptPairs(prev => prev.map(p => p.id === pair.id ? { 
              ...p, 
              prompt: `错误：${errorMsg} AI无法读取图片内容，但您仍可导出表格保留此链接。`, 
              styleName: '加载失败' 
          } : p));
      } finally {
          setLoadingStates(prev => ({ ...prev, [pair.id]: false }));
      }
  };


  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    handleFiles(event.target.files);
    event.target.value = '';
  };
  
  const handleDrag = (e: React.DragEvent) => { e.preventDefault(); e.stopPropagation(); };
  const handleDragIn = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current++;
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) setIsDragging(true);
  };
  const handleDragOut = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current--;
    if (dragCounter.current === 0) setIsDragging(false);
  };
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    dragCounter.current = 0;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFiles(e.dataTransfer.files);
      e.dataTransfer.clearData();
    }
  };

  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      if (dropRef.current && dropRef.current.offsetParent !== null) {
        handleFiles(event.clipboardData?.files ?? null);
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [handleFiles]);
  
  const processImage = async (pair: ImagePromptPair) => {
    if (!pair.imageDataUrl) {
        // If no image data (e.g. CORS error), skip AI generation
        if (pair.isUrlImport) {
             setImagePromptPairs(prev => prev.map(p => p.id === pair.id ? { ...p, prompt: "错误：图片未加载成功，跳过AI生成。" } : p));
             return;
        }
        // Retry logic for generic errors
        if (pair.isUrlImport && !pair.prompt.startsWith('错误')) {
             try {
                 const dataUrl = await urlToBase64(pair.imageUrl);
                 pair.imageDataUrl = dataUrl;
             } catch (e) {
                 setImagePromptPairs(prev => prev.map(p => p.id === pair.id ? { ...p, prompt: "错误：无法下载图片供AI分析。" } : p));
                 return;
             }
        } else {
            setImagePromptPairs(prev => prev.map(p => p.id === pair.id ? { ...p, prompt: "图片数据错误，无法处理。" } : p));
            return;
        }
    }

    setLoadingStates(prev => ({ ...prev, [pair.id]: true }));
    try {
      // Safety check if imageDataUrl is still missing
      if (!pair.imageDataUrl) throw new Error("No Image Data");

      const base64Image = pair.imageDataUrl.split(',')[1];
      // Determine mime type
      const mimeType = pair.image ? pair.image.type : (pair.imageDataUrl.match(/:(.*?);/)?.[1] || 'image/jpeg');

      // Step 1: Analyze Image
      const { prompt: originalPrompt, structuredPrompt, negativePrompt, styleName, litePrompt: originalLitePrompt, imageTags } = await generatePromptFromImage(base64Image, mimeType);
      
      let finalPrompt = originalPrompt;
      let finalLitePrompt = originalLitePrompt;

      // Step 2: Apply Semantic Replacement (if user content is provided)
      if (userContent && userContent.trim() !== '' && !originalPrompt.startsWith('错误')) {
        const modifiedPrompt = await replaceSubjectInPrompt(originalPrompt, userContent);
        if (!modifiedPrompt.startsWith('错误')) {
            finalPrompt = modifiedPrompt;
        }
        // Attempt to modify lite prompt as well if it exists
        if (originalLitePrompt && !originalLitePrompt.startsWith('错误')) {
             const modifiedLite = await replaceSubjectInPrompt(originalLitePrompt, userContent);
             if (!modifiedLite.startsWith('错误')) {
                 finalLitePrompt = modifiedLite;
             }
        }
      }

      setImagePromptPairs(prev =>
        prev.map(p => p.id === pair.id ? { ...p, prompt: finalPrompt, litePrompt: finalLitePrompt, structuredPrompt, negativePrompt, styleName, imageTags } : p)
      );
    } catch (error) {
      console.error(`Failed to process image ${pair.imageName}`, error);
      setImagePromptPairs(prev =>
        prev.map(p => p.id === pair.id ? { ...p, prompt: "处理此图片时出错。" } : p)
      );
    } finally {
      setLoadingStates(prev => ({ ...prev, [pair.id]: false }));
    }
  };

  const handleGenerateSinglePrompt = async (id: string) => {
    const pair = imagePromptPairs.find(p => p.id === id);
    if (!pair || isGenerating) return;
    setIsGenerating(true);
    await processImage(pair);
    setIsGenerating(false);
  };

  const handleStartGeneration = async () => {
    const pairsToProcess = imagePromptPairs.filter(p => !p.prompt || p.prompt.startsWith('错误'));
    if (pairsToProcess.length === 0) {
      alert("所有图片都已生成提示词。");
      return;
    }
    setIsGenerating(true);

    const CONCURRENCY_LIMIT = 10;

    for (let i = 0; i < pairsToProcess.length; i += CONCURRENCY_LIMIT) {
      const chunk = pairsToProcess.slice(i, i + CONCURRENCY_LIMIT);
      const promises = chunk.map(pair => processImage(pair));
      await Promise.all(promises);
    }
    
    setIsGenerating(false);
  };
  
  const handleDeleteImage = (id: string) => setImagePromptPairs(prev => prev.filter(p => p.id !== id));

  const getActivePrompts = () => {
    return imagePromptPairs.map(p => ({
        ...p,
        prompt: promptVersion === 'lite' ? (p.litePrompt || p.prompt) : p.prompt
    }));
  };
  
  const handleDownloadXlsxClick = () => {
      const pairs = getActivePrompts();
      if (pairs.length === 0) {
        alert("没有数据可供下载。");
        return;
      }
      setShowDownloadModal(true);
  };

  const handleDownloadConfirm = async (useDrive: boolean, token: string, folderId: string, forceEmbedUrlImages: boolean) => {
      setShowDownloadModal(false);
      
      if (useDrive && !token) {
          alert("上传到 Google Drive 必须提供 Access Token。请切换到“嵌入图片”模式或提供 Token。");
          return;
      }

      const pairs = getActivePrompts();
      setIsDownloading(true);
      try {
        await downloadAsXlsx(pairs, useDrive ? token : undefined, folderId, forceEmbedUrlImages);
      } catch (error) {
        console.error("Download failed", error);
        alert("下载过程中发生错误，请查看控制台。");
      } finally {
        setIsDownloading(false);
      }
  };

  const handleDownloadZip = useCallback(() => {
      const pairs = getActivePrompts();
      downloadAsZip(pairs);
  }, [imagePromptPairs, promptVersion]);

  const handleSendToReuseInternal = () => {
      const pairs = getActivePrompts();
      const prompts = pairs
        .filter(p => p.prompt && !p.prompt.startsWith('错误') && !p.prompt.startsWith('处理'))
        .map(p => p.prompt);
      onSendToReuse(prompts);
  };
  
  const handleCopy = (text: string, id: string) => {
    if (!text || text.startsWith("处理") || text.startsWith("错误")) return;
    navigator.clipboard.writeText(text).then(() => {
        setCopiedState(id);
        setTimeout(() => setCopiedState(null), 2000);
    });
  };

  const hasGeneratedPrompts = imagePromptPairs.some(p => p.prompt && !p.prompt.startsWith("处理") && !p.prompt.startsWith("错误"));

  const actionButtonClasses = "font-semibold py-2 px-4 rounded-lg transition-all duration-300 inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed text-sm border";
  const primaryButtonClasses = "bg-violet-600 text-white border-transparent shadow-lg shadow-violet-600/30 hover:bg-violet-500";
  const secondaryButtonClasses = "bg-white/10 border-white/15 text-slate-200 hover:bg-white/20 backdrop-blur-lg";
  const dangerButtonClasses = "bg-red-900/30 border-red-500/20 text-red-300 hover:bg-red-900/50";

  return (
    <>
    <DownloadModal 
        isOpen={showDownloadModal} 
        onClose={() => setShowDownloadModal(false)} 
        onConfirm={handleDownloadConfirm} 
    />
    <div 
      ref={dropRef}
      onDragEnter={handleDragIn} onDragLeave={handleDragOut} onDragOver={handleDrag} onDrop={handleDrop}
      className="relative bg-[#16141D]/60 border border-white/10 rounded-2xl backdrop-blur-2xl shadow-2xl shadow-black/40 p-6 md:p-8 transition-colors duration-300"
    >
      {isDragging && (
        <div className="absolute inset-0 bg-black/80 border-4 border-dashed border-violet-500 rounded-2xl flex items-center justify-center z-50 pointer-events-none">
          <div className="text-center text-white"><UploadIcon className="w-16 h-16 mx-auto mb-4 text-violet-400" /><p className="text-2xl font-bold">将图片或CSV拖放到此处</p><p className="text-slate-400">松开即可上传</p></div>
        </div>
      )}
      
      {/* Top Control Area */}
      <div className="flex flex-col gap-5 mb-6">
        {/* Row 1: Header and Semantic Input */}
        <div className="flex items-center gap-4 flex-wrap">
            <h2 className="text-2xl font-bold text-slate-100 whitespace-nowrap">从图片生成提示词</h2>
            
            <div className="flex bg-black/40 p-1 rounded-lg border border-white/10 shadow-sm">
                <button 
                    onClick={() => setPromptVersion('detailed')} 
                    className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${promptVersion === 'detailed' ? 'bg-violet-600 text-white shadow-md' : 'text-slate-400 hover:text-white'}`}
                >
                    详细版
                </button>
                <button 
                    onClick={() => setPromptVersion('lite')} 
                    className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${promptVersion === 'lite' ? 'bg-violet-600 text-white shadow-md' : 'text-slate-400 hover:text-white'}`}
                >
                    即梦AI
                </button>
            </div>

            <button onClick={onClearAll} disabled={isGenerating || isDownloading || imagePromptPairs.length === 0} className={`${actionButtonClasses} ${dangerButtonClasses} !py-1.5 !px-3 !text-xs disabled:!bg-red-900/20 disabled:border-red-500/10 disabled:text-slate-500 whitespace-nowrap`}><TrashIcon className="w-4 h-4" />全部清空</button>

            {/* Semantic Replacement Input - Moved here for compact layout */}
            <div className="flex-1 min-w-[300px]">
                <div className="relative group">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-purple-400">
                         <MagicWandIcon className="w-4 h-4" />
                    </div>
                    <input
                        type="text"
                        value={userContent}
                        onChange={(e) => setUserContent(e.target.value)}
                        placeholder="核心主体 / 语义替换：在此输入想要替换的主题或添加的描述，例如：'上海主题同款海报'..."
                        className="w-full bg-black/40 text-slate-300 text-sm rounded-lg border border-white/10 focus:ring-2 focus:ring-purple-500/50 focus:border-purple-400 transition py-2 pl-9 pr-3 placeholder-slate-500/50 focus:bg-black/60"
                    />
                </div>
            </div>
        </div>

        {/* Row 2: Action Buttons */}
        <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="image-upload" className={`relative cursor-pointer ${actionButtonClasses} ${primaryButtonClasses} ${isGenerating || isDownloading ? 'opacity-50 cursor-not-allowed' : ''}`}>
                <UploadIcon /><input id="image-upload" type="file" multiple accept="image/*,.csv,text/csv" className="sr-only" onChange={handleImageUpload} disabled={isGenerating || isDownloading} /><span>上传图片/CSV</span>
            </label>
            <button onClick={handleStartGeneration} disabled={isGenerating || isDownloading || imagePromptPairs.every(p => !!p.prompt && !p.prompt.startsWith('错误'))} className={`${actionButtonClasses} ${secondaryButtonClasses} disabled:!bg-white/5 disabled:border-white/10 disabled:text-slate-500`}>{isGenerating ? <Spinner /> : <PlayIcon className="w-5 h-5" />}{isGenerating ? "开始分析" : "开始分析"}</button>
            <button onClick={handleSendToReuseInternal} disabled={!hasGeneratedPrompts || isGenerating || isDownloading} className={`${actionButtonClasses} ${secondaryButtonClasses} disabled:!bg-white/5 disabled:border-white/10 disabled:text-slate-500`}><ArrowRightIcon />发送至编辑区</button>
            <button onClick={handleDownloadXlsxClick} disabled={imagePromptPairs.length === 0 || isGenerating || isDownloading} className={`${actionButtonClasses} ${secondaryButtonClasses} disabled:!bg-white/5 disabled:border-white/10 disabled:text-slate-500`}>{isDownloading ? <Spinner /> : <DocumentArrowDownIcon />}{isDownloading ? "处理中..." : "下载 XLSX"}</button>
            <button onClick={handleDownloadZip} disabled={!hasGeneratedPrompts || isGenerating || isDownloading} className={`${actionButtonClasses} ${secondaryButtonClasses} disabled:!bg-white/5 disabled:border-white/10 disabled:text-slate-500`}><ZipIcon />下载 ZIP</button>
        </div>
      </div>

      {imagePromptPairs.length === 0 && (
        <div className="text-center py-16 px-4 border-2 border-dashed border-white/20 rounded-xl bg-black/20">
          <PhotoIcon className="mx-auto h-12 w-12 text-slate-500" />
          <h3 className="mt-4 text-lg font-medium text-slate-300">未上传图片</h3>
          <p className="mt-1 text-sm text-slate-400">点击“上传图片”、拖拽文件(支持CSV)或直接粘贴图片到页面上。</p>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {imagePromptPairs.map(pair => {
          const activePrompt = promptVersion === 'lite' ? (pair.litePrompt || (pair.prompt ? '精华版提示词未生成（请重新生成）' : '')) : pair.prompt;
          
          const isBookmarked = libraryPrompts.some(p => p.prompt === activePrompt);
          
          const positivePromptPart = activePrompt;
          const negativePromptPart = pair.negativePrompt ? ` --neg ${pair.negativePrompt}` : '';
          const combinedPrompt = positivePromptPart + negativePromptPart;

          return (
            <div key={pair.id} className="bg-black/40 backdrop-blur-xl rounded-xl shadow-lg overflow-hidden border border-white/10 relative group shadow-[inset_0_1px_1px_0_rgba(255,255,255,0.08)] flex flex-col">
              <button onClick={() => handleDeleteImage(pair.id)} className="absolute top-3 right-3 bg-black/40 backdrop-blur-md rounded-full p-1.5 text-slate-300 z-20 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-500 hover:text-white" aria-label="删除图片" disabled={isGenerating || isDownloading}><TrashIcon className="w-4 h-4"/></button>
              <div className="aspect-square w-full bg-black/20 overflow-hidden relative">
                  {/* Render Image if valid, otherwise show placeholder */}
                  {pair.isUrlImport && !pair.imageDataUrl ? (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-black/30 p-4 text-center">
                          <PhotoIcon className="w-12 h-12 text-slate-600 mb-2" />
                          <p className="text-xs text-red-400 break-all">{pair.prompt.includes("CORS") ? "加载失败 (跨域限制)" : "图片加载失败"}</p>
                          <p className="text-[10px] text-slate-500 mt-1">URL已保留，可导出表格</p>
                      </div>
                  ) : (
                      <img src={pair.imageUrl} alt={pair.imageName || 'Image'} className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" onError={(e) => (e.currentTarget.src = 'https://placehold.co/400x400/1f2937/ffffff?text=Image+Error')} />
                  )}
                  
                  {pair.isUrlImport && <div className="absolute bottom-2 left-2 bg-black/60 text-white text-[10px] px-1.5 py-0.5 rounded backdrop-blur-sm">URL 链接</div>}
                  <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none z-10">
                      <button onClick={() => handleGenerateSinglePrompt(pair.id)} disabled={isGenerating || isDownloading || !pair.imageDataUrl} className="bg-violet-600 text-white font-semibold py-2 px-4 rounded-lg shadow-lg shadow-violet-600/30 hover:bg-violet-500 transition-all duration-200 inline-flex items-center gap-2 text-sm disabled:opacity-50 disabled:cursor-not-allowed pointer-events-auto"><MagicWandIcon className="w-4 h-4" />{pair.prompt ? '重新生成' : '生成提示词'}</button>
                  </div>
              </div>
              <div className="p-4 flex flex-col flex-grow">
                {loadingStates[pair.id] && <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center gap-2 z-30 rounded-xl text-white"><Spinner /><span>{userContent ? '处理中...' : (pair.isUrlImport && !pair.imageDataUrl ? '加载图片中...' : '生成中...')}</span></div>}
                {pair.prompt ? (
                  <div className="flex-grow flex flex-col">
                    <div className="flex justify-between items-center mb-1.5">
                      <h3 className="text-sm font-semibold text-violet-400 flex items-center gap-2"><MagicWandIcon className="w-4 h-4" /><span>生成结果 ({promptVersion === 'lite' ? '即梦AI' : '详细'})</span></h3>
                      <div className="flex items-center gap-2">
                        <button 
                          onClick={() => onAddToLibrary({ prompt: activePrompt, name: pair.styleName || pair.imageName || '未命名', imageDataUrl: pair.imageDataUrl, isNegative: false })} 
                          title={isBookmarked ? "从词库移除" : "收藏到词库"} 
                          className="text-slate-400 hover:text-violet-400 transition-colors"
                          disabled={activePrompt.startsWith('错误')}
                        >
                          {isBookmarked ? <BookmarkSolidIcon className="w-5 h-5 text-purple-500"/> : <BookmarkIcon className="w-5 h-5" />}
                        </button>
                        <button onClick={() => handleCopy(combinedPrompt, pair.id)} className={`flex items-center gap-1.5 text-xs py-1 px-2 rounded-md transition-colors duration-200 ${copiedState === pair.id ? 'bg-green-600 text-white' : 'bg-white/10 hover:bg-white/20 text-slate-300'}`}>{copiedState === pair.id ? "已复制!" : <><ClipboardIcon className="w-3 h-3" />复制</>}</button>
                      </div>
                    </div>
                    <div className="flex-grow h-40 overflow-y-auto text-sm bg-black/40 p-3 rounded-md scrollbar-thin backdrop-blur-md border border-white/10 shadow-[inset_0_2px_4px_0_rgba(0,0,0,0.2)]">
                      {activePrompt.startsWith("错误") ? (
                          <p className='text-red-400 whitespace-pre-wrap text-xs'>{activePrompt}</p>
                      ) : (
                          <div className="leading-relaxed">
                              <p className="font-semibold text-slate-200 mb-1">正向提示词 (Positive Prompt):</p>
                              <pre className="font-sans text-sm text-slate-300 whitespace-pre-wrap">{activePrompt}</pre>
                              <p className="font-semibold text-red-300 mt-2 mb-1">负向提示词 (Negative Prompt):</p>
                              <pre className="font-sans text-sm text-slate-300 whitespace-pre-wrap">{pair.negativePrompt || '无'}</pre>
                          </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex-grow bg-black/40 p-3 rounded-md border border-white/10 flex items-center justify-center">
                    <p className="text-slate-500 text-xs">待生成...</p>
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
    </>
  );
};

export default GenerateTab;
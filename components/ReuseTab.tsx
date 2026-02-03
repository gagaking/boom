


import React, { useState, useCallback, useEffect, useRef } from 'react';
import { ReusedPromptPair, LibraryPrompt, CustomPreset } from '../types';
import { replaceSubjectInPrompt } from '../services/geminiService';
import { parseCsv, downloadReusedAsCsv } from '../utils/fileUtils';
import { UploadIcon, DocumentTextIcon, ClipboardIcon, DocumentArrowDownIcon, BookmarkIcon, TrashIcon, PlusCircleIcon, BookmarkSolidIcon, PencilIcon, PinIcon, PinSolidIcon } from './Icons';
import Spinner from './Spinner';

const presetCategories: { [key: string]: { id: string; label: string; value: string }[] } = {
  person: [
    { id: 'person-1', label: '英俊男性', value: '一位英俊的亚洲年轻男性' },
    { id: 'person-2', label: '漂亮女性', value: '一位漂亮的亚洲年轻女性' },
    { id: 'person-3', label: '可爱女孩', value: '一位可爱的亚洲小女孩' },
    { id: 'person-4', label: '稳重男士', value: '一位稳重的亚洲中年男士' },
  ],
  clothing: [
    { id: 'clothing-1', label: '外套', value: '外套（注意图案、标识等细节）' },
    { id: 'clothing-2', label: '长短袖', value: '长短袖（注意图案、标识等细节）' },
    { id: 'clothing-3', label: '下装', value: '下装（注意图案、标识等细节）' },
    { id: 'clothing-4', label: '鞋子', value: '鞋子（注意内外侧细节区别）' },
    { id: 'clothing-5', label: '套装', value: '套装（注意图案、标识等细节）' },
  ],
  style: [
    { id: 'style-1', label: '休闲日常', value: '休闲日常' },
    { id: 'style-2', label: '简约知性', value: '简约知性' },
    { id: 'style-3', label: '街头潮流', value: '街头潮流' },
    { id: 'style-4', label: '复古怀旧', value: '复古怀旧' },
    { id: 'style-5', label: '浪漫甜美', value: '浪漫甜美' },
  ]
};

const categoryTitles: { [key: string]: string } = {
  person: '人物',
  clothing: '修改服饰',
  style: '穿衣风格'
};

const LOADING_PLACEHOLDER = 'GENERATING...';

const EditPresetModal: React.FC<{
    preset: CustomPreset;
    onSave: (id: string, newLabel: string, newValue: string) => void;
    onClose: () => void;
}> = ({ preset, onSave, onClose }) => {
    const [label, setLabel] = useState(preset.label);
    const [value, setValue] = useState(preset.value);

    const handleSave = () => {
        if (label.trim() && value.trim()) {
            onSave(preset.id, label.trim(), value.trim());
        }
    };

    return (
        <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
            <div className="bg-[#1F1D2B] border border-white/10 rounded-xl shadow-2xl p-6 w-full max-w-lg space-y-4">
                <h3 className="text-lg font-semibold text-white">编辑预设</h3>
                <div>
                    <label htmlFor="preset-label" className="text-sm text-purple-400 block mb-1">名称</label>
                    <input id="preset-label" type="text" value={label} onChange={e => setLabel(e.target.value)} className="w-full bg-black/30 text-slate-300 text-sm rounded-lg border border-white/15 focus:ring-2 focus:ring-purple-500/50 focus:border-purple-400 transition p-2" />
                </div>
                <div>
                    <label htmlFor="preset-value" className="text-sm text-purple-400 block mb-1">内容</label>
                    <textarea id="preset-value" rows={4} value={value} onChange={e => setValue(e.target.value)} className="w-full bg-black/30 text-slate-300 text-sm rounded-lg border border-white/15 focus:ring-2 focus:ring-purple-500/50 focus:border-purple-400 transition scrollbar-thin p-2" />
                </div>
                <div className="flex justify-end gap-3 pt-2">
                    <button onClick={onClose} className="py-2 px-4 text-sm font-semibold rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 transition-colors">取消</button>
                    <button onClick={handleSave} className="py-2 px-4 text-sm font-semibold rounded-lg bg-purple-600 hover:bg-purple-500 text-white transition-colors">保存</button>
                </div>
            </div>
        </div>
    );
};


const ReuseTab: React.FC<{
  masterPrompts: string;
  setMasterPrompts: (prompts: string) => void;
  targetProduct: string;
  setTargetProduct: (product: string) => void;
  reusedPairs: ReusedPromptPair[];
  setReusedPairs: React.Dispatch<React.SetStateAction<ReusedPromptPair[]>>;
  onAddToLibrary: (item: Omit<LibraryPrompt, 'id' | 'createdAt'>) => void;
  libraryPrompts: LibraryPrompt[];
}> = ({ masterPrompts, setMasterPrompts, targetProduct, setTargetProduct, reusedPairs, setReusedPairs, onAddToLibrary, libraryPrompts }) => {
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isAborting, setIsAborting] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [customPresets, setCustomPresets] = useState<CustomPreset[]>([]);
  const [editingPreset, setEditingPreset] = useState<CustomPreset | null>(null);

  const [selections, setSelections] = useState<{ [key: string]: string | null }>({
    person: null,
    clothing: null,
    style: null,
  });
  const abortGenerationRef = useRef(false);
  
  const handleCsvUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const prompts = await parseCsv(file);
      setMasterPrompts(prompts.join('\n'));
      setReusedPairs([]);
    } catch (error) {
      console.error("Failed to parse CSV file", error);
      alert("解析CSV文件出错。请确保它是一个有效的文本文件，每行一个提示词。");
    }
    event.target.value = '';
  };

  const masterPromptsArray = masterPrompts.split('\n').filter(p => p.trim());

  const handleGenerate = async () => {
    if (masterPromptsArray.length === 0 || !targetProduct.trim()) {
      alert("请输入或上传主提示词，并输入目标产品。");
      return;
    }
    setIsLoading(true);
    setIsAborting(false);
    abortGenerationRef.current = false;

    const initialPairs: ReusedPromptPair[] = masterPromptsArray.map(master => ({
      id: `${master.slice(0, 10)}-${Date.now()}-${Math.random()}`,
      masterPrompt: master,
      childPrompt: LOADING_PLACEHOLDER,
    }));
    setReusedPairs(initialPairs);

    const CONCURRENCY_LIMIT = 10;
    const promptsToProcess = masterPromptsArray.map((master, index) => ({ master, index }));

    for (let i = 0; i < promptsToProcess.length; i += CONCURRENCY_LIMIT) {
      if (abortGenerationRef.current) {
        console.log("Generation aborted by user.");
        setReusedPairs(prev => prev.map(p => p.childPrompt === LOADING_PLACEHOLDER ? { ...p, childPrompt: "已中止" } : p));
        break;
      }

      const chunk = promptsToProcess.slice(i, i + CONCURRENCY_LIMIT);

      const promises = chunk.map(({ master, index }) =>
        replaceSubjectInPrompt(master, targetProduct)
          .then(child => ({ status: 'fulfilled' as const, value: child, index }))
          .catch(error => ({ status: 'rejected' as const, reason: error, index }))
      );

      const results = await Promise.all(promises);

      setReusedPairs(prev => {
        const newPairs = [...prev];
        results.forEach(result => {
          if (result.status === 'fulfilled') {
            newPairs[result.index] = { ...newPairs[result.index], childPrompt: result.value };
          } else {
            console.error(`Error processing prompt at index ${result.index}:`, result.reason);
            newPairs[result.index] = { ...newPairs[result.index], childPrompt: "生成失败" };
          }
        });
        return newPairs;
      });
    }

    setIsLoading(false);
    setIsAborting(false);
  };
  
  const handleAbort = () => {
    abortGenerationRef.current = true;
    setIsAborting(true);
  };

  const handleDownload = useCallback(() => {
    const successfulPairs = reusedPairs.filter(p => p.childPrompt && p.childPrompt !== LOADING_PLACEHOLDER && !p.childPrompt.startsWith("错误") && p.childPrompt !== "已中止" && p.childPrompt !== "生成失败");
    if (successfulPairs.length > 0) {
      downloadReusedAsCsv(successfulPairs);
    } else {
      alert("没有可供下载的成功生成的结果。");
    }
  }, [reusedPairs]);
  
  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text).then(() => {
        setCopiedId(id);
        setTimeout(() => setCopiedId(null), 2000);
    });
  };
  
  const handleSelectionClick = (category: string, value: string) => {
    const newSelections = {
        ...selections,
        [category]: selections[category] === value ? null : value
    };
    setSelections(newSelections);

    const { person, clothing, style } = newSelections;
    const hasSelection = Object.values(newSelections).some(v => v !== null);

    if (!hasSelection) {
        setTargetProduct('');
        return;
    }

    const parts = [];
    if (person) {
        parts.push(person);
    }
    
    if (clothing) {
        if (style) {
            parts.push(`以图中的${clothing}为基础，搭配一套完整的${style}风格穿搭`);
        } else {
            parts.push(`穿着图中的${clothing}`);
        }
    } else if (style) {
        parts.push(`穿着${style}风格的穿搭`);
    }
    
    const finalPrompt = parts.join('，');
    setTargetProduct(finalPrompt || '');
  };

  const handleTargetProductChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setTargetProduct(e.target.value);
    if (e.target.value !== '') {
        setSelections({ person: null, clothing: null, style: null });
    }
  };

  const handleDeletePreset = (id: string) => {
    if(window.confirm("确定要删除这个预设吗？")) {
        setCustomPresets(prev => prev.filter(p => p.id !== id));
    }
  };
  
  const handleUpdatePreset = (id: string, newLabel: string, newValue: string) => {
    setCustomPresets(prev => prev.map(p => (p.id === id ? { ...p, label: newLabel, value: newValue } : p)));
    setEditingPreset(null);
  };
  
  const handleTogglePinPreset = (id: string) => {
    setCustomPresets(prev =>
        prev
            .map(p => (p.id === id ? { ...p, pinned: !p.pinned } : p))
            .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0))
    );
  };

  const actionButtonClasses = "w-full font-semibold py-3 px-6 rounded-lg transition-all duration-300 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed border";

  return (
    <>
    {editingPreset && <EditPresetModal preset={editingPreset} onSave={handleUpdatePreset} onClose={() => setEditingPreset(null)} />}
    <div className="bg-[#16141D]/60 border border-white/10 rounded-2xl backdrop-blur-2xl shadow-2xl shadow-black/40 p-6 md:p-8">
      <h2 className="text-2xl font-bold text-slate-100 mb-6">使用新主题编辑提示词</h2>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start mb-8">
        <div className="space-y-6 bg-black/30 p-6 rounded-xl border border-white/10 backdrop-blur-xl shadow-[inset_0_1px_1px_0_rgba(255,255,255,0.08)]">
          <div>
            <div className="flex justify-between items-center mb-2">
                <label htmlFor="master-prompts" className="block text-sm font-medium text-purple-400">1. 输入或上传主提示词</label>
                 <div className="flex items-center gap-3">
                    {masterPromptsArray.length > 0 && (
                        <p className="text-xs text-violet-300 bg-violet-400/10 px-2 py-1 rounded-full">{masterPromptsArray.length} 条</p>
                    )}
                    <label htmlFor="csv-upload" className="relative cursor-pointer bg-white/10 hover:bg-white/20 text-slate-300 border border-white/15 text-xs font-medium py-1.5 px-3 rounded-md shadow-sm transition-colors duration-200 inline-flex items-center gap-1.5">
                        <UploadIcon className="w-3.5 h-3.5" />
                        <span>上传 CSV</span>
                        <input id="csv-upload" type="file" accept=".csv,text/csv,.txt" className="sr-only" onChange={handleCsvUpload} />
                    </label>
                </div>
            </div>
             <textarea
              id="master-prompts"
              rows={5}
              className="w-full bg-black/30 text-slate-300 text-sm rounded-lg border border-white/15 focus:ring-2 focus:ring-purple-500/50 focus:border-purple-400 transition scrollbar-thin p-3 backdrop-blur-sm placeholder-slate-600"
              placeholder="在此处粘贴主提示词，每行一个..."
              value={masterPrompts}
              onChange={(e) => setMasterPrompts(e.target.value)}
            />
          </div>
          <div className="relative">
            <label htmlFor="target-product" className="block text-sm font-medium text-purple-400 mb-2">2. 输入目标产品 / 新主题</label>
            <textarea
              id="target-product"
              rows={5}
              className="w-full bg-black/30 text-slate-300 text-sm rounded-lg border border-white/15 focus:ring-2 focus:ring-purple-500/50 focus:border-purple-400 transition scrollbar-thin p-3 backdrop-blur-sm placeholder-slate-600"
              placeholder="从下方选择预设或手动输入，例如：'一辆红色跑车'"
              value={targetProduct}
              onChange={handleTargetProductChange}
            />
          </div>
        </div>

        <div className="space-y-6">
            <div>
              <h3 className="text-lg font-semibold text-slate-100 mb-4">快捷预设</h3>
              <div className="space-y-4 bg-black/30 p-4 rounded-xl border border-white/10 backdrop-blur-xl shadow-[inset_0_1px_1px_0_rgba(255,255,255,0.08)]">
                {Object.entries(presetCategories).map(([category, options]) => (
                  <div key={category}>
                    <h4 className="text-sm font-medium text-purple-400 mb-2">{categoryTitles[category]}</h4>
                    <div className="flex flex-wrap gap-2">
                      {options.map(option => (
                        <button key={option.id} onClick={() => handleSelectionClick(category, option.value)} className={`px-3 py-1.5 text-xs font-medium rounded-full transition-all duration-200 transform hover:scale-105 border ${ selections[category] === option.value ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/30 border-transparent' : 'bg-white/10 hover:bg-white/20 text-slate-300 border-white/15'}`}>
                          {option.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
                {customPresets.length > 0 && (
                    <div>
                        <h4 className="text-sm font-medium text-purple-400 mb-2">我的预设</h4>
                        <div className="flex flex-wrap gap-2">
                            {customPresets.map(preset => (
                                <div key={preset.id} className="group relative flex items-center">
                                    <button onClick={() => setTargetProduct(preset.value)} className={`pl-3 pr-2 py-1.5 text-xs font-medium rounded-full transition-all duration-200 transform hover:scale-105 border flex items-center gap-1.5 ${preset.pinned ? 'bg-amber-800/40 text-amber-200 border-amber-500/30' : 'bg-teal-900/40 text-teal-200 border-teal-500/20'}`}>
                                        {preset.pinned && <PinSolidIcon className="w-3 h-3 text-amber-300" />}
                                        {preset.label}
                                    </button>
                                    <div className="absolute top-1/2 -translate-y-1/2 -right-1 flex items-center opacity-0 group-hover:opacity-100 transition-opacity duration-200 group-hover:!right-[-80px] z-10">
                                      <div className="flex items-center bg-black/50 backdrop-blur-md rounded-full border border-white/10 shadow-lg p-0.5">
                                        <button onClick={() => handleTogglePinPreset(preset.id)} title={preset.pinned ? '取消置顶' : '置顶'} className="p-1.5 rounded-full hover:bg-white/10 text-slate-300 transition-colors">
                                            {preset.pinned ? <PinSolidIcon className="w-4 h-4 text-amber-400" /> : <PinIcon className="w-4 h-4" />}
                                        </button>
                                        <button onClick={() => setEditingPreset(preset)} title="编辑" className="p-1.5 rounded-full hover:bg-white/10 text-slate-300 transition-colors">
                                            <PencilIcon className="w-4 h-4" />
                                        </button>
                                        <button onClick={() => handleDeletePreset(preset.id)} title="删除" className="p-1.5 rounded-full hover:bg-red-500/50 text-slate-300 transition-colors">
                                            <TrashIcon className="w-4 h-4" />
                                        </button>
                                      </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
              </div>
            </div>

            <div className="flex flex-col items-stretch gap-4">
                {!isLoading ? ( <button onClick={handleGenerate} disabled={masterPromptsArray.length === 0 || !targetProduct.trim()} className={`${actionButtonClasses} bg-purple-600 text-white border-transparent shadow-lg shadow-purple-600/30 hover:bg-purple-500 disabled:bg-white/5 disabled:text-slate-500 disabled:border-white/10 disabled:shadow-none`}>生成子提示词</button>
                ) : isAborting ? ( <button disabled className={`${actionButtonClasses} bg-yellow-600 border-transparent text-white cursor-not-allowed`}><Spinner />正在中止...</button>
                ) : ( <button onClick={handleAbort} className={`${actionButtonClasses} bg-red-900/30 text-red-300 border-red-500/20 hover:bg-red-900/50`}>中止生成</button> )}
                <button onClick={handleDownload} disabled={reusedPairs.length === 0 || isLoading} className={`${actionButtonClasses} bg-white/10 border-white/15 text-slate-200 hover:bg-white/20 backdrop-blur-lg`}><DocumentArrowDownIcon />下载 CSV</button>
            </div>
        </div>
      </div>

       {reusedPairs.length > 0 && (
         <div className="mt-8">
            <h3 className="text-xl font-semibold mb-4 text-slate-100">生成结果 <span className="text-sm font-normal text-slate-400">({reusedPairs.filter(p => p.childPrompt !== LOADING_PLACEHOLDER).length} / {masterPromptsArray.length} 条)</span></h3>
            <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-2 scrollbar-thin">
                {reusedPairs.map((pair) => {
                    const isBookmarked = libraryPrompts.some(p => p.prompt === pair.childPrompt);
                    return (
                        <div key={pair.id} className="bg-black/30 p-4 rounded-xl border border-white/10 backdrop-blur-xl shadow-[inset_0_1px_1px_0_rgba(255,255,255,0.08)] grid grid-cols-1 md:grid-cols-[1fr_auto] items-start gap-4">
                            <div className="flex-grow grid grid-cols-1 xl:grid-cols-2 gap-x-6 gap-y-3">
                                <div>
                                    <p className="text-xs font-semibold text-slate-400 mb-1.5">主提示词</p>
                                    <div className="h-32 overflow-y-auto scrollbar-thin bg-black/20 p-2 rounded-md border border-white/10">
                                      <p className="text-sm text-slate-300 break-words leading-relaxed whitespace-pre-wrap">{pair.masterPrompt}</p>
                                    </div>
                                </div>
                                <div>
                                   <p className="text-xs font-semibold text-purple-400 mb-1.5">子提示词</p>
                                    {pair.childPrompt === LOADING_PLACEHOLDER ? (
                                        <div className="flex items-center justify-center gap-2 text-sm text-slate-400 h-32 bg-black/20 p-2 rounded-md border border-white/10"><Spinner /><span>生成中...</span></div>
                                    ) : (
                                        <div className="h-32 overflow-y-auto scrollbar-thin bg-black/20 p-2 rounded-md border border-white/10">
                                          <p className="text-sm text-purple-300 break-words leading-relaxed whitespace-pre-wrap">{pair.childPrompt}</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                            <div className="flex-shrink-0 md:pl-4 flex md:flex-col gap-2">
                               <button onClick={() => handleCopy(pair.childPrompt, pair.id)} disabled={pair.childPrompt === LOADING_PLACEHOLDER || pair.childPrompt.startsWith("错误") || pair.childPrompt === "已中止"} className={`flex items-center justify-center w-24 gap-2 text-xs py-2 px-3 rounded-md transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed ${ copiedId === pair.id ? 'bg-green-600 text-white' : 'bg-white/10 hover:bg-white/20 text-slate-300' }`}>
                                  {copiedId === pair.id ? (<span>已复制!</span>) : (<><ClipboardIcon className="w-4 h-4" /><span>复制</span></>)}
                                </button>
                                <button onClick={() => onAddToLibrary({ prompt: pair.childPrompt, name: '复用提示词' })} disabled={pair.childPrompt === LOADING_PLACEHOLDER || pair.childPrompt.startsWith("错误") || pair.childPrompt === "已中止"} className="flex items-center justify-center w-24 gap-2 text-xs py-2 px-3 rounded-md transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed bg-white/10 hover:bg-white/20 text-slate-300">
                                    {isBookmarked ? <BookmarkSolidIcon className="w-4 h-4 text-purple-400" /> : <BookmarkIcon className="w-4 h-4" />}
                                    <span>{isBookmarked ? '已收藏' : '收藏'}</span>
                                </button>
                            </div>
                        </div>
                    )
                })}
            </div>
         </div>
       )}
        {masterPromptsArray.length > 0 && reusedPairs.length === 0 && !isLoading && (
            <div className="text-center py-16 px-4 border-2 border-dashed border-white/20 rounded-xl bg-black/20">
                <DocumentTextIcon className="mx-auto h-12 w-12 text-slate-500" />
                <h3 className="mt-4 text-lg font-medium text-slate-300">{masterPromptsArray.length} 条主提示词已加载</h3>
                <p className="mt-1 text-sm text-slate-400">输入或选择一个新主题，然后点击“生成”以开始。</p>
            </div>
        )}

    </div>
    </>
  );
};

export default ReuseTab;
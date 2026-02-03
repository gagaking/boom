
import React, { useState, useEffect } from 'react';
import GenerateTab from './components/GenerateTab';
import ReuseTab from './components/ReuseTab';
import LibraryTab from './components/LibraryTab';
import { MagicWandIcon, PencilIcon, LibraryIcon } from './components/Icons';
import { ImagePromptPair, ReusedPromptPair, LibraryPrompt } from './types';
import { dataURLtoFile } from './utils/fileUtils';

type Tab = 'generate' | 'edit' | 'library';

const ConfirmModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
}> = ({ isOpen, onClose, onConfirm, title, message }) => {
  if (!isOpen) return null;

  const handleConfirm = () => {
    onConfirm();
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4 backdrop-blur-sm" onClick={onClose}>
      <div className="bg-[#1F1D2B] border border-white/10 rounded-xl shadow-2xl p-6 w-full max-w-md space-y-4" onClick={e => e.stopPropagation()}>
        <h3 className="text-lg font-semibold text-white">{title}</h3>
        <p className="text-sm text-slate-300">{message}</p>
        <div className="flex justify-end gap-3 pt-2">
          <button onClick={onClose} className="py-2 px-4 text-sm font-semibold rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 transition-colors">取消</button>
          <button onClick={handleConfirm} className="py-2 px-4 text-sm font-semibold rounded-lg bg-red-600 hover:bg-red-500 text-white transition-colors">确认清空</button>
        </div>
      </div>
    </div>
  );
};


const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Tab>('generate');
  const [imagePromptPairs, setImagePromptPairs] = useState<ImagePromptPair[]>([]);
  const [masterPromptsForReuse, setMasterPromptsForReuse] = useState<string>('');
  const [targetProductForReuse, setTargetProductForReuse] = useState<string>('');
  const [reusedPairs, setReusedPairs] = useState<ReusedPromptPair[]>([]);
  const [showClearConfirmModal, setShowClearConfirmModal] = useState(false);
  
  const [libraryPrompts, setLibraryPrompts] = useState<LibraryPrompt[]>(() => {
    try {
      const saved = localStorage.getItem('libraryPrompts');
      return saved ? JSON.parse(saved) : [];
    } catch (error) {
      console.error("Error loading library from localStorage", error);
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem('libraryPrompts', JSON.stringify(libraryPrompts));
    } catch (error) {
       console.error("Error saving library to localStorage", error);
    }
  }, [libraryPrompts]);


  // --- HANDLERS ---
  const handleSendToReuse = (promptsOverride?: string[]) => {
    let prompts: string[] = [];
    
    if (promptsOverride && Array.isArray(promptsOverride)) {
        prompts = promptsOverride;
    } else {
        prompts = imagePromptPairs
            .filter(p => p.prompt && !p.prompt.startsWith('错误'))
            .map(p => p.prompt);
    }
    
    if (prompts.length > 0) {
      setMasterPromptsForReuse(prompts.join('\n'));
      setReusedPairs([]); // Clear old results when sending new prompts
      setActiveTab('edit');
    } else {
      alert("没有可发送的已成功生成的提示词。");
    }
  };
  
  const handleClearAll = () => {
    setShowClearConfirmModal(true);
  };

  const executeClearAll = () => {
    setImagePromptPairs([]);
    setMasterPromptsForReuse('');
    setTargetProductForReuse('');
    setReusedPairs([]);
  };

  const handleDeleteFromLibrary = (id: string) => {
    setLibraryPrompts(prev => prev.filter(p => p.id !== id));
  };

  const handleAddToLibrary = (item: Omit<LibraryPrompt, 'id' | 'createdAt'>) => {
    if (!item.prompt) return;

    const existing = libraryPrompts.find(p => p.prompt === item.prompt);
    if (existing) {
        handleDeleteFromLibrary(existing.id);
    } else {
        const newEntry: LibraryPrompt = {
            id: `lib-${Date.now()}-${Math.random()}`,
            createdAt: Date.now(),
            ...item
        };
        setLibraryPrompts(prev => [newEntry, ...prev]);
    }
  };


  const getTabClass = (tab: Tab) =>
    `flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-black focus:ring-purple-500 border ${
      activeTab === tab
        ? 'bg-purple-500/10 border-purple-500 text-white shadow-lg shadow-purple-900/30'
        : 'text-slate-400 border-transparent hover:text-white hover:bg-white/5'
    }`;

  return (
    <div className="min-h-screen font-sans">
      <div className="container mx-auto px-4 py-8">
        <header className="text-center mb-10">
           <h1 className="text-4xl md:text-5xl font-bold text-white pb-2">
            AI提示词架构师
          </h1>
          <p className="mt-2 text-lg text-slate-400">
            批量生成和编辑AI图像提示词
          </p>
        </header>

        <div className="w-full max-w-7xl mx-auto">
          <div className="p-1 bg-black/30 border border-white/10 shadow-lg backdrop-blur-xl rounded-lg inline-flex items-center gap-1 mb-6">
              <button onClick={() => setActiveTab('generate')} className={getTabClass('generate')}>
                <MagicWandIcon />
                图片解释
              </button>
              <button onClick={() => setActiveTab('edit')} className={getTabClass('edit')}>
                <PencilIcon />
                编辑
              </button>
               <button onClick={() => setActiveTab('library')} className={getTabClass('library')}>
                <LibraryIcon />
                我的词库
              </button>
          </div>

          <main>
            <div className={activeTab === 'generate' ? '' : 'hidden'}>
              <GenerateTab 
                imagePromptPairs={imagePromptPairs}
                setImagePromptPairs={setImagePromptPairs}
                onSendToReuse={handleSendToReuse}
                onAddToLibrary={handleAddToLibrary}
                libraryPrompts={libraryPrompts}
                onClearAll={handleClearAll}
              />
            </div>
            <div className={activeTab === 'edit' ? '' : 'hidden'}>
              <ReuseTab 
                 masterPrompts={masterPromptsForReuse}
                 setMasterPrompts={setMasterPromptsForReuse}
                 targetProduct={targetProductForReuse}
                 setTargetProduct={setTargetProductForReuse}
                 reusedPairs={reusedPairs}
                 setReusedPairs={setReusedPairs}
                 onAddToLibrary={handleAddToLibrary}
                 libraryPrompts={libraryPrompts}
              />
            </div>
             <div className={activeTab === 'library' ? '' : 'hidden'}>
              <LibraryTab 
                libraryPrompts={libraryPrompts}
                onDelete={handleDeleteFromLibrary}
              />
            </div>
          </main>
        </div>
      </div>
       <ConfirmModal
        isOpen={showClearConfirmModal}
        onClose={() => setShowClearConfirmModal(false)}
        onConfirm={executeClearAll}
        title="确认清空"
        message="确定要清空【图片解释】和【编辑】两个标签页中的所有数据吗？此操作不可撤销，但不会影响“我的词库”。"
      />
    </div>
  );
};

export default App;

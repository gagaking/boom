import React, { useState } from 'react';
import { LibraryPrompt } from '../types';
import { ClipboardIcon, TrashIcon, LibraryIcon, PhotoIcon } from './Icons';

const Lightbox: React.FC<{ imageUrl: string; onClose: () => void }> = ({ imageUrl, onClose }) => (
  <div 
    className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4"
    onClick={onClose}
  >
    <div className="relative" onClick={e => e.stopPropagation()}>
      <img src={imageUrl} alt="Enlarged prompt" className="max-h-[90vh] max-w-[90vw] object-contain rounded-lg shadow-2xl" />
      <button 
        onClick={onClose} 
        className="absolute -top-4 -right-4 bg-white/20 text-white rounded-full h-10 w-10 flex items-center justify-center text-2xl hover:bg-white/30 transition-colors"
        aria-label="Close"
      >
        &times;
      </button>
    </div>
  </div>
);

const LibraryTab: React.FC<{
  libraryPrompts: LibraryPrompt[];
  onDelete: (id: string) => void;
}> = ({ libraryPrompts, onDelete }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  const filteredPrompts = libraryPrompts.filter(p =>
    p.prompt.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleCopy = (prompt: LibraryPrompt) => {
    navigator.clipboard.writeText(prompt.prompt).then(() => {
      setCopiedId(prompt.id);
      setTimeout(() => setCopiedId(null), 2000);
    });
  };

  return (
    <>
      {lightboxImage && <Lightbox imageUrl={lightboxImage} onClose={() => setLightboxImage(null)} />}
      <div className="bg-[#16141D]/60 border border-white/10 rounded-2xl backdrop-blur-2xl shadow-2xl shadow-black/40 p-6 md:p-8">
        <div className="flex flex-col md:flex-row justify-between items-center gap-4 mb-6">
          <h2 className="text-2xl font-bold text-slate-100">我的提示词库</h2>
          <div className="w-full md:w-auto md:max-w-xs">
            <input
              type="text"
              placeholder="搜索词库..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-black/30 text-slate-300 text-sm rounded-lg border border-white/15 focus:ring-2 focus:ring-purple-500/50 focus:border-purple-400 transition p-3 backdrop-blur-sm placeholder-slate-500"
            />
          </div>
        </div>

        {filteredPrompts.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-6 max-h-[65vh] overflow-y-auto pr-2 scrollbar-thin">
            {filteredPrompts.map(prompt => (
              <div key={prompt.id} className="group relative bg-black/40 rounded-xl border border-white/10 shadow-[inset_0_1px_1px_0_rgba(255,255,255,0.08)] flex flex-col overflow-hidden">
                <div 
                  className="aspect-square w-full bg-black/20 overflow-hidden relative cursor-pointer"
                  onClick={() => prompt.imageDataUrl && setLightboxImage(prompt.imageDataUrl)}
                >
                  {prompt.imageDataUrl ? (
                    <img src={prompt.imageDataUrl} alt={prompt.name} className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-black/30">
                      <PhotoIcon className="w-12 h-12 text-slate-600" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent opacity-100" />
                </div>
                
                <div className="absolute bottom-0 left-0 right-0 p-3 text-white z-10">
                  <p className="text-sm font-semibold truncate" title={prompt.name}>{prompt.name}</p>
                </div>

                <div className="absolute top-2 right-2 z-20 flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                  <button
                      onClick={() => handleCopy(prompt)}
                      className={`h-8 w-8 flex items-center justify-center rounded-full transition-colors duration-200 backdrop-blur-md ${
                          copiedId === prompt.id
                          ? 'bg-green-500 text-white'
                          : 'bg-black/40 hover:bg-black/60 text-slate-200'
                      }`}
                      title={copiedId === prompt.id ? "已复制!" : "复制提示词"}
                  >
                      <ClipboardIcon className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => onDelete(prompt.id)}
                    className="h-8 w-8 flex items-center justify-center rounded-full bg-red-900/50 hover:bg-red-800/70 text-red-200 transition-colors backdrop-blur-md"
                    title="删除"
                  >
                    <TrashIcon className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
           <div className="text-center py-16 px-4 border-2 border-dashed border-white/20 rounded-xl bg-black/20">
              <LibraryIcon className="mx-auto h-12 w-12 text-slate-500" />
              <h3 className="mt-4 text-lg font-medium text-slate-300">词库为空</h3>
              <p className="mt-1 text-sm text-slate-400">
                  {libraryPrompts.length > 0 ? '没有找到匹配的提示词。' : '您还没有收藏任何提示词。去生成一些吧！'}
              </p>
          </div>
        )}
      </div>
    </>
  );
};

export default LibraryTab;

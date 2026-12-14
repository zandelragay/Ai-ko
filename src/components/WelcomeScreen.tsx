import React, { useRef, useState } from 'react';
import {
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Cpu,
  Gamepad2,
  Mic,
  MicOff,
  Plus,
  Smartphone,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { FrameworkType, ModelDefinition } from '../types/studio';
import { SRibbonLogo } from './BrandLogo';

interface WelcomeScreenProps {
  activeModel: ModelDefinition;
  framework: FrameworkType;
  onChangeFramework: (fw: FrameworkType) => void;
  onOpenModelSelector: () => void;
  onSubmitPrompt: (
    prompt: string,
    attachments: { name: string; dataUrl: string }[]
  ) => void;
  onLoadQuickChip: (kind: 'app' | 'game' | 'fix') => void;
}

export function WelcomeScreen({
  activeModel,
  framework,
  onChangeFramework,
  onOpenModelSelector,
  onSubmitPrompt,
  onLoadQuickChip,
}: WelcomeScreenProps) {
  const [prompt, setPrompt] = useState('');
  const [attachments, setAttachments] = useState<{ name: string; dataUrl: string }[]>([]);
  const [showQuickMenu, setShowQuickMenu] = useState(false);
  const [listening, setListening] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAttachments((prev) => [...prev, { name: file.name, dataUrl: reader.result as string }]);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleEnhance = () => {
    if (!prompt.trim()) {
      setPrompt(
        'Build a 60fps 2D arcade game with squishy spring physics, particle bursts, combo scoring, mobile touch controls, and a sleek dark HUD.'
      );
      return;
    }
    setPrompt(
      `${prompt.trim()} — Include complete multi-file code, responsive layout, smooth animations or 60fps requestAnimationFrame physics, sound/visual feedback, and zero runtime errors.`
    );
  };

  const handleMic = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: any }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setPrompt((p) => (p ? `${p} ` : '') + 'Build a responsive interactive web app');
      return;
    }

    const rec = new SpeechRec();
    rec.lang = 'en-US';
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (event: any) => {
      const transcript = event?.results?.[0]?.[0]?.transcript;
      if (transcript) {
        setPrompt((p) => (p ? `${p} ${transcript}` : transcript));
      }
      setListening(false);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  const handleSend = () => {
    if (!prompt.trim() && attachments.length === 0) return;
    onSubmitPrompt(prompt.trim() || 'Build an app based on the attached reference image.', attachments);
    setPrompt('');
    setAttachments([]);
  };

  return (
    <div className="flex-1 flex flex-col items-center justify-center px-4 py-10 overflow-y-auto">
      <div className="w-full max-w-[740px] flex flex-col items-center">
        {/* Center NEON badge with subtle space/game orbs */}
        <div className="flex items-center gap-2.5 mb-5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#4285f4]" />
          <div className="px-3.5 py-1 rounded-full bg-gradient-to-r from-[#4285f4]/25 via-[#9b72cb]/25 to-[#d96570]/25 border border-[#4285f4]/40 text-xs font-semibold tracking-wider text-[#e3e3e3]">
            NEON
          </div>
          <span className="w-2.5 h-2.5 rounded-full bg-[#facc15]" />
          <span className="w-2 h-2 rounded-full bg-[#d96570]" />
        </div>

        {/* S-ribbon + Heading */}
        <div className="flex flex-col items-center text-center mb-7">
          <div className="mb-3">
            <SRibbonLogo size={42} />
          </div>
          <h1 className="font-display text-3xl sm:text-[38px] font-semibold tracking-tight text-white">
            Build your ideas with Gemini
          </h1>
          <p className="mt-2 text-sm text-[#9aa0a6]">
            Switch seamlessly between zero-key online models and private local Ollama / WebGPU models.
          </p>
        </div>

        {/* Main Prompt Composer */}
        <div className="w-full bg-[#1e1f20] border border-[#3c4043] rounded-3xl p-4 shadow-xl focus-within:border-[#8ab4f8]/70 transition-colors">
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-3">
              {attachments.map((att, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-2 bg-[#282a2c] border border-[#3c4043] rounded-xl px-2.5 py-1 text-xs text-[#e3e3e3]"
                >
                  <img
                    src={att.dataUrl}
                    alt={att.name}
                    className="w-6 h-6 rounded object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <span className="max-w-[120px] truncate">{att.name}</span>
                  <button
                    type="button"
                    onClick={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-[#9aa0a6] hover:text-white cursor-pointer"
                  >
                    <X size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            rows={3}
            placeholder="What do you want to build today?"
            className="w-full bg-transparent text-[15px] text-white placeholder-[#8e918f] resize-none outline-none leading-relaxed"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 mt-1 border-t border-[#3c4043]/50">
            <div className="flex items-center gap-1.5 relative">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleAttach}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Attach reference image"
                className="w-9 h-9 rounded-full bg-[#282a2c] hover:bg-[#3c4043] text-[#e3e3e3] flex items-center justify-center transition-colors cursor-pointer"
              >
                <Plus size={18} />
              </button>

              <button
                type="button"
                onClick={() => setShowQuickMenu((v) => !v)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#282a2c] hover:bg-[#3c4043] text-xs font-medium text-[#e3e3e3] transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>{framework === 'Canvas 2D Game' ? 'Default' : framework}</span>
                <ChevronDown size={14} />
              </button>

              {showQuickMenu && (
                <div className="absolute left-0 bottom-11 z-30 w-64 bg-[#1e1f20] border border-[#3c4043] rounded-2xl p-2 shadow-2xl space-y-1">
                  <div className="px-2.5 py-1 text-[11px] font-semibold text-[#8e918f]">
                    Target Framework
                  </div>
                  {(['React', 'Canvas 2D Game', 'Three.js 3D', 'Vanilla HTML/JS/CSS'] as FrameworkType[]).map(
                    (fw) => (
                      <button
                        key={fw}
                        type="button"
                        onClick={() => {
                          onChangeFramework(fw);
                          setShowQuickMenu(false);
                        }}
                        className={`w-full text-left px-2.5 py-1.5 rounded-xl text-xs cursor-pointer ${
                          framework === fw
                            ? 'bg-[#282a2c] text-[#8ab4f8] font-medium'
                            : 'text-[#e3e3e3] hover:bg-[#282a2c]'
                        }`}
                      >
                        {fw}
                      </button>
                    )
                  )}
                  <div className="border-t border-[#3c4043] my-1 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setShowQuickMenu(false);
                        onOpenModelSelector();
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs text-[#8ab4f8] hover:bg-[#282a2c] cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <Cpu size={13} />
                        <span className="truncate">{activeModel.name}</span>
                      </span>
                      <ChevronRight size={13} />
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleEnhance}
                title="Enhance prompt"
                className="w-9 h-9 rounded-full hover:bg-[#282a2c] text-[#c4c7c5] hover:text-[#8ab4f8] flex items-center justify-center transition-colors cursor-pointer"
              >
                <Sparkles size={17} />
              </button>
              <button
                type="button"
                onClick={handleMic}
                title="Voice input"
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  listening
                    ? 'bg-rose-500/20 text-rose-400'
                    : 'hover:bg-[#282a2c] text-[#c4c7c5] hover:text-white'
                }`}
              >
                {listening ? <MicOff size={17} /> : <Mic size={17} />}
              </button>
              <button
                type="button"
                onClick={handleSend}
                disabled={!prompt.trim() && attachments.length === 0}
                title="Build now"
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  prompt.trim() || attachments.length > 0
                    ? 'bg-[#a8c7fa] text-[#041e49] hover:bg-[#d3e3fd]'
                    : 'bg-[#282a2c] text-[#5f6368] cursor-not-allowed'
                }`}
              >
                <ArrowUp size={18} />
              </button>
            </div>
          </div>
        </div>

        {/* Starter Chips */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 mt-5">
          <button
            type="button"
            onClick={() => onLoadQuickChip('app')}
            className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#1e1f20] hover:bg-[#282a2c] border border-[#3c4043] text-xs font-medium text-[#e3e3e3] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Smartphone size={14} className="text-[#8ab4f8]" />
            <span>Build an Android/Web app</span>
          </button>

          <button
            type="button"
            onClick={() => onLoadQuickChip('game')}
            className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#1e1f20] hover:bg-[#282a2c] border border-[#3c4043] text-xs font-medium text-[#e3e3e3] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Gamepad2 size={14} className="text-[#4ade80]" />
            <span>Create a game</span>
          </button>

          <button
            type="button"
            onClick={() => onLoadQuickChip('fix')}
            className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#1e1f20] hover:bg-[#282a2c] border border-[#3c4043] text-xs font-medium text-[#e3e3e3] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Wrench size={14} className="text-[#facc15]" />
            <span>Fix an app error</span>
            <ChevronRight size={13} className="text-[#9aa0a6]" />
          </button>
        </div>
      </div>
    </div>
  );
}

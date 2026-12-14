import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Menu, Plus, Settings } from 'lucide-react';
import { getModelById } from './data/models';
import { GALLERY_TEMPLATES, GalleryTemplate } from './data/templates';
import {
  ActionHistoryItem,
  ChatMessage,
  FrameworkType,
  NavSection,
  ProjectRecord,
  SandboxError,
  StudioSettings,
  WebLLMProgress,
} from './types/studio';
import {
  DEFAULT_SYSTEM_INSTRUCTION,
  loadActiveProjectId,
  loadProjects,
  loadSettings,
  saveActiveProjectId,
  saveProjects,
  saveSettings,
} from './services/storage';
import {
  buildBuilderSystemPrompt,
  buildSlidingContextMessages,
  parseStructuredFileEdits,
} from './services/codeParser';
import { streamChat } from './services/aiRouter';
import { scanOllamaModels } from './services/localRuntime';
import { BlueSparkle } from './components/BrandLogo';
import { Sidebar } from './components/Sidebar';
import { WelcomeScreen } from './components/WelcomeScreen';
import { WorkspaceView } from './components/WorkspaceView';
import { ExploreViews } from './components/ExploreViews';
import {
  AdvancedSettingsModal,
  ApiKeyManagerModal,
  LocalModelManagerModal,
  PublishExportModal,
  SearchModal,
} from './components/Modals';

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function App() {
  const [projects, setProjects] = useState<ProjectRecord[]>(() => loadProjects());
  const [activeProjectId, setActiveProjectId] = useState<string | null>(() =>
    loadActiveProjectId(loadProjects())
  );
  const [settings, setSettings] = useState<StudioSettings>(() => loadSettings());

  const [navSection, setNavSection] = useState<NavSection>(() =>
    loadActiveProjectId(loadProjects()) ? 'workspace' : 'welcome'
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Modals
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [apiKeysOpen, setApiKeysOpen] = useState(false);
  const [localModelsOpen, setLocalModelsOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  // Local runtime state
  const [ollamaOnline, setOllamaOnline] = useState<boolean | null>(null);
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const [ollamaScanning, setOllamaScanning] = useState(false);
  const [webllmProgress, setWebllmProgress] = useState<WebLLMProgress | null>(null);

  // Streaming & Sandbox Error state
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [failoverNotice, setFailoverNotice] = useState<string | null>(null);
  const [sandboxError, setSandboxError] = useState<SandboxError | null>(null);
  const [notifications, setNotifications] = useState<{ id: string; text: string; time: string }[]>([
    {
      id: 'init-1',
      text: 'Preloaded demo project "Squishy Target Rush" ready to preview.',
      time: 'Just now',
    },
  ]);

  const abortRef = useRef<AbortController | null>(null);
  const autoFixCooldownRef = useRef<string>('');

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || null,
    [projects, activeProjectId]
  );

  const activeModel = useMemo(
    () => getModelById(settings.selectedModelId),
    [settings.selectedModelId]
  );

  // Persist changes
  useEffect(() => {
    saveProjects(projects);
  }, [projects]);

  useEffect(() => {
    saveActiveProjectId(activeProjectId);
  }, [activeProjectId]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  const pushNotification = useCallback((text: string) => {
    setNotifications((prev) => [
      {
        id: createId('notif'),
        text,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
      ...prev.slice(0, 14),
    ]);
  }, []);

  const handleScanOllama = useCallback(async () => {
    setOllamaScanning(true);
    const result = await scanOllamaModels(settings.ollamaBaseUrl);
    setOllamaOnline(result.online);
    setOllamaModels(result.models);
    setOllamaScanning(false);
  }, [settings.ollamaBaseUrl]);

  useEffect(() => {
    handleScanOllama();
  }, [handleScanOllama]);

  const updateSettings = useCallback((patch: Partial<StudioSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const updateProjectById = useCallback(
    (projectId: string, updater: (prev: ProjectRecord) => ProjectRecord) => {
      setProjects((prev) =>
        prev.map((p) => (p.id === projectId ? updater(p) : p))
      );
    },
    []
  );

  const runPromptForProject = useCallback(
    async (
      targetProject: ProjectRecord,
      userPrompt: string,
      attachments: { name: string; dataUrl: string }[] = [],
      isErrorFix = false
    ) => {
      if (isStreaming) return;

      const userMsg: ChatMessage = {
        id: createId('msg'),
        role: 'user',
        content: userPrompt,
        timestamp: Date.now(),
        attachments: attachments.length > 0 ? attachments : undefined,
        isErrorFix,
      };

      const updatedMessages = [...targetProject.messages, userMsg];
      updateProjectById(targetProject.id, (p) => ({
        ...p,
        messages: updatedMessages,
        updatedAt: Date.now(),
      }));

      setIsStreaming(true);
      setStreamingText('');
      setFailoverNotice(null);

      const controller = new AbortController();
      abortRef.current = controller;
      const startedAt = Date.now();
      let accumulated = '';

      const sysPrompt = buildBuilderSystemPrompt(
        targetProject.framework,
        targetProject.systemInstruction || settings.globalSystemInstruction || DEFAULT_SYSTEM_INSTRUCTION,
        targetProject.files
      );

      const conversation = buildSlidingContextMessages(updatedMessages, 14);

      await streamChat({
        modelId: settings.selectedModelId,
        messages: conversation,
        systemInstruction: sysPrompt,
        settings,
        signal: controller.signal,
        onWebLLMProgress: (prog) => setWebllmProgress(prog),
        onFailover: (nextModel, reason) => {
          setFailoverNotice(
            `Primary model failed (${reason}). Switched automatically to ${nextModel.name} (${nextModel.providerLabel}).`
          );
          pushNotification(`Auto-Failover activated: ${nextModel.name}`);
        },
        onToken: (token) => {
          accumulated += token;
          setStreamingText(accumulated);
        },
        onDone: (usedModel) => {
          const durationMs = Date.now() - startedAt;
          const parsed = parseStructuredFileEdits(accumulated, targetProject.files);
          const mergedFiles = {
            ...targetProject.files,
            ...parsed.files,
          };

          const aiMsg: ChatMessage = {
            id: createId('msg'),
            role: 'assistant',
            content: parsed.cleanMarkdown,
            timestamp: Date.now(),
            modelName: usedModel.name,
            providerLabel: usedModel.providerLabel,
            durationMs,
            editedFiles: parsed.editedFiles.length > 0 ? parsed.editedFiles : undefined,
          };

          const nextHistoryItem: ActionHistoryItem | null =
            parsed.editedFiles.length > 0
              ? {
                  id: createId('act'),
                  timestamp: Date.now(),
                  editedFiles: parsed.editedFiles,
                  built: true,
                  buildStatus: 'success',
                }
              : null;

          updateProjectById(targetProject.id, (p) => ({
            ...p,
            files: mergedFiles,
            messages: [...p.messages, aiMsg],
            actionHistory: nextHistoryItem
              ? [...p.actionHistory, nextHistoryItem]
              : p.actionHistory,
            lastModelId: usedModel.id,
            lastDurationMs: durationMs,
            updatedAt: Date.now(),
          }));

          if (parsed.editedFiles.length > 0) {
            setSandboxError(null);
            pushNotification(
              `${targetProject.name}: Updated ${parsed.editedFiles.length} file(s) with ${usedModel.name}`
            );
          }

          setIsStreaming(false);
          setStreamingText('');
          abortRef.current = null;
        },
        onError: (err) => {
          const durationMs = Date.now() - startedAt;
          const errMsg: ChatMessage = {
            id: createId('msg'),
            role: 'assistant',
            content: `**Model Request Failed:** ${err.message}\n\nTip: Check **Advanced settings** to switch between Online (Puter.js / Gemini / OpenRouter / Groq) and Local (Ollama / WebLLM) or enable **Auto-Failover**.`,
            timestamp: Date.now(),
            modelName: activeModel.name,
            providerLabel: activeModel.providerLabel,
            durationMs,
          };

          updateProjectById(targetProject.id, (p) => ({
            ...p,
            messages: [...p.messages, errMsg],
            updatedAt: Date.now(),
          }));

          setIsStreaming(false);
          setStreamingText('');
          abortRef.current = null;
        },
      });
    },
    [activeModel.name, activeModel.providerLabel, isStreaming, pushNotification, settings, updateProjectById]
  );

  const handleAutoFixError = useCallback(
    (err: SandboxError) => {
      if (!activeProject || isStreaming) return;
      const fixPrompt = [
        'Fix this runtime/compile error in the live preview sandbox and return complete corrected files:',
        `Error Message: ${err.message}`,
        err.source ? `Source: ${err.source}${err.line ? `:${err.line}` : ''}` : '',
        err.stack ? `Stack Trace:\n\`\`\`\n${err.stack.slice(0, 1200)}\n\`\`\`` : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      runPromptForProject(activeProject, fixPrompt, [], true);
    },
    [activeProject, isStreaming, runPromptForProject]
  );

  // Listen for iframe sandbox runtime errors
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const data = event.data as {
        type?: string;
        projectId?: string;
        error?: { message?: string; stack?: string; source?: string; line?: number };
      };
      if (data?.type !== 'NEON_SANDBOX_ERROR' || !data.error?.message) return;
      if (activeProject && data.projectId && data.projectId !== activeProject.id) return;

      const errObj: SandboxError = {
        id: createId('err'),
        message: data.error.message,
        stack: data.error.stack,
        source: data.error.source,
        line: data.error.line,
        timestamp: Date.now(),
      };
      setSandboxError(errObj);

      if (activeProject) {
        updateProjectById(activeProject.id, (p) => {
          const lastAct = p.actionHistory[p.actionHistory.length - 1];
          if (!lastAct) return p;
          return {
            ...p,
            actionHistory: [
              ...p.actionHistory.slice(0, -1),
              { ...lastAct, buildStatus: 'error', buildMessage: errObj.message },
            ],
          };
        });

        if (
          settings.autoFixErrors &&
          !isStreaming &&
          autoFixCooldownRef.current !== errObj.message
        ) {
          autoFixCooldownRef.current = errObj.message;
          handleAutoFixError(errObj);
        }
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [activeProject, handleAutoFixError, isStreaming, settings.autoFixErrors, updateProjectById]);

  const handleCreateFromWelcome = (
    promptText: string,
    attachments: { name: string; dataUrl: string }[]
  ) => {
    const words = promptText
      .replace(/[^a-zA-Z0-9\s]/g, '')
      .trim()
      .split(/\s+/)
      .slice(0, 4)
      .join(' ');

    const newProject: ProjectRecord = {
      id: createId('proj'),
      name: words || 'New NEON App',
      framework: settings.defaultFramework,
      files: {},
      messages: [],
      actionHistory: [],
      systemInstruction: settings.globalSystemInstruction || DEFAULT_SYSTEM_INSTRUCTION,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    setProjects((prev) => [newProject, ...prev]);
    setActiveProjectId(newProject.id);
    setNavSection('workspace');
    setSandboxError(null);

    // Defer prompt dispatch cleanly after state registration
    setTimeout(() => {
      runPromptForProject(newProject, promptText, attachments);
    }, 20);
  };

  const handleCreateFromTemplate = (tpl: GalleryTemplate) => {
    const editedFiles = Object.keys(tpl.files).map((path) => ({
      path,
      action: 'created' as const,
      addedLines: tpl.files[path].split('\n').length,
      removedLines: 0,
    }));

    const newProject: ProjectRecord = {
      id: createId('proj'),
      name: tpl.title,
      framework: tpl.framework,
      files: { ...tpl.files },
      systemInstruction: settings.globalSystemInstruction,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      lastModelId: settings.selectedModelId,
      lastDurationMs: 2000,
      actionHistory: [
        {
          id: createId('act'),
          timestamp: Date.now(),
          editedFiles,
          built: true,
          buildStatus: 'success',
        },
      ],
      messages: [
        {
          id: createId('msg'),
          role: 'assistant',
          modelName: activeModel.name,
          providerLabel: activeModel.providerLabel,
          durationMs: 2000,
          editedFiles,
          content: tpl.starterSummary,
          timestamp: Date.now(),
        },
      ],
    };

    setProjects((prev) => [newProject, ...prev]);
    setActiveProjectId(newProject.id);
    setNavSection('workspace');
    setSandboxError(null);
    pushNotification(`Created "${tpl.title}" from Gallery template.`);
  };

  const handleQuickChip = (kind: 'app' | 'game' | 'fix') => {
    if (kind === 'app') {
      const tpl = GALLERY_TEMPLATES.find((t) => t.id === 'tpl-dashboard');
      if (tpl) handleCreateFromTemplate(tpl);
    } else if (kind === 'game') {
      const tpl = GALLERY_TEMPLATES.find((t) => t.id === 'tpl-squishy');
      if (tpl) handleCreateFromTemplate(tpl);
    } else {
      if (activeProject) {
        setNavSection('workspace');
      } else if (projects[0]) {
        setActiveProjectId(projects[0].id);
        setNavSection('workspace');
      }
      setSettingsOpen(true);
    }
  };

  const handleNewApp = () => {
    setActiveProjectId(null);
    setNavSection('welcome');
    setSandboxError(null);
  };

  const handleOpenProject = (id: string) => {
    setActiveProjectId(id);
    setNavSection('workspace');
    setSandboxError(null);
  };

  const handleDeleteProject = (id: string) => {
    setProjects((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (activeProjectId === id) {
        setActiveProjectId(next[0]?.id ?? null);
        if (next.length === 0) setNavSection('welcome');
      }
      return next;
    });
  };

  const handleDuplicateProject = () => {
    if (!activeProject) return;
    const copy: ProjectRecord = {
      ...activeProject,
      id: createId('proj'),
      name: `${activeProject.name} (Copy)`,
      files: { ...activeProject.files },
      messages: [...activeProject.messages],
      actionHistory: [...activeProject.actionHistory],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setProjects((prev) => [copy, ...prev]);
    setActiveProjectId(copy.id);
    pushNotification(`Duplicated "${activeProject.name}".`);
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-[#131314] text-[#e3e3e3]">
      {/* Left Navigation Sidebar */}
      <Sidebar
        activeSection={navSection}
        onSelectSection={(sec) => {
          setNavSection(sec);
          if (sec === 'welcome') setActiveProjectId(null);
        }}
        onNewApp={handleNewApp}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenApiKeys={() => setApiKeysOpen(true)}
        onOpenLocalModels={() => setLocalModelsOpen(true)}
        onOpenSearch={() => setSearchOpen(true)}
        notifications={notifications}
        projectCount={projects.length}
      />

      {/* Right Main Column */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Top Bar */}
        <header className="flex items-center justify-between gap-4 px-4 py-2.5 bg-[#131314] border-b border-[#3c4043]/60 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth < 768) setMobileMenuOpen(true);
                else setSidebarCollapsed((c) => !c);
              }}
              aria-label="Toggle navigation menu"
              className="p-2 rounded-full hover:bg-[#1e1f20] text-[#c4c7c5] hover:text-white cursor-pointer shrink-0"
            >
              <Menu size={19} />
            </button>

            {navSection === 'workspace' && activeProject ? (
              <div className="flex items-center gap-2 min-w-0">
                <BlueSparkle size={16} />
                <span className="text-sm font-medium text-white truncate">
                  {activeProject.name}
                </span>
                <button
                  type="button"
                  onClick={handleNewApp}
                  title="New app"
                  className="p-1 rounded-full hover:bg-[#282a2c] text-[#9aa0a6] hover:text-white cursor-pointer shrink-0"
                >
                  <Plus size={15} />
                </button>
              </div>
            ) : (
              <span className="font-display text-sm font-semibold text-white whitespace-nowrap shrink-0">
                NEON Studio
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#1e1f20] hover:bg-[#282a2c] border border-[#3c4043] text-xs text-[#e3e3e3] cursor-pointer whitespace-nowrap"
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  activeModel.category === 'online'
                    ? 'bg-emerald-400'
                    : ollamaOnline || activeModel.provider === 'webllm'
                    ? 'bg-sky-400'
                    : 'bg-amber-400'
                }`}
              />
              <span>{activeModel.name}</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              title="Advanced settings"
              className="p-2 rounded-full hover:bg-[#1e1f20] text-[#c4c7c5] hover:text-white cursor-pointer"
            >
              <Settings size={18} />
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        {navSection === 'workspace' ? (
          activeProject ? (
            <WorkspaceView
              project={activeProject}
              activeModel={activeModel}
              isStreaming={isStreaming}
              streamingText={streamingText}
              failoverNotice={failoverNotice}
              webllmProgress={webllmProgress}
              sandboxError={sandboxError}
              autoFixEnabled={settings.autoFixErrors}
              onToggleAutoFix={() => updateSettings({ autoFixErrors: !settings.autoFixErrors })}
              onDismissError={() => setSandboxError(null)}
              onAutoFixError={handleAutoFixError}
              onSendMessage={(promptText, attachments) =>
                runPromptForProject(activeProject, promptText, attachments)
              }
              onStopStreaming={() => abortRef.current?.abort()}
              onRenameProject={(name) =>
                updateProjectById(activeProject.id, (p) => ({ ...p, name, updatedAt: Date.now() }))
              }
              onCreateNewProject={handleNewApp}
              onBackToWelcome={handleNewApp}
              onOpenModelSelector={() => setSettingsOpen(true)}
              onOpenExport={() => setExportOpen(true)}
              onDuplicateProject={handleDuplicateProject}
              onDeleteProject={() => handleDeleteProject(activeProject.id)}
              onUpdateFile={(path, content) =>
                updateProjectById(activeProject.id, (p) => ({
                  ...p,
                  files: { ...p.files, [path]: content },
                  updatedAt: Date.now(),
                }))
              }
            />
          ) : (
            <WelcomeScreen
              activeModel={activeModel}
              framework={settings.defaultFramework}
              onChangeFramework={(fw) => updateSettings({ defaultFramework: fw })}
              onOpenModelSelector={() => setSettingsOpen(true)}
              onSubmitPrompt={handleCreateFromWelcome}
              onLoadQuickChip={handleQuickChip}
            />
          )
        ) : navSection === 'welcome' ? (
          <WelcomeScreen
            activeModel={activeModel}
            framework={settings.defaultFramework}
            onChangeFramework={(fw) => updateSettings({ defaultFramework: fw })}
            onOpenModelSelector={() => setSettingsOpen(true)}
            onSubmitPrompt={handleCreateFromWelcome}
            onLoadQuickChip={handleQuickChip}
          />
        ) : (
          <ExploreViews
            section={navSection}
            projects={projects}
            settings={settings}
            activeModel={activeModel}
            ollamaOnline={ollamaOnline}
            ollamaModels={ollamaModels}
            onOpenProject={handleOpenProject}
            onDeleteProject={handleDeleteProject}
            onCreateFromTemplate={handleCreateFromTemplate}
            onNewBlankApp={handleNewApp}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenLocalModels={() => setLocalModelsOpen(true)}
            onOpenApiKeys={() => setApiKeysOpen(true)}
          />
        )}
      </div>

      {/* Modals */}
      <AdvancedSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={updateSettings}
        activeProject={activeProject}
        onUpdateProjectFramework={(fw: FrameworkType) => {
          if (activeProject) {
            updateProjectById(activeProject.id, (p) => ({ ...p, framework: fw }));
          }
        }}
        onUpdateProjectInstruction={(text) => {
          if (activeProject) {
            updateProjectById(activeProject.id, (p) => ({ ...p, systemInstruction: text }));
          }
        }}
        ollamaOnline={ollamaOnline}
        ollamaModels={ollamaModels}
        onScanOllama={handleScanOllama}
        onOpenApiKeys={() => {
          setSettingsOpen(false);
          setApiKeysOpen(true);
        }}
        onOpenLocalModels={() => {
          setSettingsOpen(false);
          setLocalModelsOpen(true);
        }}
      />

      <ApiKeyManagerModal
        open={apiKeysOpen}
        onClose={() => setApiKeysOpen(false)}
        settings={settings}
        onUpdateSettings={updateSettings}
      />

      <LocalModelManagerModal
        open={localModelsOpen}
        onClose={() => setLocalModelsOpen(false)}
        settings={settings}
        onUpdateSettings={updateSettings}
        ollamaOnline={ollamaOnline}
        ollamaModels={ollamaModels}
        ollamaScanning={ollamaScanning}
        onScanOllama={handleScanOllama}
        webllmProgress={webllmProgress}
        onSetWebllmProgress={setWebllmProgress}
      />

      <PublishExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        project={activeProject}
      />

      <SearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        projects={projects}
        onSelectProject={handleOpenProject}
        onSelectTemplate={handleCreateFromTemplate}
      />
    </div>
  );
}

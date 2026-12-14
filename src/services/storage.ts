import { ProjectRecord, StudioSettings } from '../types/studio';
import { createPreloadedDemoProject } from '../data/demoProject';

const PROJECTS_KEY = 'neon_studio_projects_v1';
const ACTIVE_PROJECT_KEY = 'neon_studio_active_project_v1';
const SETTINGS_KEY = 'neon_studio_settings_v1';

export const DEFAULT_SYSTEM_INSTRUCTION =
  'You are NEON Studio Builder, an expert full-stack web & 2D/3D game engineer. Always output COMPLETE, runnable files using strict ```file:path/to/file.ext code fences with zero placeholders or truncation. For games, use 60fps requestAnimationFrame, delta-time physics, responsive controls, and polished visuals. For React apps, use clean TypeScript, Tailwind CSS, and responsive mobile-first layouts.';

export const DEFAULT_SETTINGS: StudioSettings = {
  selectedModelId: 'puter:claude-sonnet-4',
  autoFailover: true,
  autoFixErrors: false,
  ollamaBaseUrl: 'http://localhost:11434',
  apiKeys: {
    openrouter: '',
    groq: '',
    cerebras: '',
    gemini: '',
  },
  defaultFramework: 'Canvas 2D Game',
  globalSystemInstruction: DEFAULT_SYSTEM_INSTRUCTION,
};

export function loadSettings(): StudioSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<StudioSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      apiKeys: {
        ...DEFAULT_SETTINGS.apiKeys,
        ...(parsed.apiKeys || {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: StudioSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore quota errors
  }
}

export function loadProjects(): ProjectRecord[] {
  try {
    const raw = localStorage.getItem(PROJECTS_KEY);
    if (!raw) {
      const demo = createPreloadedDemoProject();
      saveProjects([demo]);
      return [demo];
    }
    const parsed = JSON.parse(raw) as ProjectRecord[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      const demo = createPreloadedDemoProject();
      saveProjects([demo]);
      return [demo];
    }
    return parsed;
  } catch {
    const demo = createPreloadedDemoProject();
    return [demo];
  }
}

export function saveProjects(projects: ProjectRecord[]): void {
  try {
    localStorage.setItem(PROJECTS_KEY, JSON.stringify(projects));
  } catch {
    // ignore storage quota errors
  }
}

export function loadActiveProjectId(projects: ProjectRecord[]): string | null {
  try {
    const saved = localStorage.getItem(ACTIVE_PROJECT_KEY);
    if (saved === '__welcome__') return null;
    if (saved && projects.some((p) => p.id === saved)) return saved;
    return projects[0]?.id ?? null;
  } catch {
    return projects[0]?.id ?? null;
  }
}

export function saveActiveProjectId(id: string | null): void {
  try {
    localStorage.setItem(ACTIVE_PROJECT_KEY, id ?? '__welcome__');
  } catch {
    // ignore
  }
}

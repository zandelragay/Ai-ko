import JSZip from 'jszip';
import { ProjectRecord } from '../types/studio';
import { buildSandboxHtml } from './sandboxBuilder';

function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'neon-studio-app'
  );
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function generateSingleHtmlBundle(project: ProjectRecord): string {
  return buildSandboxHtml(project.files, project.framework, project.id, {
    standaloneExport: true,
  });
}

export function downloadSingleHtml(project: ProjectRecord): void {
  const html = generateSingleHtmlBundle(project);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  triggerDownload(blob, `${slugify(project.name)}.html`);
}

export async function downloadProjectZip(project: ProjectRecord): Promise<void> {
  const zip = new JSZip();
  const slug = slugify(project.name);

  for (const [path, content] of Object.entries(project.files)) {
    zip.file(path.replace(/^\/+/, ''), content);
  }

  if (!project.files['package.json']) {
    zip.file(
      'package.json',
      JSON.stringify(
        {
          name: slug,
          private: true,
          version: '1.0.0',
          type: 'module',
          scripts: {
            dev: 'vite',
            build: 'vite build',
            preview: 'vite preview',
          },
          dependencies: {
            react: '^18.3.1',
            'react-dom': '^18.3.1',
          },
          devDependencies: {
            '@vitejs/plugin-react': '^4.3.4',
            typescript: '^5.6.2',
            vite: '^5.4.10',
          },
        },
        null,
        2
      )
    );
  }

  zip.file(
    'README.md',
    `# ${project.name}\n\nBuilt with **NEON Studio** (${project.framework}).\n\n## Run Locally\n\n\`\`\`bash\nnpm install\nnpm run dev\n\`\`\`\n`
  );

  // Also include standalone dist/index.html for drag-and-drop static hosting
  zip.file('standalone/index.html', generateSingleHtmlBundle(project));

  const blob = await zip.generateAsync({ type: 'blob' });
  triggerDownload(blob, `${slug}-project.zip`);
}

export function buildShareableDataUrl(project: ProjectRecord): string {
  const html = generateSingleHtmlBundle(project);
  const encoded = btoa(unescape(encodeURIComponent(html)));
  return `data:text/html;charset=utf-8;base64,${encoded}`;
}

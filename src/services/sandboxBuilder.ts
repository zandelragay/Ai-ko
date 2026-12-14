import { FrameworkType } from '../types/studio';

function escapeClosingScript(raw: string): string {
  return raw.replace(/<\/script/gi, '<\\/script');
}

function buildErrorBridgeScript(projectId: string): string {
  return `<script>
(function() {
  var projectId = ${JSON.stringify(projectId)};
  function postErr(payload) {
    try {
      window.parent.postMessage({
        type: 'NEON_SANDBOX_ERROR',
        projectId: projectId,
        error: payload
      }, '*');
    } catch (_) {}
  }

  window.addEventListener('error', function(event) {
    postErr({
      message: event.message || 'Uncaught runtime error',
      stack: event.error && event.error.stack ? String(event.error.stack) : '',
      source: event.filename || '',
      line: event.lineno || 0
    });
  });

  window.addEventListener('unhandledrejection', function(event) {
    var reason = event.reason;
    postErr({
      message: reason && reason.message ? String(reason.message) : String(reason || 'Unhandled Promise rejection'),
      stack: reason && reason.stack ? String(reason.stack) : ''
    });
  });

  var origError = console.error;
  console.error = function() {
    try {
      var msg = Array.prototype.slice.call(arguments).map(function(a) {
        return typeof a === 'object' && a !== null ? (a.message || JSON.stringify(a)) : String(a);
      }).join(' ');
      if (msg && msg.indexOf('Download the React DevTools') === -1) {
        postErr({ message: msg, stack: '' });
      }
    } catch (_) {}
    return origError.apply(console, arguments);
  };
})();
</script>`;
}

export function buildSandboxHtml(
  files: Record<string, string>,
  framework: FrameworkType,
  projectId: string,
  options?: { standaloneExport?: boolean }
): string {
  const errorBridge = options?.standaloneExport ? '' : buildErrorBridgeScript(projectId);

  const normalizedFiles: Record<string, string> = {};
  for (const [k, v] of Object.entries(files)) {
    normalizedFiles[k.replace(/^\/+/, '').replace(/^\.\//, '')] = v;
  }

  const hasReactEntry = Boolean(
    normalizedFiles['src/App.tsx'] ||
      normalizedFiles['src/App.jsx'] ||
      normalizedFiles['src/main.tsx'] ||
      normalizedFiles['src/main.jsx'] ||
      Object.keys(normalizedFiles).some((k) => /\.(tsx|jsx|ts)$/.test(k))
  );

  const cssBlocks = Object.entries(normalizedFiles)
    .filter(([k]) => k.endsWith('.css'))
    .map(([, v]) => `<style>\n${v}\n</style>`)
    .join('\n');

  // Vanilla HTML/JS/CSS direct path
  if (!hasReactEntry && framework === 'Vanilla HTML/JS/CSS') {
    let html = normalizedFiles['index.html'] || '<!doctype html><html><head></head><body><div id="app"></div></body></html>';
    const jsBlocks = Object.entries(normalizedFiles)
      .filter(([k]) => k.endsWith('.js'))
      .map(([, v]) => `<script>\n${escapeClosingScript(v)}\n</script>`)
      .join('\n');

    if (html.includes('</head>')) {
      html = html.replace('</head>', `${errorBridge}\n${cssBlocks}\n</head>`);
    } else {
      html = `${errorBridge}\n${cssBlocks}\n${html}`;
    }

    if (html.includes('</body>')) {
      html = html.replace('</body>', `${jsBlocks}\n</body>`);
    } else {
      html = `${html}\n${jsBlocks}`;
    }
    return html;
  }

  const needsThree =
    framework === 'Three.js 3D' ||
    Object.values(normalizedFiles).some((content) => content.includes('THREE'));

  const titleMatch = (normalizedFiles['index.html'] || '').match(/<title>([^<]+)<\/title>/i);
  const title = titleMatch?.[1] || 'NEON Studio Preview';

  const vfsJson = escapeClosingScript(JSON.stringify(normalizedFiles));

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${title}</title>
    ${errorBridge}
    <script src="https://cdn.tailwindcss.com"></script>
    <script crossorigin src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
    <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
    <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
    ${needsThree ? '<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>' : ''}
    ${cssBlocks}
    <style>
      html, body, #root { min-height: 100%; margin: 0; }
    </style>
  </head>
  <body class="bg-[#0e1017] text-white">
    <div id="root"></div>
    <script id="__neon_vfs__" type="application/json">${vfsJson}</script>
    <script>
      (function() {
        function reportBootError(err) {
          var message = err && err.message ? err.message : String(err);
          var stack = err && err.stack ? String(err.stack) : '';
          try {
            window.parent.postMessage({
              type: 'NEON_SANDBOX_ERROR',
              projectId: ${JSON.stringify(projectId)},
              error: { message: message, stack: stack }
            }, '*');
          } catch (_) {}
          var rootEl = document.getElementById('root');
          if (rootEl) {
            rootEl.innerHTML = '<div style="padding:20px;font-family:monospace;background:#1a0f12;color:#fca5a5;min-height:100vh;box-sizing:border-box;">' +
              '<div style="font-weight:bold;margin-bottom:8px;color:#f87171;">Sandbox Compile / Runtime Error</div>' +
              '<pre style="white-space:pre-wrap;font-size:12px;line-height:1.5;">' +
              message.replace(/</g, '&lt;') + (stack ? '\\n\\n' + stack.replace(/</g, '&lt;') : '') +
              '</pre></div>';
          }
        }

        try {
          var vfsRaw = document.getElementById('__neon_vfs__').textContent;
          var files = JSON.parse(vfsRaw);
          var moduleCache = {};

          function dirname(p) {
            var idx = p.lastIndexOf('/');
            return idx === -1 ? '' : p.slice(0, idx);
          }

          function joinPath(base, rel) {
            var parts = (base ? base.split('/') : []).concat(rel.split('/'));
            var stack = [];
            for (var i = 0; i < parts.length; i++) {
              var part = parts[i];
              if (!part || part === '.') continue;
              if (part === '..') stack.pop();
              else stack.push(part);
            }
            return stack.join('/');
          }

          function resolveModule(fromFile, req) {
            if (!req.startsWith('.') && !req.startsWith('/') && !req.startsWith('@/')) {
              return { external: req };
            }
            var candidateBase = req.startsWith('@/')
              ? req.slice(2)
              : req.startsWith('/')
              ? req.slice(1)
              : joinPath(dirname(fromFile), req);

            var candidates = [
              candidateBase,
              candidateBase + '.tsx',
              candidateBase + '.ts',
              candidateBase + '.jsx',
              candidateBase + '.js',
              candidateBase + '.css',
              candidateBase + '/index.tsx',
              candidateBase + '/index.ts',
              candidateBase + '/index.jsx',
              candidateBase + '/index.js'
            ];
            for (var i = 0; i < candidates.length; i++) {
              if (Object.prototype.hasOwnProperty.call(files, candidates[i])) {
                return { path: candidates[i] };
              }
            }
            throw new Error('Cannot resolve module "' + req + '" from "' + fromFile + '"');
          }

          var lucideShim = new Proxy({}, {
            get: function(_target, prop) {
              if (prop === '__esModule') return true;
              return function IconFallback(props) {
                var size = (props && props.size) || 16;
                var cls = (props && props.className) || '';
                return React.createElement(
                  'svg',
                  {
                    width: size,
                    height: size,
                    viewBox: '0 0 24 24',
                    fill: 'none',
                    stroke: 'currentColor',
                    strokeWidth: 2,
                    strokeLinecap: 'round',
                    strokeLinejoin: 'round',
                    className: cls
                  },
                  React.createElement('circle', { cx: 12, cy: 12, r: 8 })
                );
              };
            }
          });

          function loadModule(filePath) {
            if (moduleCache[filePath]) return moduleCache[filePath].exports;
            if (filePath.endsWith('.css')) {
              moduleCache[filePath] = { exports: {} };
              return moduleCache[filePath].exports;
            }

            var source = files[filePath];
            if (typeof source !== 'string') {
              throw new Error('Missing file: ' + filePath);
            }

            var transformed = Babel.transform(source, {
              filename: filePath,
              presets: ['react', 'typescript', ['env', { modules: 'commonjs' }]]
            }).code;

            var mod = { exports: {} };
            moduleCache[filePath] = mod;

            function localRequire(req) {
              var resolved = resolveModule(filePath, req);
              if (resolved.external) {
                if (resolved.external === 'react') return window.React;
                if (resolved.external === 'react-dom' || resolved.external === 'react-dom/client') {
                  return {
                    ...window.ReactDOM,
                    createRoot: window.ReactDOM.createRoot
                  };
                }
                if (resolved.external === 'lucide-react') return lucideShim;
                if (resolved.external === 'three') return window.THREE || {};
                throw new Error('Unsupported external package in browser preview: ' + resolved.external);
              }
              return loadModule(resolved.path);
            }

            var fn = new Function('require', 'module', 'exports', 'React', 'ReactDOM', transformed);
            fn(localRequire, mod, mod.exports, window.React, window.ReactDOM);
            return mod.exports;
          }

          var entryPath = ['src/App.tsx', 'src/App.jsx', 'src/main.tsx', 'src/main.jsx']
            .find(function(p) { return Object.prototype.hasOwnProperty.call(files, p); });

          if (!entryPath) {
            entryPath = Object.keys(files).find(function(k) { return /\.(tsx|jsx|ts|js)$/.test(k); });
          }

          if (!entryPath) {
            throw new Error('No entry file (src/App.tsx or index.html) found in project.');
          }

          var exported = loadModule(entryPath);
          var AppComponent = exported && (exported.default || exported.App);
          var rootNode = document.getElementById('root');
          if (AppComponent && rootNode && !rootNode.hasChildNodes()) {
            var root = window.ReactDOM.createRoot(rootNode);
            root.render(window.React.createElement(AppComponent));
          }
        } catch (err) {
          reportBootError(err);
        }
      })();
    </script>
  </body>
</html>`;
}

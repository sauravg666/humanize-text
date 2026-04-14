// Build script for the Humanize Text Figma plugin.
// Produces dist/main.js (sandbox) and dist/ui.html (with inlined ui.js + styles).

const esbuild = require('esbuild');
const fs = require('fs');
const path = require('path');

const watch = process.argv.includes('--watch');
const distDir = path.join(__dirname, 'dist');
fs.mkdirSync(distDir, { recursive: true });

const sandboxOpts = {
  entryPoints: [path.join(__dirname, 'src/main.ts')],
  bundle: true,
  outfile: path.join(distDir, 'main.js'),
  target: 'es2017',
  format: 'iife',
  logLevel: 'info',
};

const uiOpts = {
  entryPoints: [path.join(__dirname, 'src/ui.ts')],
  bundle: true,
  outfile: path.join(distDir, 'ui.js'),
  target: 'es2017',
  format: 'iife',
  logLevel: 'info',
};

function inlineHtml() {
  const html = fs.readFileSync(path.join(__dirname, 'src/ui.html'), 'utf8');
  const css = fs.readFileSync(path.join(__dirname, 'src/styles.css'), 'utf8');
  const js = fs.readFileSync(path.join(distDir, 'ui.js'), 'utf8');
  const out = html
    .replace('/*INLINE_CSS*/', css)
    .replace('/*INLINE_JS*/', js);
  fs.writeFileSync(path.join(distDir, 'ui.html'), out);
  console.log('[humanize-text] wrote dist/ui.html');
}

async function run() {
  if (watch) {
    const sandboxCtx = await esbuild.context(sandboxOpts);
    const uiCtx = await esbuild.context({
      ...uiOpts,
      plugins: [{
        name: 'inline-html',
        setup(build) { build.onEnd(() => inlineHtml()); },
      }],
    });
    await sandboxCtx.watch();
    await uiCtx.watch();
    console.log('[humanize-text] watching...');
  } else {
    await esbuild.build(sandboxOpts);
    await esbuild.build(uiOpts);
    inlineHtml();
  }
}

run().catch((e) => { console.error(e); process.exit(1); });

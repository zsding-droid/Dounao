import type { GameDefinition } from '../schema';
import { TEMPLATE_MANIFEST } from '../manifest';
import { toPublicDefinition } from './redact';
import { RUNTIME_SCRIPT } from './runtimeScript';

function safeJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export function buildSrcDoc(game: GameDefinition, sessionId: string, hash: string): string {
  const renderMap = Object.fromEntries(TEMPLATE_MANIFEST.map((item) => [item.id, item.renderer]));
  const displayFields = Object.fromEntries(TEMPLATE_MANIFEST.map((item) => [item.id, item.displayField]));
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; font-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none';" />
<style>
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; }
  body {
    background: #0f172a; color: #e2e8f0;
    font-family: ui-sans-serif, system-ui, sans-serif;
    display: flex; align-items: center; justify-content: center;
    padding: 20px;
  }
  #app { width: 100%; max-width: 420px; text-align: center; }
  .meta { color: #818cf8; font-size: 11px; text-transform: uppercase; letter-spacing: .18em; margin: 0 0 8px; }
  .title { font-size: 24px; line-height: 1.2; margin: 0 0 12px; }
  .prompt { color: #94a3b8; font-size: 14px; margin: 0 0 18px; }
  .options, .choices { display: grid; gap: 10px; grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .button {
    background: #1e293b; color: #e2e8f0; border: 1px solid #334155;
    border-radius: 14px; padding: 14px 12px; font-size: 15px; font-weight: 600;
    cursor: pointer; min-height: 52px;
  }
  .button:disabled { opacity: .35; cursor: default; }
  .button.primary { background: #6366f1; border-color: #6366f1; width: 100%; margin-top: 16px; }
  .sequence {
    font-size: 72px; font-weight: 900; height: 110px;
    display: flex; align-items: center; justify-content: center;
  }
  .sudoku { display: grid; gap: 4px; margin: 0 auto; max-width: 320px; }
  .sudoku input {
    width: 100%; aspect-ratio: 1; text-align: center; font-size: 20px;
    border-radius: 8px; border: 1px solid #334155; background: #1e293b; color: #e2e8f0;
  }
  .sudoku input.given { color: #818cf8; font-weight: 800; background: #172033; }
  .stimulus { width: 140px; height: 140px; border-radius: 999px; margin: 0 auto 24px; }
  .touch-zone {
    height: 180px; border: 1px dashed #475569; border-radius: 16px;
    display: flex; align-items: center; justify-content: center;
    color: #64748b; font-size: 13px; touch-action: none;
  }
  .touch-zone::after { content: 'Touche ou glisse'; }
</style>
</head>
<body>
<div id="app"></div>
<script id="game-def" type="application/json">${safeJson(toPublicDefinition(game))}</script>
<script id="session-id" type="text/plain">${sessionId}</script>
<script id="session-hash" type="text/plain">${hash}</script>
<script id="render-map" type="application/json">${safeJson(renderMap)}</script>
<script id="display-fields" type="application/json">${safeJson(displayFields)}</script>
<script>${RUNTIME_SCRIPT}</script>
</body>
</html>`;
}

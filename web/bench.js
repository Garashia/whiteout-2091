// How fast is it on this machine? Takes the visitor round a few places, times every frame
// while looking all the way round, and writes the result out to be copied by hand.
// Nothing is sent anywhere.
import {progress} from './models.js';

/** Places that differ in what is heavy about them: indoors, open air, neon, crowds. */
const ROUTE = [['station_platform', '3Fホーム'], ['station_gates', '中央改札'], ['marukita', '百貨店の前'], ['odori', '大通公園'], ['susukino', 'すすきの'], ['marukita_2f', '百貨店の中']];

export function createBench(host) {
  let running = false;
  const frame = () => new Promise(r => requestAnimationFrame(r));
  const make = (tag, props = {}, style = '') => { const e = Object.assign(document.createElement(tag), props); e.style.cssText = style; return e; };
  const BUTTON = 'pointer-events:auto;touch-action:manipulation;border:1px solid #7ef6ff;border-radius:8px;background:#12395a;color:#fff;padding:10px 16px;font-size:14px';

  /** Frame intervals in milliseconds over `seconds`; `each` is told how far along it is. */
  async function sample(seconds, each) {
    const times = [], start = await frame();
    for (let last = start; last - start < seconds * 1000;) {
      const now = await frame(); times.push(now - last); last = now;
      each?.(Math.min(1, (now - start) / (seconds * 1000)));
    }
    return times;
  }
  const rest = seconds => sample(seconds);
  const figures = times => {
    const s = [...times].sort((a, b) => a - b), sum = s.reduce((a, b) => a + b, 0);
    return {fps: s.length * 1000 / sum, slow: s[Math.min(s.length - 1, Math.floor(s.length * .99))], hitches: s.filter(t => t > 50).length, frames: s.length, sum};
  };

  async function run(seconds = 6) {
    if (running) return;
    running = true;
    const banner = make('div', {}, 'position:fixed;left:50%;top:42%;transform:translate(-50%,-50%);z-index:60;display:flex;flex-direction:column;align-items:center;gap:8px;background:#061020e8;color:#e8fbff;border:1px solid #2a7f95;border-radius:12px;padding:12px 18px;font-size:13px;text-align:center;pointer-events:none;max-width:82vw');
    const line = make('div'); let stopped = false;
    banner.append(line, make('button', {textContent: 'やめる', onclick: () => { stopped = true; }}, BUTTON));
    document.body.append(banner);
    const restore = host.prepare(), rows = [];
    // A phone would dim itself half way through, and a hidden page draws nothing to time.
    let hidden = false, awake = null;
    const watch = () => { if (document.hidden) hidden = stopped = true; };
    document.addEventListener('visibilitychange', watch);
    try {
      awake = await navigator.wakeLock?.request('screen').catch(() => null);
      for (let k = 0; k < ROUTE.length; k++) {
        const [id, name] = ROUTE[k], spot = host.spots.get(id);
        if (!spot) continue;
        line.textContent = `速さを測っています ${k + 1}/${ROUTE.length}　${name}（画面はさわらずに）`;
        host.teleport(spot);
        // Arrive, let everything near be fetched and drawn, and only then start the clock.
        for (let waited = performance.now(); performance.now() - waited < 20000 && !stopped;) {
          await frame();
          const p = progress();
          if (!host.veil.covering && p.done >= p.total) break;
        }
        await rest(2.5);
        if (stopped) break;
        const times = await sample(seconds, t => host.look(spot.yaw + t * Math.PI * 2));
        const info = host.renderer.info;
        info.autoReset = false; info.reset(); await frame();
        const calls = info.render.calls, triangles = info.render.triangles;
        info.autoReset = true;
        if (stopped) break;
        rows.push({name, ...figures(times), calls, triangles, mode: host.mode()});
      }
    } finally {
      document.removeEventListener('visibilitychange', watch); awake?.release().catch(() => {});
      banner.remove(); restore(); running = false;
    }
    if (hidden) {
      banner.textContent = '画面が消えたか別の画面になったので、測定を中止しました。もう一度どうぞ。';
      document.body.append(banner); setTimeout(() => banner.remove(), 6000);
    }
    if (!stopped && rows.length) show(report(rows));
  }

  function report(rows) {
    const gl = host.renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
    const canvas = host.renderer.domElement, first = host.veil.first;
    const bytes = performance.getEntriesByType('resource').reduce((n, e) => n + (e.transferSize || 0), 0);
    const total = rows.reduce((n, r) => n + r.frames, 0) * 1000 / rows.reduce((n, r) => n + r.sum, 0);
    return [
      `WHITEOUT 2091 速さの記録　${new Date().toLocaleString('ja-JP')}`,
      `端末: ${navigator.userAgent.slice(0, 160)}`,
      `GPU: ${gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)}`,
      `画面: ${innerWidth}×${innerHeight} @${devicePixelRatio.toFixed(2)}　描画: ${canvas.width}×${canvas.height}　コア: ${navigator.hardwareConcurrency ?? '?'}　メモリ: ${navigator.deviceMemory ?? '?'}GB`,
      `起動: 街が出るまで ${first ? (first / 1000).toFixed(1) + '秒' : '不明'}　今回の通信: ${(bytes / 1e6).toFixed(1)}MB`,
      '',
      '場所: 平均fps / 遅いコマ(下位1%) / 50ms超え / 描画命令 / 三角形(万) / 画質',
      ...rows.map(r => `${r.name}: ${r.fps.toFixed(1)}fps / ${r.slow.toFixed(0)}ms / ${r.hitches}回 / ${r.calls} / ${(r.triangles / 1e4).toFixed(0)} / ${r.mode}`),
      '',
      `全体の平均: ${total.toFixed(1)}fps`
    ].join('\n');
  }

  function show(text) {
    const panel = make('div', {}, 'position:fixed;inset:max(12px,4vh) max(10px,calc(50vw - 300px));z-index:60;display:flex;flex-direction:column;gap:10px;background:#061020f5;color:#e8fbff;border:1px solid #2a7f95;border-radius:12px;padding:14px;pointer-events:auto');
    const area = make('textarea', {readOnly: true, value: text}, 'flex:1;min-height:0;width:100%;resize:none;background:#020812;color:#e8fbff;border:1px solid #23506a;border-radius:8px;padding:10px;font:12px/1.7 ui-monospace,monospace;user-select:text;-webkit-user-select:text;touch-action:pan-y');
    const copy = make('button', {textContent: '結果をコピー'}, BUTTON);
    copy.onclick = async () => {
      try { await navigator.clipboard.writeText(text); copy.textContent = 'コピーしました'; }
      catch { area.focus(); area.select(); copy.textContent = document.execCommand('copy') ? 'コピーしました' : '文字を長押ししてコピーしてください'; }
    };
    const bar = make('div', {}, 'display:flex;gap:8px;justify-content:flex-end');
    bar.append(copy, make('button', {textContent: '閉じる', onclick: () => panel.remove()}, BUTTON));
    panel.append(make('strong', {textContent: '測定の結果（コピーして送ってください）'}), area, bar);
    document.body.append(panel);
  }

  return {run, get running() { return running; }};
}

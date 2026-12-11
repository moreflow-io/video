// Scoped Shadow DOM stylesheet for <moreflow-video>; host-page CSS cannot reach inside the shadow root.
import { CAPTION_STYLE_CSS } from './caption-style';

const BASE_CSS = `
:host{display:block;position:relative;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#fff;line-height:1.4;-webkit-tap-highlight-color:transparent}
:host([hidden]){display:none}
*,*::before,*::after{box-sizing:border-box}
.mf-root{outline:none}
.mf-figure{position:relative;margin:0;width:100%;background:#09090b;overflow:hidden;border-radius:var(--mf-video-radius,8px)}
.mf-figure[data-mf-cursor-hidden="true"]{cursor:none}
.mf-poster-img{width:100%;height:100%;object-fit:cover;display:block}
.mf-video{width:100%;height:100%;display:block;background:#000}
.mf-poster-play{position:absolute;inset:0;margin:auto;width:64px;height:64px;border-radius:9999px;border:none;color:#fff;cursor:pointer;display:flex;align-items:center;justify-content:center;background:var(--mf-video-accent,#2563eb)}
.mf-poster-play[data-style="rounded"]{border-radius:12px}
.mf-poster-play[data-style="minimal"]{width:56px;height:40px;border-radius:4px;background:rgba(9,9,11,.72)}
button{font:inherit}
button:focus-visible,[role="slider"]:focus-visible,a:focus-visible{outline:2px solid #fff;outline-offset:2px}
.mf-btn{background:transparent;color:#fff;border:none;border-radius:9999px;padding:0;min-width:44px;min-height:44px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;filter:drop-shadow(0 1px 2px rgba(0,0,0,.5))}
.mf-btn:hover{background:rgba(255,255,255,.12)}
`;

const CONTROLS_CSS = `
.mf-controls{position:absolute;left:0;right:0;bottom:0;padding:40px 12px 4px;background:linear-gradient(transparent,rgba(0,0,0,.35) 40%,rgba(0,0,0,.75));display:flex;flex-direction:column;gap:2px;z-index:3;opacity:1;transition:opacity .25s ease}
.mf-controls[data-mf-video-controls-visible="false"]{opacity:0;pointer-events:none}
.mf-bar{display:flex;align-items:center;justify-content:space-between;gap:4px;font-size:13px}
.mf-group{display:flex;align-items:center;gap:2px;min-width:0}
.mf-volume{display:flex;align-items:center}
.mf-volume-slider{width:0;opacity:0;height:44px;margin:0;transition:width .2s ease,opacity .2s ease,margin .2s ease;accent-color:#fff;cursor:pointer}
.mf-volume:hover .mf-volume-slider,.mf-volume:focus-within .mf-volume-slider{width:72px;opacity:1;margin:0 8px 0 2px}
.mf-time{font-variant-numeric:tabular-nums;padding:0 6px;white-space:nowrap;text-shadow:0 1px 2px rgba(0,0,0,.6)}
.mf-time-total{opacity:.7}
.mf-popover{position:relative}
.mf-menu{position:absolute;bottom:52px;right:0;min-width:220px;max-height:260px;overflow-y:auto;background:rgba(24,24,27,.94);border:1px solid rgba(255,255,255,.12);border-radius:10px;padding:6px;box-shadow:0 12px 32px rgba(0,0,0,.5);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);z-index:10}
.mf-menu[hidden]{display:none}
.mf-menu-item{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:44px;padding:6px 12px;background:transparent;color:#fff;border:none;border-radius:6px;text-align:left;cursor:pointer;font-size:13px}
.mf-menu-item:hover,.mf-menu-item:focus-visible{background:rgba(255,255,255,.1)}
.mf-menu-back{justify-content:flex-start;font-weight:600}
.mf-menu-value{display:inline-flex;align-items:center;gap:2px;opacity:.7}
.mf-menu-time{opacity:.65;font-variant-numeric:tabular-nums}
`;

const SCRUBBER_CSS = `
.mf-scrubber{position:relative;height:44px;margin:-16px 0 -12px;display:flex;align-items:center;cursor:pointer;touch-action:none;outline:none}
.mf-track{position:relative;width:100%;height:4px;border-radius:9999px;background:rgba(255,255,255,.24);transition:height .15s ease}
.mf-scrubber[data-active="true"] .mf-track{height:6px}
.mf-fill{position:absolute;top:0;bottom:0;left:0;border-radius:9999px}
.mf-buffered{background:rgba(255,255,255,.4)}
.mf-hover-fill{background:rgba(255,255,255,.18)}
.mf-progress{background:var(--mf-video-accent,#2563eb)}
.mf-chapter-marker{position:absolute;top:0;bottom:0;width:3px;background:rgba(9,9,11,.85);transform:translateX(-50%)}
.mf-thumb{position:absolute;top:50%;width:14px;height:14px;border-radius:9999px;background:var(--mf-video-accent,#2563eb);box-shadow:0 0 0 3px rgba(255,255,255,.9);transform:translate(-50%,-50%) scale(0);transition:transform .15s ease;pointer-events:none}
.mf-scrubber[data-active="true"] .mf-thumb{transform:translate(-50%,-50%) scale(1)}
.mf-tooltip{position:absolute;bottom:38px;transform:translateX(-50%);min-width:52px;background:rgba(9,9,11,.92);border-radius:6px;padding:3px;pointer-events:none;display:flex;flex-direction:column;align-items:center;gap:2px;box-shadow:0 6px 18px rgba(0,0,0,.45)}
.mf-tooltip[hidden]{display:none}
.mf-tooltip-frame{border-radius:4px}
.mf-tooltip-frame[hidden]{display:none}
.mf-tooltip-time{font-size:12px;line-height:1.3;font-variant-numeric:tabular-nums}
`;

const OVERLAY_CSS = `
@keyframes mf-video-spin{to{transform:rotate(360deg)}}
.mf-buffering{position:absolute;inset:0;margin:auto;width:40px;height:40px;pointer-events:none;z-index:2}
.mf-spinner{width:100%;height:100%;border-radius:9999px;border:3px solid rgba(255,255,255,.25);border-top-color:#fff;animation:mf-video-spin .9s linear infinite}
.mf-error{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;padding:20px;text-align:center;background:rgba(9,9,11,.85);z-index:6}
.mf-error-title{font-size:15px}
.mf-error-body{font-size:13px;opacity:.8}
.mf-pill{min-width:44px;min-height:44px;padding:10px 20px;border-radius:9999px;border:none;background:var(--mf-video-accent,#2563eb);color:#fff;font-weight:600;cursor:pointer}
.mf-hero-unmute{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:8px;min-width:44px;min-height:44px;padding:18px 26px;border-radius:16px;border:2px solid #fff;background:var(--mf-video-accent,rgba(9,9,11,.9));color:#fff;box-shadow:0 10px 30px rgba(0,0,0,.45);cursor:pointer;font-size:16px;font-weight:700;z-index:4}
.mf-hero-unmute svg{transform:scale(1.6)}
.mf-title{position:absolute;top:0;left:0;right:0;padding:12px 16px 28px;background:linear-gradient(to bottom,rgba(0,0,0,.7),rgba(0,0,0,0));font-size:15px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:1;transition:opacity .2s ease;pointer-events:none;z-index:3}
.mf-title[aria-hidden="true"]{opacity:0}
.mf-cta-btn{min-height:44px;padding:10px 18px;border-radius:var(--mf-video-radius,8px);font-weight:600;font-size:14px;cursor:pointer;display:inline-flex;align-items:center;gap:8px}
.mf-cta-link{background:var(--mf-video-accent,#2563eb);color:#fff;text-decoration:none}
.mf-cta-card{position:absolute;right:12px;bottom:72px;max-width:min(320px,calc(100% - 24px));display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:12px;border-radius:var(--mf-video-radius,8px);background:rgba(9,9,11,.88);box-shadow:0 8px 24px rgba(0,0,0,.35);z-index:5}
.mf-cta-dismiss{border:1px solid rgba(255,255,255,.4);background:transparent;color:#fff}
.mf-cta-overlay{position:absolute;inset:0;background:rgba(9,9,11,.72);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:20px;z-index:5}
.mf-replay{border:none;background:rgba(255,255,255,.16);color:#fff}
@media (prefers-reduced-motion:reduce){.mf-spinner{animation-duration:2s}.mf-controls,.mf-title,.mf-track,.mf-thumb{transition:none}}
`;

/** Complete stylesheet for the shadow root: base, controls, scrubber, overlays, and readable captions. */
export const WEB_COMPONENT_CSS = [BASE_CSS, CONTROLS_CSS, SCRUBBER_CSS, OVERLAY_CSS, CAPTION_STYLE_CSS].join('\n');

// The script-tag build: registers <moreflow-video> and loads hls.js from the same origin on play.
// It is a classic script, so a page needs no bundler, module support or CORS setup.
import { setHlsImporter } from './hls-engine';

const scriptUrl =
  typeof document === 'undefined' ? '' : ((document.currentScript as HTMLScriptElement | null)?.src ?? '');
const hlsUrl = new URL('hls.js', scriptUrl || 'https://api.moreflow.io/public/sdk/video/browser.js').href;

setHlsImporter(
  () =>
    new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = hlsUrl;
      script.async = true;
      script.addEventListener('load', () => resolve(Reflect.get(globalThis, 'MoreflowVideoHls')), { once: true });
      script.addEventListener(
        'error',
        () => {
          script.remove();
          reject(new Error('The video playback script could not be loaded.'));
        },
        { once: true }
      );
      document.head.append(script);
    })
);

export {
  createMoreflowVideoController,
  defineMoreflowVideoElement,
  loadHlsConstructor,
  MoreflowVideoElement,
} from './index';

import { defineMoreflowVideoElement } from './web-component';

defineMoreflowVideoElement();

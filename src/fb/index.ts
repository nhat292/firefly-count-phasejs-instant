import { FBInstantAdapter } from './FBInstantAdapter';
import { LocalAdapter } from './LocalAdapter';
import type { IFB } from './IFB';

export * from './IFB';

/**
 * Inside Facebook the game is loaded in an iframe with the SDK present. Anywhere else
 * (opening index.html directly, `npm run dev`, tests) the local fallback is used.
 * `?local=1` forces the fallback.
 */
export function createFB(): IFB {
  const forceLocal = new URLSearchParams(location.search).has('local');
  const inFrame = window.self !== window.top;
  if (!forceLocal && inFrame && window.FBInstant) return new FBInstantAdapter();
  return new LocalAdapter();
}

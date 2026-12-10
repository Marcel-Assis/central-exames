import {seed} from './domain.mjs';
/** Session-only adapter. No browser storage, network or real data. */
export function createDemoRepository(){
 let snapshot;
 return {load(today){if(!snapshot)snapshot=seed(today);return structuredClone(snapshot)},save(next){snapshot=structuredClone(next)},reset(today){snapshot=seed(today);return structuredClone(snapshot)}};
}

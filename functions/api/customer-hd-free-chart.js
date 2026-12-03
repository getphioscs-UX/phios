import {createFreeChartCandidateHandler} from '../human-design/free-chart/runtime-r1.js';
import {resolveBirthPlace} from '../location/place-resolver.js';
// No client/env-supplied astronomy capability or alternate method engine.
export const onRequest=createFreeChartCandidateHandler({resolvePlace:resolveBirthPlace});

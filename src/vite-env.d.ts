/// <reference types="vite/client" />

declare module '*.js' {
  const value: any;
  export default value;
  export const translate: any;
  export const fmtTime: any;
  export const fmtDay: any;
  export const fmtDateTime: any;
  export const loc: any;
  export const locList: any;
  export const spotShort: any;
  export const fishName: any;
  export const fishById: any;
  export const compass: any;
  export const formatSpeciesReason: any;
  export const scoreSpeciesForSpot: any;
  export const parseCoords: any;
  export const pinIdFor: any;
  export const makeCustomSpot: any;
  export const resolveFish: any;
  export const resolveSpot: any;
  export const runAgentTurn: any;
  export const runLocalGuide: any;
}

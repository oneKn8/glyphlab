// Thin compatibility shim. The engine now lives under ./engine as focused
// modules; this re-export keeps existing imports and tests working unchanged.
export * from './engine'

// Real 3D models available per house type: { bungalow: '/models/bungalow.glb', ... }.
// While a type has no entry, the "View in 3D" button is hidden and the clean 2D drawing is shown.
export const MODELS = {}
export const has3d = (type) => Boolean(MODELS[type])

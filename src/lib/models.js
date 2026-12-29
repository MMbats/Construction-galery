// The built-in 3D model works for every house type. Later, real Blender/Sketchfab models can be
// registered here per type, e.g. { bungalow: '/models/bungalow.glb' }, and will be used instead.
export const MODELS = {}
// Off until the new Elimi villa is modelled. Also hides the villa tour.
export const has3d = () => false

import { supabase } from './supabase'

// Private bucket: turn storage paths into temporary viewable URLs. Returns { path: url }.
export async function signedUrlMap(paths, seconds = 3600) {
  if (!paths.length) return {}
  const { data } = await supabase.storage.from('report-photos').createSignedUrls(paths, seconds)
  return Object.fromEntries((data ?? []).filter((s) => s.signedUrl).map((s) => [s.path, s.signedUrl]))
}

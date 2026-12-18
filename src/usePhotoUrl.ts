import { useEffect, useState } from 'react'
import { getPhoto } from './db'

/** Object URL for a stored photo (processed version when available). */
export function usePhotoUrl(photoId: string | undefined, version = 0) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!photoId) return
    let objectUrl: string | undefined
    let cancelled = false
    getPhoto(photoId).then((p) => {
      if (!p || cancelled) return
      objectUrl = URL.createObjectURL(p.processed ?? p.original)
      setUrl(objectUrl)
    })
    return () => {
      cancelled = true
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [photoId, version])
  return url
}

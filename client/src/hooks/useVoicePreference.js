import { useCallback, useEffect, useState } from 'react'

export function useVoicePreference() {
  const [enabled, setEnabled] = useState(
    () => localStorage.getItem('hv_voice') !== 'off',
  )
  useEffect(() => {
    localStorage.setItem('hv_voice', enabled ? 'on' : 'off')
  }, [enabled])
  const toggle = useCallback(() => setEnabled((v) => !v), [])
  return { enabled, setEnabled, toggle }
}

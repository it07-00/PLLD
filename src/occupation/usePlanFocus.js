import { useEffect } from 'react'

export default function usePlanFocus(content, initial) {
  useEffect(() => {
    const focus = document.activeElement
    const dialog = content.current.closest('[role=dialog]')
    const trap = e => {
      if (e.key !== 'Tab') return
      const targets = [...dialog.querySelectorAll('button, input, select, summary, [href]')].filter(el => !el.matches(':disabled') && el.getClientRects().length)
      const first = targets[0], last = targets.at(-1)
      if ((e.shiftKey && document.activeElement === first) || (!e.shiftKey && document.activeElement === last)) {
        e.preventDefault()
        ;(e.shiftKey ? last : first)?.focus()
      }
    }
    dialog.addEventListener('keydown', trap)
    if (window.innerWidth > 640) initial.current?.focus()
    else dialog.querySelector('button')?.focus()
    return () => {
      dialog.removeEventListener('keydown', trap)
      focus?.focus()
    }
  }, [content, initial])
}

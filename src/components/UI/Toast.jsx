import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { CheckCircle2, CircleAlert, X } from 'lucide-react'
import styles from './Toast.module.css'

const ToastContext = createContext(null)
export const useToast = () => useContext(ToastContext)

export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const nextId = useRef(0)
  const toast = useMemo(() => {
    function show(type, message) {
      if (!message) return
      const item = { id: ++nextId.current, type, message }
      setItems(list => [
        ...list.filter(t => t.message !== message || t.type !== type).slice(-2),
        item,
      ])
    }
    return {
      success: message => show('success', message),
      error: message => show('error', message),
      dismiss: id => setItems(list => list.filter(t => t.id !== id)),
    }
  }, [])

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className={styles.stack}>
        {items.map(item => <Toast key={item.id} {...item} dismiss={toast.dismiss} />)}
      </div>
    </ToastContext.Provider>
  )
}

function Toast({ id, type, message, dismiss }) {
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const error = type === 'error'
  const Icon = error ? CircleAlert : CheckCircle2
  useEffect(() => {
    if (hovered || focused) return
    const timer = setTimeout(() => dismiss(id), error || message.length > 80 ? 8000 : 4000)
    return () => clearTimeout(timer)
  }, [dismiss, id, error, message, hovered, focused])

  return (
    <div className={`${styles.toast} ${styles[type]}`}
      onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
      <Icon size={20} aria-hidden="true" />
      <span role={error ? 'alert' : 'status'}>{message}</span>
      <button type="button" aria-label="Đóng thông báo" onClick={() => dismiss(id)}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}>
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  )
}

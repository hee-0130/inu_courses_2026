'use client'

import React from 'react'
import { useCart } from '@/context/CartContext'
import { CheckCircle2, AlertTriangle, Info, AlertCircle, X } from 'lucide-react'

export default function ToastContainer() {
  const { toasts, removeToast } = useCart()

  if (toasts.length === 0) return null

  const getIcon = (type: string) => {
    switch (type) {
      case 'success':
        return <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
      case 'warning':
        return <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
      case 'error':
        return <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
      default:
        return <Info className="w-4 h-4 text-blue-400 shrink-0" />
    }
  }

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2 max-w-md pointer-events-none select-none">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-[#141416]/95 text-zinc-100 border border-zinc-700/80 shadow-2xl backdrop-blur-md animate-in slide-in-from-bottom-3 duration-200"
        >
          <div className="flex items-center gap-2.5">
            {getIcon(toast.type)}
            <span className="text-xs font-medium leading-snug">{toast.message}</span>
          </div>

          <button
            type="button"
            onClick={() => removeToast(toast.id)}
            className="text-zinc-500 hover:text-zinc-200 transition-colors p-0.5"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  )
}

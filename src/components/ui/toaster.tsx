import { useToast, addToRemoveQueue, dispatch } from '@/hooks/use-toast'
import { useEffect } from 'react'
import { X, CheckCircle2, AlertCircle, Info } from 'lucide-react'
import { cn } from '@/lib/utils'
import { AnimatePresence, motion } from 'framer-motion'

export function Toaster() {
  const { toasts } = useToast()

  useEffect(() => {
    toasts.forEach(t => {
      if (t.open) addToRemoveQueue(t.id, dispatch)
    })
  }, [toasts])

  return (
    <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 w-80">
      <AnimatePresence>
        {toasts.filter(t => t.open).map(t => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className={cn(
              'flex items-start gap-3 rounded-xl border p-4 shadow-lg bg-white',
              t.variant === 'destructive' && 'border-red-200 bg-red-50',
              t.variant === 'success' && 'border-emerald-200 bg-emerald-50'
            )}
          >
            {t.variant === 'success' && <CheckCircle2 className="h-5 w-5 text-emerald-600 mt-0.5 shrink-0" />}
            {t.variant === 'destructive' && <AlertCircle className="h-5 w-5 text-red-600 mt-0.5 shrink-0" />}
            {(!t.variant || t.variant === 'default') && <Info className="h-5 w-5 text-primary mt-0.5 shrink-0" />}
            <div className="flex-1 min-w-0">
              {t.title && <p className="text-sm font-semibold text-foreground">{t.title}</p>}
              {t.description && <p className="text-sm text-muted-foreground mt-0.5">{t.description}</p>}
            </div>
            <button
              onClick={() => t.onOpenChange?.(false)}
              className="shrink-0 rounded-sm opacity-70 hover:opacity-100 transition-opacity"
            >
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

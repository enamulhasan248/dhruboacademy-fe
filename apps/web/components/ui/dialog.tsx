'use client'

import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { Button } from './button'
import { TextArea } from './form'

/** Native modal <dialog> (focus trap, Esc, inert page come from the browser: D-045). */
export function Dialog({
  open,
  onClose,
  title,
  children,
  actions,
  wide,
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  children?: ReactNode
  actions?: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      className={`m-auto w-[calc(100%-24px)] rounded-[18px] border border-glass-edge bg-white/90 p-[26px] text-ink shadow-dialog backdrop-blur-xl backdrop:bg-ink/20 backdrop:backdrop-blur-[6px] ${wide ? 'max-w-2xl' : 'max-w-[460px]'}`}
    >
      {open && (
        <div className="flex flex-col gap-3.5">
          <h2 className="text-lg sm:text-[20px]">{title}</h2>
          {children}
          {actions && <div className="mt-1 flex flex-wrap gap-2">{actions}</div>}
        </div>
      )}
    </dialog>
  )
}

/**
 * Prototype `act`: confirm an action, optionally with a required reason (audit trail).
 * `onConfirm` may throw; the dialog stays open and shows the message. On success a toast confirms it
 * (client update 2026-12-18: every admin / studio action says it was registered); `done` sets its text,
 * `done={false}` when `onConfirm` already shows its own.
 */
export function ConfirmDialog({
  open,
  onClose,
  title,
  body,
  confirmLabel,
  danger,
  reason,
  onConfirm,
  done,
  children,
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  body?: ReactNode
  confirmLabel?: ReactNode
  danger?: boolean
  /** true = required reason textarea (label from common.reason). */
  reason?: boolean
  onConfirm: (reason: string) => Promise<unknown> | unknown
  done?: string | false
  children?: ReactNode
}) {
  const t = useTranslations('common')
  const errorMessage = useErrorMessage()
  const [text, setText] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const close = () => {
    setText('')
    setError(null)
    onClose()
  }
  return (
    <Dialog
      open={open}
      onClose={close}
      title={title}
      actions={
        <>
          <Button
            variant={danger ? 'danger' : 'primary'}
            size="sm"
            pending={pending}
            disabled={reason && !text.trim()}
            onClick={async () => {
              setPending(true)
              setError(null)
              try {
                await onConfirm(text.trim())
                if (done !== false) toast.success(done ?? t('actionDone'))
                close()
              } catch (e) {
                setError(errorMessage(e))
              } finally {
                setPending(false)
              }
            }}
          >
            {confirmLabel ?? t('confirm')}
          </Button>
          <Button size="sm" onClick={close}>
            {t('cancel')}
          </Button>
        </>
      }
    >
      {body && <p className="text-sm">{body}</p>}
      {children}
      {reason && (
        <TextArea
          label={t('reasonRequired')}
          rows={2}
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={500}
          required
        />
      )}
      {error && (
        <p className="text-sm font-semibold text-error" role="alert">
          {error}
        </p>
      )}
    </Dialog>
  )
}

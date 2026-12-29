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
  sheet,
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  children?: ReactNode
  actions?: ReactNode
  wide?: boolean
  /** On the bottom edge of the screen, with the actions always in view (phones). */
  sheet?: boolean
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
      className={`border border-line bg-(--raised) text-ink shadow-dialog backdrop:bg-black/60 ${sheet ? 'mx-0 mt-auto mb-0 max-h-[85dvh] w-full max-w-none rounded-t-glass px-5 pt-6' : `m-auto w-[calc(100%-24px)] rounded-glass p-[26px] ${wide ? 'max-w-2xl' : 'max-w-[460px]'}`}`}
    >
      {open && (
        <div className="flex flex-col gap-3.5">
          <h2 className="text-lg sm:text-xl">{title}</h2>
          {children}
          {actions && (
            <div
              className={`flex flex-wrap gap-2 ${sheet ? 'sticky bottom-0 bg-(--raised) py-4' : 'mt-1'}`}
            >
              {actions}
            </div>
          )}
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
  disabled,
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
  disabled?: boolean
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
            disabled={disabled || (reason && !text.trim())}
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

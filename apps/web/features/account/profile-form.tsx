'use client'

import { useMutation } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { changePassword, updateMe } from '@/lib/api/endpoints/auth'
import { avatarComplete, avatarUpload, putToStorage } from '@/lib/api/endpoints/community'
import { fieldErrors } from '@/lib/api/errors'
import { useErrorMessage } from '@/lib/api/use-error-message'
import { useSession } from '@/lib/auth/session'
import type { Locale } from '@/lib/api/types'
import { usePathname, useRouter } from '@/i18n/navigation'
import { Button } from '@/components/ui/button'
import { Avatar, Banner, Card } from '@/components/ui/display'
import { Segmented, TextArea, TextField, formValues } from '@/components/ui/form'
import { PasswordField, usePasswordError } from '@/features/auth/password-field'

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_IMAGE = 10 * 1024 * 1024

/** S-01 profile, shared by W1-15 (student), W2-20 (teacher: + headline, bio) and W3-26 (admin). */
export function ProfileForm({ teacher }: { teacher?: boolean }) {
  const t = useTranslations('profile')
  const errorMessage = useErrorMessage()
  const { user, reload } = useSession()
  const router = useRouter()
  const pathname = usePathname()
  const locale = useLocale()
  const [language, setLanguage] = useState<Locale>(user?.preferredLocale ?? 'en')
  const [uploading, setUploading] = useState<number | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const save = useMutation({
    mutationFn: (v: Record<string, string>) =>
      updateMe({
        fullName: v.fullName,
        email: v.email,
        preferredLocale: language,
        ...(teacher && { headline: v.headline, bio: v.bio }),
      }),
    onSuccess: async (u) => {
      await reload()
      toast.success(t('saved'))
      // The interface follows the saved language.
      if (u.preferredLocale !== locale) router.replace(pathname, { locale: u.preferredLocale })
    },
  })
  const removePhoto = useMutation({
    mutationFn: () => updateMe({ avatarMediaId: null }),
    onSuccess: () => reload(),
  })

  async function upload(file: File) {
    if (!IMAGE_TYPES.includes(file.type)) return toast.error(t('photoType'))
    if (file.size > MAX_IMAGE) return toast.error(t('photoSize'))
    try {
      setUploading(0)
      const { assetId, upload } = await avatarUpload({
        filename: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
      })
      await putToStorage(upload, file, setUploading)
      await avatarComplete(assetId)
      await reload()
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setUploading(null)
    }
  }

  if (!user) return null
  const f = fieldErrors(save.error)
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar name={user.fullName} url={user.avatarUrl} size={80} />
        <input
          ref={fileRef}
          type="file"
          accept={IMAGE_TYPES.join(',')}
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
        />
        <Button
          size="sm"
          icon="img"
          pending={uploading !== null}
          onClick={() => fileRef.current?.click()}
        >
          {uploading !== null ? t('uploading', { n: uploading }) : t('uploadPhoto')}
        </Button>
        {user.avatarUrl && (
          <Button
            size="sm"
            variant="ghost"
            pending={removePhoto.isPending}
            onClick={() => removePhoto.mutate()}
          >
            {t('removePhoto')}
          </Button>
        )}
        <span className="text-[13px] text-muted">{t('photoHint')}</span>
      </div>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          save.mutate(formValues(e))
        }}
      >
        {save.isError && !Object.keys(f).length && (
          <Banner tone="error">{errorMessage(save.error)}</Banner>
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField
            name="fullName"
            label={t('fullName')}
            defaultValue={user.fullName}
            required
            maxLength={150}
            autoComplete="name"
            error={f.fullName && t('invalid')}
          />
          <TextField
            name="email"
            type="email"
            label={t('email')}
            defaultValue={user.email}
            required
            maxLength={254}
            autoComplete="email"
            hint={t('emailHint')}
            error={
              save.error && (save.error as { code?: string }).code === 'EMAIL_TAKEN'
                ? errorMessage(save.error)
                : f.email && t('invalid')
            }
          />
        </div>
        {teacher && (
          <>
            <TextField
              name="headline"
              label={t('headline')}
              defaultValue={user.headline ?? ''}
              maxLength={160}
              hint={t('headlineHint')}
            />
            <TextArea
              name="bio"
              label={t('bio')}
              defaultValue={user.bio ?? ''}
              maxLength={5000}
              rows={5}
              hint={t('bioHint')}
            />
          </>
        )}
        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-bold">{t('language')}</span>
          <Segmented
            label={t('language')}
            value={language}
            onChange={setLanguage}
            options={[
              ['en', 'English'],
              ['bn', 'বাংলা'],
            ]}
          />
        </div>
        <div>
          <Button type="submit" variant="primary" pending={save.isPending}>
            {t('save')}
          </Button>
        </div>
      </form>
      <div className="h-px bg-line" />
      <ChangePassword />
    </div>
  )
}

function ChangePassword() {
  const t = useTranslations('profile')
  const a = useTranslations('auth')
  const errorMessage = useErrorMessage()
  const passwordError = usePasswordError()
  const { signIn } = useSession()
  const [key, setKey] = useState(0)
  const m = useMutation({
    mutationFn: (v: Record<string, string>) => changePassword(v.current, v.password),
    onSuccess: (tokens) => {
      signIn(tokens)
      toast.success(t('passwordChanged'))
      setKey((k) => k + 1) // clear the form
    },
  })
  const f = fieldErrors(m.error)
  return (
    <Card as="section">
      <h2 className="text-lg sm:text-[22px]">{t('changePassword')}</h2>
      {m.isError && !f.newPassword && <Banner tone="error">{errorMessage(m.error)}</Banner>}
      <form
        key={key}
        className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault()
          m.mutate(formValues(e))
        }}
      >
        <TextField
          name="current"
          type="password"
          label={t('currentPassword')}
          required
          autoComplete="current-password"
        />
        <PasswordField label={a('newPassword')} error={passwordError(f.newPassword)} />
        <div>
          <Button type="submit" pending={m.isPending}>
            {t('updatePassword')}
          </Button>
        </div>
      </form>
      <p className="text-xs text-muted">{t('otherDevices')}</p>
    </Card>
  )
}

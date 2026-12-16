import { request } from '../client'
import type { AuthTokens, AuthUser, Locale } from '../types'

export const register = (body: {
  email: string
  password: string
  fullName: string
  preferredLocale: Locale
  anonId?: string
}) => request<AuthTokens>('/auth/register', { method: 'POST', body })

export const login = (email: string, password: string) =>
  request<AuthTokens>('/auth/login', { method: 'POST', body: { email, password } })

export const logout = () => request<void>('/auth/logout', { method: 'POST' })

export const verifyEmail = (token: string) =>
  request<{ verified: true }>('/auth/verify-email', { method: 'POST', body: { token } })

export const resendVerification = () =>
  request<void>('/auth/resend-verification', { method: 'POST', body: {} })

/** Always 204, whether or not the email exists (no account probing). */
export const forgotPassword = (email: string) =>
  request<void>('/auth/forgot', { method: 'POST', body: { email } })

export const resetPassword = (token: string, password: string) =>
  request<void>('/auth/reset', { method: 'POST', body: { token, password } })

export const changePassword = (currentPassword: string, newPassword: string) =>
  request<AuthTokens>('/auth/change-password', {
    method: 'POST',
    body: { currentPassword, newPassword },
  })

export const getMe = () => request<AuthUser>('/me')

export const updateMe = (body: {
  fullName?: string
  preferredLocale?: Locale
  bio?: string
  headline?: string
  email?: string
  avatarMediaId?: string | null
}) => request<AuthUser>('/me', { method: 'PATCH', body })

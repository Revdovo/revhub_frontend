import React, { useEffect, useState } from 'react'
import { ShieldCheck, X } from 'lucide-react'
import { useApp } from '../../../context/AppContext'
import { authApi } from '../../../services/apiClient'
import { ApiError } from '../../../services/apiClient'

interface LoginModalProps {
  onClose: () => void
}

export const LoginModal: React.FC<LoginModalProps> = ({ onClose }) => {
  const { acceptUser, reloadCurrentUser, isDarkMode, language } = useApp()
  const isEnglish = language === 'en'
  const [register, setRegister] = useState(false)
  const [forgotPassword, setForgotPassword] = useState(false)
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [busy, onClose])

  // Helper xóa lỗi của một trường cụ thể
  const clearFieldError = (fieldName: string) => {
    setFieldErrors((prev) => {
      const next = { ...prev }
      delete next[fieldName]
      return next
    })
  }

  const fieldLabels: Record<string, string> = isEnglish
    ? { fullName: 'Full name', phone: 'Phone', email: 'Email', password: 'Password', confirmPassword: 'Confirm password' }
    : { fullName: 'Họ và tên', phone: 'Số điện thoại', email: 'Email', password: 'Mật khẩu', confirmPassword: 'Mật khẩu nhập lại' }

  // Chỉ lấy những trường có thông báo lỗi thực tế (message.trim() !== '')
  const fieldErrorSummary = Object.entries(fieldErrors)
    .filter(([_, message]) => Boolean(message && message.trim()))
    .map(([key, message]) =>
      key === 'request'
        ? (isEnglish
            ? 'We could not create the account. Check your details and try again.'
            : 'Chưa thể tạo tài khoản. Vui lòng kiểm tra lại thông tin và thử lại.')
        : `${fieldLabels[key] ?? key}: ${message}`
    )
    .join(' ')

  const formMessage = error || fieldErrorSummary

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    setFieldErrors({})

    if (forgotPassword) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setFieldErrors({ email: isEnglish ? 'Enter a valid email address.' : 'Vui lòng nhập email hợp lệ.' })
        setBusy(false)
        return
      }
      try {
        await authApi.requestPasswordReset(email.trim())
        setNotice(isEnglish ? 'If the account exists, a password reset link will be sent.' : 'Nếu tài khoản tồn tại, hướng dẫn đặt lại mật khẩu sẽ được gửi qua email.')
      } catch {
        setError(isEnglish ? 'We could not send the request. Please try again.' : 'Chưa thể gửi yêu cầu. Vui lòng thử lại.')
      } finally { setBusy(false) }
      return
    }

    const errors: Record<string, string> = {}
    if (register && !fullName.trim()) errors.fullName = isEnglish ? 'Enter your full name.' : 'Vui lòng nhập họ và tên.'
    if (register && !phone.trim()) errors.phone = isEnglish ? 'Enter your phone number.' : 'Vui lòng nhập số điện thoại.'
    if (register && phone.trim() && !/^[+\d][\d\s().-]{7,31}$/.test(phone.trim())) {
      errors.phone = isEnglish ? 'Enter a valid phone number.' : 'Số điện thoại chưa hợp lệ.'
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = isEnglish ? 'Enter a valid email address.' : 'Vui lòng nhập email hợp lệ.'
    }
    if (password.length < 8) errors.password = isEnglish ? 'Password must be at least 8 characters.' : 'Mật khẩu cần có ít nhất 8 ký tự.'
    if (register && password.length > 128) errors.password = isEnglish ? 'Password must be at most 128 characters.' : 'Mật khẩu tối đa 128 ký tự.'
    if (register && password !== confirmPassword) errors.confirmPassword = isEnglish ? 'Passwords do not match.' : 'Mật khẩu nhập lại không khớp.'

    if (Object.keys(errors).length) {
      setFieldErrors(errors)
      setBusy(false)
      return
    }

    try {
      if (register) {
        const result = await authApi.signUp({ fullName: fullName.trim(), phone: phone.trim(), email: email.trim(), password })
        if (!result.session) {
          setNotice(isEnglish ? 'Check your email to confirm your account, then sign in.' : 'Hãy xác nhận email rồi đăng nhập.')
          return
        }
        await reloadCurrentUser()
      } else {
        const result = await authApi.signIn({ email: email.trim(), password })
        acceptUser(result.user)
      }
      onClose()
    } catch (cause) {
      if (cause instanceof ApiError && Object.keys(cause.fields).length) {
        setFieldErrors({ ...cause.fields })
      } else if (cause instanceof ApiError && cause.status === 401) {
        setError(isEnglish ? 'Incorrect email or password.' : 'Email hoặc mật khẩu không đúng.')
      } else if (cause instanceof Error && /failed to fetch|networkerror|load failed/i.test(cause.message)) {
        setError(isEnglish ? 'Unable to reach server. Check your connection and try again.' : 'Không thể kết nối máy chủ. Vui lòng kiểm tra mạng và thử lại.')
      } else {
        setError(cause instanceof Error ? cause.message : (isEnglish ? 'Unable to sign in.' : 'Không thể đăng nhập.'))
      }
    } finally {
      setBusy(false)
    }
  }

  const setAuthMode = (nextRegister: boolean) => {
    setRegister(nextRegister)
    setError('')
    setNotice('')
    setFieldErrors({})
  }

  const toggleAuthMode = () => setAuthMode(!register)

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-title"
        className={['w-full max-w-lg overflow-hidden rounded-t-3xl shadow-2xl sm:rounded-3xl', isDarkMode ? 'bg-slate-900 text-slate-100' : 'bg-white text-slate-900'].join(' ')}
      >
        <header className="flex items-start justify-between gap-4 border-b border-slate-100 p-5 dark:border-slate-800 sm:p-6">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-800 dark:bg-brand-950 dark:text-brand-200">
              <ShieldCheck className="size-4" />
              {isEnglish ? 'Secure account' : 'Tài khoản bảo mật'}
            </span>
            <h2 id="login-title" className="mt-3 text-xl font-bold">
              {forgotPassword ? (isEnglish ? 'Reset password' : 'Đặt lại mật khẩu') : register ? (isEnglish ? 'Create your account' : 'Tạo tài khoản') : (isEnglish ? 'Sign in to RevHub' : 'Đăng nhập RevHub')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEnglish ? 'Close' : 'Đóng'}
            className="grid size-11 shrink-0 place-items-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="size-5" />
          </button>
        </header>

        <form noValidate onSubmit={submit} className="space-y-3 p-4 sm:p-6">
          {!forgotPassword && (
            <div role="tablist" aria-label={isEnglish ? 'Authentication mode' : 'Chế độ tài khoản'} className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                role="tab"
                aria-selected={!register}
                onClick={() => setAuthMode(false)}
                className={`min-h-9 rounded-lg text-xs font-semibold transition ${
                  !register
                    ? 'bg-white text-brand-800 shadow-xs dark:bg-slate-900 dark:text-brand-200'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                {isEnglish ? 'Sign in' : 'Đăng nhập'}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={register}
                onClick={() => setAuthMode(true)}
                className={`min-h-9 rounded-lg text-xs font-semibold transition ${
                  register
                    ? 'bg-white text-brand-800 shadow-xs dark:bg-slate-900 dark:text-brand-200'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                {isEnglish ? 'Create account' : 'Tạo tài khoản'}
              </button>
            </div>
          )}

          {register && (
            <>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                {isEnglish ? 'Full name' : 'Họ và tên'}
                <input
                  aria-label={isEnglish ? 'Full name' : 'Họ và tên'}
                  aria-invalid={!!fieldErrors.fullName}
                  maxLength={120}
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value)
                    clearFieldError('fullName')
                  }}
                  placeholder={isEnglish ? 'Full name' : 'Họ và tên'}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:ring-brand-900"
                />
              </label>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                {isEnglish ? 'Phone' : 'Số điện thoại'}
                <input
                  aria-label={isEnglish ? 'Phone' : 'Số điện thoại'}
                  aria-invalid={!!fieldErrors.phone}
                  maxLength={32}
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value)
                    clearFieldError('phone')
                  }}
                  placeholder={isEnglish ? 'Phone' : 'Số điện thoại'}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:ring-brand-900"
                />
              </label>
            </>
          )}

          <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
            Email
            <input
              aria-label="Email"
              aria-invalid={!!fieldErrors.email}
              type="email"
              maxLength={254}
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                clearFieldError('email')
              }}
              placeholder="Email"
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:ring-brand-900"
            />
          </label>

          {!forgotPassword && (
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
              {isEnglish ? 'Password' : 'Mật khẩu'}
              <input
                aria-label={isEnglish ? 'Password' : 'Mật khẩu'}
                aria-invalid={!!fieldErrors.password}
                type="password"
                autoComplete={register ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value)
                  clearFieldError('password')
                }}
                placeholder={isEnglish ? 'Password' : 'Mật khẩu'}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:ring-brand-900"
              />
            </label>
          )}

          {register && !forgotPassword && (
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
              {isEnglish ? 'Confirm password' : 'Nhập lại mật khẩu'}
              <input
                aria-label={isEnglish ? 'Confirm password' : 'Nhập lại mật khẩu'}
                aria-invalid={!!fieldErrors.confirmPassword}
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value)
                  clearFieldError('confirmPassword')
                }}
                placeholder={isEnglish ? 'Confirm password' : 'Nhập lại mật khẩu'}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:ring-brand-900"
              />
            </label>
          )}

          <div className="flex min-h-8 items-start" aria-live="polite">
            {notice ? (
              <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">{notice}</p>
            ) : formMessage ? (
              <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">{formMessage}</p>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={busy}
            className="min-h-12 w-full rounded-xl bg-brand-700 px-4 font-semibold text-white transition hover:bg-brand-800 disabled:opacity-60"
          >
            {busy ? (isEnglish ? 'Please wait…' : 'Đang xử lý…') : forgotPassword ? (isEnglish ? 'Send reset link' : 'Gửi liên kết đặt lại') : register ? (isEnglish ? 'Create account' : 'Tạo tài khoản') : (isEnglish ? 'Sign in' : 'Đăng nhập')}
          </button>

          {!register && !forgotPassword && (
            <button type="button" onClick={() => { setForgotPassword(true); setError(''); setNotice('') }} className="w-full py-1 text-sm text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200">
              {isEnglish ? 'Forgot password?' : 'Quên mật khẩu?'}
            </button>
          )}
          <button
            type="button"
            onClick={() => { if (forgotPassword) { setForgotPassword(false); setError(''); setNotice('') } else toggleAuthMode() }}
            className="w-full py-2 text-sm font-semibold text-brand-700 hover:underline dark:text-brand-300"
          >
            {forgotPassword ? (isEnglish ? 'Back to sign in' : 'Quay lại đăng nhập') : register ? (isEnglish ? 'Already have an account? Sign in' : 'Đã có tài khoản? Đăng nhập') : (isEnglish ? 'Create an account' : 'Tạo tài khoản mới')}
          </button>
        </form>
      </section>
    </div>
  )
}

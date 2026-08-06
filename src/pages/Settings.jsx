import { useState, useEffect } from 'react'
import { useAuth, extractErrorMessage, showErrorToast } from '../context/AuthContext'
import { FiUser, FiLock, FiMail, FiEye, FiEyeOff, FiX, FiBriefcase, FiMapPin, FiPhone, FiGlobe, FiSave, FiRefreshCw, FiClock, FiPlus, FiEdit2, FiTrash2, FiSend, FiCamera, FiBell } from 'react-icons/fi'
import toast from 'react-hot-toast'
import { formatDate } from '../utils/dateFormat'
import { countryCodes } from '../data/countries'

// Get unique sorted list of country names for dropdown
const countryList = [...new Set(countryCodes.map(c => c.country))].sort((a, b) => a.localeCompare(b))

/**
 * Validate a phone number in PhoneInput combined format (e.g., "+919876543210").
 * Uses the same 3-tier validation as the SIMs Add form:
 *   1. Only digits allowed (after stripping + prefix)
 *   2. Indian numbers (+91) must be exactly 10 digits
 *   3. International numbers: combined total must be 10-15 digits
 * Returns error message string, or empty string if valid.
 */
function validatePhone(phone) {
  if (!phone || !phone.trim()) return '' // phone is optional
  const trimmed = phone.trim()
  // Must start with + (PhoneInput always prepends country code)
  if (!trimmed.startsWith('+')) return 'Contact number must start with country code (e.g., +91)'
  const digits = trimmed.substring(1) // strip the +
  if (!/^\d+$/.test(digits)) return 'Only digits are allowed after country code'
  // Find the matching country code
  const dialCode = getDialCodeFromPhone(trimmed)
  const numberPart = dialCode ? digits.substring(dialCode.length) : digits
  const ccPrefix = dialCode ? '+' + dialCode : ''
  if (!numberPart) return 'Enter a phone number after the country code'
  if (!/^\d+$/.test(numberPart)) return 'Only digits are allowed in phone number'
  if (ccPrefix === '+91' && !/^\d{10}$/.test(numberPart)) return 'Must be 10 digits for Indian numbers'
  const totalDigits = digits.length
  if (totalDigits < 10 || totalDigits > 15) return 'Combined number must be 10-15 digits'
  return ''
}

/**
 * Extract the country dial code from a combined phone string (e.g., "+919876543210" → "91").
 * Matches the longest dial code prefix from the country codes list.
 */
function getDialCodeFromPhone(phone) {
  if (!phone || !phone.startsWith('+')) return ''
  const digits = phone.substring(1) // strip +
  // Try longest match first (e.g., +971 before +97)
  const sorted = [...countryCodes].sort((a, b) => b.code.length - a.code.length)
  for (const c of sorted) {
    const dc = c.code.replace('+', '')
    if (digits.startsWith(dc)) return dc
  }
  return ''
}
import {
  PageContainer,
  PageHeader,
  Card,
  CardBody,
  Button,
  Spinner,
  PhoneInput,
} from '../components/ui'

// Email Change Modal Component
function EmailChangeModal({ isOpen, onClose, currentEmail, onSuccess }) {
  const { api } = useAuth()
  const [step, setStep] = useState(1) // 1: Request, 2: Verify Old, 3: Verify New
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    newEmail: '',
    password: '',
    otp: '',
  })
  const [fieldErrors, setFieldErrors] = useState({})
  const [showPassword, setShowPassword] = useState(false)
  const [pendingNewEmail, setPendingNewEmail] = useState('')
  const [resendCooldown, setResendCooldown] = useState(0)

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

  // Cooldown timer for resend
  useEffect(() => {
    if (resendCooldown <= 0) return
    const timer = setTimeout(() => setResendCooldown((prev) => prev - 1), 1000)
    return () => clearTimeout(timer)
  }, [resendCooldown])

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      setStep(1)
      setFormData({ newEmail: '', password: '', otp: '' })
      setFieldErrors({})
      setPendingNewEmail('')
      setShowPassword(false)
      setLoading(false)
      setResendCooldown(0)
    }
  }, [isOpen])

  const handleClose = () => {
    // Cancel pending email change when modal is closed
    if (step > 1) {
      api.post('/auth/email-change/cancel').catch(() => {})
    }
    setStep(1)
    setFormData({ newEmail: '', password: '', otp: '' })
    setFieldErrors({})
    setPendingNewEmail('')
    onClose()
  }

  const clearFieldError = (field) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  const handleRequest = async (e) => {
    e.preventDefault()
    const errors = {}
    if (!formData.newEmail.trim()) {
      errors.newEmail = 'Email ID is required'
    } else if (!emailRegex.test(formData.newEmail.trim())) {
      errors.newEmail = 'Please enter a valid Email ID (e.g. name@example.com)'
    } else if (formData.newEmail.toLowerCase() === currentEmail.toLowerCase()) {
      errors.newEmail = 'New email cannot be the same as your current email'
    }
    if (!formData.password) {
      errors.password = 'Password is required to verify your identity'
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      return
    }
    setLoading(true)
    try {
      await api.post('/auth/email-change/request', {
        newEmail: formData.newEmail,
        password: formData.password,
      })
      setFieldErrors({})
      setPendingNewEmail(formData.newEmail)
      setStep(2)
      toast.success('Verification code sent to your current email')
    } catch (error) {
      const data = error.response?.data
      // Map backend validation errors array to inline field errors
      if (Array.isArray(data?.errors) && data.errors.length > 0) {
        const mapped = {}
        data.errors.forEach((e) => {
          if (e.field === 'newEmail') mapped.newEmail = e.message
          else if (e.field === 'password') mapped.password = e.message
        })
        if (Object.keys(mapped).length > 0) {
          setFieldErrors(mapped)
          return
        }
      }
      // Map backend service-level errors to inline field errors
      const msg = data?.message || extractErrorMessage(error, 'Failed to request email change')
      const fieldMap = {}
      if (/incorrect password/i.test(msg)) {
        fieldMap.password = 'Incorrect password. Please check and try again.'
      } else if (/already registered/i.test(msg) || /already used/i.test(msg)) {
        fieldMap.newEmail = 'This email is already registered. Please use a different Email ID.'
      } else if (/invalid email/i.test(msg)) {
        fieldMap.newEmail = 'Please enter a valid Email ID (e.g. name@example.com)'
      } else if (/same as.*current/i.test(msg)) {
        fieldMap.newEmail = 'New email cannot be the same as your current email'
      }
      if (Object.keys(fieldMap).length > 0) {
        setFieldErrors(fieldMap)
        return
      }
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyOld = async (e) => {
    e.preventDefault()
    if (!formData.otp || !formData.otp.trim()) {
      setFieldErrors({ otp: 'Please enter the verification code' })
      return
    }
    if (formData.otp.length !== 6) {
      setFieldErrors({ otp: 'Verification code must be 6 digits' })
      return
    }
    setLoading(true)
    try {
      await api.post('/auth/email-change/verify-old', { otp: formData.otp })
      setFieldErrors({})
      setFormData({ ...formData, otp: '' })
      setStep(3)
      toast.success('Verification code sent to your new email')
    } catch (error) {
      const msg = extractErrorMessage(error, 'Invalid verification code')
      setFieldErrors({ otp: msg })
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyNew = async (e) => {
    e.preventDefault()
    if (!formData.otp || !formData.otp.trim()) {
      setFieldErrors({ otp: 'Please enter the verification code' })
      return
    }
    if (formData.otp.length !== 6) {
      setFieldErrors({ otp: 'Verification code must be 6 digits' })
      return
    }
    setLoading(true)
    try {
      const response = await api.post('/auth/email-change/verify-new', { otp: formData.otp })
      toast.success('Email updated successfully!')
      onSuccess(response.data.data.newEmail)
      handleClose()
    } catch (error) {
      const msg = extractErrorMessage(error, 'Invalid verification code')
      setFieldErrors({ otp: msg })
    } finally {
      setLoading(false)
    }
  }

  const handleResendOTP = async () => {
    if (resendCooldown > 0) return
    try {
      await api.post('/auth/email-change/resend')
      toast.success('Verification code resent successfully')
      setResendCooldown(30)
      setFieldErrors({})
    } catch (error) {
      const msg = extractErrorMessage(error, 'Failed to resend verification code')
      toast.error(msg)
    }
  }

  if (!isOpen) return null

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 50,
      }}
      onClick={handleClose}
    >
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '12px',
          width: '100%',
          maxWidth: '450px',
          maxHeight: '90vh',
          overflow: 'auto',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 24px',
            borderBottom: '1px solid #e5e7eb',
          }}
        >
          <h2 style={{ fontSize: '18px', fontWeight: '600', margin: 0 }}>
            {step === 1 && 'Change Email ID'}
            {step === 2 && 'Verify Current Email'}
            {step === 3 && 'Verify New Email'}
          </h2>
          <button
            onClick={handleClose}
            className="modal-close-btn"
            style={{ padding: '8px', borderRadius: '8px', border: 'none', background: 'transparent', cursor: 'pointer', transition: 'background-color 0.2s' }}
          >
            <FiX style={{ width: '20px', height: '20px' }} />
          </button>
        </div>

        {/* Progress Indicator */}
        <div style={{ padding: '16px 24px', borderBottom: '1px solid #e5e7eb' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            {[
              { num: 1, label: 'Request' },
              { num: 2, label: 'Verify Old' },
              { num: 3, label: 'Verify New' },
            ].map((s, i) => (
              <div key={s.num} style={{ display: 'flex', alignItems: 'center', flex: 1 }}>
                <div
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '50%',
                    backgroundColor: step >= s.num ? '#2563eb' : '#e5e7eb',
                    color: step >= s.num ? '#ffffff' : '#6b7280',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '12px',
                    fontWeight: '600',
                  }}
                >
                  {step > s.num ? '✓' : s.num}
                </div>
                <span style={{ marginLeft: '8px', fontSize: '12px', color: step >= s.num ? '#2563eb' : '#6b7280' }}>
                  {s.label}
                </span>
                {i < 2 && (
                  <div
                    style={{
                      flex: 1,
                      height: '2px',
                      backgroundColor: step > s.num ? '#2563eb' : '#e5e7eb',
                      margin: '0 12px',
                    }}
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Content */}
        <div style={{ padding: '24px' }}>
          {/* Step 1: Request Email Change */}
          {step === 1 && (
            <form onSubmit={handleRequest} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ padding: '12px', backgroundColor: '#f0f9ff', borderRadius: '8px', border: '1px solid #bae6fd' }}>
                <p style={{ margin: 0, fontSize: '13px', color: '#0369a1' }}>
                  <strong>Current Email:</strong> {currentEmail}
                </p>
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500', fontSize: '13px', color: '#374151' }}>
                  New Email ID<span style={{ color: '#dc2626' }}>*</span>
                </label>
                <input
                  type="email"
                  value={formData.newEmail}
                  onChange={(e) => { setFormData({ ...formData, newEmail: e.target.value }); clearFieldError('newEmail') }}
                  onBlur={() => {
                    if (!formData.newEmail.trim()) setFieldErrors((prev) => ({ ...prev, newEmail: 'Email ID is required' }))
                    else if (!emailRegex.test(formData.newEmail.trim())) setFieldErrors((prev) => ({ ...prev, newEmail: 'Please enter a valid Email ID (e.g. name@example.com)' }))
                  }}
                  placeholder="admin@gmail.com"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck="false"
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    border: fieldErrors.newEmail ? '1px solid #dc2626' : '1px solid #d1d5db',
                    borderRadius: '8px',
                    fontSize: '14px',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
                {fieldErrors.newEmail && (
                  <p style={{ fontSize: '12px', color: '#dc2626', marginTop: '4px', marginBottom: 0 }}>{fieldErrors.newEmail}</p>
                )}
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500', fontSize: '13px', color: '#374151' }}>
                  Enter Password<span style={{ color: '#dc2626' }}>*</span>
                </label>
                <div style={{ display: 'flex', gap: '0' }}>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={formData.password}
                    onChange={(e) => { setFormData({ ...formData, password: e.target.value }); clearFieldError('password') }}
                    onBlur={() => {
                      if (!formData.password) setFieldErrors((prev) => ({ ...prev, password: 'Password is required to verify your identity' }))
                    }}
                    placeholder="Admin@123"
                    autoComplete="new-password"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck="false"
                    style={{
                      flex: '1',
                      padding: '10px 14px',
                      border: fieldErrors.password ? '1px solid #dc2626' : '1px solid #d1d5db',
                      borderRight: 'none',
                      borderRadius: '8px 0 0 8px',
                      fontSize: '14px',
                      outline: 'none',
                      boxSizing: 'border-box',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    style={{
                      padding: '10px 14px',
                      border: fieldErrors.password ? '1px solid #dc2626' : '1px solid #d1d5db',
                      borderLeft: 'none',
                      borderRadius: '0 8px 8px 0',
                      background: '#d1d5db',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#6b7280',
                    }}
                  >
                    {showPassword ? <FiEye size={16} /> : <FiEyeOff size={16} />}
                  </button>
                </div>
                {fieldErrors.password ? (
                  <p style={{ fontSize: '12px', color: '#dc2626', marginTop: '4px', marginBottom: 0 }}>{fieldErrors.password}</p>
                ) : (
                  <p style={{ fontSize: '12px', color: '#6b7280', marginTop: '4px' }}>
                    Enter the current admin password is required for security verification
                  </p>
                )}
              </div>
              <Button type="submit" loading={loading}>
                {loading ? 'Sending...' : 'Send Verification Code'}
              </Button>
            </form>
          )}

          {/* Step 2: Verify Old Email OTP */}
          {step === 2 && (
            <form onSubmit={handleVerifyOld} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ padding: '12px', backgroundColor: '#fef3c7', borderRadius: '8px', border: '1px solid #fcd34d' }}>
                <p style={{ margin: 0, fontSize: '13px', color: '#92400e' }}>
                  A 6-digit verification code has been sent to:<br />
                  <strong>{currentEmail}</strong>
                </p>
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500', fontSize: '13px', color: '#374151' }}>
                  Enter Verification Code<span style={{ color: '#dc2626' }}>*</span>
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={formData.otp}
                  onChange={(e) => { setFormData({ ...formData, otp: e.target.value.replace(/\D/g, '') }); clearFieldError('otp') }}
                  onBlur={() => {
                    if (!formData.otp || !formData.otp.trim()) setFieldErrors((prev) => ({ ...prev, otp: 'Please enter the verification code' }))
                    else if (formData.otp.length !== 6) setFieldErrors((prev) => ({ ...prev, otp: 'Verification code must be 6 digits' }))
                  }}
                  placeholder="000000"
                  style={{
                    width: '100%',
                    padding: '12px 14px',
                    border: fieldErrors.otp ? '1px solid #dc2626' : '1px solid #d1d5db',
                    borderRadius: '8px',
                    fontSize: '24px',
                    fontWeight: '600',
                    letterSpacing: '8px',
                    textAlign: 'center',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
                {fieldErrors.otp ? (
                  <p style={{ fontSize: '12px', color: '#dc2626', marginTop: '4px', marginBottom: 0 }}>{fieldErrors.otp}</p>
                ) : (
                  <p style={{ fontSize: '12px', color: '#6b7280', marginTop: '4px' }}>
                    Code expires in 10 minutes
                  </p>
                )}
              </div>
              <Button type="submit" loading={loading} disabled={!formData.otp || formData.otp.length !== 6}>
                {loading ? 'Verifying...' : 'Verify & Continue'}
              </Button>
              <button
                type="button"
                onClick={handleResendOTP}
                disabled={resendCooldown > 0}
                className="modal-resend-btn"
                style={{
                  width: '100%',
                  minHeight: '44px',
                  padding: '10px 14px',
                  border: 'none',
                  borderRadius: '8px',
                  backgroundColor: 'transparent',
                  cursor: resendCooldown > 0 ? 'not-allowed' : 'pointer',
                  fontSize: '14px',
                  color: resendCooldown > 0 ? '#9ca3af' : '#2563eb',
                  opacity: resendCooldown > 0 ? 0.7 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  whiteSpace: 'nowrap',
                  transition: 'background-color 0.2s',
                }}
              >
                <FiRefreshCw style={{ width: '14px', height: '14px', flexShrink: 0 }} />
                {resendCooldown > 0 ? `Resend Code in ${resendCooldown}s` : 'Resend Verification Code'}
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="modal-cancel-btn"
                style={{
                  width: '100%',
                  padding: '10px',
                  border: '1px solid #d1d5db',
                  borderRadius: '8px',
                  backgroundColor: 'transparent',
                  cursor: 'pointer',
                  fontSize: '14px',
                  color: '#6b7280',
                  transition: 'background-color 0.2s, border-color 0.2s',
                }}
              >
                Cancel
              </button>
            </form>
          )}

          {/* Step 3: Verify New Email OTP */}
          {step === 3 && (
            <form onSubmit={handleVerifyNew} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ padding: '12px', backgroundColor: '#d1fae5', borderRadius: '8px', border: '1px solid #6ee7b7' }}>
                <p style={{ margin: 0, fontSize: '13px', color: '#065f46' }}>
                  A 6-digit verification code has been sent to your new email:<br />
                  <strong>{pendingNewEmail}</strong>
                </p>
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500', fontSize: '13px', color: '#374151' }}>
                  Enter Verification Code<span style={{ color: '#dc2626' }}>*</span>
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={formData.otp}
                  onChange={(e) => { setFormData({ ...formData, otp: e.target.value.replace(/\D/g, '') }); clearFieldError('otp') }}
                  onBlur={() => {
                    if (!formData.otp || !formData.otp.trim()) setFieldErrors((prev) => ({ ...prev, otp: 'Please enter the verification code' }))
                    else if (formData.otp.length !== 6) setFieldErrors((prev) => ({ ...prev, otp: 'Verification code must be 6 digits' }))
                  }}
                  placeholder="000000"
                  style={{
                    width: '100%',
                    padding: '12px 14px',
                    border: fieldErrors.otp ? '1px solid #dc2626' : '1px solid #d1d5db',
                    borderRadius: '8px',
                    fontSize: '24px',
                    fontWeight: '600',
                    letterSpacing: '8px',
                    textAlign: 'center',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
                {fieldErrors.otp ? (
                  <p style={{ fontSize: '12px', color: '#dc2626', marginTop: '4px', marginBottom: 0 }}>{fieldErrors.otp}</p>
                ) : (
                  <p style={{ fontSize: '12px', color: '#6b7280', marginTop: '4px' }}>
                    Code expires in 10 minutes
                  </p>
                )}
              </div>
              <Button type="submit" loading={loading} disabled={!formData.otp || formData.otp.length !== 6}>
                {loading ? 'Updating Email...' : 'Update Email '}
              </Button>
              <button
                type="button"
                onClick={handleResendOTP}
                disabled={resendCooldown > 0}
                className="modal-resend-btn"
                style={{
                  width: '100%',
                  minHeight: '44px',
                  padding: '10px 14px',
                  border: 'none',
                  borderRadius: '8px',
                  backgroundColor: 'transparent',
                  cursor: resendCooldown > 0 ? 'not-allowed' : 'pointer',
                  fontSize: '14px',
                  color: resendCooldown > 0 ? '#9ca3af' : '#2563eb',
                  opacity: resendCooldown > 0 ? 0.7 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  whiteSpace: 'nowrap',
                  transition: 'background-color 0.2s',
                }}
              >
                <FiRefreshCw style={{ width: '14px', height: '14px', flexShrink: 0 }} />
                {resendCooldown > 0 ? `Resend Code in ${resendCooldown}s` : 'Resend Verification Code'}
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="modal-cancel-btn"
                style={{
                  width: '100%',
                  padding: '10px',
                  border: '1px solid #d1d5db',
                  borderRadius: '8px',
                  backgroundColor: 'transparent',
                  cursor: 'pointer',
                  fontSize: '14px',
                  color: '#6b7280',
                  transition: 'background-color 0.2s, border-color 0.2s',
                }}
              >
                Cancel
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}

// Company Email Change Modal Component
function CompanyEmailChangeModal({ isOpen, onClose, currentEmail, companyName, onSuccess }) {
  const { api } = useAuth()
  const [step, setStep] = useState(1) // 1: Request, 2: Verify Old, 3: Verify New
  const [loading, setLoading] = useState(false)
  const [formData, setFormData] = useState({
    newEmail: '',
    password: '',
    otp: '',
  })
  const [fieldErrors, setFieldErrors] = useState({})
  const [showPassword, setShowPassword] = useState(false)
  const [pendingNewEmail, setPendingNewEmail] = useState('')
  const [resendCooldown, setResendCooldown] = useState(0)

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

  // Cooldown timer for resend
  useEffect(() => {
    if (resendCooldown <= 0) return
    const timer = setTimeout(() => setResendCooldown((prev) => prev - 1), 1000)
    return () => clearTimeout(timer)
  }, [resendCooldown])

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      setStep(1)
      setFormData({ newEmail: '', password: '', otp: '' })
      setFieldErrors({})
      setPendingNewEmail('')
      setShowPassword(false)
      setLoading(false)
      setResendCooldown(0)
    }
  }, [isOpen])

  const handleClose = () => {
    // Cancel pending email change when modal is closed
    if (step > 1) {
      api.post('/companies/my/email-change/cancel').catch(() => {})
    }
    setStep(1)
    setFormData({ newEmail: '', password: '', otp: '' })
    setFieldErrors({})
    setPendingNewEmail('')
    setResendCooldown(0)
    onClose()
  }

  const clearFieldError = (field) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  const handleRequest = async (e) => {
    e.preventDefault()
    const errors = {}
    if (!formData.newEmail.trim()) {
      errors.newEmail = 'Company Email ID is required'
    } else if (!emailRegex.test(formData.newEmail.trim())) {
      errors.newEmail = 'Please enter a valid Email ID (e.g. name@example.com)'
    } else if (formData.newEmail.toLowerCase() === currentEmail.toLowerCase()) {
      errors.newEmail = 'New email cannot be the same as the current company email'
    }
    if (!formData.password) {
      errors.password = 'Your password is required to verify this change'
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      return
    }
    setLoading(true)
    try {
      await api.post('/companies/my/email-change/request', {
        newEmail: formData.newEmail,
        password: formData.password,
      })
      setFieldErrors({})
      setPendingNewEmail(formData.newEmail)
      setStep(2)
      toast.success('Verification code sent to current company email')
    } catch (error) {
      const data = error.response?.data
      if (Array.isArray(data?.errors) && data.errors.length > 0) {
        const mapped = {}
        data.errors.forEach((e) => {
          if (e.field === 'newEmail') mapped.newEmail = e.message
          else if (e.field === 'password') mapped.password = e.message
        })
        if (Object.keys(mapped).length > 0) {
          setFieldErrors(mapped)
          return
        }
      }
      // Map backend service-level errors to inline field errors
      const msg = data?.message || extractErrorMessage(error, 'Failed to request email change')
      const fieldMap = {}
      if (/incorrect password/i.test(msg)) {
        fieldMap.password = 'Incorrect password. Please check and try again.'
      } else if (/already registered/i.test(msg) || /already used/i.test(msg)) {
        fieldMap.newEmail = 'This email is already in use. Please use a different Email ID.'
      } else if (/invalid email/i.test(msg)) {
        fieldMap.newEmail = 'Please enter a valid Email ID (e.g. name@example.com)'
      } else if (/same as.*current/i.test(msg)) {
        fieldMap.newEmail = 'New email cannot be the same as the current company email'
      }
      if (Object.keys(fieldMap).length > 0) {
        setFieldErrors(fieldMap)
        return
      }
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyOld = async (e) => {
    e.preventDefault()
    if (!formData.otp || !formData.otp.trim()) {
      setFieldErrors({ otp: 'Please enter the verification code' })
      return
    }
    if (formData.otp.length !== 6) {
      setFieldErrors({ otp: 'Verification code must be 6 digits' })
      return
    }
    setLoading(true)
    try {
      await api.post('/companies/my/email-change/verify-old', { otp: formData.otp })
      setFieldErrors({})
      setFormData({ ...formData, otp: '' })
      setStep(3)
      toast.success('Verification code sent to the new email')
    } catch (error) {
      const msg = extractErrorMessage(error, 'Invalid verification code')
      setFieldErrors({ otp: msg })
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyNew = async (e) => {
    e.preventDefault()
    if (!formData.otp || !formData.otp.trim()) {
      setFieldErrors({ otp: 'Please enter the verification code' })
      return
    }
    if (formData.otp.length !== 6) {
      setFieldErrors({ otp: 'Verification code must be 6 digits' })
      return
    }
    setLoading(true)
    try {
      const response = await api.post('/companies/my/email-change/verify-new', { otp: formData.otp })
      toast.success('Company email updated successfully.')
      onSuccess(response.data.data.email)
      handleClose()
    } catch (error) {
      const msg = extractErrorMessage(error, 'Invalid verification code')
      setFieldErrors({ otp: msg })
    } finally {
      setLoading(false)
    }
  }

  const handleResendOTP = async () => {
    if (resendCooldown > 0) return
    try {
      await api.post('/companies/my/email-change/resend')
      toast.success('Verification code resent successfully')
      setResendCooldown(30)
      setFieldErrors({})
    } catch (error) {
      const msg = extractErrorMessage(error, 'Failed to resend verification code')
      toast.error(msg)
    }
  }

  if (!isOpen) return null

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 50,
      }}
      onClick={handleClose}
    >
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '12px',
          width: '100%',
          maxWidth: '450px',
          maxHeight: '90vh',
          overflow: 'auto',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 24px',
            borderBottom: '1px solid #e5e7eb',
          }}
        >
          <h2 style={{ fontSize: '18px', fontWeight: '600', margin: 0 }}>
            {step === 1 && 'Change Company Email'}
            {step === 2 && 'Verify Current Email'}
            {step === 3 && 'Verify New Email'}
          </h2>
          <button
            onClick={handleClose}
            className="modal-close-btn"
            style={{ padding: '8px', borderRadius: '8px', border: 'none', background: 'transparent', cursor: 'pointer', transition: 'background-color 0.2s' }}
          >
            <FiX style={{ width: '20px', height: '20px' }} />
          </button>
        </div>

        {/* Progress Indicator */}
        <div style={{ padding: '16px 24px', borderBottom: '1px solid #e5e7eb' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            {[
              { num: 1, label: 'Request' },
              { num: 2, label: 'Verify Old' },
              { num: 3, label: 'Verify New' },
            ].map((s, i) => (
              <div key={s.num} style={{ display: 'flex', alignItems: 'center', flex: 1 }}>
                <div
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '50%',
                    backgroundColor: step >= s.num ? '#2563eb' : '#e5e7eb',
                    color: step >= s.num ? '#ffffff' : '#6b7280',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '12px',
                    fontWeight: '600',
                  }}
                >
                  {step > s.num ? '✓' : s.num}
                </div>
                <span style={{ marginLeft: '8px', fontSize: '12px', color: step >= s.num ? '#2563eb' : '#6b7280' }}>
                  {s.label}
                </span>
                {i < 2 && (
                  <div
                    style={{
                      flex: 1,
                      height: '2px',
                      backgroundColor: step > s.num ? '#2563eb' : '#e5e7eb',
                      margin: '0 12px',
                    }}
                  />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Content */}
        <div style={{ padding: '24px' }}>
          {/* Step 1: Request Email Change */}
          {step === 1 && (
            <form onSubmit={handleRequest} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ padding: '12px', backgroundColor: '#f0f9ff', borderRadius: '8px', border: '1px solid #bae6fd' }}>
                <p style={{ margin: 0, fontSize: '13px', color: '#0369a1' }}>
                  <strong>Company:</strong> {companyName}<br />
                  <strong>Current Email:</strong> {currentEmail}
                </p>
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500', fontSize: '13px', color: '#374151' }}>
                  New Company Email ID<span style={{ color: '#dc2626' }}>*</span>
                </label>
                <input
                  type="email"
                  value={formData.newEmail}
                  onChange={(e) => { setFormData({ ...formData, newEmail: e.target.value }); clearFieldError('newEmail') }}
                  onBlur={() => {
                    if (!formData.newEmail.trim()) setFieldErrors((prev) => ({ ...prev, newEmail: 'Company Email ID is required' }))
                    else if (!emailRegex.test(formData.newEmail.trim())) setFieldErrors((prev) => ({ ...prev, newEmail: 'Please enter a valid Email ID (e.g. name@example.com)' }))
                  }}
                  placeholder="admin@gmail.com"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck="false"
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    border: fieldErrors.newEmail ? '1px solid #dc2626' : '1px solid #d1d5db',
                    borderRadius: '8px',
                    fontSize: '14px',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
                {fieldErrors.newEmail && (
                  <p style={{ fontSize: '12px', color: '#dc2626', marginTop: '4px', marginBottom: 0 }}>{fieldErrors.newEmail}</p>
                )}
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500', fontSize: '13px', color: '#374151' }}>
                  Confirm Your Password<span style={{ color: '#dc2626' }}>*</span>
                </label>
                <div style={{ display: 'flex', gap: '0' }}>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={formData.password}
                    onChange={(e) => { setFormData({ ...formData, password: e.target.value }); clearFieldError('password') }}
                    onBlur={() => {
                      if (!formData.password) setFieldErrors((prev) => ({ ...prev, password: 'Your password is required to verify this change' }))
                    }}
                    placeholder="Admin@123"
                    autoComplete="new-password"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck="false"
                    style={{
                      flex: '1',
                      padding: '10px 14px',
                      border: fieldErrors.password ? '1px solid #dc2626' : '1px solid #d1d5db',
                      borderRight: 'none',
                      borderRadius: '8px 0 0 8px',
                      fontSize: '14px',
                      outline: 'none',
                      boxSizing: 'border-box',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    style={{
                      padding: '10px 14px',
                      border: fieldErrors.password ? '1px solid #dc2626' : '1px solid #d1d5db',
                      borderLeft: 'none',
                      borderRadius: '0 8px 8px 0',
                      background: '#d1d5db',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#6b7280',
                    }}
                  >
                    {showPassword ? <FiEye size={16} /> : <FiEyeOff size={16} />}
                  </button>
                </div>
                {fieldErrors.password ? (
                  <p style={{ fontSize: '12px', color: '#dc2626', marginTop: '4px', marginBottom: 0 }}>{fieldErrors.password}</p>
                ) : (
                  <p style={{ fontSize: '12px', color: '#6b7280', marginTop: '4px' }}>
                    Current admin password is required for security verification
                  </p>
                )}
              </div>
              <Button type="submit" loading={loading}>
                {loading ? 'Sending...' : 'Send Verification Code'}
              </Button>
            </form>
          )}

          {/* Step 2: Verify Old Email OTP */}
          {step === 2 && (
            <form onSubmit={handleVerifyOld} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ padding: '12px', backgroundColor: '#fef3c7', borderRadius: '8px', border: '1px solid #fcd34d' }}>
                <p style={{ margin: 0, fontSize: '13px', color: '#92400e' }}>
                  A 6-digit verification code has been sent to the current company email:<br />
                  <strong>{currentEmail}</strong>
                </p>
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500', fontSize: '13px', color: '#374151' }}>
                  Enter Verification Code<span style={{ color: '#dc2626' }}>*</span>
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={formData.otp}
                  onChange={(e) => { setFormData({ ...formData, otp: e.target.value.replace(/\D/g, '') }); clearFieldError('otp') }}
                  onBlur={() => {
                    if (!formData.otp || !formData.otp.trim()) setFieldErrors((prev) => ({ ...prev, otp: 'Please enter the verification code' }))
                    else if (formData.otp.length !== 6) setFieldErrors((prev) => ({ ...prev, otp: 'Verification code must be 6 digits' }))
                  }}
                  placeholder="000000"
                  style={{
                    width: '100%',
                    padding: '12px 14px',
                    border: fieldErrors.otp ? '1px solid #dc2626' : '1px solid #d1d5db',
                    borderRadius: '8px',
                    fontSize: '24px',
                    fontWeight: '600',
                    letterSpacing: '8px',
                    textAlign: 'center',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
                {fieldErrors.otp ? (
                  <p style={{ fontSize: '12px', color: '#dc2626', marginTop: '4px', marginBottom: 0 }}>{fieldErrors.otp}</p>
                ) : (
                  <p style={{ fontSize: '12px', color: '#6b7280', marginTop: '4px' }}>
                    Code expires in 10 minutes
                  </p>
                )}
              </div>
              <Button type="submit" loading={loading} disabled={!formData.otp || formData.otp.length !== 6}>
                {loading ? 'Verifying...' : 'Verify & Continue'}
              </Button>
              <button
                type="button"
                onClick={handleResendOTP}
                disabled={resendCooldown > 0}
                className="modal-resend-btn"
                style={{
                  width: '100%',
                  minHeight: '44px',
                  padding: '10px 14px',
                  border: 'none',
                  borderRadius: '8px',
                  backgroundColor: 'transparent',
                  cursor: resendCooldown > 0 ? 'not-allowed' : 'pointer',
                  fontSize: '14px',
                  color: resendCooldown > 0 ? '#9ca3af' : '#2563eb',
                  opacity: resendCooldown > 0 ? 0.7 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  whiteSpace: 'nowrap',
                  transition: 'background-color 0.2s',
                }}
              >
                <FiRefreshCw style={{ width: '14px', height: '14px', flexShrink: 0 }} />
                {resendCooldown > 0 ? `Resend Code in ${resendCooldown}s` : 'Resend Verification Code'}
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="modal-cancel-btn"
                style={{
                  width: '100%',
                  padding: '10px',
                  border: '1px solid #d1d5db',
                  borderRadius: '8px',
                  backgroundColor: 'transparent',
                  cursor: 'pointer',
                  fontSize: '14px',
                  color: '#6b7280',
                  transition: 'background-color 0.2s, border-color 0.2s',
                }}
              >
                Cancel
              </button>
            </form>
          )}

          {/* Step 3: Verify New Email OTP */}
          {step === 3 && (
            <form onSubmit={handleVerifyNew} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={{ padding: '12px', backgroundColor: '#d1fae5', borderRadius: '8px', border: '1px solid #6ee7b7' }}>
                <p style={{ margin: 0, fontSize: '13px', color: '#065f46' }}>
                  A 6-digit verification code has been sent to the new company email:<br />
                  <strong>{pendingNewEmail}</strong>
                </p>
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500', fontSize: '13px', color: '#374151' }}>
                  Enter Verification Code<span style={{ color: '#dc2626' }}>*</span>
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={formData.otp}
                  onChange={(e) => { setFormData({ ...formData, otp: e.target.value.replace(/\D/g, '') }); clearFieldError('otp') }}
                  onBlur={() => {
                    if (!formData.otp || !formData.otp.trim()) setFieldErrors((prev) => ({ ...prev, otp: 'Please enter the verification code' }))
                    else if (formData.otp.length !== 6) setFieldErrors((prev) => ({ ...prev, otp: 'Verification code must be 6 digits' }))
                  }}
                  placeholder="000000"
                  style={{
                    width: '100%',
                    padding: '12px 14px',
                    border: fieldErrors.otp ? '1px solid #dc2626' : '1px solid #d1d5db',
                    borderRadius: '8px',
                    fontSize: '24px',
                    fontWeight: '600',
                    letterSpacing: '8px',
                    textAlign: 'center',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
                {fieldErrors.otp ? (
                  <p style={{ fontSize: '12px', color: '#dc2626', marginTop: '4px', marginBottom: 0 }}>{fieldErrors.otp}</p>
                ) : (
                  <p style={{ fontSize: '12px', color: '#6b7280', marginTop: '4px' }}>
                    Code expires in 10 minutes
                  </p>
                )}
              </div>
              <Button type="submit" loading={loading} disabled={!formData.otp || formData.otp.length !== 6}>
                {loading ? 'Updating Email...' : 'Update Email'}
              </Button>
              <button
                type="button"
                onClick={handleResendOTP}
                disabled={resendCooldown > 0}
                className="modal-resend-btn"
                style={{
                  width: '100%',
                  minHeight: '44px',
                  padding: '10px 14px',
                  border: 'none',
                  borderRadius: '8px',
                  backgroundColor: 'transparent',
                  cursor: resendCooldown > 0 ? 'not-allowed' : 'pointer',
                  fontSize: '14px',
                  color: resendCooldown > 0 ? '#9ca3af' : '#2563eb',
                  opacity: resendCooldown > 0 ? 0.7 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  whiteSpace: 'nowrap',
                  transition: 'background-color 0.2s',
                }}
              >
                <FiRefreshCw style={{ width: '14px', height: '14px', flexShrink: 0 }} />
                {resendCooldown > 0 ? `Resend Code in ${resendCooldown}s` : 'Resend Verification Code'}
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="modal-cancel-btn"
                style={{
                  width: '100%',
                  padding: '10px',
                  border: '1px solid #d1d5db',
                  borderRadius: '8px',
                  backgroundColor: 'transparent',
                  cursor: 'pointer',
                  fontSize: '14px',
                  color: '#6b7280',
                  transition: 'background-color 0.2s, border-color 0.2s',
                }}
              >
                Cancel
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}

export default function Settings() {
  const { user, updateProfile, changePassword, api } = useAuth()
  const [activeTab, setActiveTab] = useState('profile')
  const [profileData, setProfileData] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
  })
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })
  const [showPassword, setShowPassword] = useState({
    current: false,
    new: false,
    confirm: false,
  })
  const [profileFieldErrors, setProfileFieldErrors] = useState({})
  const clearProfileFieldError = (field) => {
    setProfileFieldErrors((prev) => {
      const next = { ...prev }
      delete next[field]
      return next
    })
  }
  const [passwordFieldErrors, setPasswordFieldErrors] = useState({})
  const clearPasswordFieldError = (field) => {
    setPasswordFieldErrors((prev) => {
      const next = { ...prev }
      delete next[field]
      return next
    })
  }
  const [preferences, setPreferences] = useState({
    emailNotifications: user?.preferences?.notifications?.email ?? true,
    inAppNotifications: user?.preferences?.notifications?.inApp ?? true,
    timezone: user?.preferences?.timezone || 'Asia/Kolkata',
    language: user?.preferences?.language || 'en',
  })
  const [loading, setLoading] = useState(false)
  const [showEmailModal, setShowEmailModal] = useState(false)
  const [currentEmail, setCurrentEmail] = useState(user?.email || '')

  // Company Profile state
  const [companyLoading, setCompanyLoading] = useState(false)
  const [companySaving, setCompanySaving] = useState(false)
  const [company, setCompany] = useState(null)
  const [companyError, setCompanyError] = useState(null)
  const [showCompanyEmailModal, setShowCompanyEmailModal] = useState(false)
  const [companyFormData, setCompanyFormData] = useState({
    name: '',
    email: '',
    phone: '',
    'address.street': '',
    'address.city': '',
    'address.state': '',
    'address.country': '',
  })
  const [hasCompanyChanges, setHasCompanyChanges] = useState(false)
  const [originalCompanyData, setOriginalCompanyData] = useState(null)
  const [companyFieldErrors, setCompanyFieldErrors] = useState({})

  // Report Scheduling state
  const [schedules, setSchedules] = useState([])
  const [schedulesLoading, setSchedulesLoading] = useState(false)
  const [showScheduleModal, setShowScheduleModal] = useState(false)
  const [editingSchedule, setEditingSchedule] = useState(null)
  const [scheduleSaving, setScheduleSaving] = useState(false)
  const [scheduleForm, setScheduleForm] = useState({
    email: '',
    name: '',
    schedules: ['daily'],
    time: '09:00',
    timezone: 'Asia/Kolkata',
    daysOfWeek: [1],
    daysOfMonth: [1],
    reportTypes: ['overview'],
  })
  const [scheduleErrors, setScheduleErrors] = useState({})
  const [deletingScheduleId, setDeletingScheduleId] = useState(null)
  const [schedulePage, setSchedulePage] = useState(1)
  const schedulePageSize = 6

  // Common timezone list
  const timezones = [
    { value: 'Asia/Kolkata', label: 'IST (UTC+5:30)' },
    { value: 'Asia/Dubai', label: 'GST (UTC+4:00)' },
    { value: 'Asia/Singapore', label: 'SGT (UTC+8:00)' },
    { value: 'Asia/Tokyo', label: 'JST (UTC+9:00)' },
    { value: 'Asia/Shanghai', label: 'CST (UTC+8:00)' },
    { value: 'Asia/Hong_Kong', label: 'HKT (UTC+8:00)' },
    { value: 'Asia/Seoul', label: 'KST (UTC+9:00)' },
    { value: 'Asia/Bangkok', label: 'ICT (UTC+7:00)' },
    { value: 'Asia/Karachi', label: 'PKT (UTC+5:00)' },
    { value: 'Asia/Dhaka', label: 'BST (UTC+6:00)' },
    { value: 'America/New_York', label: 'EST (UTC-5:00)' },
    { value: 'America/Chicago', label: 'CST (UTC-6:00)' },
    { value: 'America/Denver', label: 'MST (UTC-7:00)' },
    { value: 'America/Los_Angeles', label: 'PST (UTC-8:00)' },
    { value: 'Europe/London', label: 'GMT (UTC+0:00)' },
    { value: 'Europe/Paris', label: 'CET (UTC+1:00)' },
    { value: 'Europe/Berlin', label: 'CET (UTC+1:00)' },
    { value: 'Australia/Sydney', label: 'AEST (UTC+10:00)' },
    { value: 'Pacific/Auckland', label: 'NZST (UTC+12:00)' },
  ]

  const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  const reportTypes = [
    { value: 'overview', label: 'Overview' },
    { value: 'sims', label: 'SIM Report' },
    { value: 'recharges', label: 'Recharge Report' },
    { value: 'callLogs', label: 'Call Log Report' },
  ]

  // Fetch schedules on mount for admin role
  useEffect(() => {
    if (user?.role === 'admin') {
      fetchSchedules()
    }
  }, [user?.role])

  const fetchSchedules = async () => {
    try {
      setSchedulesLoading(true)
      const response = await api.get('/report-schedules')
      setSchedules(response.data.data || [])
    } catch (error) {
      showErrorToast(error, 'Failed to load report schedules')
    } finally {
      setSchedulesLoading(false)
    }
  }

  const clearScheduleFieldError = (field) => {
    setScheduleErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  const validateScheduleForm = () => {
    const errors = {}
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!scheduleForm.email.trim()) {
      errors.email = 'Email is required'
    } else if (!emailRegex.test(scheduleForm.email.trim())) {
      errors.email = 'Please enter a valid email'
    }
    if (!scheduleForm.time) {
      errors.time = 'Time is required'
    }
    if (!scheduleForm.schedules || scheduleForm.schedules.length === 0) {
      errors.schedules = 'Select at least one frequency'
    }
    if (scheduleForm.schedules.includes('weekly') && (!scheduleForm.daysOfWeek || scheduleForm.daysOfWeek.length === 0)) {
      errors.daysOfWeek = 'Select at least one day'
    }
    if (scheduleForm.schedules.includes('monthly') && (!scheduleForm.daysOfMonth || scheduleForm.daysOfMonth.length === 0)) {
      errors.daysOfMonth = 'Select at least one date'
    }
    if (!scheduleForm.reportTypes || scheduleForm.reportTypes.length === 0) {
      errors.reportTypes = 'Select at least one report type'
    }
    return errors
  }

  const handleScheduleSubmit = async (e) => {
    e.preventDefault()
    const errors = validateScheduleForm()
    if (Object.keys(errors).length > 0) {
      setScheduleErrors(errors)
      return
    }
    setScheduleSaving(true)
    try {
      if (editingSchedule) {
        await api.put(`/report-schedules/${editingSchedule._id}`, scheduleForm)
        toast.success('Report schedule updated successfully')
      } else {
        await api.post('/report-schedules', scheduleForm)
        toast.success('Report schedule created successfully')
      }
      setShowScheduleModal(false)
      setEditingSchedule(null)
      setScheduleForm({ email: '', name: '', schedules: ['daily'], time: '09:00', timezone: 'Asia/Kolkata', daysOfWeek: [1], daysOfMonth: [1], reportTypes: ['overview'] })
      setScheduleErrors({})
      setSchedulePage(1)
      fetchSchedules()
    } catch (error) {
      const data = error.response?.data
      if (Array.isArray(data?.errors) && data.errors.length > 0) {
        const mapped = {}
        data.errors.forEach((e) => {
          if (e.field === 'email') mapped.email = e.message
          else if (e.field === 'time') mapped.time = e.message
          else if (e.field === 'schedules') mapped.schedules = e.message
          else if (e.field === 'daysOfWeek') mapped.daysOfWeek = e.message
          else if (e.field === 'daysOfMonth') mapped.daysOfMonth = e.message
          else if (e.field === 'reportTypes') mapped.reportTypes = e.message
        })
        if (Object.keys(mapped).length > 0) {
          setScheduleErrors(mapped)
          return
        }
      }
      showErrorToast(error, editingSchedule ? 'Failed to update schedule' : 'Failed to create schedule')
    } finally {
      setScheduleSaving(false)
    }
  }

  const handleToggleSchedule = async (id) => {
    try {
      await api.patch(`/report-schedules/${id}/toggle`)
      fetchSchedules()
    } catch (error) {
      showErrorToast(error, 'Failed to toggle schedule')
    }
  }

  const handleDeleteSchedule = async (id) => {
    try {
      await api.delete(`/report-schedules/${id}`)
      toast.success('Schedule deleted successfully')
      setDeletingScheduleId(null)
      setSchedulePage(1)
      fetchSchedules()
      toast.success('Schedule deleted successfully')
      setDeletingScheduleId(null)
      fetchSchedules()
    } catch (error) {
      showErrorToast(error, 'Failed to delete schedule')
    }
  }

  const handleEditSchedule = (schedule) => {
    setEditingSchedule(schedule)
    setScheduleForm({
      email: schedule.email || '',
      name: schedule.name || '',
      schedules: schedule.schedules || ['daily'],
      time: schedule.time || '09:00',
      timezone: schedule.timezone || 'Asia/Kolkata',
      daysOfWeek: schedule.daysOfWeek || (schedule.dayOfWeek !== undefined ? [schedule.dayOfWeek] : [1]),
      daysOfMonth: schedule.daysOfMonth || (schedule.dayOfMonth !== undefined ? [schedule.dayOfMonth] : [1]),
      reportTypes: schedule.reportTypes || (schedule.reportType ? [schedule.reportType] : ['overview']),
    })
    setScheduleErrors({})
    setShowScheduleModal(true)
  }

  const handleAddSchedule = () => {
    setEditingSchedule(null)
    setScheduleForm({ email: '', name: '', schedules: ['daily'], time: '09:00', timezone: 'Asia/Kolkata', daysOfWeek: [1], daysOfMonth: [1], reportTypes: ['overview'] })
    setScheduleErrors({})
    setShowScheduleModal(true)
  }

  const [testReportSending, setTestReportSending] = useState(false)

  const handleSendTestReport = async () => {
    try {
      setTestReportSending(true)
      console.log('[Test Report] Sending test report request...')
      const response = await api.post('/report-schedules/test')
      console.log('[Test Report] Response:', response.data)
      toast.success('Test report sent to your email')
    } catch (error) {
      console.error('[Test Report] Error:', error)
      console.error('[Test Report] Error response:', error.response?.data)
      const errorMsg = error.response?.data?.message || error.response?.data?.error || error.message || 'Unknown error'
      showErrorToast(error, `Failed to send test report: ${errorMsg}`)
    } finally {
      setTestReportSending(false)
    }
  }

  // Format last sent date
  const formatLastSent = (date) => {
    if (!date) return 'Never'
    const d = new Date(date)
    const now = new Date()
    const diffMs = now - d
    const diffMins = Math.floor(diffMs / 60000)
    if (diffMins < 1) return 'Just now'
    if (diffMins < 60) return `${diffMins}m ago`
    const diffHours = Math.floor(diffMins / 60)
    if (diffHours < 24) return `${diffHours}h ago`
    return d.toLocaleDateString()
  }

  // Fetch company profile on mount (for admin role)
  useEffect(() => {
    if (user?.role === 'admin') {
      fetchCompany()
    }
  }, [user?.role])

  const fetchCompany = async () => {
    try {
      setCompanyLoading(true)
      setCompanyError(null)
      const response = await api.get('/companies/my')
      const companyData = response.data.data
      setCompany(companyData)

      const data = {
        name: companyData.name || '',
        email: companyData.email || '',
        phone: companyData.phone || '',
        'address.street': companyData.address?.street || '',
        'address.city': companyData.address?.city || '',
        'address.state': companyData.address?.state || '',
        'address.country': companyData.address?.country || '',
      }

      setCompanyFormData(data)
      setOriginalCompanyData(data)
    } catch (err) {
      console.error('Failed to fetch company:', err)
      setCompanyError(err.response?.data?.message || 'Failed to load company profile')
    } finally {
      setCompanyLoading(false)
    }
  }

  const handleCompanyChange = (e) => {
    const { name, value } = e.target
    setCompanyFormData((prev) => ({
      ...prev,
      [name]: value,
    }))
    setHasCompanyChanges(true)
    setCompanyFieldErrors((prev) => {
      if (!prev[name]) return prev
      const next = { ...prev }
      delete next[name]
      return next
    })
  }

  const handleCompanyPhoneChange = (phone) => {
    setCompanyFormData((prev) => ({
      ...prev,
      phone,
    }))
    setHasCompanyChanges(true)
    setCompanyFieldErrors((prev) => {
      if (!prev.phone) return prev
      const next = { ...prev }
      delete next.phone
      return next
    })
  }

  const handleProfilePhoneChange = (phone) => {
    setProfileData((prev) => ({
      ...prev,
      phone,
    }))
    clearProfileFieldError('phone')
  }

  const handleCompanySubmit = async (e) => {
    e.preventDefault()

    const errors = {}
    if (!companyFormData.name.trim()) {
      errors.name = 'Company name is required'
    } else if (companyFormData.name.trim().length > 100) {
      errors.name = 'Company name cannot exceed 100 characters'
    }
    const companyPhoneError = validatePhone(companyFormData.phone)
    if (companyPhoneError) errors.phone = companyPhoneError
    // Address validation
    const streetRegex = /^[a-zA-Z0-9\s,.\-/'()#&]*$/
    const cityStateCountryRegex = /^[\p{L}\s\-'.]*$/u
    if (companyFormData['address.street'] && companyFormData['address.street'].length > 200) {
      errors['address.street'] = 'Street address cannot exceed 200 characters'
    } else if (companyFormData['address.street'] && !streetRegex.test(companyFormData['address.street'])) {
      errors['address.street'] = 'Street can only contain letters, numbers, spaces, comma, period, hyphen, slash, apostrophe, parentheses, hash, and ampersand'
    }
    if (companyFormData['address.city'] && !cityStateCountryRegex.test(companyFormData['address.city'])) {
      errors['address.city'] = 'City can only contain letters, spaces, hyphens, apostrophes, and periods'
    } else if (companyFormData['address.city'] && companyFormData['address.city'].length > 50) {
      errors['address.city'] = 'City cannot exceed 50 characters'
    }
    if (companyFormData['address.state'] && !cityStateCountryRegex.test(companyFormData['address.state'])) {
      errors['address.state'] = 'State can only contain letters, spaces, hyphens, apostrophes, and periods'
    } else if (companyFormData['address.state'] && companyFormData['address.state'].length > 50) {
      errors['address.state'] = 'State cannot exceed 50 characters'
    }
    if (companyFormData['address.country'] && !cityStateCountryRegex.test(companyFormData['address.country'])) {
      errors['address.country'] = 'Country can only contain letters, spaces, hyphens, apostrophes, and periods'
    } else if (companyFormData['address.country'] && companyFormData['address.country'].length > 50) {
      errors['address.country'] = 'Country cannot exceed 50 characters'
    }
    if (Object.keys(errors).length > 0) {
      setCompanyFieldErrors(errors)
      return
    }

    setCompanySaving(true)
    try {
      const data = {
        name: companyFormData.name,
        phone: companyFormData.phone,
        address: {
          street: companyFormData['address.street'],
          city: companyFormData['address.city'],
          state: companyFormData['address.state'],
          country: companyFormData['address.country'],
        },
      }

      await api.put('/companies/my', data)
      setCompanyFieldErrors({})
      toast.success('Company profile updated successfully.')
      setHasCompanyChanges(false)

      // Refresh company data
      await fetchCompany()
    } catch (err) {
      const respData = err.response?.data
      if (Array.isArray(respData?.errors) && respData.errors.length > 0) {
        const mapped = {}
        respData.errors.forEach((e) => {
          const key = e.field === 'phone' ? 'phone' :
                      e.field === 'name' ? 'name' : e.field
          if (key) mapped[key] = e.message
        })
        if (Object.keys(mapped).length > 0) {
          setCompanyFieldErrors(mapped)
          return
        }
      }
      toast.error(extractErrorMessage(err, 'Failed to update company profile'))
    } finally {
      setCompanySaving(false)
    }
  }

  const handleCompanyReset = () => {
    if (originalCompanyData) {
      setCompanyFormData(originalCompanyData)
      setHasCompanyChanges(false)
      setCompanyFieldErrors({})
    }
  }

  const handleProfileSubmit = async (e) => {
    e.preventDefault()
    const errors = {}
    if (!profileData.name.trim()) {
      errors.name = 'Full name is required'
    } else if (profileData.name.trim().length < 2) {
      errors.name = 'Name must be at least 2 characters'
    } else if (profileData.name.trim().length > 50) {
      errors.name = 'Name cannot exceed 50 characters'
    } else if (/[0-9]/.test(profileData.name.trim())) {
      errors.name = 'Name cannot contain numbers'
    }
    const phoneError = validatePhone(profileData.phone)
    if (phoneError) errors.phone = phoneError
    if (Object.keys(errors).length > 0) {
      setProfileFieldErrors(errors)
      return
    }
    setProfileFieldErrors({})
    setLoading(true)
    try {
      await updateProfile(profileData)
    } catch (error) {
      const data = error.response?.data
      if (Array.isArray(data?.errors) && data.errors.length > 0) {
        const mapped = {}
        data.errors.forEach((e) => {
          if (e.field === 'name') mapped.name = e.message
          else if (e.field === 'phone' || e.field === 'mobileNumber') mapped.phone = e.message
        })
        if (Object.keys(mapped).length > 0) {
          setProfileFieldErrors(mapped)
          return
        }
      }
      const msg = data?.message || extractErrorMessage(error, 'Failed to update profile')
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  const handlePasswordSubmit = async (e) => {
    e.preventDefault()
    const errors = {}
    if (!passwordData.currentPassword.trim()) {
      errors.currentPassword = 'Current password is required.'
    } else if (passwordData.currentPassword.length < 1) {
      errors.currentPassword = 'Current password is required.'
    }
    if (!passwordData.newPassword) {
      errors.newPassword = 'New password is required.'
    } else if (passwordData.newPassword.length < 8) {
      errors.newPassword = 'New password must be at least 8 characters.'
    } else if (passwordData.newPassword.length > 15) {
      errors.newPassword = 'New password cannot exceed 15 characters.'
    } else if (!/[A-Z]/.test(passwordData.newPassword)) {
      errors.newPassword = 'Password must contain at least one uppercase letter (A-Z).'
    } else if (!/[a-z]/.test(passwordData.newPassword)) {
      errors.newPassword = 'Password must contain at least one lowercase letter (a-z).'
    } else if (!/[0-9]/.test(passwordData.newPassword)) {
      errors.newPassword = 'Password must contain at least one number (0-9).'
    } else if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(passwordData.newPassword)) {
      errors.newPassword = 'Password must contain at least one special character (!@#$%^&*...).'
    }
    if (!passwordData.confirmPassword) {
      errors.confirmPassword = 'Please confirm your new password.'
    } else if (passwordData.newPassword !== passwordData.confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.'
    }
    if (Object.keys(errors).length > 0) {
      setPasswordFieldErrors(errors)
      return
    }
    setLoading(true)
    try {
      await changePassword(passwordData.currentPassword, passwordData.newPassword)
      setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' })
      setPasswordFieldErrors({})
    } catch (error) {
      const data = error.response?.data
      if (data && Array.isArray(data.errors) && data.errors.length > 0) {
        const fieldMap = {}
        data.errors.forEach((err) => {
          const field = err.field || err.param
          if (field === 'currentPassword') fieldMap.currentPassword = err.message
          else if (field === 'newPassword') fieldMap.newPassword = err.message
          else fieldMap.currentPassword = fieldMap.currentPassword || err.message
        })
        if (Object.keys(fieldMap).length > 0) setPasswordFieldErrors(fieldMap)
      } else {
        const msg = data?.message || ''
        if (/incorrect password/i.test(msg)) {
          setPasswordFieldErrors({ currentPassword: 'Incorrect password. Please check and try again.' })
        }
      }
    } finally {
      setLoading(false)
    }
  }

  const handlePreferencesSubmit = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      await updateProfile({ preferences })
      toast.success('Preferences updated')
    } catch (error) {
      // Error handled in AuthContext
    } finally {
      setLoading(false)
    }
  }

  const handleEmailChangeSuccess = (newEmail) => {
    setCurrentEmail(newEmail)
    // Refresh user data from server
    window.location.reload()
  }

  const tabs = [
    { id: 'profile', label: 'Profile', icon: FiUser },
    { id: 'security', label: 'Security', icon: FiLock },
    ...(user?.role === 'admin' ? [{ id: 'company', label: 'Company Profile', icon: FiBriefcase }] : []),
    ...(user?.role === 'admin' ? [{ id: 'reportScheduling', label: 'Report Schedule', icon: FiClock }] : []),
    ...(user?.role === 'admin' ? [{ id: 'cctv', label: 'CCTV Settings', icon: FiCamera }] : []),
  ]

  const renderTabContent = () => {
    switch (activeTab) {
      case 'company':
        // Company Profile tab (admin only)
        if (companyLoading) {
          return (
            <Card>
              <CardBody style={{ display: 'flex', justifyContent: 'center', padding: '48px' }}>
                <Spinner size="lg" />
              </CardBody>
            </Card>
          )
        }

        if (companyError) {
          return (
            <Card>
              <CardBody>
                <div style={{ padding: '48px', textAlign: 'center' }}>
                  <h3 style={{ fontSize: '18px', fontWeight: '600', marginBottom: '8px', color: '#dc2626' }}>Error Loading Company</h3>
                  <p style={{ color: '#6b7280', marginBottom: '16px' }}>{companyError}</p>
                  <Button onClick={fetchCompany}>Try Again</Button>
                </div>
              </CardBody>
            </Card>
          )
        }

        return (
          <Card>
            <CardBody>
              <style>{`
                @media (max-width: 640px) {
                  .company-form-grid { grid-template-columns: 1fr !important; }
                  .company-address-grid { grid-template-columns: 1fr !important; }
                  .company-buttons { flex-direction: column; }
                  .company-buttons button { width: 100%; }
                }
                @media (min-width: 641px) and (max-width: 900px) {
                  .company-address-grid { grid-template-columns: repeat(2, 1fr) !important; }
                }
              `}</style>
              <form onSubmit={handleCompanySubmit} style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                {/* Company Info Section */}
                <div>
                  <h3 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <FiBriefcase style={{ width: '20px', height: '20px', color: '#2563eb' }} />
                    Company Information
                  </h3>
                  <div className="company-form-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px' }}>
                    <div>
                      <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500', fontSize: '13px', color: '#374151' }}>
                        Company Name<span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <input
                        type="text"
                        name="name"
                        value={companyFormData.name}
                        onChange={handleCompanyChange}
                        onBlur={() => {
                          if (!companyFormData.name.trim()) setCompanyFieldErrors((prev) => ({ ...prev, name: 'Company name is required' }))
                          else if (companyFormData.name.trim().length > 100) setCompanyFieldErrors((prev) => ({ ...prev, name: 'Company name cannot exceed 100 characters' }))
                        }}
                        placeholder="Enter company name"
                        style={{
                          width: '100%',
                          padding: '10px 12px',
                          border: companyFieldErrors.name ? '1px solid #dc2626' : '1px solid #d1d5db',
                          borderRadius: '8px',
                          fontSize: '14px',
                          outline: 'none',
                          boxSizing: 'border-box',
                        }}
                      />
                      {companyFieldErrors.name && (
                        <p style={{ fontSize: '12px', color: '#dc2626', marginTop: '4px', marginBottom: 0 }}>{companyFieldErrors.name}</p>
                      )}
                    </div>
                    <div>
                      <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500', fontSize: '13px', color: '#374151' }}>
                        Company Email<span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <div className="company-email-field-wrapper" style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', flexDirection: 'row' }}>
                        <style>{`
                          @media (max-width: 480px) {
                            .company-email-field-wrapper {
                              flex-direction: column !important;
                            }
                            .company-email-field-wrapper .email-input-container {
                              width: 100% !important;
                            }
                            .company-email-field-wrapper button {
                              width: 100% !important;
                            }
                          }
                        `}</style>
                        <div className="email-input-container" style={{ position: 'relative', flex: 1, minWidth: 0 }}>
                          <FiMail style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', width: '16px', height: '16px', color: '#9ca3af' }} />
                          <input
                            type="email"
                            value={companyFormData.email}
                            disabled
                            placeholder="company@example.com"
                            style={{
                              width: '100%',
                              padding: '10px 12px 10px 38px',
                              border: '1px solid #d1d5db',
                              borderRadius: '8px',
                              fontSize: '14px',
                              outline: 'none',
                              boxSizing: 'border-box',
                              backgroundColor: '#f9fafb',
                              color: '#6b7280',
                            }}
                          />
                        </div>
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => setShowCompanyEmailModal(true)}
                          style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
                        >
                          <FiMail style={{ width: '16px', height: '16px', marginRight: '6px' }} />
                          Change
                        </Button>
                      </div>
                      <p style={{ fontSize: '11px', color: '#6b7280', marginTop: '4px' }}>
                        Changing company email requires verification via OTP sent to both old and new emails
                      </p>
                    </div>
                  </div>
                </div>

                {/* Contact Section */}
                <div>
                  <h3 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <FiPhone style={{ width: '20px', height: '20px', color: '#2563eb' }} />
                    Contact Information
                  </h3>
                  <div style={{ width: '100%', maxWidth: '100%' }}>
                    <PhoneInput
                      value={companyFormData.phone}
                      onChange={handleCompanyPhoneChange}
                      onBlur={() => {
                        const err = validatePhone(companyFormData.phone)
                        if (err) setCompanyFieldErrors((prev) => ({ ...prev, phone: err }))
                      }}
                      label="Contact Number"
                      required
                      placeholder="+91 9876543210"
                      error={companyFieldErrors.phone || ''}
                    />
                  </div>
                </div>

                {/* Address Section */}
                <div>
                  <h3 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <FiMapPin style={{ width: '20px', height: '20px', color: '#2563eb' }} />
                    Address
                  </h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div>
                      <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500', fontSize: '13px', color: '#374151' }}>
                        Street Address
                      </label>
                      <input
                        type="text"
                        name="address.street"
                        value={companyFormData['address.street']}
                        onChange={handleCompanyChange}
                        placeholder="e.g., 456 Business Park Drive, Floor 3"
                        maxLength={200}
                        style={{
                          width: '100%',
                          padding: '10px 12px',
                          border: companyFieldErrors['address.street'] ? '1px solid #dc2626' : '1px solid #d1d5db',
                          borderRadius: '8px',
                          fontSize: '14px',
                          outline: 'none',
                          boxSizing: 'border-box',
                        }}
                      />
                      {companyFieldErrors['address.street'] && (
                        <p style={{ fontSize: '12px', color: '#dc2626', marginTop: '4px', marginBottom: 0 }}>{companyFieldErrors['address.street']}</p>
                      )}
                    </div>
                    <div className="company-address-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
                      <div>
                        <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500', fontSize: '13px', color: '#374151' }}>
                          City
                        </label>
                        <input
                          type="text"
                          name="address.city"
                          value={companyFormData['address.city']}
                          onChange={handleCompanyChange}
                          placeholder="Chicago"
                          maxLength={50}
                          style={{
                            width: '100%',
                            padding: '10px 12px',
                            border: companyFieldErrors['address.city'] ? '1px solid #dc2626' : '1px solid #d1d5db',
                            borderRadius: '8px',
                            fontSize: '14px',
                            outline: 'none',
                            boxSizing: 'border-box',
                          }}
                        />
                        {companyFieldErrors['address.city'] && (
                          <p style={{ fontSize: '12px', color: '#dc2626', marginTop: '4px', marginBottom: 0 }}>{companyFieldErrors['address.city']}</p>
                        )}
                      </div>
                      <div>
                        <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500', fontSize: '13px', color: '#374151' }}>
                          State/Province
                        </label>
                        <input
                          type="text"
                          name="address.state"
                          value={companyFormData['address.state']}
                          onChange={handleCompanyChange}
                          placeholder="Illinois"
                          maxLength={50}
                          style={{
                            width: '100%',
                            padding: '10px 12px',
                            border: companyFieldErrors['address.state'] ? '1px solid #dc2626' : '1px solid #d1d5db',
                            borderRadius: '8px',
                            fontSize: '14px',
                            outline: 'none',
                            boxSizing: 'border-box',
                          }}
                        />
                        {companyFieldErrors['address.state'] && (
                          <p style={{ fontSize: '12px', color: '#dc2626', marginTop: '4px', marginBottom: 0 }}>{companyFieldErrors['address.state']}</p>
                        )}
                      </div>
                      <div>
                        <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500', fontSize: '13px', color: '#374151' }}>
                          Country
                        </label>
                        <select
                          name="address.country"
                          value={companyFormData['address.country']}
                          onChange={handleCompanyChange}
                          style={{
                            width: '100%',
                            padding: '10px 12px',
                            border: companyFieldErrors['address.country'] ? '1px solid #dc2626' : '1px solid #d1d5db',
                            borderRadius: '8px',
                            fontSize: '14px',
                            outline: 'none',
                            boxSizing: 'border-box',
                            backgroundColor: '#fff',
                            cursor: 'pointer',
                          }}
                        >
                          <option value="">Select Country</option>
                          {countryList.map((country) => (
                            <option key={country} value={country}>{country}</option>
                          ))}
                        </select>
                        {companyFieldErrors['address.country'] && (
                          <p style={{ fontSize: '12px', color: '#dc2626', marginTop: '4px', marginBottom: 0 }}>{companyFieldErrors['address.country']}</p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Subscription Info (Read-only) */}
                {company && (
                  <div style={{ backgroundColor: '#f9fafb', borderRadius: '12px', padding: '20px', border: '1px solid #e5e7eb' }}>
                    <h3 style={{ fontSize: '14px', fontWeight: '600', marginBottom: '12px', color: '#374151' }}>
                      Subscription Details
                    </h3>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '16px' }}>
                      <div>
                        <p style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Current Plan</p>
                        <p style={{ fontSize: '14px', fontWeight: '600', color: '#111827' }}>
                          {company.planDetails?.name || company.plan || 'N/A'}
                        </p>
                      </div>
                      <div>
                        <p style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Subscription Status</p>
                        <p style={{ fontSize: '14px', fontWeight: '600', color: company.subscriptionStatus === 'expired' ? '#dc2626' : '#16a34a' }}>
                          {company.subscriptionStatus === 'expired' ? 'Expired' : 'Active'}
                        </p>
                      </div>
                      <div>
                        <p style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Valid Until</p>
                        <p style={{ fontSize: '14px', fontWeight: '500', color: '#111827' }}>
                          {company.subscriptionEndDate ? formatDate(company.subscriptionEndDate) : 'N/A'}
                        </p>
                      </div>
                    </div>
                    <p style={{ fontSize: '11px', color: '#9ca3af', marginTop: '12px', marginBottom: 0 }}>
                      Contact support to upgrade your subscription or make changes to your plan.
                    </p>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="company-buttons" style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                  {hasCompanyChanges && (
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={handleCompanyReset}
                      disabled={companySaving}
                      icon={FiRefreshCw}
                    >
                      Reset
                    </Button>
                  )}
                  <Button
                    type="submit"
                    loading={companySaving}
                    disabled={!hasCompanyChanges}
                    icon={FiSave}
                  >
                    {companySaving ? 'Saving...' : 'Save Changes'}
                  </Button>
                </div>
              </form>
            </CardBody>
          </Card>
        )

      case 'profile':
        return (
          <Card>
            <CardBody>
              <h3 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '16px' }}>Profile Information</h3>
              <form onSubmit={handleProfileSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                {/* <div>
                  <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500', fontSize: '13px', color: '#374151' }}>
                    Full Name<span style={{ color: '#dc2626' }}>*</span>
                  </label>
                  <input
                    type="text"
                    value={profileData.name}
                    placeholder='Mohit Patil'
                    onChange={(e) => {
                      setProfileData({ ...profileData, name: e.target.value })
                      clearProfileFieldError('name')
                    }}
                    onBlur={() => {
                      if (!profileData.name.trim()) setProfileFieldErrors((prev) => ({ ...prev, name: 'Full name is required' }))
                      else if (profileData.name.trim().length > 50) setProfileFieldErrors((prev) => ({ ...prev, name: 'Name cannot exceed 50 characters' }))
                    }}
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      border: profileFieldErrors.name ? '1px solid #dc2626' : '1px solid #d1d5db',
                      borderRadius: '8px',
                      fontSize: '14px',
                      outline: 'none',
                      boxSizing: 'border-box',
                    }}
                  />
                  {profileFieldErrors.name && (
                    <p style={{ fontSize: '12px', color: '#dc2626', marginTop: '4px', marginBottom: 0 }}>{profileFieldErrors.name}</p>
                  )}
                </div> */}
                <div>
  <label
    style={{
      display: 'block',
      marginBottom: '6px',
      fontWeight: '500',
      fontSize: '13px',
      color: '#374151',
    }}
  >
    Full Name<span style={{ color: '#dc2626' }}>*</span>
  </label>

  <input
    type="text"
    value={profileData.name}
    maxLength={50}
    placeholder="Mohit Patil"
    onChange={(e) => {
      const filtered = e.target.value.replace(/[0-9]/g, '')
      setProfileData({
        ...profileData,
        name: filtered,
      });

      clearProfileFieldError('name');
    }}
    onBlur={() => {
      if (!profileData.name.trim()) {
        setProfileFieldErrors((prev) => ({
          ...prev,
          name: 'Full name is required',
        }));
      } else if (profileData.name.trim().length < 2) {
        setProfileFieldErrors((prev) => ({
          ...prev,
          name: 'Name must be at least 2 characters',
        }));
      } else if (profileData.name.trim().length > 50) {
        setProfileFieldErrors((prev) => ({
          ...prev,
          name: 'Name cannot exceed 50 characters',
        }));
      } else if (/[0-9]/.test(profileData.name.trim())) {
        setProfileFieldErrors((prev) => ({
          ...prev,
          name: 'Name cannot contain numbers',
        }));
      }
    }}
    style={{
      width: '100%',
      padding: '10px 14px',
      border: profileFieldErrors.name
        ? '1px solid #dc2626'
        : '1px solid #d1d5db',
      borderRadius: '8px',
      fontSize: '14px',
      outline: 'none',
      boxSizing: 'border-box',
    }}
  />

  {profileFieldErrors.name && (
    <p
      style={{
        fontSize: '12px',
        color: '#dc2626',
        marginTop: '4px',
        marginBottom: '0',
      }}
    >
      {profileFieldErrors.name}
    </p>
  )}

  <p
    style={{
      fontSize: '12px',
      color: '#6b7280',
      textAlign: 'right',
      marginTop: '4px',
      marginBottom: '0',
    }}
  >
    {profileData.name.length}/50
  </p>
</div>
                <div>
                  <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500', fontSize: '13px', color: '#374151' }}>
                    Email ID
                  </label>
                  <div className="email-field-wrapper" style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', flexDirection: 'row' }}>
                    <style>{`
                      @media (max-width: 480px) {
                        .email-field-wrapper {
                          flex-direction: column !important;
                        }
                        .email-field-wrapper input {
                          width: 100% !important;
                        }
                        .email-field-wrapper button {
                          width: 100% !important;
                        }
                      }
                    `}</style>
                    <input
                      type="email"
                      value={currentEmail}
                      disabled
                      style={{
                        flex: 1,
                        minWidth: 0,
                        padding: '10px 14px',
                        border: '1px solid #d1d5db',
                        borderRadius: '8px',
                        fontSize: '14px',
                        backgroundColor: '#f9fafb',
                        outline: 'none',
                        boxSizing: 'border-box',
                      }}
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setShowEmailModal(true)}
                      style={{ whiteSpace: 'nowrap', flexShrink: 0 }}
                    >
                      <FiMail style={{ width: '16px', height: '16px', marginRight: '6px' }} />
                      Change
                    </Button>
                  </div>
                  <p style={{ fontSize: '12px', color: '#6b7280', marginTop: '4px' }}>
                    Click "Change" to update your Email ID with verification.
                  </p>
                </div>
                <div>
                  <PhoneInput
                    value={profileData.phone}
                    onChange={handleProfilePhoneChange}
                    onBlur={() => {
                      const err = validatePhone(profileData.phone)
                      if (err) setProfileFieldErrors((prev) => ({ ...prev, phone: err }))
                    }}
                    label="Contact Number"
                    required
                    placeholder="9356080318"
                    error={profileFieldErrors.phone || ''}
                  />
                </div>
                <Button type="submit" loading={loading}>
                  {loading ? 'Saving...' : 'Save Changes'}
                </Button>
              </form>
            </CardBody>
          </Card>
        )
      case 'security':
        return (
          <Card>
            <CardBody>
              <h3 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '16px' }}>Change Password</h3>
              <form onSubmit={handlePasswordSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500', fontSize: '13px', color: '#374151' }}>
                    Current Password<span style={{ color: '#dc2626' }}>*</span>
                  </label>
                  <div style={{ display: 'flex', gap: '0' }}>
                    <input
                      type={showPassword.current ? 'text' : 'password'}
                      value={passwordData.currentPassword}
                      placeholder='Admin@1234'
                      maxLength={15}
                      autoComplete="off"
                      onChange={(e) => {
                        setPasswordData({ ...passwordData, currentPassword: e.target.value })
                        clearPasswordFieldError('currentPassword')
                      }}
                      onBlur={() => {
                        if (!passwordData.currentPassword.trim()) setPasswordFieldErrors((prev) => ({ ...prev, currentPassword: 'Current password is required.' }))
                      }}
                      style={{
                        flex: '1',
                        padding: '10px 14px',
                        border: passwordFieldErrors.currentPassword ? '1px solid #dc2626' : '1px solid #d1d5db',
                        borderRight: 'none',
                        borderRadius: '8px 0 0 8px',
                        fontSize: '14px',
                        outline: 'none',
                        boxSizing: 'border-box',
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword({ ...showPassword, current: !showPassword.current })}
                      style={{
                        padding: '10px 14px',
                        border: passwordFieldErrors.currentPassword ? '1px solid #dc2626' : '1px solid #d1d5db',
                        borderLeft: 'none',
                        borderRadius: '0 8px 8px 0',
                        background: '#d1d5db',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#6b7280',
                      }}
                    >
                      {showPassword.current ? <FiEye style={{ width: '18px', height: '18px' }} /> : <FiEyeOff style={{ width: '18px', height: '18px' }} />}
                    </button>
                  </div>
                  {passwordFieldErrors.currentPassword && (
                    <p style={{ fontSize: '12px', color: '#dc2626', marginTop: '4px' }}>{passwordFieldErrors.currentPassword}</p>
                  )}
                </div>
                <div>
                  <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500', fontSize: '13px', color: '#374151' }}>
                    New Password<span style={{ color: '#dc2626' }}>*</span>
                  </label>
                  <div style={{ display: 'flex', gap: '0' }}>
                    <input
                      type={showPassword.new ? 'text' : 'password'}
                      value={passwordData.newPassword}
                      placeholder='John@1234'
                      maxLength={15}
                      autoComplete="new-password"
                      onChange={(e) => {
                        setPasswordData({ ...passwordData, newPassword: e.target.value })
                        clearPasswordFieldError('newPassword')
                      }}
                      onBlur={() => {
                        if (!passwordData.newPassword) setPasswordFieldErrors((prev) => ({ ...prev, newPassword: 'New password is required.' }))
                        else if (passwordData.newPassword.length < 8) setPasswordFieldErrors((prev) => ({ ...prev, newPassword: 'New password must be at least 8 characters.' }))
                        else if (passwordData.newPassword.length > 15) setPasswordFieldErrors((prev) => ({ ...prev, newPassword: 'New password cannot exceed 15 characters.' }))
                        else if (!/[A-Z]/.test(passwordData.newPassword)) setPasswordFieldErrors((prev) => ({ ...prev, newPassword: 'Password must contain at least one uppercase letter (A-Z).' }))
                        else if (!/[a-z]/.test(passwordData.newPassword)) setPasswordFieldErrors((prev) => ({ ...prev, newPassword: 'Password must contain at least one lowercase letter (a-z).' }))
                        else if (!/[0-9]/.test(passwordData.newPassword)) setPasswordFieldErrors((prev) => ({ ...prev, newPassword: 'Password must contain at least one number (0-9).' }))
                        else if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(passwordData.newPassword)) setPasswordFieldErrors((prev) => ({ ...prev, newPassword: 'Password must contain at least one special character (!@#$%^&*...).' }))
                      }}
                      style={{
                        flex: '1',
                        padding: '10px 14px',
                        border: passwordFieldErrors.newPassword ? '1px solid #dc2626' : '1px solid #d1d5db',
                        borderRight: 'none',
                        borderRadius: '8px 0 0 8px',
                        fontSize: '14px',
                        outline: 'none',
                        boxSizing: 'border-box',
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword({ ...showPassword, new: !showPassword.new })}
                      style={{
                        padding: '10px 14px',
                        border: passwordFieldErrors.newPassword ? '1px solid #dc2626' : '1px solid #d1d5db',
                        borderLeft: 'none',
                        borderRadius: '0 8px 8px 0',
                        background: '#d1d5db',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#6b7280',
                      }}
                    >
                      {showPassword.new ? <FiEye style={{ width: '18px', height: '18px' }} /> : <FiEyeOff style={{ width: '18px', height: '18px' }} />}
                    </button>
                  </div>
                  {passwordFieldErrors.newPassword ? (
                    <p style={{ fontSize: '12px', color: '#dc2626', marginTop: '4px' }}>{passwordFieldErrors.newPassword}</p>
                  ) : (
                    <p style={{ fontSize: '12px', color: '#6b7280', marginTop: '4px' }}>
                      {passwordData.newPassword.length > 0
                        ? `${passwordData.newPassword.length}/15 characters`
                        : '8-15 characters with uppercase, lowercase, number & special character'}
                    </p>
                  )}
                </div>
                <div>
                  <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500', fontSize: '13px', color: '#374151' }}>
                    Confirm New Password<span style={{ color: '#dc2626' }}>*</span>
                  </label>
                  <div style={{ display: 'flex', gap: '0' }}>
                    <input
                      type={showPassword.confirm ? 'text' : 'password'}
                      value={passwordData.confirmPassword}
                      placeholder='John@1234'
                      maxLength={15}
                      onChange={(e) => {
                        setPasswordData({ ...passwordData, confirmPassword: e.target.value })
                        clearPasswordFieldError('confirmPassword')
                      }}
                      onBlur={() => {
                        if (!passwordData.confirmPassword) setPasswordFieldErrors((prev) => ({ ...prev, confirmPassword: 'Please confirm your new password.' }))
                        else if (passwordData.newPassword !== passwordData.confirmPassword) setPasswordFieldErrors((prev) => ({ ...prev, confirmPassword: 'Passwords do not match.' }))
                      }}
                      style={{
                        flex: '1',
                        padding: '10px 14px',
                        border: passwordFieldErrors.confirmPassword ? '1px solid #dc2626' : '1px solid #d1d5db',
                        borderRight: 'none',
                        borderRadius: '8px 0 0 8px',
                        fontSize: '14px',
                        outline: 'none',
                        boxSizing: 'border-box',
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword({ ...showPassword, confirm: !showPassword.confirm })}
                      style={{
                        padding: '10px 14px',
                        border: passwordFieldErrors.confirmPassword ? '1px solid #dc2626' : '1px solid #d1d5db',
                        borderLeft: 'none',
                        borderRadius: '0 8px 8px 0',
                        background: '#d1d5db',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#6b7280',
                      }}
                    >
                      {showPassword.confirm ? <FiEye style={{ width: '18px', height: '18px' }} /> : <FiEyeOff style={{ width: '18px', height: '18px' }} />}
                    </button>
                  </div>
                  {passwordFieldErrors.confirmPassword && (
                    <p style={{ fontSize: '12px', color: '#dc2626', marginTop: '4px' }}>{passwordFieldErrors.confirmPassword}</p>
                  )}
                </div>
                <Button type="submit" loading={loading}>
                  {loading ? 'Changing...' : 'Change Password'}
                </Button>
              </form>
            </CardBody>
          </Card>
        )
      case 'reportScheduling':
        return (
          <Card>
            <CardBody>
              {/* Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <h3 style={{ fontSize: '16px', fontWeight: '600', color: '#111827' }}>Report Scheduling</h3>
                  <p style={{ fontSize: '13px', color: '#6b7280', marginTop: '4px' }}>Configure automated report delivery to your email recipients</p>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <Button
                    type="button"
                    onClick={handleSendTestReport}
                    icon={FiSend}
                    loading={testReportSending}
                    style={{ backgroundColor: '#057a55', color: '#fff' }}
                  >
                    {testReportSending ? 'Sending...' : 'Send Test Report'}
                  </Button>
                  <Button
                    type="button"
                    onClick={handleAddSchedule}
                    icon={FiPlus}
                  >
                    Add Recipient
                  </Button>
                </div>
              </div>

              {/* Schedules List */}
              {schedulesLoading ? (
                <div style={{ display: 'flex', justifyContent: 'center', padding: '48px' }}>
                  <Spinner size="lg" />
                </div>
              ) : schedules.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '48px 24px' }}>
                  <FiClock style={{ width: '48px', height: '48px', color: '#d1d5db', margin: '0 auto 16px' }} />
                  <p style={{ fontSize: '14px', color: '#6b7280', marginBottom: '8px' }}>No report schedules configured</p>
                  <p style={{ fontSize: '13px', color: '#9ca3af' }}>Add a recipient to start receiving automated reports</p>
                </div>
              ) : (
                <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '12px' }}>
                  {schedules.slice((schedulePage - 1) * schedulePageSize, schedulePage * schedulePageSize).map((schedule) => (
                    <div
                      key={schedule._id}
                      style={{
                        border: '1px solid #e5e7eb',
                        borderRadius: '12px',
                        padding: '16px 20px',
                        backgroundColor: schedule.isActive ? '#ffffff' : '#f9fafb',
                        opacity: schedule.isActive ? 1 : 0.7,
                        transition: 'all 0.2s',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
                        {/* Left: Recipient Info */}
                        <div style={{ flex: 1, minWidth: '200px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px', flexWrap: 'wrap' }}>
                            <span style={{ fontSize: '14px', fontWeight: '600', color: '#111827' }}>
                              {schedule.name || schedule.email.split('@')[0]}
                            </span>
                            {(schedule.reportTypes || (schedule.reportType ? [schedule.reportType] : [])).map((rt) => (
                              <span key={rt} style={{
                                fontSize: '11px',
                                fontWeight: '500',
                                padding: '2px 8px',
                                borderRadius: '12px',
                                backgroundColor: '#f0f9ff',
                                color: '#0369a1',
                              }}>
                                {reportTypes.find(r => r.value === rt)?.label || rt}
                              </span>
                            ))}
                          </div>
                          <p style={{ fontSize: '13px', color: '#6b7280', marginBottom: '2px' }}>{schedule.email}</p>
                          {schedule.lastSentAt && (
                            <p style={{ fontSize: '11px', color: schedule.lastSendStatus === 'success' ? '#057a55' : '#dc2626', marginTop: '4px' }}>
                              Last sent: {formatLastSent(schedule.lastSentAt)}
                              {schedule.lastSendStatus === 'failed' && ' (failed)'}
                            </p>
                          )}
                        </div>

                        {/* Right: Actions */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          {/* Toggle Switch */}
                          <button
                            onClick={() => handleToggleSchedule(schedule._id)}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                              padding: '6px 12px',
                              borderRadius: '8px',
                              border: 'none',
                              cursor: 'pointer',
                              backgroundColor: schedule.isActive ? '#ecfdf5' : '#f3f4f6',
                              color: schedule.isActive ? '#057a55' : '#6b7280',
                              fontSize: '13px',
                              fontWeight: '500',
                              transition: 'all 0.2s',
                            }}
                          >
                            <div style={{
                              width: '36px',
                              height: '20px',
                              borderRadius: '10px',
                              backgroundColor: schedule.isActive ? '#22c55e' : '#d1d5db',
                              position: 'relative',
                              transition: 'background-color 0.2s',
                            }}>
                              <div style={{
                                width: '16px',
                                height: '16px',
                                borderRadius: '50%',
                                backgroundColor: '#ffffff',
                                position: 'absolute',
                                top: '2px',
                                left: schedule.isActive ? '18px' : '2px',
                                transition: 'left 0.2s',
                                boxShadow: '0 1px 2px rgba(0,0,0,0.1)',
                              }} />
                            </div>
                            {schedule.isActive ? 'Active' : 'Paused'}
                          </button>

                          {/* Edit Button */}
                          <button
                            onClick={() => handleEditSchedule(schedule)}
                            style={{
                              padding: '6px 10px',
                              borderRadius: '8px',
                              border: '1px solid #d1d5db',
                              backgroundColor: '#ffffff',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px',
                              fontSize: '13px',
                              color: '#374151',
                              transition: 'all 0.2s',
                            }}
                          >
                            <FiEdit2 style={{ width: '14px', height: '14px' }} />
                            Edit
                          </button>

                          {/* Delete Button */}
                          <button
                            onClick={() => setDeletingScheduleId(schedule._id)}
                            style={{
                              padding: '6px 10px',
                              borderRadius: '8px',
                              border: '1px solid #fecaca',
                              backgroundColor: '#ffffff',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px',
                              fontSize: '13px',
                              color: '#dc2626',
                              transition: 'all 0.2s',
                            }}
                          >
                            <FiTrash2 style={{ width: '14px', height: '14px' }} />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                {/* Pagination */}
                {schedules.length > schedulePageSize && (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginTop: '20px' }}>
                    <button
                      onClick={() => setSchedulePage((p) => Math.max(1, p - 1))}
                      disabled={schedulePage === 1}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '8px',
                        border: '1px solid #d1d5db',
                        backgroundColor: schedulePage === 1 ? '#f9fafb' : '#ffffff',
                        color: schedulePage === 1 ? '#9ca3af' : '#374151',
                        cursor: schedulePage === 1 ? 'not-allowed' : 'pointer',
                        fontSize: '13px',
                        fontWeight: '500',
                      }}
                    >
                      ← Prev
                    </button>
                    {Array.from({ length: Math.ceil(schedules.length / schedulePageSize) }, (_, i) => i + 1).map((page) => (
                      <button
                        key={page}
                        onClick={() => setSchedulePage(page)}
                        style={{
                          width: '32px',
                          height: '32px',
                          borderRadius: '8px',
                          border: page === schedulePage ? '1px solid #2563eb' : '1px solid #d1d5db',
                          backgroundColor: page === schedulePage ? '#2563eb' : '#ffffff',
                          color: page === schedulePage ? '#ffffff' : '#374151',
                          cursor: 'pointer',
                          fontSize: '13px',
                          fontWeight: page === schedulePage ? '600' : '400',
                        }}
                      >
                        {page}
                      </button>
                    ))}
                    <button
                      onClick={() => setSchedulePage((p) => Math.min(Math.ceil(schedules.length / schedulePageSize), p + 1))}
                      disabled={schedulePage === Math.ceil(schedules.length / schedulePageSize)}
                      style={{
                        padding: '6px 12px',
                        borderRadius: '8px',
                        border: '1px solid #d1d5db',
                        backgroundColor: schedulePage === Math.ceil(schedules.length / schedulePageSize) ? '#f9fafb' : '#ffffff',
                        color: schedulePage === Math.ceil(schedules.length / schedulePageSize) ? '#9ca3af' : '#374151',
                        cursor: schedulePage === Math.ceil(schedules.length / schedulePageSize) ? 'not-allowed' : 'pointer',
                        fontSize: '13px',
                        fontWeight: '500',
                      }}
                    >
                      Next →
                    </button>
                  </div>
                )}
              </>
              )}

              {/* Delete Confirmation Modal */}
              {deletingScheduleId && (
                <div
                  style={{
                    position: 'fixed',
                    inset: 0,
                    backgroundColor: 'rgba(0, 0, 0, 0.5)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 50,
                  }}
                  onClick={() => setDeletingScheduleId(null)}
                >
                  <div
                    style={{
                      backgroundColor: '#ffffff',
                      borderRadius: '12px',
                      width: '100%',
                      maxWidth: '400px',
                      padding: '24px',
                    }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <h3 style={{ fontSize: '16px', fontWeight: '600', color: '#111827', marginBottom: '12px' }}>Delete Schedule</h3>
                    <p style={{ fontSize: '14px', color: '#6b7280', marginBottom: '24px' }}>
                      Are you sure you want to delete this report schedule? This action cannot be undone.
                    </p>
                    <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
                      <button
                        onClick={() => setDeletingScheduleId(null)}
                        style={{
                          padding: '8px 16px',
                          borderRadius: '8px',
                          border: '1px solid #d1d5db',
                          backgroundColor: '#ffffff',
                          cursor: 'pointer',
                          fontSize: '14px',
                          color: '#6b7280',
                        }}
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => handleDeleteSchedule(deletingScheduleId)}
                        style={{
                          padding: '8px 16px',
                          borderRadius: '8px',
                          border: 'none',
                          backgroundColor: '#dc2626',
                          cursor: 'pointer',
                          fontSize: '14px',
                          color: '#ffffff',
                          fontWeight: '500',
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Add/Edit Schedule Modal */}
              {showScheduleModal && (
                <div
                  style={{
                    position: 'fixed',
                    inset: 0,
                    backgroundColor: 'rgba(0, 0, 0, 0.5)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 50,
                  }}
                  onClick={() => { setShowScheduleModal(false); setEditingSchedule(null) }}
                >
                  <div
                    style={{
                      backgroundColor: '#ffffff',
                      borderRadius: '12px',
                      width: '100%',
                      maxWidth: '500px',
                      maxHeight: '90vh',
                      overflow: 'auto',
                    }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {/* Modal Header */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 24px', borderBottom: '1px solid #e5e7eb' }}>
                      <h2 style={{ fontSize: '18px', fontWeight: '600', margin: 0 }}>
                        {editingSchedule ? 'Edit Report Schedule' : 'Add Report Recipient'}
                      </h2>
                      <button
                        onClick={() => { setShowScheduleModal(false); setEditingSchedule(null) }}
                        className="modal-close-btn"
                        style={{ padding: '8px', borderRadius: '8px', border: 'none', background: 'transparent', cursor: 'pointer', transition: 'background-color 0.2s' }}
                      >
                        <FiX style={{ width: '20px', height: '20px' }} />
                      </button>
                    </div>

                    {/* Modal Content */}
                    <form onSubmit={handleScheduleSubmit} style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      {/* Email */}
                      <div>
                        <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500', fontSize: '13px', color: '#374151' }}>
                          Email Address<span style={{ color: '#dc2626' }}>*</span>
                        </label>
                        <input
                          type="email"
                          value={scheduleForm.email}
                          onChange={(e) => { setScheduleForm({ ...scheduleForm, email: e.target.value }); clearScheduleFieldError('email') }}
                          placeholder="recipient@example.com"
                          style={{
                            width: '100%',
                            padding: '10px 14px',
                            border: scheduleErrors.email ? '1px solid #dc2626' : '1px solid #d1d5db',
                            borderRadius: '8px',
                            fontSize: '14px',
                            outline: 'none',
                            boxSizing: 'border-box',
                          }}
                        />
                        {scheduleErrors.email && (
                          <p style={{ fontSize: '12px', color: '#dc2626', marginTop: '4px', marginBottom: 0 }}>{scheduleErrors.email}</p>
                        )}
                      </div>

                      {/* Name */}
                      <div>
                        <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500', fontSize: '13px', color: '#374151' }}>
                          Recipient Name <span style={{ color: '#9ca3af' }}>(optional)</span>
                        </label>
                        <input
                          type="text"
                          value={scheduleForm.name}
                          onChange={(e) => setScheduleForm({ ...scheduleForm, name: e.target.value })}
                          placeholder="John Doe"
                          maxLength={100}
                          style={{
                            width: '100%',
                            padding: '10px 14px',
                            border: '1px solid #d1d5db',
                            borderRadius: '8px',
                            fontSize: '14px',
                            outline: 'none',
                            boxSizing: 'border-box',
                          }}
                        />
                      </div>

                      {/* Schedule Frequency — Multi-select checkboxes */}
                      <div>
                        <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500', fontSize: '13px', color: '#374151' }}>
                          Frequency<span style={{ color: '#dc2626' }}>*</span>
                        </label>
                        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                          {[{ value: 'daily', label: 'Daily' }, { value: 'weekly', label: 'Weekly' }, { value: 'monthly', label: 'Monthly' }].map((opt) => (
                            <label key={opt.value} style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '14px', color: '#374151' }}>
                              <input
                                type="checkbox"
                                checked={scheduleForm.schedules.includes(opt.value)}
                                onChange={(e) => {
                                  const checked = e.target.checked
                                  const updated = checked
                                    ? [...scheduleForm.schedules, opt.value]
                                    : scheduleForm.schedules.filter((s) => s !== opt.value)
                                  if (updated.length === 0) return
                                  setScheduleForm({ ...scheduleForm, schedules: updated })
                                  clearScheduleFieldError('schedules')
                                }}
                                style={{ width: '16px', height: '16px', accentColor: '#2563eb' }}
                              />
                              {opt.label}
                            </label>
                          ))}
                        </div>
                        {scheduleErrors.schedules && (
                          <p style={{ fontSize: '12px', color: '#dc2626', marginTop: '4px', marginBottom: 0 }}>{scheduleErrors.schedules}</p>
                        )}
                      </div>

                      {/* Time */}
                      <div>
                        <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500', fontSize: '13px', color: '#374151' }}>
                          Time<span style={{ color: '#dc2626' }}>*</span>
                        </label>
                        <input
                          type="time"
                          value={scheduleForm.time}
                          onChange={(e) => { setScheduleForm({ ...scheduleForm, time: e.target.value }); clearScheduleFieldError('time') }}
                          style={{
                            width: '100%',
                            padding: '10px 14px',
                            border: scheduleErrors.time ? '1px solid #dc2626' : '1px solid #d1d5db',
                            borderRadius: '8px',
                            fontSize: '14px',
                            outline: 'none',
                            boxSizing: 'border-box',
                          }}
                        />
                        {scheduleErrors.time && (
                          <p style={{ fontSize: '12px', color: '#dc2626', marginTop: '4px', marginBottom: 0 }}>{scheduleErrors.time}</p>
                        )}
                      </div>

                      {/* Timezone */}
                      <div>
                        <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500', fontSize: '13px', color: '#374151' }}>
                          Timezone
                        </label>
                        <select
                          value={scheduleForm.timezone}
                          onChange={(e) => setScheduleForm({ ...scheduleForm, timezone: e.target.value })}
                          style={{
                            width: '100%',
                            padding: '10px 14px',
                            border: '1px solid #d1d5db',
                            borderRadius: '8px',
                            fontSize: '14px',
                            outline: 'none',
                            boxSizing: 'border-box',
                            backgroundColor: '#fff',
                            cursor: 'pointer',
                          }}
                        >
                          {timezones.map((tz) => (
                            <option key={tz.value} value={tz.value}>{tz.label} — {tz.value}</option>
                          ))}
                        </select>
                      </div>

                      {/* Conditional: Days of Week (when weekly is selected) */}
                      {scheduleForm.schedules.includes('weekly') && (
                        <div>
                          <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500', fontSize: '13px', color: '#374151' }}>
                            Days of Week<span style={{ color: '#dc2626' }}>*</span>
                          </label>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                            {daysOfWeek.map((day, index) => (
                              <label key={index} style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: '4px',
                                cursor: 'pointer',
                                fontSize: '13px',
                                color: '#374151',
                                padding: '6px 10px',
                                borderRadius: '6px',
                                border: `1px solid ${scheduleForm.daysOfWeek.includes(index) ? '#2563eb' : '#d1d5db'}`,
                                backgroundColor: scheduleForm.daysOfWeek.includes(index) ? '#eff6ff' : '#ffffff',
                                transition: 'all 0.15s',
                              }}>
                                <input
                                  type="checkbox"
                                  checked={scheduleForm.daysOfWeek.includes(index)}
                                  onChange={(e) => {
                                    const checked = e.target.checked
                                    const updated = checked
                                      ? [...scheduleForm.daysOfWeek, index]
                                      : scheduleForm.daysOfWeek.filter((d) => d !== index)
                                    setScheduleForm({ ...scheduleForm, daysOfWeek: updated })
                                    clearScheduleFieldError('daysOfWeek')
                                  }}
                                  style={{ width: '14px', height: '14px', accentColor: '#2563eb' }}
                                />
                                {day.substring(0, 3)}
                              </label>
                            ))}
                          </div>
                          {scheduleErrors.daysOfWeek && (
                            <p style={{ fontSize: '12px', color: '#dc2626', marginTop: '4px', marginBottom: 0 }}>{scheduleErrors.daysOfWeek}</p>
                          )}
                        </div>
                      )}

                      {/* Conditional: Days of Month (when monthly is selected) */}
                      {scheduleForm.schedules.includes('monthly') && (
                        <div>
                          <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500', fontSize: '13px', color: '#374151' }}>
                            Days of Month<span style={{ color: '#dc2626' }}>*</span>
                          </label>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', maxHeight: '160px', overflowY: 'auto', padding: '4px' }}>
                            {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => (
                              <label key={day} style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                width: '38px',
                                height: '32px',
                                cursor: 'pointer',
                                fontSize: '12px',
                                fontWeight: '500',
                                color: scheduleForm.daysOfMonth.includes(day) ? '#2563eb' : '#6b7280',
                                borderRadius: '6px',
                                border: `1px solid ${scheduleForm.daysOfMonth.includes(day) ? '#2563eb' : '#d1d5db'}`,
                                backgroundColor: scheduleForm.daysOfMonth.includes(day) ? '#eff6ff' : '#ffffff',
                                transition: 'all 0.15s',
                              }}>
                                <input
                                  type="checkbox"
                                  checked={scheduleForm.daysOfMonth.includes(day)}
                                  onChange={(e) => {
                                    const checked = e.target.checked
                                    const updated = checked
                                      ? [...scheduleForm.daysOfMonth, day]
                                      : scheduleForm.daysOfMonth.filter((d) => d !== day)
                                    setScheduleForm({ ...scheduleForm, daysOfMonth: updated })
                                    clearScheduleFieldError('daysOfMonth')
                                  }}
                                  style={{ display: 'none' }}
                                />
                                {day}
                              </label>
                            ))}
                          </div>
                          {scheduleErrors.daysOfMonth && (
                            <p style={{ fontSize: '12px', color: '#dc2626', marginTop: '4px', marginBottom: 0 }}>{scheduleErrors.daysOfMonth}</p>
                          )}
                        </div>
                      )}

                      {/* Report Types — Multi-select checkboxes */}
                      <div>
                        <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500', fontSize: '13px', color: '#374151' }}>
                          Report Types<span style={{ color: '#dc2626' }}>*</span>
                        </label>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                          {reportTypes.map((type) => (
                            <label key={type.value} style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                              cursor: 'pointer',
                              fontSize: '13px',
                              color: '#374151',
                              padding: '6px 12px',
                              borderRadius: '6px',
                              border: `1px solid ${scheduleForm.reportTypes.includes(type.value) ? '#2563eb' : '#d1d5db'}`,
                              backgroundColor: scheduleForm.reportTypes.includes(type.value) ? '#eff6ff' : '#ffffff',
                              transition: 'all 0.15s',
                            }}>
                              <input
                                type="checkbox"
                                checked={scheduleForm.reportTypes.includes(type.value)}
                                onChange={(e) => {
                                  const checked = e.target.checked
                                  const updated = checked
                                    ? [...scheduleForm.reportTypes, type.value]
                                    : scheduleForm.reportTypes.filter((t) => t !== type.value)
                                  if (updated.length === 0) return
                                  setScheduleForm({ ...scheduleForm, reportTypes: updated })
                                  clearScheduleFieldError('reportTypes')
                                }}
                                style={{ width: '14px', height: '14px', accentColor: '#2563eb' }}
                              />
                              {type.label}
                            </label>
                          ))}
                        </div>
                        {scheduleErrors.reportTypes && (
                          <p style={{ fontSize: '12px', color: '#dc2626', marginTop: '4px', marginBottom: 0 }}>{scheduleErrors.reportTypes}</p>
                        )}
                      </div>

                      {/* Submit */}
                      <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '8px' }}>
                        <button
                          type="button"
                          onClick={() => { setShowScheduleModal(false); setEditingSchedule(null) }}
                          className="modal-cancel-btn"
                          style={{
                            padding: '10px 20px',
                            border: '1px solid #d1d5db',
                            borderRadius: '8px',
                            backgroundColor: 'transparent',
                            cursor: 'pointer',
                            fontSize: '14px',
                            color: '#6b7280',
                            transition: 'background-color 0.2s, border-color 0.2s',
                          }}
                        >
                          Cancel
                        </button>
                        <Button type="submit" loading={scheduleSaving}>
                          {scheduleSaving ? 'Saving...' : editingSchedule ? 'Update Schedule' : 'Create Schedule'}
                        </Button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </CardBody>
          </Card>
        )

      case 'cctv': {
        const cctvDefaults = {
          defaultCaptureInterval: 30,
          defaultImageQuality: 80,
          defaultResolution: 'original',
          snapshotRetentionDays: 90,
          notifyCameraOffline: true,
          notifyCameraOnline: true,
          notifySnapshotFailed: true,
          notifyAgentOffline: true,
        }
        const cctvSettings = company?.settings?.cctv || cctvDefaults
        const [cctvForm, setCctvForm] = useState(cctvSettings)
        const [cctvSaving, setCctvSaving] = useState(false)
        const [cctvChanged, setCctvChanged] = useState(false)

        const handleCctvChange = (field, value) => {
          setCctvForm(prev => ({ ...prev, [field]: value }))
          setCctvChanged(true)
        }

        const handleCctvReset = () => {
          setCctvForm(cctvDefaults)
          setCctvChanged(true)
        }

        const handleCctvSave = async () => {
          setCctvSaving(true)
          try {
            const res = await api.put('/companies/my/cctv-settings', cctvForm)
            toast.success('CCTV settings saved')
            setCctvChanged(false)
            // Refresh company data to pick up new settings
            const companyRes = await api.get('/companies/my')
            setCompany(companyRes.data.data)
          } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to save CCTV settings')
          } finally {
            setCctvSaving(false)
          }
        }

        return (
          <Card>
            <CardBody>
              <h3 style={{ fontSize: '16px', fontWeight: '600', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FiCamera style={{ width: '20px', height: '20px', color: '#2563eb' }} />
                CCTV Monitoring Settings
              </h3>
              <p style={{ fontSize: '14px', color: '#6b7280', marginBottom: '24px' }}>
                Configure default settings for your CCTV monitoring system. These values will be used as defaults when adding new cameras.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
                  {/* Default Capture Interval */}
                  <div style={{ padding: '16px', border: '1px solid #e5e7eb', borderRadius: '8px' }}>
                    <label style={{ display: 'block', marginBottom: '4px', fontWeight: '500', fontSize: '13px', color: '#374151' }}>
                      Default Capture Interval (minutes)
                    </label>
                    <p style={{ fontSize: '12px', color: '#9ca3af', marginBottom: '8px' }}>
                      How often cameras should capture snapshots
                    </p>
                    <input
                      type="number"
                      min="1"
                      max="1440"
                      value={cctvForm.defaultCaptureInterval}
                      onChange={(e) => handleCctvChange('defaultCaptureInterval', parseInt(e.target.value) || 30)}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        border: '1px solid #d1d5db',
                        borderRadius: '8px',
                        fontSize: '14px',
                        outline: 'none',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>

                  {/* Default Image Quality */}
                  <div style={{ padding: '16px', border: '1px solid #e5e7eb', borderRadius: '8px' }}>
                    <label style={{ display: 'block', marginBottom: '4px', fontWeight: '500', fontSize: '13px', color: '#374151' }}>
                      Default Image Quality (1-100)
                    </label>
                    <p style={{ fontSize: '12px', color: '#9ca3af', marginBottom: '8px' }}>
                      JPEG quality for captured snapshots
                    </p>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={cctvForm.defaultImageQuality}
                      onChange={(e) => handleCctvChange('defaultImageQuality', parseInt(e.target.value) || 80)}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        border: '1px solid #d1d5db',
                        borderRadius: '8px',
                        fontSize: '14px',
                        outline: 'none',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>

                  {/* Default Resolution */}
                  <div style={{ padding: '16px', border: '1px solid #e5e7eb', borderRadius: '8px' }}>
                    <label style={{ display: 'block', marginBottom: '4px', fontWeight: '500', fontSize: '13px', color: '#374151' }}>
                      Default Resolution
                    </label>
                    <p style={{ fontSize: '12px', color: '#9ca3af', marginBottom: '8px' }}>
                      Default snapshot resolution
                    </p>
                    <select
                      value={cctvForm.defaultResolution}
                      onChange={(e) => handleCctvChange('defaultResolution', e.target.value)}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        border: '1px solid #d1d5db',
                        borderRadius: '8px',
                        fontSize: '14px',
                        outline: 'none',
                        boxSizing: 'border-box',
                        backgroundColor: '#fff',
                        cursor: 'pointer',
                      }}
                    >
                      <option value="original">Original</option>
                      <option value="1920x1080">1920x1080 (Full HD)</option>
                      <option value="1280x720">1280x720 (HD)</option>
                      <option value="640x480">640x480 (VGA)</option>
                    </select>
                  </div>

                  {/* Snapshot Retention */}
                  <div style={{ padding: '16px', border: '1px solid #e5e7eb', borderRadius: '8px' }}>
                    <label style={{ display: 'block', marginBottom: '4px', fontWeight: '500', fontSize: '13px', color: '#374151' }}>
                      Snapshot Retention (days)
                    </label>
                    <p style={{ fontSize: '12px', color: '#9ca3af', marginBottom: '8px' }}>
                      Automatically delete snapshots older than this
                    </p>
                    <input
                      type="number"
                      min="7"
                      max="365"
                      value={cctvForm.snapshotRetentionDays}
                      onChange={(e) => handleCctvChange('snapshotRetentionDays', parseInt(e.target.value) || 90)}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        border: '1px solid #d1d5db',
                        borderRadius: '8px',
                        fontSize: '14px',
                        outline: 'none',
                        boxSizing: 'border-box',
                      }}
                    />
                  </div>
                </div>

                {/* Notification Preferences */}
                <div style={{ marginTop: '8px' }}>
                  <h4 style={{ fontSize: '14px', fontWeight: '600', color: '#111827', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <FiBell style={{ width: '16px', height: '16px', color: '#2563eb' }} />
                    Camera Event Notifications
                  </h4>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {[
                      { key: 'notifyCameraOffline', label: 'Camera goes offline', description: 'Get notified when a camera disconnects' },
                      { key: 'notifyCameraOnline', label: 'Camera comes back online', description: 'Get notified when a camera reconnects' },
                      { key: 'notifySnapshotFailed', label: 'Snapshot upload failure', description: 'Get notified when a snapshot fails to upload' },
                      { key: 'notifyAgentOffline', label: 'Agent goes offline', description: 'Get notified when a camera agent disconnects' },
                    ].map((pref) => (
                      <label key={pref.key} style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', padding: '12px 16px', border: '1px solid #e5e7eb', borderRadius: '8px', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={cctvForm[pref.key]}
                          onChange={(e) => handleCctvChange(pref.key, e.target.checked)}
                          style={{ width: '18px', height: '18px', marginTop: '2px', accentColor: '#2563eb', cursor: 'pointer' }}
                        />
                        <div>
                          <div style={{ fontWeight: '500', fontSize: '14px', color: '#111827' }}>{pref.label}</div>
                          <div style={{ fontSize: '12px', color: '#6b7280' }}>{pref.description}</div>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '8px' }}>
                  <Button variant="secondary" onClick={handleCctvReset}>Reset to Defaults</Button>
                  <Button onClick={handleCctvSave} loading={cctvSaving} disabled={!cctvChanged}>Save CCTV Settings</Button>
                </div>
              </div>
            </CardBody>
          </Card>
        )
      }

      default:
        return null
    }
  }

  return (
    <PageContainer>
      <PageHeader
        title="Settings"
        description="Manage your account settings and preferences"
      />

      <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <Card style={{ width: '100%' }}>
            <CardBody style={{ padding: '8px' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '10px 14px',
                      borderRadius: '8px',
                      color: activeTab === tab.id ? '#2563eb' : '#475569',
                      backgroundColor: activeTab === tab.id ? '#eff6ff' : 'transparent',
                      border: 'none',
                      cursor: 'pointer',
                      fontWeight: '500',
                      fontSize: '14px',
                    }}
                  >
                    <tab.icon style={{ width: '18px', height: '18px' }} />
                    <span>{tab.label}</span>
                  </button>
                ))}
              </div>
            </CardBody>
          </Card>

          <div style={{ flex: 1 }}>
            {renderTabContent()}
          </div>
        </div>
      </div>

      {/* Email Change Modal */}
      <EmailChangeModal
        isOpen={showEmailModal}
        onClose={() => setShowEmailModal(false)}
        currentEmail={currentEmail}
        onSuccess={handleEmailChangeSuccess}
      />

      {/* Company Email Change Modal */}
      <CompanyEmailChangeModal
        isOpen={showCompanyEmailModal}
        onClose={() => setShowCompanyEmailModal(false)}
        currentEmail={companyFormData.email}
        companyName={companyFormData.name}
        onSuccess={(newEmail) => {
          setCompanyFormData((prev) => ({ ...prev, email: newEmail }))
          setHasCompanyChanges(false)
          fetchCompany()
        }}
      />

      <style>{`
        .modal-close-btn:hover {
          background-color: #f1f5f9 !important;
        }
        .modal-cancel-btn:hover {
          background-color: #f9fafb !important;
          border-color: #9ca3af !important;
        }
        .modal-resend-btn:hover:not(:disabled) {
          background-color: #eff6ff !important;
        }
      `}</style>
    </PageContainer>
  )
}
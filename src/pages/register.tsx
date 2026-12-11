import { useState, useCallback } from 'react'
import { useRouter } from 'next/router'
import Link from 'next/link'
import toast from 'react-hot-toast'
import { TurnstileWidget } from '../components/TurnstileWidget'
import {
  BUSINESS_PROFILE_LABELS,
  type BusinessProfile,
} from '../lib/businessProfile'

export default function Register() {
  const [clinicName, setClinicName] = useState('')
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [phone, setPhone] = useState('')
  const [businessProfile, setBusinessProfile] = useState<BusinessProfile>('optical_shop')
  const [loading, setLoading] = useState(false)
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null)
  const router = useRouter()

  const turnstileRequired = Boolean(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim())
  const handleTurnstileToken = useCallback((token: string | null) => {
    setTurnstileToken(token)
  }, [])

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()

    if (password !== confirmPassword) {
      toast.error('Mật khẩu xác nhận không khớp')
      return
    }
    if (password.length < 6) {
      toast.error('Mật khẩu phải ít nhất 6 ký tự')
      return
    }
    if (turnstileRequired && !turnstileToken) {
      toast.error('Vui lòng hoàn thành xác minh bảo mật')
      return
    }

    setLoading(true)
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clinicName,
          fullName,
          email,
          password,
          phone,
          businessProfile,
          turnstileToken,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        toast.error(data.error || 'Đăng ký thất bại')
        return
      }

      toast.success('Đăng ký thành công! Đang chuyển đến trang đăng nhập...')
      setTimeout(() => router.push('/login'), 1500)
    } catch (err) {
      toast.error('Lỗi kết nối, vui lòng thử lại')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 px-4">
      <div className="max-w-md w-full">
        {/* Logo / Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-600 rounded-2xl mb-4">
            <span className="text-3xl">🏥</span>
          </div>
          <h1 className="text-3xl font-bold text-gray-900">Đăng ký miễn phí</h1>
          <p className="mt-2 text-gray-600">
            Dùng thử <span className="font-semibold text-blue-600">3 tháng miễn phí</span> hoặc{' '}
            <span className="font-semibold text-blue-600">1.000 đơn</span>
          </p>
        </div>

        {/* Trial benefits */}
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6">
          <div className="flex items-start gap-3">
            <span className="text-xl">🎁</span>
            <div className="text-sm text-blue-800">
              <p className="font-semibold mb-1">Gói dùng thử bao gồm:</p>
              <ul className="space-y-1">
                <li>✓ Quản lý bệnh nhân / khách hàng</li>
                <li>✓ Kê đơn kính (và thuốc nếu là phòng khám)</li>
                <li>✓ Báo cáo doanh thu</li>
                <li>✓ Kho tròng & gọng</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleRegister} className="bg-white shadow-xl rounded-2xl p-8 space-y-5">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Loại hình kinh doanh <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(['optical_shop', 'eye_clinic'] as BusinessProfile[]).map((key) => (
                <label
                  key={key}
                  className={`flex cursor-pointer items-start gap-2 rounded-xl border px-3 py-2.5 text-sm transition ${
                    businessProfile === key
                      ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-500'
                      : 'border-gray-200 hover:border-blue-300'
                  }`}
                >
                  <input
                    type="radio"
                    name="businessProfile"
                    value={key}
                    checked={businessProfile === key}
                    onChange={() => setBusinessProfile(key)}
                    className="mt-0.5"
                    disabled={loading}
                  />
                  <span>
                    <span className="font-semibold text-gray-900 block">
                      {BUSINESS_PROFILE_LABELS[key]}
                    </span>
                    <span className="text-xs text-gray-500">
                      {key === 'optical_shop'
                        ? 'Ẩn đơn thuốc & kho thuốc — tập trung kính'
                        : 'Kính + kê đơn thuốc như phòng khám mắt'}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Tên phòng khám / phòng kính <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={clinicName}
              onChange={(e) => setClinicName(e.target.value)}
              placeholder="VD: Phòng khám Ánh Sáng"
              className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
              disabled={loading}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Họ và tên <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="VD: Nguyễn Văn A"
              className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
              disabled={loading}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Email <span className="text-red-500">*</span>
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="email@example.com"
              className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
              disabled={loading}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Số điện thoại
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="0912 345 678"
              className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
              disabled={loading}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Mật khẩu <span className="text-red-500">*</span>
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Ít nhất 6 ký tự"
              className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
              disabled={loading}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Xác nhận mật khẩu <span className="text-red-500">*</span>
            </label>
            <input
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Nhập lại mật khẩu"
              className="w-full px-4 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
              disabled={loading}
            />
          </div>

          <TurnstileWidget onToken={handleTurnstileToken} className="flex justify-center" />

          <button
            type="submit"
            disabled={loading || (turnstileRequired && !turnstileToken)}
            className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl disabled:opacity-50 transition duration-200 shadow-lg shadow-blue-200"
          >
            {loading ? 'Đang tạo tài khoản...' : 'Đăng ký miễn phí'}
          </button>

          <p className="text-center text-sm text-gray-600">
            Đã có tài khoản?{' '}
            <Link href="/login" className="text-blue-600 hover:text-blue-800 font-medium">
              Đăng nhập
            </Link>
          </p>
        </form>

        <p className="text-center text-xs text-gray-400 mt-6">
          Bằng việc đăng ký, bạn đồng ý với điều khoản sử dụng của chúng tôi.
        </p>
      </div>
    </div>
  )
}

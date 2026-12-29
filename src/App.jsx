import { useEffect, useState } from 'react'
import './App.css'
import { supabase } from './supabase'
import Customers from './customers.jsx'
import CustomerCard from './customercard.jsx'
import ShopQR from './shopQR.jsx'
import MerchantDashboard from './MerchantDashboard.jsx'
import EnableNotifications from './EnableNotifications.jsx'

function normalizePhone(value) {
  return String(value || '').replace(/[\s()+.-]/g, '')
}

function merchantEmail(phone) {
  return 'merchant-' + normalizePhone(phone) + '@naelbusiness.invalid'
}

function subscriptionActive(shop) {
  return Boolean(
    shop.subscription_expires_at &&
    new Date(shop.subscription_expires_at).getTime() > Date.now()
  )
}

function formatDate(value) {
  if (!value) return 'غير مفعل'
  return new Date(value).toLocaleString('fr-MA')
}

export default function App() {
  const [session, setSession] = useState(null)
  const [role, setRole] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [page, setPage] = useState('dashboard')

  const [shops, setShops] = useState([])
  const [programs, setPrograms] = useState([])

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [shopName, setShopName] = useState('')
  const [shopPhone, setShopPhone] = useState('')
  const [ownerName, setOwnerName] = useState('')
  const [merchantPhone, setMerchantPhone] = useState('')
  const [selectedShop, setSelectedShop] = useState('')
  const [logoFile, setLogoFile] = useState(null)
  const [editingShop, setEditingShop] = useState(null)

  const [visitsRequired, setVisitsRequired] = useState(10)
  const [rewardType, setRewardType] = useState('coffee')
  const [rewardName, setRewardName] = useState('')
  const [rewardDetails, setRewardDetails] = useState('')
  const [expiry, setExpiry] = useState('')
  const [programActive, setProgramActive] = useState(true)

  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')

  const customerShopToken = new URLSearchParams(
    window.location.search
  ).get('shop')

  useEffect(() => {
    let active = true

    async function getInitialSession() {
      try {
        const { data, error } = await supabase.auth.getSession()
        if (error) throw error

        if (active) {
          setSession(data?.session || null)
          setAuthLoading(false)
        }
      } catch (error) {
        if (active) {
          setMessage(error.message)
          setAuthLoading(false)
        }
      }
    }

    getInitialSession()

    const { data: listener } =
      supabase.auth.onAuthStateChange((_event, newSession) => {
        setSession(newSession)
      })

    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    let active = true

    async function determineRole() {
      if (!session?.user?.id) {
        setRole(null)
        setAuthLoading(false)
        return
      }

      setAuthLoading(true)
      setRole(null)
      setMessage('')

      try {
        const { data: admin, error: adminError } = await supabase
          .from('platform_admins')
          .select('user_id')
          .eq('user_id', session.user.id)
          .maybeSingle()

        if (adminError) throw adminError

        if (admin) {
          if (active) setRole('admin')
          return
        }

        const { data: memberships, error: memberError } =
          await supabase
            .from('shop_members')
            .select('shop_id, role')
            .eq('user_id', session.user.id)
            .limit(1)

        if (memberError) throw memberError

        if (memberships?.length) {
          if (memberships[0].role !== 'merchant') {
            throw new Error('نوع الحساب غير مدعوم')
          }

          if (active) setRole('merchant')
          return
        }

        throw new Error('هذا الحساب غير مربوط بالمنصة')
      } catch (error) {
        if (active) {
          setRole('unauthorized')
          setMessage(error.message)
        }
      } finally {
        if (active) setAuthLoading(false)
      }
    }

    determineRole()

    return () => {
      active = false
    }
  }, [session])

  async function changeMerchantPassword(e) {
    e.preventDefault()
    setLoading(true)
    setMessage('')

    try {
      if (newPassword.length < 8) {
        throw new Error('كلمة المرور يجب أن تحتوي على 8 أحرف على الأقل')
      }

      if (newPassword !== confirmPassword) {
        throw new Error('كلمتا المرور غير متطابقتين')
      }

      const currentMetadata = session?.user?.user_metadata || {}

      const { data, error } = await supabase.auth.updateUser({
        password: newPassword,
        data: {
          ...currentMetadata,
          must_change_password: false
        }
      })

      if (error) throw error

      const { data: refreshed, error: refreshError } =
        await supabase.auth.refreshSession()

      if (refreshError) throw refreshError

      if (refreshed?.session) {
        setSession(refreshed.session)
      } else if (data?.user) {
        setSession(current => current ? {
          ...current,
          user: data.user
        } : current)
      }

      setNewPassword('')
      setConfirmPassword('')
      setMessage('تم تغيير كلمة المرور بنجاح ✓')
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  async function loadShops() {
    const { data, error } = await supabase
      .from('shops')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) throw error
    setShops(data || [])
  }

  async function loadPrograms() {
    const { data, error } = await supabase
      .from('loyalty_programs')
      .select('*')

    if (error) throw error
    setPrograms(data || [])
  }

  async function refreshData() {
    setLoading(true)
    setMessage('')

    try {
      await Promise.all([loadShops(), loadPrograms()])
      setMessage('تم تحديث البيانات بنجاح ✓')
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (role === 'admin') refreshData()
  }, [role])

  async function logout() {
    setLoading(true)

    try {
      const { error } = await supabase.auth.signOut()
      if (error) throw error

      setSession(null)
      setRole(null)
      setPage('dashboard')
      setMessage('')
      setPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  function resetShopForm() {
    setShopName('')
    setShopPhone('')
    setOwnerName('')
    setLogoFile(null)
    setEditingShop(null)
  }

  function startEditing(shop) {
    setEditingShop(shop)
    setShopName(shop.name || '')
    setShopPhone(shop.phone || '')
    setOwnerName(shop.owner_name || '')
    setLogoFile(null)
    setPage('addShop')
    setMessage('')
  }

  async function uploadLogo() {
    if (!logoFile) return editingShop?.logo_url || null

    if (!logoFile.type.startsWith('image/')) {
      throw new Error('اختار صورة صحيحة')
    }

    if (logoFile.size > 3 * 1024 * 1024) {
      throw new Error('الصورة يجب ألا تتجاوز 3MB')
    }

    const extension = logoFile.name.split('.').pop().toLowerCase()
    const fileName = crypto.randomUUID() + '.' + extension
    const filePath = 'shops/' + fileName

    const { error } = await supabase.storage
      .from('shop-logos')
      .upload(filePath, logoFile)

    if (error) throw error

    const { data } = supabase.storage
      .from('shop-logos')
      .getPublicUrl(filePath)

    return data.publicUrl
  }

  async function saveShop(e) {
    e.preventDefault()
    setLoading(true)
    setMessage('')

    try {
      if (!shopName.trim() || !shopPhone.trim() || !ownerName.trim()) {
        throw new Error('عمر جميع المعلومات')
      }

      const logoUrl = await uploadLogo()

      const shopData = {
        name: shopName.trim(),
        phone: shopPhone.trim(),
        owner_name: ownerName.trim(),
        logo_url: logoUrl
      }

      let result

      if (editingShop) {
        result = await supabase
          .from('shops')
          .update(shopData)
          .eq('id', editingShop.id)
      } else {
        result = await supabase
          .from('shops')
          .insert({
            ...shopData,
            access_enabled: false
          })
      }

      if (result.error) throw result.error

      resetShopForm()
      await loadShops()
      setPage('shops')
      setMessage('تم حفظ المحل بنجاح ✓')
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  async function toggleShopAccess(shop) {
    setLoading(true)
    setMessage('')

    try {
      const { data, error } = await supabase.rpc(
        'admin_renew_shop_subscription',
        { p_shop_id: shop.id }
      )

      if (error) throw error

      await loadShops()

      setMessage(
        'تم تفعيل الاشتراك لمدة 30 يوم بنجاح ✓\n' +
        'تاريخ الانتهاء: ' + formatDate(data)
      )
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  async function createMerchant(e) {
    e.preventDefault()
    setLoading(true)
    setMessage('')

    try {
      if (!selectedShop || !ownerName.trim() || !merchantPhone.trim()) {
        throw new Error('عمر جميع المعلومات')
      }

      const { data, error } = await supabase.functions.invoke(
        'clever-worker',
        {
          body: {
            shop_id: selectedShop,
            owner_name: ownerName.trim(),
            phone: merchantPhone.trim()
          }
        }
      )

      if (error) throw error

      if (!data?.success) {
        throw new Error(data?.error || 'فشل إنشاء الحساب')
      }

      const temporaryPassword = data.temporary_password

      setMessage(
        'تم إنشاء حساب التاجر بنجاح ✓\n' +
        'رقم الهاتف: ' + merchantPhone.trim() + '\n' +
        'كلمة المرور المؤقتة: ' + temporaryPassword
      )

      setOwnerName('')
      setMerchantPhone('')
      setSelectedShop('')

      await loadShops()
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  async function deleteShop(shop) {
    const confirmed = window.confirm(
      'واش متأكد بغيتي تحذف المحل ' +
      shop.name +
      ' وجميع البيانات المرتبطة به؟'
    )

    if (!confirmed) return

    setLoading(true)
    setMessage('')

    try {
      const { data, error } = await supabase.functions.invoke(
        'delete-shop',
        {
          body: { shop_id: shop.id }
        }
      )

      if (error) throw error

      if (!data?.success) {
        throw new Error(data?.error || 'فشل حذف المحل')
      }

      await loadShops()
      await loadPrograms()
      setMessage('تم حذف المحل بنجاح ✓')
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  function selectProgram(shopId) {
    setSelectedShop(shopId)

    const program = programs.find(p => p.shop_id === shopId)

    setVisitsRequired(program?.visits_required || 10)
    setRewardType(program?.reward_type || 'coffee')
    setRewardName(program?.reward_name || '')
    setRewardDetails(program?.reward_details || '')
    setExpiry(program?.expires_after_days || '')
    setProgramActive(program?.active ?? true)
  }

  async function saveProgram(e) {
    e.preventDefault()

    if (!selectedShop || !rewardName.trim()) {
      setMessage('اختار المحل ودخل اسم المكافأة')
      return
    }

    setLoading(true)
    setMessage('')

    try {
      const programData = {
        shop_id: selectedShop,
        visits_required: Number(visitsRequired),
        reward_type: rewardType,
        reward_name: rewardName.trim(),
        reward_details: rewardDetails.trim() || null,
        expires_after_days: expiry ? Number(expiry) : null,
        active: programActive,
        updated_at: new Date().toISOString()
      }

      const { data: existing, error: searchError } =
        await supabase
          .from('loyalty_programs')
          .select('id')
          .eq('shop_id', selectedShop)
          .maybeSingle()

      if (searchError) throw searchError

      let result

      if (existing) {
        result = await supabase
          .from('loyalty_programs')
          .update(programData)
          .eq('id', existing.id)
      } else {
        result = await supabase
          .from('loyalty_programs')
          .insert([programData])
      }

      if (result.error) throw result.error

      await loadPrograms()
      setMessage('تم حفظ برنامج الولاء بنجاح ✓')
    } catch (error) {
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  if (customerShopToken) {
    return <CustomerCard />
  }

  if (authLoading) {
    return (
      <main dir="rtl" style={{ padding: 30 }}>
        <h2>NAEL BUSINESS</h2>
        <p>جاري التحقق من الحساب والصلاحيات...</p>
      </main>
    )
  }

  if (!session) {
    return (
      <main
        dir="rtl"
        style={{
          maxWidth: 420,
          margin: '70px auto',
          padding: 25
        }}
      >
        <h1>⭐ NAEL BUSINESS</h1>
        <p>LOYALTY & REWARDS</p>
        <h2>تسجيل الدخول</h2>

        <form onSubmit={async e => {
          e.preventDefault()
          setLoading(true)
          setMessage('')

          try {
            const loginValue = email.trim()

            if (!loginValue) {
              throw new Error('دخل البريد الإلكتروني أو رقم الهاتف')
            }

            const credentials = loginValue.includes('@')
              ? {
                  email: loginValue.toLowerCase(),
                  password
                }
              : {
                  email: merchantEmail(loginValue),
                  password
                }

            const { data, error } =
              await supabase.auth.signInWithPassword(credentials)

            if (error) throw error

            if (!data.session) {
              throw new Error('تعذر إنشاء جلسة الدخول')
            }
          } catch (error) {
            setMessage(error.message)
          } finally {
            setLoading(false)
          }
        }}>
          <label>البريد الإلكتروني للأدمن أو رقم هاتف التاجر</label>
          <input
            type="text"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="Email أو رقم الهاتف"
            autoComplete="username"
            required
          />

          <label>كلمة المرور</label>
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="كلمة المرور"
            autoComplete="current-password"
            required
          />

          <button disabled={loading}>
            {loading ? 'جاري الدخول...' : 'دخول'}
          </button>
        </form>

        {message && (
          <p style={{ color: 'red', whiteSpace: 'pre-wrap' }}>
            {message}
          </p>
        )}
      </main>
    )
  }

  if (role === 'unauthorized' || !role) {
    return (
      <main dir="rtl" style={{ padding: 30 }}>
        <h2>الحساب غير مخول للدخول</h2>
        <p>{message || 'لا توجد صلاحيات مرتبطة بهذا الحساب'}</p>
        <button onClick={logout}>تسجيل الخروج</button>
      </main>
    )
  }

  if (
    role === 'merchant' &&
    session.user.user_metadata?.must_change_password === true
  ) {
    return (
      <main
        dir="rtl"
        style={{
          maxWidth: 420,
          margin: '70px auto',
          padding: 25
        }}
      >
        <h1>⭐ NAEL BUSINESS</h1>
        <h2>اختار كلمة المرور الجديدة</h2>

        <p>
          مرحبا بك. هادي أول مرة كتدخل فيها.
          خاصك تبدل كلمة المرور المؤقتة قبل استعمال حسابك.
        </p>

        <form onSubmit={changeMerchantPassword}>
          <label>كلمة المرور الجديدة</label>
          <input
            type="password"
            value={newPassword}
            onChange={e => setNewPassword(e.target.value)}
            placeholder="8 أحرف على الأقل"
            minLength={8}
            autoComplete="new-password"
            required
          />

          <label>تأكيد كلمة المرور</label>
          <input
            type="password"
            value={confirmPassword}
            onChange={e => setConfirmPassword(e.target.value)}
            placeholder="أعد كتابة كلمة المرور"
            minLength={8}
            autoComplete="new-password"
            required
          />

          <button disabled={loading}>
            {loading ? 'جاري الحفظ...' : 'حفظ كلمة المرور والدخول'}
          </button>
        </form>

        {message && (
          <p style={{ color: 'red', whiteSpace: 'pre-wrap' }}>
            {message}
          </p>
        )}

        <button type="button" onClick={logout} style={{ marginTop: 12 }}>
          تسجيل الخروج
        </button>
      </main>
    )
  }

  if (role === 'merchant') {
    return <MerchantDashboard onLogout={logout} />
  }

  return (
    <div className="app" dir="rtl">
      <aside className="sidebar">
        <div className="brand">
          <h2>⭐ NAEL BUSINESS</h2>
          <p>لوحة مسؤول المنصة</p>
        </div>

        <button onClick={() => setPage('dashboard')}>🏠 الرئيسية</button>
        <button onClick={() => setPage('shops')}>🏪 المحلات</button>
        <button onClick={() => {
          resetShopForm()
          setPage('addShop')
        }}>➕ إضافة محل</button>
        <button onClick={() => setPage('merchants')}>👤 حسابات التجار</button>
        <button onClick={() => setPage('deleteShop')}>🗑️ حذف المحلات</button>
        <button onClick={() => setPage('loyalty')}>⭐ برامج الولاء</button>
        <button onClick={() => setPage('customers')}>👥 الزبائن</button>
        <button onClick={refreshData}>🔄 تحديث البيانات</button>

        <div style={{
          margin: '15px 0',
          padding: 12,
          borderRadius: 10,
          background: 'rgba(255,255,255,0.08)'
        }}>
          <EnableNotifications role="admin" />
        </div>

        <button onClick={logout}>🚪 تسجيل الخروج</button>
      </aside>

      <main className="main-content">
        {page === 'dashboard' && (
          <>
            <h1>الرئيسية</h1>
            <p>مرحبا بك في NAEL BUSINESS</p>

            <div className="dashboard-stats">
              <div className="shop-card">
                <h3>عدد المحلات</h3>
                <h1>{shops.length}</h1>
              </div>
              <div className="shop-card">
                <h3>برامج الولاء</h3>
                <h1>{programs.length}</h1>
              </div>
              <div className="shop-card">
                <h3>المحلات باشتراك نشط</h3>
                <h1>{shops.filter(subscriptionActive).length}</h1>
              </div>
            </div>
          </>
        )}

        {page === 'shops' && (
          <>
            <h1>إدارة المحلات</h1>
            <button onClick={() => {
              resetShopForm()
              setPage('addShop')
            }}>إضافة محل جديد</button>

            {shops.map(shop => (
              <div
                key={shop.id}
                className="shop-card"
                style={{
                  background: 'white',
                  color: '#222',
                  padding: 18,
                  margin: 12,
                  borderRadius: 12
                }}
              >
                {shop.logo_url && (
                  <img
                    src={shop.logo_url}
                    alt={shop.name}
                    style={{
                      width: 80,
                      height: 80,
                      objectFit: 'cover',
                      borderRadius: 12
                    }}
                  />
                )}

                <h3>{shop.name}</h3>
                <p>المسؤول: {shop.owner_name}</p>
                <p>الهاتف: {shop.phone}</p>
                <ShopQR shop={shop} />

                <p>
                  الاشتراك:
                  {subscriptionActive(shop)
                    ? ' 🟢 نشط'
                    : ' 🔴 غير نشط أو منتهي'}
                </p>

                <p>
                  تاريخ بداية الاشتراك:
                  {' '}{formatDate(shop.subscription_started_at)}
                </p>

                <p>
                  تاريخ انتهاء الاشتراك:
                  {' '}{formatDate(shop.subscription_expires_at)}
                </p>

                <button onClick={() => startEditing(shop)}>
                  تعديل المحل
                </button>

                <button
                  disabled={loading}
                  onClick={() => toggleShopAccess(shop)}
                >
                  {subscriptionActive(shop)
                    ? 'تجديد الاشتراك 30 يوم'
                    : 'تفعيل الاشتراك 30 يوم'}
                </button>
              </div>
            ))}
          </>
        )}

        {page === 'addShop' && (
          <>
            <h1>{editingShop ? 'تعديل المحل' : 'إضافة محل'}</h1>

            <form onSubmit={saveShop}>
              <label>اسم المسؤول</label>
              <input
                value={ownerName}
                onChange={e => setOwnerName(e.target.value)}
                required
              />

              <label>اسم المحل</label>
              <input
                value={shopName}
                onChange={e => setShopName(e.target.value)}
                required
              />

              <label>رقم الهاتف</label>
              <input
                value={shopPhone}
                onChange={e => setShopPhone(e.target.value)}
                required
              />

              <label>لوغو المحل</label>
              <input
                type="file"
                accept="image/*"
                onChange={e => setLogoFile(e.target.files?.[0] || null)}
              />

              <button disabled={loading}>
                {loading ? 'جاري الحفظ...' : 'حفظ المحل'}
              </button>

              <button
                type="button"
                onClick={() => {
                  resetShopForm()
                  setPage('shops')
                }}
              >
                إلغاء
              </button>
            </form>
          </>
        )}

        {page === 'merchants' && (
          <>
            <h1>إنشاء حساب تاجر</h1>

            <form onSubmit={createMerchant}>
              <label>اختيار المحل</label>
              <select
                value={selectedShop}
                onChange={e => setSelectedShop(e.target.value)}
                required
              >
                <option value="">اختار المحل</option>
                {shops.map(shop => (
                  <option key={shop.id} value={shop.id}>
                    {shop.name}
                  </option>
                ))}
              </select>

              <label>اسم المسؤول</label>
              <input
                value={ownerName}
                onChange={e => setOwnerName(e.target.value)}
                required
              />

              <label>رقم هاتف التاجر</label>
              <input
                type="tel"
                value={merchantPhone}
                onChange={e => setMerchantPhone(e.target.value)}
                required
              />

              <button disabled={loading}>
                {loading ? 'جاري إنشاء الحساب...' : 'إنشاء حساب التاجر'}
              </button>
            </form>
          </>
        )}

        {page === 'deleteShop' && (
          <>
            <h1>حذف المحلات</h1>

            {shops.map(shop => (
              <div
                key={shop.id}
                className="shop-card"
                style={{
                  background: 'white',
                  color: '#222',
                  padding: 15,
                  margin: 10,
                  borderRadius: 10
                }}
              >
                <h3>{shop.name}</h3>
                <p>{shop.phone}</p>

                <button
                  disabled={loading}
                  onClick={() => deleteShop(shop)}
                  style={{ background: '#dc2626', color: 'white' }}
                >
                  حذف نهائي
                </button>
              </div>
            ))}
          </>
        )}

        {page === 'loyalty' && (
          <>
            <h1>برامج الولاء</h1>

            <form onSubmit={saveProgram}>
              <label>المحل</label>
              <select
                value={selectedShop}
                onChange={e => selectProgram(e.target.value)}
                required
              >
                <option value="">اختار المحل</option>
                {shops.map(shop => (
                  <option key={shop.id} value={shop.id}>
                    {shop.name}
                  </option>
                ))}
              </select>

              <label>عدد الزيارات المطلوبة</label>
              <input
                type="number"
                min="1"
                max="100"
                value={visitsRequired}
                onChange={e => setVisitsRequired(e.target.value)}
                required
              />

              <label>نوع المكافأة</label>
              <select
                value={rewardType}
                onChange={e => setRewardType(e.target.value)}
              >
                <option value="coffee">قهوة مجانية</option>
                <option value="juice">عصير</option>
                <option value="discount">تخفيض</option>
                <option value="gift">هدية</option>
                <option value="other">أخرى</option>
              </select>

              <label>اسم المكافأة</label>
              <input
                value={rewardName}
                onChange={e => setRewardName(e.target.value)}
                required
              />

              <label>تفاصيل العرض</label>
              <textarea
                value={rewardDetails}
                onChange={e => setRewardDetails(e.target.value)}
              />

              <label>مدة الصلاحية بالأيام</label>
              <input
                type="number"
                min="1"
                value={expiry}
                onChange={e => setExpiry(e.target.value)}
              />

              <label>
                <input
                  type="checkbox"
                  checked={programActive}
                  onChange={e => setProgramActive(e.target.checked)}
                />
                تفعيل البرنامج
              </label>

              <button disabled={loading || !selectedShop}>
                حفظ برنامج الولاء
              </button>
            </form>

            <h2>البرامج المسجلة</h2>

            {programs.map(program => (
              <div key={program.id} className="shop-card">
                <h3>
                  {shops.find(s => s.id === program.shop_id)?.name}
                </h3>
                <p>الزيارات: {program.visits_required}</p>
                <p>المكافأة: {program.reward_name}</p>
                <button onClick={() => selectProgram(program.shop_id)}>
                  تعديل
                </button>
              </div>
            ))}
          </>
        )}

        {page === 'customers' && (
          <>
            <h1>الزبائن</h1>
            <Customers />
          </>
        )}

        {message && (
          <div
            style={{
              padding: 12,
              marginTop: 20,
              whiteSpace: 'pre-wrap',
              borderRadius: 8,
              background: '#e8f5ed',
              color: '#14532d'
            }}
          >
            {message}
          </div>
        )}
      </main>
    </div>
  )
}

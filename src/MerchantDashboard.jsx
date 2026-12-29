import { useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase'
import ShopQR from './shopQR.jsx'
import VisitRequests from './visitRequests.jsx'

function getSubscriptionInfo(shop) {
  if (!shop?.subscription_expires_at) {
    return { active: false, days: 0, expiry: null }
  }

  const expiry = new Date(shop.subscription_expires_at)
  const remaining = expiry.getTime() - Date.now()

  if (!Number.isFinite(expiry.getTime()) || remaining <= 0) {
    return { active: false, days: 0, expiry }
  }

  return {
    active: true,
    days: Math.ceil(remaining / 86400000),
    expiry
  }
}

export default function MerchantDashboard({ onLogout }) {
  const [shop, setShop] = useState(null)
  const [customers, setCustomers] = useState([])
  const [program, setProgram] = useState(null)
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState('home')
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000)
    return () => clearInterval(timer)
  }, [])

  async function loadDashboard() {
    setLoading(true)
    setMessage('')

    try {
      const { data: shops, error: shopError } =
        await supabase.rpc('get_my_shop')

      if (shopError) throw shopError

      const myShop = Array.isArray(shops) ? shops[0] : shops

      if (!myShop) {
        throw new Error('لا يوجد محل مرتبط بهذا الحساب')
      }

      setShop(myShop)

      const info = getSubscriptionInfo(myShop)

      if (!myShop.access_enabled || !info.active) {
        setCustomers([])
        setProgram(null)
        return
      }

      const [customerResult, programResult] = await Promise.all([
        supabase.rpc('get_my_shop_customers'),
        supabase
          .from('loyalty_programs')
          .select('*')
          .eq('shop_id', myShop.id)
          .maybeSingle()
      ])

      if (customerResult.error) throw customerResult.error
      if (programResult.error) throw programResult.error

      setCustomers(customerResult.data || [])
      setProgram(programResult.data)
    } catch (error) {
      setMessage(error.message || 'تعذر تحميل البيانات')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadDashboard()
  }, [])

  const subscription = getSubscriptionInfo(shop)
  const subscriptionIsActive =
    Boolean(shop?.access_enabled) && subscription.active

  const totalVisits = customers.reduce(
    (sum, customer) => sum + Number(customer.total_visits || 0),
    0
  )

  const totalProgress = customers.reduce(
    (sum, customer) => sum + Number(customer.progress || 0),
    0
  )

  const filteredCustomers = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return customers

    return customers.filter(customer => {
      const name = String(customer.full_name || '').toLowerCase()
      const phone = String(customer.phone || '').toLowerCase()
      return name.includes(term) || phone.includes(term)
    })
  }, [customers, search])

  const rewardProgress = customer => {
    const required = Number(program?.visits_required || 0)
    if (!required) return 0

    return Math.min(
      100,
      Math.round(Number(customer.progress || 0) / required * 100)
    )
  }

  const cardStyle = {
    background: '#fff',
    color: '#172033',
    padding: 18,
    borderRadius: 16,
    boxShadow: '0 3px 12px rgba(0,0,0,0.05)'
  }

  const buttonStyle = {
    padding: '12px 16px',
    border: 'none',
    borderRadius: 10,
    cursor: 'pointer',
    fontWeight: 'bold'
  }

  if (loading) {
    return (
      <main dir="rtl" style={{ padding: 25 }}>
        <h2>NAEL BUSINESS</h2>
        <p>جاري تحميل معلومات المحل...</p>
      </main>
    )
  }

  if (!shop) {
    return (
      <main dir="rtl" style={{ padding: 25 }}>
        <h2>تعذر الدخول إلى المحل</h2>
        <p>{message}</p>
        <button style={buttonStyle} onClick={loadDashboard}>
          إعادة المحاولة
        </button>
        <button style={buttonStyle} onClick={onLogout}>
          تسجيل الخروج
        </button>
      </main>
    )
  }

  if (!subscriptionIsActive) {
    return (
      <main dir="rtl" style={{
        minHeight: '100vh',
        background: '#f3f6fa',
        padding: 20,
        fontFamily: 'Arial, sans-serif'
      }}>
        <section style={{
          ...cardStyle,
          maxWidth: 500,
          margin: '70px auto',
          textAlign: 'center'
        }}>
          <div style={{ fontSize: 55 }}>🔒</div>
          <h1 style={{ color: '#b91c1c' }}>
            الاشتراك غير نشط
          </h1>
          <h2>{shop.name}</h2>

          <p>
            {shop.access_enabled
              ? 'انتهت مدة الاشتراك ديالك. تواصل مع مسؤول المنصة لتجديده.'
              : 'تم توقيف الدخول إلى حساب المحل من طرف مسؤول المنصة.'}
          </p>

          {shop.subscription_expires_at && (
            <p>
              تاريخ انتهاء الاشتراك:
              <br />
              {new Date(shop.subscription_expires_at).toLocaleString('fr-MA')}
            </p>
          )}

          <p style={{ color: '#64748b' }}>
            بيانات الزبائن والزيارات ديالك باقية محفوظة.
          </p>

          <button
            style={{
              ...buttonStyle,
              background: '#166534',
              color: 'white',
              width: '100%',
              marginBottom: 10
            }}
            onClick={loadDashboard}
          >
            🔄 تحقق من حالة الاشتراك
          </button>

          <button
            style={{
              ...buttonStyle,
              background: '#fee2e2',
              color: '#b91c1c',
              width: '100%'
            }}
            onClick={onLogout}
          >
            تسجيل الخروج
          </button>
        </section>
      </main>
    )
  }

  return (
    <main dir="rtl" style={{
      minHeight: '100vh',
      background: '#f3f6fa',
      color: '#172033',
      padding: 16,
      fontFamily: 'Arial, sans-serif'
    }}>
      <header style={{
        ...cardStyle,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 15
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {shop.logo_url && (
            <img
              src={shop.logo_url}
              alt={shop.name}
              style={{
                width: 65,
                height: 65,
                borderRadius: 14,
                objectFit: 'cover'
              }}
            />
          )}
          <div>
            <h2 style={{ margin: 0 }}>{shop.name}</h2>
            <p style={{ color: '#64748b', marginBottom: 0 }}>
              مرحبا بك في فضاء محلك
            </p>
          </div>
        </div>

        <button
          onClick={onLogout}
          style={{ ...buttonStyle, background: '#fee2e2', color: '#b91c1c' }}
        >
          تسجيل الخروج
        </button>
      </header>

      <section style={{
        ...cardStyle,
        marginTop: 14,
        borderRight: '5px solid #16a34a'
      }}>
        <strong style={{ color: '#166534' }}>
          🟢 الاشتراك نشط
        </strong>
        <p>
          الأيام المتبقية: {subscription.days} يوم
        </p>
        <p>
          تاريخ الانتهاء:
          {' '}
          {subscription.expiry?.toLocaleString('fr-MA')}
        </p>
        {subscription.days <= 3 && (
          <p style={{ color: '#b45309', fontWeight: 'bold' }}>
            ⚠️ اقترب موعد انتهاء الاشتراك. تواصل مع مسؤول المنصة للتجديد.
          </p>
        )}
      </section>

      <nav style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: 8,
        margin: '18px 0'
      }}>
        {[
          ['home', '🏠 الرئيسية'],
          ['customers', '👥 الزبائن'],
          ['visits', '🔔 طلبات الزيارات'],
          ['qr', '📱 رمز QR'],
          ['rewards', '🎁 المكافآت']
        ].map(([value, label]) => (
          <button
            key={value}
            onClick={() => setPage(value)}
            style={{
              ...buttonStyle,
              background: page === value ? '#166534' : '#fff',
              color: page === value ? '#fff' : '#172033'
            }}
          >
            {label}
          </button>
        ))}
      </nav>

      {message && (
        <div style={{
          ...cardStyle,
          marginBottom: 15,
          background: '#fff7ed',
          color: '#9a3412'
        }}>
          {message}
        </div>
      )}

      {page === 'home' && (
        <>
          <h2>الرئيسية</h2>
          <p style={{ color: '#64748b' }}>ملخص نشاط المحل ديالك</p>

          <section style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit,minmax(145px,1fr))',
            gap: 12,
            margin: '18px 0'
          }}>
            <div style={cardStyle}>
              <div>👥 عدد الزبائن</div>
              <h1 style={{ color: '#2563eb' }}>{customers.length}</h1>
            </div>
            <div style={cardStyle}>
              <div>☕ مجموع الزيارات</div>
              <h1 style={{ color: '#16a34a' }}>{totalVisits}</h1>
            </div>
            <div style={cardStyle}>
              <div>⭐ تقدم البطاقات</div>
              <h1 style={{ color: '#9333ea' }}>{totalProgress}</h1>
            </div>
          </section>

          <section style={cardStyle}>
            <h3>برنامج الولاء ديالك</h3>
            {program ? (
              <>
                <h2>{program.reward_name}</h2>
                <p>عدد الزيارات المطلوبة: {program.visits_required}</p>
                <p>الحالة: {program.active ? 'مفعل' : 'متوقف'}</p>
                {program.reward_details && <p>{program.reward_details}</p>}
              </>
            ) : (
              <p>لم يتم إعداد برنامج الولاء لهذا المحل بعد.</p>
            )}
          </section>

          <button
            onClick={loadDashboard}
            style={{
              ...buttonStyle,
              marginTop: 18,
              background: '#166534',
              color: '#fff',
              width: '100%'
            }}
          >
            🔄 تحديث المعلومات
          </button>
        </>
      )}

      {page === 'customers' && (
        <>
          <h2>👥 الزبائن</h2>
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="البحث باسم الزبون أو الهاتف..."
            style={{
              width: '100%',
              boxSizing: 'border-box',
              padding: 14,
              borderRadius: 10,
              border: '1px solid #cbd5e1',
              marginBottom: 16
            }}
          />

          <p>عدد النتائج: {filteredCustomers.length}</p>

          {filteredCustomers.length === 0 && (
            <div style={cardStyle}>لا توجد نتائج.</div>
          )}

          {filteredCustomers.map(customer => (
            <article
              key={customer.card_id || customer.customer_id}
              style={{ ...cardStyle, marginBottom: 12 }}
            >
              <h3>{customer.full_name || 'زبون جديد'}</h3>
              {customer.phone && <p>الهاتف: {customer.phone}</p>}
              <p>الزيارات الحالية: {customer.progress || 0}</p>
              <p>مجموع الزيارات: {customer.total_visits || 0}</p>

              {program && (
                <>
                  <div style={{
                    height: 10,
                    background: '#e2e8f0',
                    borderRadius: 20,
                    overflow: 'hidden'
                  }}>
                    <div style={{
                      height: '100%',
                      width: rewardProgress(customer) + '%',
                      background: '#16a34a',
                      borderRadius: 20
                    }} />
                  </div>
                  <p style={{ fontSize: 13, color: '#64748b' }}>
                    تقدم نحو المكافأة: {rewardProgress(customer)}%
                  </p>
                </>
              )}
            </article>
          ))}
        </>
      )}

      {page === 'visits' && <VisitRequests />}

      {page === 'qr' && (
        <>
          <h2>📱 رمز QR ديال المحل</h2>
          <div style={{ ...cardStyle, textAlign: 'center' }}>
            <h3>{shop.name}</h3>
            <p>الزبون كيسكاني الرمز باش يطلب تسجيل الزيارة.</p>
            <ShopQR shop={shop} />
            <p style={{ color: '#64748b' }}>
              احتفظ بالرمز في مكان واضح داخل المحل.
            </p>
          </div>
        </>
      )}

      {page === 'rewards' && (
        <>
          <h2>🎁 برنامج المكافآت</h2>
          {program ? (
            <div style={cardStyle}>
              <h2>{program.reward_name}</h2>
              <p>عدد الزيارات: {program.visits_required}</p>
              <p>نوع المكافأة: {program.reward_type}</p>
              {program.reward_details && <p>{program.reward_details}</p>}
              <p>الحالة: {program.active ? 'مفعل ✓' : 'متوقف'}</p>
            </div>
          ) : (
            <div style={cardStyle}>
              لا يوجد برنامج ولاء مسجل لهذا المحل.
            </div>
          )}
        </>
      )}

      <footer style={{
        textAlign: 'center',
        padding: 25,
        color: '#94a3b8',
        fontSize: 12
      }}>
        NAEL BUSINESS LOYALTY
        <br />
        منصة الولاء والمكافآت
      </footer>
    </main>
  )
}

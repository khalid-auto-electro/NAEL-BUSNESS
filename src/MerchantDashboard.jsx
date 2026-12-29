import { useEffect, useMemo, useState } from 'react'
import { supabase } from './supabase'
import ShopQR from './shopQR.jsx'
import VisitRequests from './visitRequests.jsx'
import GlobalVisitNotifications from './GlobalVisitNotifications.jsx'

const C = {
  bg: '#160d09',
  panel: '#24140e',
  panel2: '#321d13',
  gold: '#e9ad43',
  goldLight: '#ffd783',
  cream: '#fff1d8',
  muted: '#c5a98a',
  green: '#39845a',
  red: '#b94c43'
}

const button = (active = false) => ({
  border: active ? `1px solid ${C.gold}` : '1px solid #68432b',
  background: active ? C.gold : '#2b190f',
  color: active ? '#261307' : C.cream,
  padding: '12px 15px',
  borderRadius: 12,
  cursor: 'pointer',
  fontWeight: 700,
  fontSize: 14
})

const panel = {
  background: 'linear-gradient(145deg,#321d13,#21120c)',
  border: '1px solid #704727',
  borderRadius: 20,
  padding: 20,
  boxShadow: '0 10px 28px rgba(0,0,0,.22)'
}

export default function MerchantDashboard({ onLogout }) {
  const [shop, setShop] = useState(null)
  const [customers, setCustomers] = useState([])
  const [program, setProgram] = useState(null)
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState('home')

  async function loadDashboard() {
    setLoading(true)
    setMessage('')
    try {
      const { data: shops, error: shopError } =
        await supabase.rpc('get_my_shop')

      if (shopError) throw shopError

      const myShop = Array.isArray(shops) ? shops[0] : shops
      if (!myShop) throw new Error('لا يوجد محل مرتبط بهذا الحساب')
      if (!myShop.access_enabled) {
        throw new Error('تم إيقاف الدخول إلى المحل')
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

      setShop(myShop)
      setCustomers(customerResult.data || [])
      setProgram(programResult.data || null)
    } catch (error) {
      setMessage(error.message || 'تعذر تحميل البيانات')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadDashboard()
  }, [])

  const totalVisits = customers.reduce(
    (sum, c) => sum + Number(c.total_visits || 0), 0
  )
  const totalProgress = customers.reduce(
    (sum, c) => sum + Number(c.progress || 0), 0
  )
  const required = Math.max(1, Number(program?.visits_required || 5))

  const filteredCustomers = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return customers
    return customers.filter(c =>
      String(c.full_name || '').toLowerCase().includes(term) ||
      String(c.phone || '').toLowerCase().includes(term)
    )
  }, [customers, search])

  const progressPercent = value =>
    Math.min(100, Math.round((Number(value || 0) / required) * 100))

  const navItems = [
    ['home', '⌂', 'الرئيسية'],
    ['customers', '♟', 'الزبائن'],
    ['visits', '♧', 'طلبات الزيارات'],
    ['qr', '▦', 'رمز QR'],
    ['rewards', '🎁', 'المكافآت']
  ]

  if (loading) {
    return (
      <main dir="rtl" style={{
        minHeight: '100vh', background: C.bg, color: C.cream,
        display: 'grid', placeItems: 'center', fontFamily: 'Arial'
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 48 }}>☕</div>
          <h2>NAEL BUSINESS</h2>
          <p style={{ color: C.muted }}>جاري تحضير فضاء المحل...</p>
        </div>
      </main>
    )
  }

  if (!shop) {
    return (
      <main dir="rtl" style={{
        minHeight: '100vh', background: C.bg, color: C.cream,
        padding: 25, fontFamily: 'Arial'
      }}>
        <section style={{ ...panel, maxWidth: 500, margin: '60px auto' }}>
          <h2>تعذر الدخول إلى المحل</h2>
          <p style={{ color: '#ffb4a8' }}>{message}</p>
          <button style={button(true)} onClick={loadDashboard}>
            إعادة المحاولة
          </button>
          <button style={{ ...button(), marginRight: 8 }} onClick={onLogout}>
            تسجيل الخروج
          </button>
        </section>
      </main>
    )
  }

  return (
    <main dir="rtl" style={{
      minHeight: '100vh',
      background: `radial-gradient(ellipse at 80% 0%,#492716 0%,${C.bg} 48%)`,
      color: C.cream,
      padding: '20px clamp(12px,3vw,34px)',
      fontFamily: 'Arial, sans-serif',
      boxSizing: 'border-box'
    }}>
      <GlobalVisitNotifications />
      {/* إشعارات طلبات الزيارة في جميع الصفحات */}
      <GlobalVisitNotifications />

      <style>{`
        * { box-sizing: border-box; }
        .coffee-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:14px; }
        .coffee-nav { display:flex; flex-wrap:wrap; gap:9px; margin:20px 0; }
        .coffee-stat { background:linear-gradient(145deg,#3b2417,#24150e); border:1px solid #704727; border-radius:18px; padding:18px; }
        .coffee-cups { display:flex; flex-wrap:wrap; align-items:center; justify-content:center; gap:9px; margin-top:22px; }
        .coffee-cup { width:58px; height:70px; border-radius:13px; border:1px solid #9a6b36; background:linear-gradient(145deg,#56331e,#2a180f); display:flex; flex-direction:column; justify-content:center; align-items:center; }
        .coffee-cup.done { background:linear-gradient(145deg,#e9ad43,#b87925); color:#2a1609; border-color:#ffdb8b; }
        .coffee-gift { width:72px; height:78px; display:flex; flex-direction:column; justify-content:center; align-items:center; border:2px solid #ffd783; border-radius:15px; background:linear-gradient(145deg,#ffdb83,#b87925); color:#2a1609; box-shadow:0 0 22px #d99b3d88; }
        .coffee-content { max-width:1250px; margin:auto; }
        .coffee-input { width:100%; padding:13px; border-radius:11px; border:1px solid #704727; background:#1b100b; color:#fff1d8; margin:10px 0 18px; }
        @media(max-width:700px) {
          .coffee-grid { grid-template-columns:1fr; }
          .coffee-header { align-items:flex-start !important; flex-direction:column; }
          .coffee-cup { width:49px; height:64px; }
        }
      `}</style>

      <div className="coffee-content">
        <header className="coffee-header" style={{
          ...panel, display: 'flex', justifyContent: 'space-between',
          alignItems: 'center', gap: 15, borderRadius: 22
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            {shop.logo_url ? (
              <img src={shop.logo_url} alt={shop.name} style={{
                width: 64, height: 64, borderRadius: 16, objectFit: 'cover'
              }} />
            ) : (
              <div style={{
                width: 64, height: 64, borderRadius: 16,
                display: 'grid', placeItems: 'center',
                background: '#4a2b19', fontSize: 34
              }}>☕</div>
            )}
            <div>
              <div style={{ color: C.gold, fontSize: 12, letterSpacing: 2 }}>
                NAEL BUSINESS • COFFEE CLUB
              </div>
              <h1 style={{ margin: '6px 0', fontSize: 25 }}>{shop.name}</h1>
              <div style={{ color: C.muted, fontSize: 13 }}>
                مرحبا بك في فضاء محلك
              </div>
            </div>
          </div>
          <button onClick={onLogout} style={{
            ...button(), borderColor: '#925044', color: '#ffd0c8'
          }}>تسجيل الخروج ↗</button>
        </header>

        <nav className="coffee-nav">
          {navItems.map(([value, icon, label]) => (
            <button key={value} onClick={() => setPage(value)}
              style={button(page === value)}>
              <span style={{ marginLeft: 7 }}>{icon}</span>{label}
            </button>
          ))}
        </nav>

        {message && (
          <div style={{
            ...panel, marginBottom: 16, color: '#ffd783',
            borderColor: '#9a6b36'
          }}>{message}</div>
        )}

        {page === 'home' && (
          <>
            <section style={{
              ...panel, overflow: 'hidden', position: 'relative',
              background: 'linear-gradient(110deg,#2b160d,#70401e 58%,#32190e)',
              borderColor: C.gold, padding: 'clamp(20px,4vw,38px)'
            }}>
              <div style={{
                color: C.goldLight, fontSize: 13, fontWeight: 700,
                letterSpacing: 2
              }}>برنامج الولاء ديالك</div>
              <h2 style={{
                fontSize: 'clamp(25px,4vw,38px)', margin: '12px 0 8px'
              }}>كل زيارة تقرب زبائنك من الهدية ☕</h2>
              <p style={{ color: '#f0d5b0', margin: 0 }}>
                {program
                  ? `جمع ${required} زيارات واحصل على: ${program.reward_name || 'المكافأة'}`
                  : 'وجد برنامج الولاء ديالك وابدأ في استقبال الزبائن'}
              </p>

              <div className="coffee-cups">
                {Array.from({ length: required }, (_, i) => (
                  <div className="coffee-cup" key={i}>
                    <span style={{ fontSize: 27 }}>☕</span>
                    <strong>{i + 1}</strong>
                  </div>
                ))}
                <div className="coffee-gift">
                  <span style={{ fontSize: 34 }}>🎁</span>
                  <strong style={{ fontSize: 11 }}>هدية</strong>
                </div>
              </div>
              <div style={{
                textAlign: 'center', color: C.goldLight,
                fontSize: 13, marginTop: 16
              }}>
                {program
                  ? `بعد ${required} زيارات، الزبون يستحق ${program.reward_name || 'المكافأة'}`
                  : 'سيظهر مسار الأكواب والهدية هنا بعد إعداد البرنامج'}
              </div>
            </section>

            <section className="coffee-grid" style={{ margin: '16px 0' }}>
              <div className="coffee-stat">
                <div style={{ color: C.muted }}>👥 عدد الزبائن</div>
                <div style={{ color: C.goldLight, fontSize: 36, fontWeight: 800, marginTop: 10 }}>
                  {customers.length}
                </div>
                <div style={{ color: C.muted, fontSize: 12 }}>زبون مسجل</div>
              </div>
              <div className="coffee-stat">
                <div style={{ color: C.muted }}>☕ مجموع الزيارات</div>
                <div style={{ color: C.goldLight, fontSize: 36, fontWeight: 800, marginTop: 10 }}>
                  {totalVisits}
                </div>
                <div style={{ color: C.muted, fontSize: 12 }}>زيارة مسجلة</div>
              </div>
              <div className="coffee-stat">
                <div style={{ color: C.muted }}>🎁 تقدم البطاقات</div>
                <div style={{ color: C.goldLight, fontSize: 36, fontWeight: 800, marginTop: 10 }}>
                  {totalProgress}
                </div>
                <div style={{ color: C.muted, fontSize: 12 }}>زيارة نحو المكافأة</div>
              </div>
            </section>

            <section className="coffee-grid">
              <div style={{ ...panel, gridColumn: 'span 2' }}>
                <h3 style={{ color: C.goldLight, marginTop: 0 }}>
                  🎁 برنامج المكافآت
                </h3>
                {program ? (
                  <>
                    <h2 style={{ fontSize: 25 }}>{program.reward_name}</h2>
                    <p style={{ color: C.muted }}>
                      {required} زيارات للحصول على المكافأة
                    </p>
                    {program.reward_details && (
                      <p>{program.reward_details}</p>
                    )}
                    <span style={{
                      display: 'inline-block', padding: '7px 12px',
                      borderRadius: 20,
                      background: program.active ? '#245638' : '#5c3028',
                      color: '#fff'
                    }}>
                      {program.active ? '● البرنامج مفعل' : '● البرنامج متوقف'}
                    </span>
                  </>
                ) : (
                  <p style={{ color: C.muted }}>
                    لم يتم إعداد برنامج الولاء لهذا المحل بعد.
                  </p>
                )}
              </div>
              <div style={{
                ...panel, display: 'flex', flexDirection: 'column',
                justifyContent: 'center', alignItems: 'center',
                textAlign: 'center'
              }}>
                <div style={{ fontSize: 42 }}>☕</div>
                <h3 style={{ color: C.goldLight }}>خلي زبائنك يرجعو</h3>
                <p style={{ color: C.muted, fontSize: 13 }}>
                  كل زيارة كتقربهم من الهدية
                </p>
                <button style={button(true)} onClick={() => setPage('qr')}>
                  عرض رمز QR
                </button>
              </div>
            </section>

            <button onClick={loadDashboard} style={{
              ...button(true), width: '100%', marginTop: 17, padding: 15
            }}>↻ تحديث المعلومات</button>
          </>
        )}

        {page === 'customers' && (
          <section style={panel}>
            <h2 style={{ color: C.goldLight }}>👥 الزبائن</h2>
            <input className="coffee-input" value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="البحث باسم الزبون أو الهاتف..." />
            <p style={{ color: C.muted }}>
              عدد النتائج: {filteredCustomers.length}
            </p>
            {filteredCustomers.length === 0 && (
              <p style={{ color: C.muted }}>لا توجد نتائج.</p>
            )}
            {filteredCustomers.map(customer => (
              <article key={customer.card_id || customer.customer_id}
                style={{
                  background: '#1b100b', border: '1px solid #68432b',
                  borderRadius: 15, padding: 16, marginBottom: 12
                }}>
                <h3 style={{ marginTop: 0 }}>{customer.full_name || 'زبون جديد'}</h3>
                {customer.phone && <p style={{ color: C.muted }}>الهاتف: {customer.phone}</p>}
                <p>الزيارات الحالية: {customer.progress || 0} / {required}</p>
                <p style={{ color: C.muted }}>مجموع الزيارات: {customer.total_visits || 0}</p>
                <div style={{
                  height: 10, background: '#4b382b',
                  borderRadius: 20, overflow: 'hidden'
                }}>
                  <div style={{
                    height: '100%', width: `${progressPercent(customer.progress)}%`,
                    background: 'linear-gradient(90deg,#b87925,#ffd783)',
                    borderRadius: 20
                  }} />
                </div>
                <p style={{ color: C.goldLight, fontSize: 12 }}>
                  التقدم نحو المكافأة: {progressPercent(customer.progress)}%
                </p>
              </article>
            ))}
          </section>
        )}

        {page === 'visits' && (
          <section style={panel}>
            <h2 style={{ color: C.goldLight, marginTop: 0 }}>
              🔔 طلبات الزيارات
            </h2>
            <VisitRequests />
          </section>
        )}

        {page === 'qr' && (
          <section style={{ ...panel, textAlign: 'center' }}>
            <h2 style={{ color: C.goldLight }}>📱 رمز QR ديال المحل</h2>
            <p style={{ color: C.muted }}>
              الزبون كيسكاني الرمز باش يطلب تسجيل الزيارة.
            </p>
            <div style={{
              background: '#fff', borderRadius: 18, padding: 18,
              display: 'inline-block', margin: 15
            }}>
              <ShopQR shop={shop} />
            </div>
            <h3>{shop.name}</h3>
            <p style={{ color: C.muted }}>احتفظ بالرمز في مكان واضح داخل المحل.</p>
          </section>
        )}

        {page === 'rewards' && (
          <section style={panel}>
            <h2 style={{ color: C.goldLight }}>🎁 برنامج المكافآت</h2>
            {program ? (
              <>
                <h2>{program.reward_name}</h2>
                <p>عدد الزيارات المطلوبة: {required}</p>
                <p>نوع المكافأة: {program.reward_type}</p>
                {program.reward_details && <p>{program.reward_details}</p>}
                <p>الحالة: {program.active ? 'مفعل ✓' : 'متوقف'}</p>
                <div className="coffee-cups">
                  {Array.from({ length: required }, (_, i) => (
                    <div className="coffee-cup" key={i}>
                      <span style={{ fontSize: 27 }}>☕</span>
                      <strong>{i + 1}</strong>
                    </div>
                  ))}
                  <div className="coffee-gift">
                    <span style={{ fontSize: 34 }}>🎁</span>
                    <strong style={{ fontSize: 11 }}>هدية</strong>
                  </div>
                </div>
              </>
            ) : (
              <p style={{ color: C.muted }}>
                لا يوجد برنامج ولاء مسجل لهذا المحل.
              </p>
            )}
          </section>
        )}

        <footer style={{
          textAlign: 'center', padding: '30px 10px 12px',
          color: '#a9896c', fontSize: 12
        }}>
          <div style={{ color: C.gold, fontSize: 22 }}>♡</div>
          شكراً لوفائك معنا
          <div style={{ marginTop: 8, letterSpacing: 2 }}>
            NAEL BUSINESS LOYALTY
          </div>
        </footer>
      </div>
    </main>
  )
}

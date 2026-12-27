import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'

export default function CustomerCard() {
  const [loading, setLoading] = useState(true)
  const [card, setCard] = useState(null)
  const [program, setProgram] = useState(null)
  const [message, setMessage] = useState('')
  const [status, setStatus] = useState('')

  const loadCard = useCallback(async () => {
    const { data, error } = await supabase.rpc('get_my_customer_card')
    if (error) throw error

    if (data?.success) {
      setCard(data.card)
      setProgram(data.program)
    } else {
      setCard(null)
      setProgram(null)
    }
    return data
  }, [])

  const requestVisit = useCallback(async () => {
    try {
      setLoading(true)
      setMessage('')

      let { data: { session } } = await supabase.auth.getSession()

      if (!session) {
        const { data, error } = await supabase.auth.signInAnonymously()
        if (error) throw error
        session = data.session
      }

      const shopToken = new URLSearchParams(window.location.search).get('shop')
      if (!shopToken) throw new Error('رابط QR ديال المحل غير صحيح')

      const { data, error } = await supabase.rpc(
        'request_shop_visit',
        { p_shop_token: shopToken }
      )

      if (error) throw error
      if (!data?.success) {
        throw new Error(data?.message || 'تعذر تسجيل الطلب')
      }

      setStatus(data.status || 'pending')
      setMessage(data.message || 'طلب الزيارة تسجل، تسنى تأكيد المحل.')
      await loadCard()
    } catch (error) {
      setMessage(error.message || 'وقع خطأ')
    } finally {
      setLoading(false)
    }
  }, [loadCard])

  const refreshCard = async () => {
    try {
      setLoading(true)
      setMessage('')
      await loadCard()
      setMessage('تحدّثات بطاقة الوفاء.')
    } catch (error) {
      setMessage(error.message || 'تعذر تحديث البطاقة')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    requestVisit()
  }, [requestVisit])

  const progress = Number(card?.progress || 0)
  const totalVisits = Number(card?.total_visits || 0)
  const required = Number(program?.visits_required || 0)
  const percentage = required > 0
    ? Math.min(100, (progress / required) * 100)
    : 0

  return (
    <main style={{
      minHeight: '100vh',
      background: '#f3f6fb',
      padding: 20,
      fontFamily: 'Arial',
      direction: 'rtl',
      color: '#172033'
    }}>
      <div style={{
        maxWidth: 450,
        margin: '30px auto',
        background: 'white',
        borderRadius: 20,
        padding: 24,
        boxShadow: '0 5px 25px #00000012'
      }}>
        <h1 style={{ textAlign: 'center', color: '#166534' }}>
          NAEL BUSINESS
        </h1>
        <h2 style={{ textAlign: 'center' }}>بطاقة الوفاء ديالك</h2>

        {loading ? (
          <p style={{ textAlign: 'center' }}>جاري التحميل...</p>
        ) : (
          <>
            <div style={{
              background: '#f0fdf4',
              padding: 16,
              borderRadius: 14,
              textAlign: 'center',
              marginBottom: 20
            }}>
              <h3>
                {status === 'pending'
                  ? '⏳ الزيارة في انتظار التأكيد'
                  : status === 'approved'
                    ? '✅ الزيارة تأكدات'
                    : 'حالة الزيارة'}
              </h3>
              <p>{message}</p>
            </div>

            {card ? (
              <div>
                <h3 style={{ textAlign: 'center' }}>تقدم بطاقة الوفاء</h3>

                <div style={{
                  display: 'flex',
                  justifyContent: 'space-around',
                  textAlign: 'center',
                  margin: '20px 0'
                }}>
                  <div>
                    <strong style={{ fontSize: 28 }}>{progress}</strong>
                    <p>الزيارات الحالية</p>
                  </div>
                  <div>
                    <strong style={{ fontSize: 28 }}>{totalVisits}</strong>
                    <p>مجموع الزيارات</p>
                  </div>
                  <div>
                    <strong style={{ fontSize: 28 }}>{required || '—'}</strong>
                    <p>الزيارات المطلوبة</p>
                  </div>
                </div>

                <div style={{
                  height: 14,
                  background: '#b4c8f0',
                  borderRadius: 20,
                  overflow: 'hidden'
                }}>
                  <div style={{
width: `${percentage}%`,                    background: '#16a34a',
                    borderRadius: 20,
                    transition: 'width .3s'
                  }} />
                </div>

<p style={{ textAlign: 'center' }}>
  {required > 0 ? (
    <span>
      باقي {Math.max(0, required - progress)} زيارات باش تاخذ الجائزة
    </span>
  ) : (
    <span>برنامج الوفاء غير متوفر حاليا</span>
  )}
</p>
                {program?.reward_name && (
                  <p style={{ textAlign: 'center' }}>
                    🎁 المكافأة: {program.reward_name}
                  </p>
                )}
              </div>
            ) : (
              <p style={{ textAlign: 'center' }}>
                بطاقة الوفاء غادي تبان منين تتسجل أول زيارة.
              </p>
            )}

            <button
              onClick={refreshCard}
              disabled={loading}
              style={{
                width: '100%',
                padding: 14,
                marginTop: 20,
                border: 0,
                borderRadius: 10,
                background: '#166534',
                color: 'white',
                fontSize: 16,
                cursor: 'pointer'
              }}
            >
              تحديث بطاقة الوفاء
            </button>
          </>
        )}
      </div>
    </main>
  )
}
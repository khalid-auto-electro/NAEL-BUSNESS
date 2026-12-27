import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'

export default function CustomerCard() {
  const [loading, setLoading] = useState(true)
  const [card, setCard] = useState(null)
  const [program, setProgram] = useState(null)
  const [message, setMessage] = useState('')
  const [status, setStatus] = useState('')
  const [sending, setSending] = useState(false)

  const requestedRef = useRef(false)
  const sendingRef = useRef(false)

  const ensureSession = useCallback(async () => {
    const { data: sessionData, error: sessionError } =
      await supabase.auth.getSession()

    if (sessionError) throw sessionError

    if (sessionData.session) return sessionData.session

    const { data, error } =
      await supabase.auth.signInAnonymously()

    if (error) throw error
    if (!data.session) {
      throw new Error('تعذر إنشاء حساب الزبون')
    }

    return data.session
  }, [])

  const loadCard = useCallback(async () => {
    const { data, error } =
      await supabase.rpc('get_my_customer_card')

    if (error) throw error

    if (data?.success) {
      setCard(data.card || null)
      setProgram(data.program || null)
    } else {
      setCard(null)
      setProgram(null)
      if (data?.message) setMessage(data.message)
    }

    return data
  }, [])

  const requestVisit = useCallback(async () => {
    if (sendingRef.current) return

    sendingRef.current = true
    setSending(true)
    setMessage('')

    try {
      await ensureSession()

      const shopToken = new URLSearchParams(
        window.location.search
      ).get('shop')

      if (!shopToken) {
        throw new Error('رابط المحل غير صحيح')
      }

      const { data, error } = await supabase.rpc(
        'request_shop_visit',
        { p_shop_token: shopToken }
      )

      if (error) throw error

      if (!data?.success) {
        throw new Error(
          data?.message || 'تعذر إرسال طلب الزيارة'
        )
      }

      setStatus(data.status || 'pending')
      setMessage(
        data.message || 'تم إرسال طلب الزيارة بنجاح'
      )

      await loadCard()
    } catch (error) {
      setMessage('❌ ' + (error.message || 'وقع خطأ'))
    } finally {
      sendingRef.current = false
      setSending(false)
    }
  }, [ensureSession, loadCard])

  useEffect(() => {
    let active = true

    async function initialize() {
      try {
        // أولا: تسجيل دخول الزبون
        await ensureSession()

        if (!active) return

        // ثانيا: إرسال طلب الزيارة مرة واحدة
        if (!requestedRef.current) {
          requestedRef.current = true
          await requestVisit()
        }

        if (!active) return

        // ثالثا: تحميل البطاقة بعد تسجيل الزبون
        await loadCard()
      } catch (error) {
        if (active) {
          setMessage('❌ ' + (error.message || 'وقع خطأ'))
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    initialize()

    const interval = setInterval(async () => {
      try {
        await ensureSession()
        await loadCard()
      } catch (error) {
        console.error('Card refresh error:', error)
      }
    }, 5000)

    return () => {
      active = false
      clearInterval(interval)
    }
  }, [ensureSession, requestVisit, loadCard])

  const progress = Number(card?.progress || 0)
  const totalVisits = Number(card?.total_visits || 0)
  const required = Number(program?.visits_required || 0)

  const percentage = required > 0
    ? Math.min(100, (progress / required) * 100)
    : 0

  return (
    <main dir="rtl" style={{
      minHeight: '100vh',
      background: '#f3f6fb',
      padding: 20,
      fontFamily: 'Arial, sans-serif',
      color: '#172033'
    }}>
      <div style={{
        maxWidth: 450,
        margin: '30px auto',
        background: '#fff',
        borderRadius: 20,
        padding: 24,
        boxShadow: '0 5px 25px #00000012'
      }}>
        <h1 style={{
          textAlign: 'center',
          color: '#166534'
        }}>
          NAEL BUSINESS
        </h1>

        <h2 style={{ textAlign: 'center' }}>
          بطاقة الوفاء ديالك
        </h2>

        {loading ? (
          <p style={{ textAlign: 'center' }}>
            جاري تحميل البطاقة...
          </p>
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
                  ? '⏳ طلب الزيارة في انتظار التأكيد'
                  : status === 'approved'
                    ? '✅ تمت المصادقة على الزيارة'
                    : 'مرحبا بك في برنامج الوفاء'}
              </h3>
              {message && <p>{message}</p>}
            </div>

            {card ? (
              <>
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-around',
                  textAlign: 'center',
                  margin: '20px 0'
                }}>
                  <div>
                    <strong style={{ fontSize: 28 }}>
                      {progress}
                    </strong>
                    <p>الزيارات الحالية</p>
                  </div>

                  <div>
                    <strong style={{ fontSize: 28 }}>
                      {totalVisits}
                    </strong>
                    <p>مجموع الزيارات</p>
                  </div>

                  <div>
                    <strong style={{ fontSize: 28 }}>
                      {required || '—'}
                    </strong>
                    <p>الزيارات المطلوبة</p>
                  </div>
                </div>

                <div style={{
                  height: 14,
                  background: '#e5e7eb',
                  borderRadius: 20,
                  overflow: 'hidden'
                }}>
                  <div style={{
                    width: percentage + '%',
                    height: '100%',
                    background: '#16a34a',
                    borderRadius: 20,
                    transition: 'width .35s'
                  }} />
                </div>

                <p style={{ textAlign: 'center' }}>
                  {required > 0
                    ? باقي لك ${Math.max(0, required - progress)} زيارة باش تاخذ الجائزة
                    : 'برنامج الوفاء غير متوفر حالياً'}
                </p>

                {program?.reward_name && (
                  <p style={{ textAlign: 'center' }}>
                    🎁 الجائزة: {program.reward_name}
                  </p>
                )}
              </>
            ) : (
              <p style={{ textAlign: 'center' }}>
                {message || 'البطاقة غير متوفرة حالياً'}
              </p>
            )}

            <button
              onClick={async () => {
                setLoading(true)
                try {
                  await ensureSession()
                  await loadCard()
                  setMessage('تم تحديث البطاقة')
                } catch (error) {
                  setMessage('❌ ' + error.message)
                } finally {
                  setLoading(false)
                }
              }}
              disabled={loading || sending}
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
              تحديث البطاقة
            </button>
          </>
        )}
      </div>
    </main>
  )
}

import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'

export default function VisitRequests() {
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [processing, setProcessing] = useState(null)
  const [message, setMessage] = useState('')

  const loadRequests = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true)

    try {
      const { data, error } = await supabase.rpc(
        'get_pending_visit_requests'
      )

      if (error) throw error

      setRequests(Array.isArray(data) ? data : [])
    } catch (error) {
      setMessage('خطأ في تحميل الطلبات: ' + error.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadRequests(true)

    const interval = setInterval(() => {
      loadRequests(false)
    }, 1000)

    return () => clearInterval(interval)
  }, [loadRequests])

  async function handleRequest(requestId, action) {
    if (processing !== null) return

    setProcessing(requestId)
    setMessage('')

    try {
      const functionName = action === 'approve'
        ? 'approve_visit_request'
        : 'reject_visit_request'

      const { data, error } = await supabase.rpc(functionName, {
        p_request_id: requestId
      })

      if (error) throw error

      if (data?.success === false) {
        throw new Error(data.message || 'تعذر معالجة الطلب')
      }

      setMessage(
        action === 'approve'
          ? '✅ تمت الموافقة على الزيارة'
          : 'تم رفض طلب الزيارة'
      )

      await loadRequests(false)
    } catch (error) {
      setMessage('❌ ' + error.message)
    } finally {
      setProcessing(null)
    }
  }

  return (
    <section dir="rtl" style={{
      background: '#fff',
      color: '#222',
      padding: 18,
      borderRadius: 16
    }}>
      <h2>🔔 طلبات الزيارات</h2>

      <button
        onClick={() => loadRequests(true)}
        disabled={loading || processing !== null}
        style={{
          padding: 12,
          border: 0,
          borderRadius: 9,
          background: '#16a34a',
          color: '#fff',
          cursor: 'pointer'
        }}
      >
        تحديث الطلبات
      </button>

      {message && (
        <p style={{ marginTop: 15 }}>{message}</p>
      )}

      {loading ? (
        <p>جاري تحميل الطلبات...</p>
      ) : requests.length === 0 ? (
        <p>ما كاين حتى طلب زيارة جديد دابا.</p>
      ) : (
        requests.map((item) => (
          <article
            key={item.request_id}
            style={{
              border: '1px solid #ddd',
              borderRadius: 12,
              padding: 15,
              marginTop: 15
            }}
          >
            <h3>{item.customer_name || 'زبون'}</h3>

            <p>الهاتف: {item.customer_phone || 'غير متوفر'}</p>

            <p>
              تاريخ الطلب:{' '}
              {item.requested_at
                ? new Date(item.requested_at).toLocaleString('ar-MA')
                : 'غير معروف'}
            </p>

            <div style={{
              display: 'flex',
              gap: 10,
              flexWrap: 'wrap'
            }}>
              <button
                disabled={processing !== null}
                onClick={() => handleRequest(item.request_id, 'approve')}
                style={{
                  padding: '11px 18px',
                  border: 0,
                  borderRadius: 9,
                  background: '#16a34a',
                  color: '#fff'
                }}
              >
                {processing === item.request_id
                  ? 'جاري المعالجة...'
                  : 'تأكيد الزيارة'}
              </button>

              <button
                disabled={processing !== null}
                onClick={() => handleRequest(item.request_id, 'reject')}
                style={{
                  padding: '11px 18px',
                  border: 0,
                  borderRadius: 9,
                  background: '#dc2626',
                  color: '#fff'
                }}
              >
                رفض
              </button>
            </div>
          </article>
        ))
      )}
    </section>
  )
}

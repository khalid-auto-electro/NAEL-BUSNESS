import { useEffect, useState, useCallback } from 'react'
import { supabase } from './supabase'

export default function Customers() {
  const [customers, setCustomers] = useState([])
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)

  const loadCustomers = useCallback(async () => {
    setLoading(true)
    setMessage('')

    try {
      const { data, error } = await supabase.rpc(
        'get_my_shop_customers'
      )

      if (error) throw error

      setCustomers(Array.isArray(data) ? data : [])
    } catch (error) {
      setMessage('تعذر تحميل الزبائن: ' + error.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadCustomers()
  }, [loadCustomers])

  const totalVisits = customers.reduce(
    (sum, customer) => sum + Number(customer.total_visits || 0),
    0
  )

  return (
    <div className="customers-page" dir="rtl">
      <h1>لوحة الزبائن</h1>
      <p>تتبع الزبائن والزيارات ديال المحل ديالك.</p>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))',
        gap: 12,
        margin: '20px 0'
      }}>
        <div className="customer-card">
          <h3>عدد الزبائن</h3>
          <h2>{customers.length}</h2>
        </div>

        <div className="customer-card">
          <h3>مجموع الزيارات</h3>
          <h2>{totalVisits}</h2>
        </div>
      </div>

      <button onClick={loadCustomers} disabled={loading}>
        {loading ? 'جاري التحديث...' : 'تحديث البيانات'}
      </button>

      {message && <p>{message}</p>}

      {loading ? (
        <p>جاري تحميل الزبائن...</p>
      ) : customers.length === 0 ? (
        <p>مازال ما تسجل حتى زبون. الزبائن غادي يبانوا هنا من بعد مسح QR ديال المحل.</p>
      ) : (
        <>
          <h2>لائحة الزبائن ({customers.length})</h2>

          {customers.map(customer => (
            <div
              className="customer-card"
              key={customer.card_id || customer.customer_id}
              style={{
                background: '#fff',
                color: '#222',
                padding: 16,
                margin: '12px 0',
                borderRadius: 12
              }}
            >
              <h3>{customer.full_name || 'زبون جديد'}</h3>
              <p>الهاتف: {customer.phone || 'غير متوفر'}</p>
              <p>
                الزيارات الحالية: {customer.progress}
              </p>
              <p>
                مجموع الزيارات: {customer.total_visits}
              </p>
            </div>
          ))}
        </>
      )}
    </div>
  )
}
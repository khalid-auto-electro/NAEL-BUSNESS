import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from './supabase';

export default function CustomerCard() {
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [card, setCard] = useState(null);
  const [program, setProgram] = useState(null);
  const [message, setMessage] = useState('');
  const [requestSent, setRequestSent] = useState(false);
  const requestedRef = useRef(false);

  const loadCard = useCallback(async () => {
    const { data, error } = await supabase.rpc('get_my_customer_card');

    if (error) throw error;

    if (data?.success) {
      setCard(data.card || null);
      setProgram(data.program || null);
    } else {
      setCard(null);
      setProgram(null);
    }

    return data;
  }, []);

  const requestVisit = useCallback(async () => {
    if (sending) return;

    setSending(true);
    setMessage('');

    try {
      const shopToken = new URLSearchParams(
        window.location.search
      ).get('shop');

      if (!shopToken) {
        throw new Error('رابط QR ديال المحل غير صحيح');
      }

      let { data: sessionData, error: sessionError } =
        await supabase.auth.getSession();

      if (sessionError) throw sessionError;

      if (!sessionData.session) {
        const { data, error } =
          await supabase.auth.signInAnonymously();

        if (error) throw error;
        if (!data.session) {
          throw new Error('تعذر إنشاء حساب الزبون');
        }
      }

      const { data, error } = await supabase.rpc(
        'request_shop_visit',
        { p_shop_token: shopToken }
      );

      if (error) throw error;

      if (!data?.success) {
        throw new Error(data?.message || 'لم يتم إرسال الطلب');
      }

      setRequestSent(true);
      setMessage('✅ تم إرسال طلب الزيارة. انتظر موافقة المحل.');

      try {
        await loadCard();
      } catch (e) {
        console.error('Card loading:', e);
      }
    } catch (error) {
      setMessage('❌ ' + (error.message || 'وقع خطأ أثناء إرسال الطلب'));
      requestedRef.current = false;
    } finally {
      setSending(false);
    }
  }, [loadCard, sending]);

  useEffect(() => {
    let active = true;

    async function initialize() {
      setLoading(true);

      if (!requestedRef.current) {
        requestedRef.current = true;
        await requestVisit();
      }

      if (active) {
        try {
          await loadCard();
        } catch (error) {
          console.error('Card loading:', error);
        }

        setLoading(false);
      }
    }

    initialize();

    return () => {
      active = false;
    };
  }, [requestVisit, loadCard]);

  const refreshCard = async () => {
    setLoading(true);
    try {
      await loadCard();
      setMessage('تم تحديث البطاقة');
    } catch (error) {
      setMessage('❌ ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main dir="rtl" style={{
      minHeight: '100vh',
      background: '#f5f7fb',
      padding: '24px 16px',
      fontFamily: 'Arial, sans-serif',
      color: '#172033'
    }}>
      <div style={{
        maxWidth: '480px',
        margin: '30px auto',
        background: '#fff',
        padding: '25px',
        borderRadius: '18px',
        boxShadow: '0 5px 25px rgba(0,0,0,0.07)'
      }}>
        <h2 style={{ textAlign: 'center', marginTop: 0 }}>
          مرحبا بك في برنامج الوفاء
        </h2>

        <p style={{
          textAlign: 'center',
          color: '#667085'
        }}>
          امسح رمز QR وسجل زيارتك عند المحل
        </p>

        {message && (
          <div style={{
            padding: '13px',
            margin: '18px 0',
            borderRadius: '10px',
            background: message.startsWith('❌') ? '#feecec' : '#e8f8ee',
            color: message.startsWith('❌') ? '#b42318' : '#067647',
            textAlign: 'center'
          }}>
            {message}
          </div>
        )}

        {sending && (
          <p style={{ textAlign: 'center' }}>
            جاري إرسال طلب الزيارة...
          </p>
        )}

        {loading && !sending && (
          <p style={{ textAlign: 'center' }}>
            جاري تحميل البطاقة...
          </p>
        )}

        {card && (
          <section style={{
            background: '#172b4d',
            color: 'white',
            padding: '22px',
            borderRadius: '15px',
            marginTop: '20px'
          }}>
            <h3 style={{ marginTop: 0 }}>بطاقة الوفاء</h3>

            <p>
              عدد الزيارات: {card.total_visits ?? 0}
            </p>

            <p>
              التقدم: {card.progress ?? 0}
              {program?.visits_required
                ? ` / ${program.visits_required}`
                : ''}
            </p>

            {program?.reward_name && (
              <p>المكافأة: {program.reward_name}</p>
            )}
          </section>
        )}

        {!requestSent && !sending && (
          <button
            onClick={requestVisit}
            style={{
              width: '100%',
              padding: '15px',
              marginTop: '20px',
              border: 0,
              borderRadius: '10px',
              background: '#1769ff',
              color: 'white',
              fontSize: '16px',
              fontWeight: 'bold',
              cursor: 'pointer'
            }}
          >
            إرسال طلب الزيارة
          </button>
        )}

        <button
          onClick={refreshCard}
          disabled={loading}
          style={{
            width: '100%',
            padding: '14px',
            marginTop: '12px',
            border: '1px solid #d0d5dd',
            borderRadius: '10px',
            background: 'white',
            color: '#172033',
            fontSize: '15px',
            cursor: 'pointer'
          }}
        >
          تحديث البطاقة
        </button>
      </div>
    </main>
  );
}

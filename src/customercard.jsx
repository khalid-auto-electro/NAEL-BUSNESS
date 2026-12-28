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
  const sendingRef = useRef(false);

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
    if (sendingRef.current) return;

    sendingRef.current = true;
    setSending(true);
    setMessage('');

    try {
      const shopToken = new URLSearchParams(
        window.location.search
      ).get('shop');

      if (!shopToken) {
        throw new Error('رابط QR ديال المحل غير صحيح');
      }

      const { data: sessionData, error: sessionError } =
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

      await loadCard();
    } catch (error) {
      setMessage('❌ ' + (error.message || 'وقع خطأ أثناء إرسال الطلب'));
      requestedRef.current = false;
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }, [loadCard]);

  useEffect(() => {
    let active = true;

    async function initialize() {
      try {
        if (!requestedRef.current) {
          requestedRef.current = true;
          await requestVisit();
        }

        await loadCard();
      } catch (error) {
        if (active) {
          setMessage('❌ ' + (error.message || 'تعذر تحميل البطاقة'));
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    initialize();

    return () => {
      active = false;
    };
  }, [requestVisit, loadCard]);

  async function refreshCard() {
    setLoading(true);
    try {
      await loadCard();
      setMessage('✅ تم تحديث البطاقة');
    } catch (error) {
      setMessage('❌ ' + error.message);
    } finally {
      setLoading(false);
    }
  }

  const required = Math.max(
    1,
    Number(program?.visits_required || 10)
  );

  const progress = Math.min(
    required,
    Math.max(0, Number(card?.progress || 0))
  );

  const remaining = Math.max(0, required - progress);
  const percentage = Math.round((progress / required) * 100);
  const rewardReady = progress >= required;

  return (
    <main dir="rtl" style={{
      minHeight: '100vh',
      padding: '28px 16px 45px',
      boxSizing: 'border-box',
      fontFamily: 'Arial, sans-serif',
      color: '#fff',
      background: 'radial-gradient(circle at top, #49301f 0%, #21150f 48%, #120d0a 100%)'
    }}>
      <div style={{
        maxWidth: 490,
        margin: '0 auto'
      }}>

        <header style={{
          textAlign: 'center',
          padding: '18px 10px 24px'
        }}>
          <div style={{
            fontSize: 43,
            marginBottom: 10
          }}>☕</div>

          <div style={{
            color: '#e8bd83',
            fontSize: 12,
            letterSpacing: 3,
            fontWeight: 'bold'
          }}>
            NAEL BUSINESS
          </div>

          <h1 style={{
            fontSize: 27,
            margin: '12px 0 8px',
            fontWeight: 800
          }}>
            بطاقة الوفاء
          </h1>

          <p style={{
            color: '#d0bba8',
            margin: 0,
            fontSize: 14
          }}>
            كل قهوة تقربك من هديتك 🎁
          </p>
        </header>

        {message && (
          <div style={{
            padding: 14,
            borderRadius: 13,
            marginBottom: 18,
            textAlign: 'center',
            background: message.startsWith('❌')
              ? '#572522'
              : '#183c2c',
            color: message.startsWith('❌')
              ? '#ffd3cf'
              : '#a9f2c8',
            border: '1px solid rgba(255,255,255,0.08)',
            fontSize: 14
          }}>
            {message}
          </div>
        )}

        {sending && (
          <p style={{ textAlign: 'center', color: '#e8bd83' }}>
            جاري إرسال طلب الزيارة...
          </p>
        )}

        <section style={{
          background: 'linear-gradient(145deg, #fffaf1, #ead9c1)',
          color: '#392416',
          borderRadius: 25,
          padding: '25px 18px',
          boxShadow: '0 18px 45px rgba(0,0,0,0.35)',
          border: '1px solid #d8b98e'
        }}>

          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            marginBottom: 22
          }}>
            <div>
              <div style={{
                fontSize: 12,
                color: '#8c7057'
              }}>
                برنامج المكافآت
              </div>

              <h2 style={{
                margin: '5px 0 0',
                fontSize: 21
              }}>
                {program?.reward_name || 'قهوة مجانية'}
              </h2>
            </div>

            <div style={{
              background: '#392416',
              color: '#f6d49e',
              borderRadius: 14,
              padding: '10px 13px',
              textAlign: 'center'
            }}>
              <div style={{ fontSize: 21 }}>☕</div>
              <div style={{ fontSize: 11 }}>LOYALTY</div>
            </div>
          </div>

          <div style={{
            background: '#f3e7d6',
            borderRadius: 17,
            padding: '17px 12px',
            border: '1px solid #e3ceb2'
          }}>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 16
            }}>
              <strong style={{ fontSize: 14 }}>
                تقدمك نحو الهدية
              </strong>

              <span style={{
                color: '#916333',
                fontWeight: 'bold',
                fontSize: 13
              }}>
                {progress} / {required}
              </span>
            </div>

            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
              gap: 10
            }}>
              {Array.from({ length: required }, (_, index) => {
                const filled = index < progress;

                return (
                  <div key={index} style={{
                    minWidth: 0,
                    aspectRatio: '1',
                    borderRadius: 13,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 4,
                    background: filled
                      ? 'linear-gradient(145deg, #f5c66e, #d99a36)'
                      : '#fffaf2',
                    border: filled
                      ? '1px solid #c58b30'
                      : '1px dashed #c9b49a',
                    boxShadow: filled
                      ? '0 3px 8px rgba(140,90,20,0.18)'
                      : 'none'
                  }}>
                    <span style={{
                      fontSize: 25,
                      filter: filled ? 'none' : 'grayscale(1)',
                      opacity: filled ? 1 : 0.45
                    }}>
                      ☕
                    </span>

                    <span style={{
                      fontSize: 11,
                      fontWeight: 'bold',
                      color: filled ? '#51300e' : '#a18b73'
                    }}>
                      {index + 1}
                    </span>
                  </div>
                );
              })}

              <div style={{
                gridColumn: '1 / -1',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 12,
                marginTop: 5,
                padding: 13,
                borderRadius: 15,
                background: rewardReady
                  ? 'linear-gradient(135deg, #f5d47b, #e5a938)'
                  : '#fffaf2',
                border: rewardReady
                  ? '2px solid #c48a27'
                  : '1px dashed #c9b49a'
              }}>
                <span style={{ fontSize: 34 }}>🎁</span>

                <div>
                  <strong style={{
                    display: 'block',
                    fontSize: 14,
                    color: '#51300e'
                  }}>
                    هديتك هنا
                  </strong>

                  <span style={{
                    fontSize: 11,
                    color: '#916333'
                  }}>
                    {rewardReady
                      ? 'مبروك! وصلت للمكافأة'
                      : `من بعد ${required} زيارات`}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div style={{ marginTop: 21 }}>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 12,
              color: '#80664e',
              marginBottom: 8
            }}>
              <span>إنجازك</span>
              <strong>{percentage}%</strong>
            </div>

            <div style={{
              height: 10,
              borderRadius: 20,
              background: '#ddcbb4',
              overflow: 'hidden'
            }}>
              <div style={{
                width: `${percentage}%`,
                height: '100%',
                borderRadius: 20,
                background: 'linear-gradient(90deg, #b77929, #f1c36c)',
                transition: 'width 0.4s ease'
              }} />
            </div>
          </div>

          <div style={{
            textAlign: 'center',
            marginTop: 20,
            padding: 13,
            borderRadius: 13,
            background: '#392416',
            color: '#f8e4c5'
          }}>
            <div style={{ fontSize: 13 }}>
              {rewardReady
                ? '🎉 تستاهل هديتك!'
                : `باقي ليك ${remaining} ${remaining === 1 ? 'زيارة' : 'زيارات'} وتاخد هديتك`}
            </div>
          </div>

          <div style={{
            textAlign: 'center',
            marginTop: 17,
            fontSize: 12,
            color: '#92775b'
          }}>
            مجموع زياراتك: {card?.total_visits ?? 0}
          </div>
        </section>

        {!requestSent && !sending && (
          <button
            onClick={requestVisit}
            style={{
              width: '100%',
              marginTop: 18,
              padding: 15,
              border: 0,
              borderRadius: 14,
              background: '#d6a04d',
              color: '#24160c',
              fontSize: 16,
              fontWeight: 'bold',
              cursor: 'pointer'
            }}
          >
            ☕ إرسال طلب الزيارة
          </button>
        )}

        <button
          onClick={refreshCard}
          disabled={loading}
          style={{
            width: '100%',
            marginTop: 12,
            padding: 15,
            border: '1px solid #75583f',
            borderRadius: 14,
            background: '#38271d',
            color: '#f5dfc2',
            fontSize: 15,
            fontWeight: 'bold',
            cursor: 'pointer',
            opacity: loading ? 0.6 : 1
          }}
        >
          {loading ? 'جاري التحديث...' : '🔄 تحديث البطاقة'}
        </button>

        <footer style={{
          textAlign: 'center',
          marginTop: 28,
          color: '#b59b82',
          fontSize: 11,
          letterSpacing: 1
        }}>
          POWERED BY NAEL BUSINESS
        </footer>
      </div>
    </main>
  );
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from './supabase';

export default function CustomerCard() {
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [card, setCard] = useState(null);
  const [program, setProgram] = useState(null);
  const [message, setMessage] = useState('');
  const [reward, setReward] = useState(null);
  const [showSurprise, setShowSurprise] = useState(false);
  const [showReward, setShowReward] = useState(false);

  const requestedRef = useRef(false);
  const rewardIdRef = useRef(null);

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
  }, []);

  const checkReward = useCallback(async () => {
    const { data, error } = await supabase.rpc('get_my_latest_reward');
    if (error) {
      console.error('Reward loading:', error);
      return;
    }

    const newReward = data?.reward;
    if (!newReward?.id) return;

    setReward(newReward);

    let alreadyShown = false;
    try {
      alreadyShown =
        localStorage.getItem('nael_reward_shown_' + newReward.id) === 'yes';
    } catch {}

    if (!alreadyShown && rewardIdRef.current !== newReward.id) {
      rewardIdRef.current = newReward.id;
      setShowSurprise(true);
      try {
        localStorage.setItem('nael_reward_shown_' + newReward.id, 'yes');
      } catch {}
    }
  }, []);

  const requestVisit = useCallback(async () => {
    if (requestedRef.current || sending) return;

    const shopToken = new URLSearchParams(window.location.search).get('shop');
    if (!shopToken) return;

    requestedRef.current = true;
    setSending(true);
    setMessage('');

    try {
      const { data: sessionData, error: sessionError } =
        await supabase.auth.getSession();

      if (sessionError) throw sessionError;

      if (!sessionData.session) {
        const { data, error } = await supabase.auth.signInAnonymously();
        if (error) throw error;
        if (!data.session) throw new Error('تعذر إنشاء حساب الزبون');
      }

      const { data, error } = await supabase.rpc('request_shop_visit', {
        p_shop_token: shopToken
      });

      if (error) throw error;
      if (!data?.success) {
        throw new Error(data?.message || 'لم يتم إرسال الطلب');
      }

      setMessage('✅ طلب الزيارة تصيفط. تسنّى موافقة المحل.');
    } catch (error) {
      requestedRef.current = false;
      setMessage('❌ ' + (error.message || 'وقع خطأ'));
    } finally {
      setSending(false);
    }
  }, [sending]);

  useEffect(() => {
    let active = true;

    const initialize = async () => {
      try {
        const { data } = await supabase.auth.getSession();

        if (!data.session) {
          const { error } = await supabase.auth.signInAnonymously();
          if (error) throw error;
        }

        if (new URLSearchParams(window.location.search).get('shop')) {
          await requestVisit();
        }

        await loadCard();
        await checkReward();
      } catch (error) {
        if (active) setMessage('❌ ' + error.message);
      } finally {
        if (active) setLoading(false);
      }
    };

    initialize();

    const timer = setInterval(async () => {
      if (!active) return;
      try {
        await loadCard();
        await checkReward();
      } catch (error) {
        console.error(error);
      }
    }, 4000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [loadCard, checkReward, requestVisit]);

  const refreshCard = async () => {
    setLoading(true);
    try {
      await loadCard();
      await checkReward();
      setMessage('✅ البطاقة تحدّثات');
    } catch (error) {
      setMessage('❌ ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const required = Math.max(1, Number(program?.visits_required || 10));
  const progress = Math.min(
    required,
    Math.max(0, Number(card?.progress || 0))
  );
  const percentage = Math.round((progress / required) * 100);

  const shopName = reward?.shop_name || 'NAEL BUSINESS';
  const rewardName = reward?.reward_name || 'قهوة مجانية';
  const shopLogo = reward?.shop_logo_url;

  return (
    <div className="nael-page" dir="rtl">
      <style>{`
        .nael-page {
          min-height:100vh;
          background:radial-gradient(circle at top,#50301f,#160f0b 65%);
          color:#fff7e9;
          padding:24px 15px 45px;
          font-family:Arial,sans-serif;
          box-sizing:border-box;
        }
        .nael-wrap {max-width:520px;margin:auto}
        .nael-brand {text-align:center;margin:8px 0 25px}
        .nael-brand h1 {font-size:25px;margin:0;color:#e8b96d;letter-spacing:2px}
        .nael-brand p {color:#cbb69c;font-size:13px}
        .nael-card {
          background:linear-gradient(145deg,#352116,#21140e);
          border:1px solid #916638;
          border-radius:25px;
          padding:23px 18px;
          box-shadow:0 18px 50px #0008;
        }
        .nael-shop {text-align:center;margin-bottom:22px}
        .nael-shop h2 {color:#f2c47c;font-size:23px;margin:8px 0}
        .nael-shop p {color:#c9b59e;font-size:13px;margin:5px}
        .nael-progress {
          height:9px;background:#59402d;border-radius:20px;
          overflow:hidden;margin:16px 0 8px;
        }
        .nael-progress div {
          height:100%;background:linear-gradient(90deg,#b77b32,#ffdf91);
          border-radius:20px;transition:width .5s;
        }
        .nael-count {text-align:center;color:#e9c58e;font-size:14px}
        .nael-cups {
          display:grid;grid-template-columns:repeat(5,minmax(0,1fr));
          gap:12px 7px;margin:24px 0;
        }
        .nael-cup {
          background:#493323;border:1px solid #765435;
          border-radius:13px;padding:10px 2px;text-align:center;
          min-height:67px;display:flex;flex-direction:column;
          align-items:center;justify-content:center;gap:5px;
        }
        .nael-cup.done {
          background:linear-gradient(145deg,#eac477,#a86b2e);
          border-color:#ffe4a6;color:#321b0d;
        }
        .nael-cup .emoji {font-size:25px}
        .nael-cup small {font-size:11px;font-weight:bold}
        .nael-gift {
          grid-column:span 5;
          background:linear-gradient(100deg,#60401f,#9a642b);
          border:1px dashed #f5d28e;border-radius:15px;
          padding:13px;text-align:center;margin-top:5px;
        }
        .nael-gift span {font-size:28px}
        .nael-gift strong {display:block;color:#ffe2a4;margin-top:5px}
        .nael-message {
          text-align:center;color:#e6c89e;font-size:13px;
          min-height:22px;margin:15px 0;
        }
        .nael-button {
          width:100%;border:0;border-radius:13px;padding:14px;
          background:linear-gradient(100deg,#d7a34f,#f3d28b);
          color:#2c190d;font-size:15px;font-weight:bold;
          cursor:pointer;margin-top:10px;
        }
        .nael-button:disabled {opacity:.5}
        .nael-reward-button {
          background:#3c2719;color:#ffdc9b;border:1px solid #c38c48;
        }
        .nael-overlay {
          position:fixed;inset:0;z-index:9999;
          background:#080503ed;display:flex;align-items:center;
          justify-content:center;padding:18px;
          animation:naelFade .5s ease;
        }
        .nael-surprise {
          width:100%;max-width:430px;text-align:center;
          background:linear-gradient(160deg,#51321e,#1b100a);
          border:1px solid #e9bd70;border-radius:25px;
          padding:30px 20px;box-shadow:0 0 55px #d99b3c66;
          animation:naelZoom .65s cubic-bezier(.2,.8,.2,1);
        }
        .nael-bigcup {
          font-size:75px;display:block;
          animation:naelCup 1.5s ease-in-out infinite;
          filter:drop-shadow(0 0 15px #f5c56d);
        }
        .nael-gift-big {
          font-size:65px;display:block;margin:10px;
          animation:naelGift 1.1s ease-in-out infinite alternate;
        }
        .nael-surprise h2 {color:#ffdc98;font-size:26px}
        .nael-surprise p {color:#f4dfc2;line-height:1.8}
        .nael-logo {
          width:65px;height:65px;object-fit:cover;border-radius:50%;
          border:2px solid #e8bd70;
        }
        .nael-spark {font-size:22px;letter-spacing:9px;animation:naelSpark 1s infinite alternate}
        @keyframes naelFade {from{opacity:0}to{opacity:1}}
        @keyframes naelZoom {from{transform:scale(.55);opacity:0}to{transform:scale(1);opacity:1}}
        @keyframes naelCup {0%,100%{transform:translateY(0) scale(1)}50%{transform:translateY(-12px) scale(1.12)}}
        @keyframes naelGift {from{transform:rotate(-8deg) scale(.9)}to{transform:rotate(8deg) scale(1.15)}}
        @keyframes naelSpark {from{opacity:.35;transform:scale(.8)}to{opacity:1;transform:scale(1.15)}}
        @media(max-width:360px){.nael-cups{gap:7px 4px}.nael-cup{min-height:60px}}
      `}</style>

      <div className="nael-wrap">
        <div className="nael-brand">
          <h1>NAEL BUSINESS</h1>
          <p>LOYALTY REWARDS</p>
        </div>

        <div className="nael-card">
          <div className="nael-shop">
            <h2>{program?.shop_name || 'بطاقة الوفاء'}</h2>
            <p>جمع الكيسان ديالك وربح قهوتك المجانية ☕</p>
          </div>

          {loading ? (
            <p className="nael-message">كنحمّلو البطاقة ديالك...</p>
          ) : (
            <>
              <div className="nael-count">
                {progress} من {required} كيسان
              </div>

              <div className="nael-progress">
                <div style={{ width: percentage + '%' }} />
              </div>

              <div className="nael-cups">
                {Array.from({ length: required }, (_, index) => {
                  const done = index < progress;
                  return (
                    <div className={'nael-cup ' + (done ? 'done' : '')} key={index}>
                      <span className="emoji" style={{opacity: done ? 1 : 0.35}}>☕</span>
                      <small>{index + 1}</small>
                    </div>
                  );
                })}

                <div className="nael-gift">
                  <span>🎁</span>
                  <strong>الهدية ديالك</strong>
                  <small>من بعد إكمال جميع الكيسان</small>
                </div>
              </div>

              <div className="nael-count">
                {progress >= required
                  ? '🎉 تستاهل الهدية!'
                  : `باقي ليك ${required - progress} كيسان باش تربح الهدية`}
              </div>
            </>
          )}

          {message && <div className="nael-message">{message}</div>}

          <button className="nael-button" onClick={refreshCard} disabled={loading}>
            تحديث البطاقة
          </button>

          {reward && (
            <button
              className="nael-button nael-reward-button"
              onClick={() => setShowReward(true)}
            >
              🎁 ورّي الهدية للتاجر
            </button>
          )}
        </div>
      </div>

      {showSurprise && reward && (
        <div className="nael-overlay">
          <div className="nael-surprise">
            <div className="nael-spark">✨ ✨ ✨</div>
            {shopLogo ? (
              <img className="nael-logo" src={shopLogo} alt="Shop logo" />
            ) : (
              <span className="nael-bigcup">☕</span>
            )}
            <h2>مبرووووك! 🎉</h2>
            <p>كملتي جميع الزيارات وربحتي الهدية ديالك!</p>
            <span className="nael-gift-big">🎁</span>
            <h2>{rewardName}</h2>
            <p>هدية من {shopName}</p>
            <div className="nael-spark">✨ 🎊 ✨</div>
            <button
              className="nael-button"
              onClick={() => {
                setShowSurprise(false);
                setShowReward(true);
              }}
            >
              ورّي الهدية للتاجر
            </button>
          </div>
        </div>
      )}

      {showReward && reward && (
        <div className="nael-overlay">
          <div className="nael-surprise">
            {shopLogo && (
              <img className="nael-logo" src={shopLogo} alt="Shop logo" />
            )}
            <span className="nael-gift-big">🎁</span>
            <h2>{rewardName}</h2>
            <p>هدية مستحقة من {shopName}</p>
            <p>خلي التاجر يشوف هاد الشاشة باش يتأكد من الهدية.</p>
            <button
              className="nael-button"
              onClick={() => setShowReward(false)}
            >
              إغلاق
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

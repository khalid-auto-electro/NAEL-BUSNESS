import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';

export default function GlobalVisitNotifications() {
  const [requests, setRequests] = useState([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const loadRequests = useCallback(async () => {
    const { data, error } = await supabase.rpc(
      'get_pending_visit_requests'
    );

    if (error) {
      console.error('Notifications:', error);
      return;
    }

    setRequests(data || []);
  }, []);

  useEffect(() => {
    loadRequests();

    const channel = supabase
      .channel('global-visit-notifications')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'visit_requests'
        },
        () => loadRequests()
      )
      .subscribe();

    const timer = setInterval(loadRequests, 2000);

    return () => {
      clearInterval(timer);
      supabase.removeChannel(channel);
    };
  }, [loadRequests]);

  const processRequest = async (requestId, action) => {
    if (busy) return;
    setBusy(true);
    setMessage('');

    try {
      const { data, error } = await supabase.rpc(
        action === 'approve'
          ? 'approve_visit_request'
          : 'reject_visit_request',
        { p_request_id: requestId }
      );

      if (error) throw error;
      if (data && data.success === false) {
        throw new Error(data.message || 'تعذر معالجة الطلب');
      }

      setRequests(old => old.filter(r => r.request_id !== requestId));
      setMessage(
        action === 'approve'
          ? '✅ تم تأكيد الزيارة'
          : 'تم رفض الطلب'
      );

      setTimeout(() => setMessage(''), 3000);
      await loadRequests();
    } catch (error) {
      setMessage('❌ ' + error.message);
      await loadRequests();
    } finally {
      setBusy(false);
    }
  };

  const current = requests[0];

  return (
    <>
      <style>{`
        .global-visit-bell {
          position:fixed;top:12px;right:12px;z-index:9998;
          background:#3b281b;color:#ffdc98;border:1px solid #d4a65d;
          border-radius:30px;padding:10px 16px;font-weight:bold;
          box-shadow:0 4px 18px #0004;
        }
        .global-visit-overlay {
          position:fixed;inset:0;z-index:9999;
          background:#0009;display:flex;align-items:center;
          justify-content:center;padding:15px;
        }
        .global-visit-box {
          width:100%;max-width:390px;background:#28180f;
          color:#fff3df;border:1px solid #c99a53;
          border-radius:20px;padding:23px;
          box-shadow:0 15px 50px #0008;text-align:center;
        }
        .global-visit-box h3 {color:#f1c779;margin-top:0}
        .global-visit-actions {display:flex;gap:10px;margin-top:22px}
        .global-visit-actions button {
          flex:1;border:0;border-radius:11px;padding:13px 7px;
          font-weight:bold;font-size:14px;cursor:pointer;
        }
        .global-visit-approve {background:#218b58;color:white}
        .global-visit-reject {background:#b7473d;color:white}
        .global-visit-actions button:disabled {opacity:.5}
      `}</style>

      {requests.length > 0 && (
        <button
          className="global-visit-bell"
          onClick={() => loadRequests()}
        >
          🔔 طلبات جديدة ({requests.length})
        </button>
      )}

      {message && (
        <div style={{
          position:'fixed',bottom:20,left:15,right:15,zIndex:10000,
          background:'#24180f',color:'#f5d28b',padding:15,
          borderRadius:12,textAlign:'center'
        }}>
          {message}
        </div>
      )}

      {current && (
        <div className="global-visit-overlay">
          <div className="global-visit-box" dir="rtl">
            <div style={{fontSize:38}}>🔔</div>
            <h3>طلب زيارة جديد ☕</h3>
            <p>كاين زبون كيتسنى تأكيد الزيارة ديالو.</p>
            <p><strong>{current.customer_name || 'زبون جديد'}</strong></p>
            <p>{current.customer_phone || ''}</p>
            <small>عدد الطلبات المعلقة: {requests.length}</small>

            <div className="global-visit-actions">
              <button
                className="global-visit-approve"
                disabled={busy}
                onClick={() => processRequest(current.request_id, 'approve')}
              >
                ✓ تأكيد الزيارة
              </button>
              <button
                className="global-visit-reject"
                disabled={busy}
                onClick={() => processRequest(current.request_id, 'reject')}
              >
                ✕ رفض
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

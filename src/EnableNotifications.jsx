import { useState } from 'react';
import { enablePushNotifications } from './pushNotifications';

export default function EnableNotifications({ role, shopId = null }) {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  async function activate() {
    setLoading(true);
    setMessage('');

    const result = await enablePushNotifications(role, shopId);

    setMessage(result.message);
    setLoading(false);
  }

  return (
    <div style={{
      padding: 16,
      margin: '12px 0',
      borderRadius: 12,
      background: '#292018',
      color: '#fff'
    }}>
      <div style={{ fontWeight: 'bold', marginBottom: 8 }}>
        🔔 إشعارات NAEL BUSINESS
      </div>

      <p style={{ fontSize: 13 }}>
        فعّل الإشعارات باش توصلك أخبار الزيارات والاشتراك.
      </p>

      <button
        onClick={activate}
        disabled={loading}
        style={{
          padding: '11px 18px',
          border: 0,
          borderRadius: 8,
          background: '#d6a64f',
          color: '#21170e',
          fontWeight: 'bold',
          cursor: 'pointer'
        }}
      >
        {loading ? 'جاري التفعيل...' : 'تفعيل الإشعارات'}
      </button>

      {message && (
        <p style={{ marginTop: 10, fontSize: 13 }}>
          {message}
        </p>
      )}
    </div>
  );
}

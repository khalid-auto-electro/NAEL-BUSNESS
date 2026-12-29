import { supabase } from './supabase';

const VAPID_PUBLIC_KEY =
  'BDp5Hoe07qCoMpXBPCEMzqAPMO67mdDRwyk83QT7s2k8uuRJ8VSElXDOd9Q53uaaauTaUuXX-DjYAK1T_TB7F0Y';

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, '+')
    .replace(/_/g, '/');

  const raw = window.atob(base64);
  return Uint8Array.from([...raw].map(char => char.charCodeAt(0)));
}

export async function enablePushNotifications(role, shopId = null) {
  try {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      throw new Error('هذا المتصفح لا يدعم Push Notifications');
    }

    const { data: { user }, error: userError } =
      await supabase.auth.getUser();

    if (userError || !user) {
      throw new Error('خاصك تدخل للحساب أولاً');
    }

    const permission = await Notification.requestPermission();

    if (permission !== 'granted') {
      throw new Error('خاصك تسمح بالإشعارات من الهاتف');
    }

    const registration = await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;

    let subscription = await registration.pushManager.getSubscription();

    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
      });
    }

    const json = subscription.toJSON();

    const { error } = await supabase
      .from('push_subscriptions')
      .upsert({
        user_id: user.id,
        shop_id: shopId,
        role,
        endpoint: json.endpoint,
        p256dh: json.keys.p256dh,
        auth: json.keys.auth
      }, {
        onConflict: 'endpoint'
      });

    if (error) throw error;

    return { success: true, message: 'تم تفعيل الإشعارات بنجاح' };

  } catch (error) {
    console.error('Push error:', error);
    return { success: false, message: error.message };
  }
}
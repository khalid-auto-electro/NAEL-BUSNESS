import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
}

Deno.serve(async (req: Request) => {
  const respond = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/json'
      }
    })

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  if (req.method !== 'POST') {
    return respond({ error: 'Method not allowed' }, 405)
  }

  try {
    const url = Deno.env.get('SUPABASE_URL')
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')

    if (!url || !anonKey || !serviceKey) {
      throw new Error('Supabase environment variables are missing')
    }

    const authHeader = req.headers.get('Authorization')

    if (!authHeader) {
      return respond({ error: 'غير مصرح' }, 401)
    }

    const adminClient = createClient(url, serviceKey)

    const userClient = createClient(url, anonKey, {
      global: {
        headers: { Authorization: authHeader }
      }
    })

    const { data: authData, error: authError } =
      await userClient.auth.getUser()

    if (authError || !authData.user) {
      return respond({ error: 'جلسة الدخول غير صالحة' }, 401)
    }

    const { data: admin, error: adminError } = await adminClient
      .from('platform_admins')
      .select('user_id')
      .eq('user_id', authData.user.id)
      .maybeSingle()

    if (adminError) throw adminError

    if (!admin) {
      return respond({ error: 'هذه العملية خاصة بمسؤول المنصة' }, 403)
    }

    const body = await req.json()
    const shopId = body.shop_id

    if (!shopId || typeof shopId !== 'string') {
      return respond({ error: 'معرف المحل غير صحيح' }, 400)
    }

    const { data: members, error: membersError } = await adminClient
      .from('shop_members')
      .select('user_id')
      .eq('shop_id', shopId)

    if (membersError) throw membersError

    const userIds = [
      ...new Set((members || []).map((member) => member.user_id))
    ]

    const { data: result, error: deleteError } =
      await adminClient.rpc('delete_shop_data', {
        p_shop_id: shopId
      })

    if (deleteError) throw deleteError

    if (!result || result.success !== true) {
      throw new Error('لم يتم حذف المحل')
    }

    const accountWarnings: string[] = []

    for (const userId of userIds) {
      const { data: platformAdmin, error: platformError } =
        await adminClient
          .from('platform_admins')
          .select('user_id')
          .eq('user_id', userId)
          .maybeSingle()

      if (platformError) {
        accountWarnings.push(userId)
        continue
      }

      if (platformAdmin) continue

      const { count, error: countError } = await adminClient
        .from('shop_members')
        .select('user_id', {
          count: 'exact',
          head: true
        })
        .eq('user_id', userId)

      if (countError) {
        accountWarnings.push(userId)
        continue
      }

      if (count === 0) {
        const { error: userDeleteError } =
          await adminClient.auth.admin.deleteUser(userId)

        if (userDeleteError) {
          accountWarnings.push(userId)
        }
      }
    }

    return respond({
      success: true,
      message: 'تم حذف المحل بنجاح',
      accountWarnings
    })

  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'خطأ غير معروف'

    return respond({ error: message }, 400)
  }
})
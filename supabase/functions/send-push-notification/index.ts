import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.47.0';

interface PushNotificationRequest {
  user_id: string;
  title: string;
  body: string;
  event_type?: 'milestone' | 'collaborator_joined' | 'comment_added' | 'deadline_approaching';
  habit_id?: string;
  related_user_id?: string;
}

const EXPO_PUSH_ENDPOINT = 'https://exp.host/--/api/v2/push/send';

export async function handler(req: Request) {
  try {
    // Only allow POST
    if (req.method !== 'POST') {
      return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405 });
    }

    const payload: PushNotificationRequest = await req.json();
    const { user_id, title, body, event_type, habit_id, related_user_id } = payload;

    // Validate required fields
    if (!user_id || !title || !body) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: user_id, title, body' }),
        { status: 400 }
      );
    }

    // Initialize Supabase client
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Get push token for user
    const { data: subscription, error: subError } = await supabaseClient
      .from('push_subscriptions')
      .select('expo_push_token')
      .eq('user_id', user_id)
      .single();

    if (subError || !subscription?.expo_push_token) {
      console.log(`No push token found for user ${user_id}`);
      return new Response(
        JSON.stringify({ success: false, reason: 'No push token' }),
        { status: 200 }
      );
    }

    // Also create in-app notification
    if (event_type) {
      const notificationMessage = `${title}: ${body}`;
      await supabaseClient.from('notifications').insert({
        user_id,
        type: event_type === 'collaborator_joined' ? 'joined' : 'logged',
        message: notificationMessage,
        habit_id,
        related_user_id,
      });
    }

    // Send push notification via Expo
    const pushResponse = await fetch(EXPO_PUSH_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({
        to: subscription.expo_push_token,
        sound: 'default',
        title,
        body,
        data: {
          event_type,
          habit_id,
          related_user_id,
        },
        priority: 'high',
      }),
    });

    const result = await pushResponse.json();

    if (!pushResponse.ok) {
      console.error('Expo push failed:', result);
      return new Response(
        JSON.stringify({ success: false, error: result }),
        { status: 200 } // Return 200 to prevent retries
      );
    }

    console.log('Push notification sent successfully:', result);
    return new Response(
      JSON.stringify({ success: true, result }),
      { status: 200 }
    );
  } catch (error) {
    console.error('Push notification error:', error);
    return new Response(
      JSON.stringify({ error: (error as Error).message }),
      { status: 500 }
    );
  }
}

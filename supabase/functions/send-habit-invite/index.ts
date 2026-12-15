import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.119.1"

const resendApiKey = Deno.env.get("RESEND_API_KEY")

serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 })
  }

  try {
    const { habitId, email, habitName, inviterName, appUrl, inviteToken } = await req.json()

    // Validate input
    if (!habitId || !email || !habitName || !inviterName || !appUrl || !inviteToken) {
      return new Response(JSON.stringify({ error: "Missing required fields" }), { status: 400 })
    }

    // Skip email sending in dev (just return success)
    if (!resendApiKey || resendApiKey === "mock") {
      console.log(`[DEV] Would send invite to ${email} for habit "${habitName}"`)
      return new Response(JSON.stringify({ success: true, dev: true }), { status: 200 })
    }

    // Send via Resend
    const inviteLink = `${appUrl}/accept-invite/${inviteToken}`
    const html = `
      <h2>${inviterName} invited you to collaborate on "${habitName}"!</h2>
      <p>Join them in tracking this habit together.</p>
      <p><a href="${inviteLink}" style="background-color: #4CAF50; color: white; padding: 10px 20px; text-decoration: none; border-radius: 4px;">Accept Invite</a></p>
      <p>Link expires in 24 hours: ${inviteLink}</p>
    `

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "noreply@centro-de-mando.dev",
        to: email,
        subject: `${inviterName} invited you to collaborate`,
        html,
      }),
    })

    const data = await response.json()

    if (!response.ok) {
      console.error("Resend API error:", data)
      return new Response(JSON.stringify({ error: "Failed to send email" }), { status: 500 })
    }

    return new Response(JSON.stringify({ success: true, messageId: data.id }), { status: 200 })
  } catch (err) {
    console.error("Error:", err.message)
    return new Response(JSON.stringify({ error: err.message }), { status: 500 })
  }
})

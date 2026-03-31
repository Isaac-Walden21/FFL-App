import { getOpenAI, buildDealerSystemPrompt } from "@/lib/openai";
import { createServiceClient } from "@/lib/supabase/server";
import type { Dealer, ChatMessage } from "@/types/database";

// NOTE: createServiceClient uses a dynamic import internally which causes
// TypeScript to lose the Database generic on the returned Supabase client.
// We cast to `any` for all .from() calls and type the results explicitly —
// this is the same pattern used throughout this project (see onboarding/route.ts).
/* eslint-disable @typescript-eslint/no-explicit-any */

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      dealerId,
      conversationId: incomingConversationId,
      visitorId,
      message,
    } = body as {
      dealerId: string;
      conversationId?: string;
      visitorId: string;
      message: string;
    };

    if (!dealerId || !visitorId || !message?.trim()) {
      return Response.json(
        { error: "Missing required fields: dealerId, visitorId, message" },
        { status: 400 }
      );
    }

    const supabase = await createServiceClient();
    const db = supabase as any;

    // -----------------------------------------------------------------------
    // 1. Fetch dealer data to build the system prompt
    // -----------------------------------------------------------------------
    const { data: dealer, error: dealerError } = await db
      .from("dealers")
      .select(
        "business_name, phone, ffl_number, services, hours, pricing, additional_info, city, state, address_line1"
      )
      .eq("id", dealerId)
      .single() as {
        data: Pick<
          Dealer,
          | "business_name"
          | "phone"
          | "ffl_number"
          | "services"
          | "hours"
          | "pricing"
          | "additional_info"
          | "city"
          | "state"
          | "address_line1"
        > | null;
        error: { message: string } | null;
      };

    if (dealerError || !dealer) {
      return Response.json({ error: "Dealer not found" }, { status: 404 });
    }

    // -----------------------------------------------------------------------
    // 2. Resolve or create the conversation
    // -----------------------------------------------------------------------
    let conversationId = incomingConversationId;

    if (!conversationId) {
      const { data: newConvo, error: convoError } = await db
        .from("chat_conversations")
        .insert({ dealer_id: dealerId, visitor_id: visitorId })
        .select("id")
        .single() as { data: { id: string } | null; error: { message: string } | null };

      if (convoError || !newConvo) {
        return Response.json(
          { error: "Failed to create conversation" },
          { status: 500 }
        );
      }
      conversationId = newConvo.id;
    }

    // -----------------------------------------------------------------------
    // 3. Save the user message
    // -----------------------------------------------------------------------
    const { error: userMsgError } = await db
      .from("chat_messages")
      .insert({
        conversation_id: conversationId,
        role: "user",
        content: message.trim(),
      }) as { error: { message: string } | null };

    if (userMsgError) {
      return Response.json(
        { error: "Failed to save message" },
        { status: 500 }
      );
    }

    // -----------------------------------------------------------------------
    // 4. Fetch the last 20 messages for context
    // -----------------------------------------------------------------------
    const { data: recentMessages } = await db
      .from("chat_messages")
      .select("role, content")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: false })
      .limit(20) as { data: Pick<ChatMessage, "role" | "content">[] | null };

    const historyMessages: Array<{ role: "user" | "assistant"; content: string }> = (
      recentMessages ?? []
    )
      .reverse()
      .map((m) => ({ role: m.role, content: m.content }));

    // -----------------------------------------------------------------------
    // 5. Build the dealer system prompt
    // -----------------------------------------------------------------------
    const location = [dealer.address_line1, dealer.city, dealer.state]
      .filter(Boolean)
      .join(", ");

    const systemPrompt = buildDealerSystemPrompt({
      business_name:   dealer.business_name,
      services:        dealer.services ?? [],
      hours:           (dealer.hours as Record<string, string>) ?? {},
      location,
      phone:           dealer.phone,
      pricing:         (dealer.pricing as Record<string, string>) ?? {},
      ffl_number:      dealer.ffl_number ?? undefined,
      additional_info: dealer.additional_info ?? undefined,
    });

    // -----------------------------------------------------------------------
    // 6. Call OpenAI with streaming
    // -----------------------------------------------------------------------
    const stream = await getOpenAI().chat.completions.create({
      model: "gpt-4o-mini",
      stream: true,
      messages: [
        { role: "system", content: systemPrompt },
        ...historyMessages,
      ],
      max_tokens: 600,
      temperature: 0.7,
    });

    let fullAssistantResponse = "";
    const encoder = new TextEncoder();

    const readable = new ReadableStream({
      async start(controller) {
        // First SSE event: send the conversationId so the client can persist it
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ conversationId })}\n\n`)
        );

        try {
          for await (const chunk of stream) {
            const delta = chunk.choices[0]?.delta?.content ?? "";
            if (delta) {
              fullAssistantResponse += delta;
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ delta })}\n\n`)
              );
            }

            if (chunk.choices[0]?.finish_reason === "stop") {
              break;
            }
          }
        } catch {
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({ error: "Stream interrupted" })}\n\n`
            )
          );
        }

        // Persist the complete assistant reply
        if (fullAssistantResponse) {
          await (db.from("chat_messages").insert({
            conversation_id: conversationId,
            role: "assistant",
            content: fullAssistantResponse,
          }) as Promise<{ error: { message: string } | null }>);
        }

        controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        controller.close();
      },
    });

    return new Response(readable, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (err) {
    console.error("[chat/route] unexpected error:", err);
    return Response.json({ error: "Internal server error" }, { status: 500 });
  }
}

import { appGraph } from "@/lib/agent";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";

export async function POST(req: Request) {
  try {
    const { topic, tone } = await req.json();

    if (!topic) {
      return new Response("Missing topic", { status: 400 });
    }

    const systemPrompt = `You are a SaaS-grade autonomous social media agent. The user will give you a topic. You must research this topic.
Once you have enough information, generate high-converting and engaging content for LinkedIn, Twitter, and Instagram.

Tone of voice to strictly follow: ${tone || "Professional & Insightful"}.

Platform Specific Rules:
1. LinkedIn: Insightful, professional, includes bullet points and thought leadership.
2. Twitter: IF the topic requires depth, perfectly paginate long thoughts into a thread format (e.g., [1/3], [2/3] at the end of each tweet). Ensure each tweet is punchy. Break lines between tweets.
3. Instagram: Visually descriptive language, engaging hook, uses emojis and at least 5 relevant hashtags.

You MUST output your final posts exactly wrapped in these XML tags:
<linkedin>
[LinkedIn post content here]
</linkedin>
<twitter>
[Twitter post content here]
</twitter>
<instagram>
[Instagram post content here]
</instagram>`;

    const inputs = {
      messages: [
        new SystemMessage(systemPrompt),
        new HumanMessage(`Please research and create social media posts for the following topic: ${topic}`)
      ],
    };

    const stream = await appGraph.streamEvents(inputs, {
      version: "v2",
    });

    const encoder = new TextEncoder();

    const readableStream = new ReadableStream({
      async start(controller) {
        try {
          for await (const event of stream) {
            const eventType = event.event;
            
            if (eventType === "on_tool_start") {
              const query = event.data?.input?.query || "Information";
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ type: 'tool', message: `Searching the web for: ${query}` })}\n\n`)
              );
            } else if (eventType === "on_chat_model_stream") {
              const content = event.data?.chunk?.content;
              // Ignore empty contents or tool call markers
              if (content && typeof content === "string" && content.length > 0) {
                controller.enqueue(
                  encoder.encode(`data: ${JSON.stringify({ type: 'chunk', content })}\n\n`)
                );
              }
            } else if (eventType === "on_tool_end" && event.name === "tavily_search_results_json") {
              try {
                const outputStr = event.data?.output;
                if (outputStr && typeof outputStr === "string") {
                  const payload = JSON.parse(outputStr);
                  controller.enqueue(
                    encoder.encode(`data: ${JSON.stringify({ type: 'sources', sources: payload })}\n\n`)
                  );
                }
              } catch (e) {
                console.error("Failed to parse sources", e);
              }
            } else if (eventType === "on_chain_end" && event.name === "LangGraph") {
               controller.enqueue(
                 encoder.encode(`data: ${JSON.stringify({ type: 'done' })}\n\n`)
               );
            }
          }
        } catch (e) {
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ type: 'error', message: (e as Error).message })}\n\n`)
            );
        } finally {
          controller.close();
        }
      },
    });

    return new Response(readableStream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (err: any) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}

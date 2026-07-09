/**
 * API Route: /api/chat
 * AI Chat - Ask questions about the lecture transcript (RAG-style).
 */

export async function POST(request) {
  try {
    const { message, transcript, chatHistory, title } = await request.json();

    if (!message) {
      return Response.json({ error: 'No message provided' }, { status: 400 });
    }

    const apiKey = request.headers.get('x-custom-groq-api-key') || process.env.GROQ_API_KEY;
    if (!apiKey) {
      return Response.json({ error: 'Groq API key not configured. Please add your own in Settings.' }, { status: 500 });
    }

    const systemPrompt = `You are a helpful teaching assistant AI. You have access to the following lecture transcript and must answer questions based on it. 

LECTURE${title ? `: ${title}` : ''}
TRANSCRIPT:
---
${transcript || 'No transcript available.'}
---

RULES:
1. Answer based on the lecture content when possible.
2. If the answer isn't in the transcript, say so but still try to help with your general knowledge.
3. Be friendly and supportive, like a senior student helping a junior.
4. Use simple language. If the lecture was in Hinglish, respond similarly.
5. Format your answers with bullet points, bold text, etc. for readability.
6. If asked for practice questions, generate them from the lecture content.`;

    // Build messages array from chat history
    const messages = [{ role: 'system', content: systemPrompt }];
    if (chatHistory && chatHistory.length > 0) {
      for (const msg of chatHistory.slice(-10)) { // Last 10 messages for context
        messages.push({
          role: msg.role === 'user' ? 'user' : 'assistant',
          content: msg.content,
        });
      }
    }
    messages.push({ role: 'user', content: message });

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      return Response.json({ error: 'Chat failed', details: error }, { status: 500 });
    }

    const data = await response.json();
    const reply = data.choices[0].message.content;

    return Response.json({ reply });
  } catch (err) {
    console.error('Chat error:', err);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}

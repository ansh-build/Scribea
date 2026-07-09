import { NextResponse } from 'next/server';

export async function POST(request) {
  try {
    const { message, lectures, chatHistory } = await request.json();

    if (!message) {
      return NextResponse.json({ error: 'No message provided' }, { status: 400 });
    }

    const apiKey = request.headers.get('x-custom-groq-api-key') || process.env.GROQ_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: 'Groq API key not configured. Please add your own in Settings.' }, { status: 500 });
    }

    // Build context summary from all saved lectures
    let context = 'Below are the summaries of all saved lectures in the user\'s library:\n\n';
    if (lectures && lectures.length > 0) {
      lectures.forEach((l, idx) => {
        context += `${idx + 1}. Title: ${l.title}\n`;
        if (l.notes && l.notes.quickSummary) {
          context += `   Summary: ${l.notes.quickSummary}\n`;
        }
        if (l.transcript) {
          // Provide first 1000 characters of transcript for snippet search
          context += `   Transcript Snippet: ${l.transcript.slice(0, 1000)}...\n`;
        }
        context += `\n`;
      });
    } else {
      context += 'No lectures are currently saved in the library.\n';
    }

    const systemPrompt = `You are a helpful study copilot. You have access to the context of ALL lectures saved in the user's library.
Use this information to answer their queries, compare concepts across lectures, or summarize topics.

${context}

RULES:
1. If the user asks about a specific concept or lecture, reference the available context.
2. If the user asks about something not covered in the library, answer it using your general knowledge but note that it was not discussed in the lectures.
3. Be professional, direct, and clear. Format answers with bullet points and headers.
4. Keep Hinglish tone if the lectures contain Hinglish text.`;

    const messages = [{ role: 'system', content: systemPrompt }];
    if (chatHistory && chatHistory.length > 0) {
      for (const msg of chatHistory.slice(-8)) {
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
      return NextResponse.json({ error: 'Chat failed', details: error }, { status: 500 });
    }

    const data = await response.json();
    const reply = data.choices[0].message.content;

    return NextResponse.json({ reply });
  } catch (err) {
    console.error('Global chat error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/**
 * API Route: /api/generate-quiz
 * Generates flashcards and quiz questions from lecture transcript.
 */

const SYSTEM_PROMPT = `You are an expert educational quiz generator. Generate flashcards and quiz questions from the provided lecture transcript.

OUTPUT FORMAT (strict JSON):
{
  "flashcards": [
    {
      "id": 1,
      "question": "What is...?",
      "answer": "...",
      "difficulty": "easy|medium|hard",
      "topic": "topic name"
    }
  ],
  "quiz": {
    "mcq": [
      {
        "id": 1,
        "question": "...",
        "options": ["A) ...", "B) ...", "C) ...", "D) ..."],
        "correct": "A",
        "explanation": "..."
      }
    ],
    "trueFalse": [
      {
        "id": 1,
        "statement": "...",
        "answer": true,
        "explanation": "..."
      }
    ],
    "fillBlanks": [
      {
        "id": 1,
        "question": "_____ is the process of...",
        "answer": "Osmosis",
        "hint": "..."
      }
    ],
    "shortAnswer": [
      {
        "id": 1,
        "question": "...",
        "modelAnswer": "..."
      }
    ]
  }
}

- Generate 6-8 flashcards covering all key concepts
- Generate 3 MCQs, 2 True/False, 2 Fill-in-blanks, and 1 short answer question
- Questions should test understanding, not just memory
- Include a mix of easy, medium, and hard difficulty
- Add explanations for correct answers
- Keep questions, statements, and explanations highly concise to maximize API speed`;

export async function POST(request) {
  try {
    const { transcript, title } = await request.json();

    if (!transcript || transcript.trim().length < 10) {
      return Response.json({ error: 'Transcript too short' }, { status: 400 });
    }

    const apiKey = request.headers.get('x-custom-groq-api-key') || process.env.GROQ_API_KEY;
    if (!apiKey) {
      return Response.json({ error: 'Groq API key not configured. Please add your own in Settings.' }, { status: 500 });
    }

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages: [
          {
            role: 'system',
            content: SYSTEM_PROMPT,
          },
          {
            role: 'user',
            content: `Generate flashcards and quiz from this lecture${title ? ` "${title}"` : ''}:\n\n${transcript}`,
          },
        ],
        response_format: { type: 'json_object' },
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      return Response.json({ error: 'Quiz generation failed', details: error }, { status: 500 });
    }

    const data = await response.json();
    const content = data.choices[0].message.content;

    let result;
    try {
      result = JSON.parse(content);
    } catch {
      const jsonMatch = content.match(/```json\s*([\s\S]*?)\s*```/) || content.match(/```\s*([\s\S]*?)\s*```/);
      result = JSON.parse(jsonMatch ? jsonMatch[1] : content);
    }

    return Response.json(result);
  } catch (err) {
    console.error('Quiz generation error:', err);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}

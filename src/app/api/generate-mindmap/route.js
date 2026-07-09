/**
 * API Route: /api/generate-mindmap
 * Generates Mermaid.js diagram code for mind maps, flowcharts, and timelines.
 */

const SYSTEM_PROMPT = `You are an expert at creating educational diagrams using Mermaid.js syntax. Generate clear, well-structured diagrams from lecture content.

OUTPUT FORMAT (strict JSON):
{
  "mindmap": "mermaid mindmap code here",
  "flowchart": "mermaid flowchart code here", 
  "conceptMap": "mermaid graph code showing relationships between concepts"
}

RULES:
1. Use valid Mermaid.js syntax only.
2. For mindmap, use the mindmap diagram type.
3. For flowchart, use flowchart TD (top-down).
4. Keep node labels short and clear (max 5-6 words).
5. Use proper nesting for mindmaps.
6. Include all major concepts from the lecture.
7. Do NOT use special characters in node labels that could break Mermaid syntax.
8. Wrap labels with special characters in quotes.

Example mindmap format:
mindmap
  root((Lecture Topic))
    Concept 1
      Sub-point A
      Sub-point B
    Concept 2
      Sub-point C

Example flowchart format:
flowchart TD
    A[Start] --> B[Step 1]
    B --> C{Decision}
    C -->|Yes| D[Result 1]
    C -->|No| E[Result 2]`;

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
            content: `Create diagrams for this lecture${title ? ` "${title}"` : ''}:\n\n${transcript}`,
          },
        ],
        response_format: { type: 'json_object' },
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      return Response.json({ error: 'Diagram generation failed', details: error }, { status: 500 });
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
    console.error('Diagram generation error:', err);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}

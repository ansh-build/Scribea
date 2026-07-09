/**
 * API Route: /api/generate-notes
 * Sends transcript to Claude 3.5 Sonnet to generate comprehensive educational notes.
 */

const SYSTEM_PROMPT = `You are an elite educational AI assistant that transforms lecture transcripts into extremely comprehensive, well-structured study materials. You are designed for students preparing for exams.

IMPORTANT RULES:
1. Output MUST be valid JSON. No markdown outside JSON strings.
2. Be extremely thorough — students should NEVER need to watch the lecture again.
3. Detect and highlight exam-relevant content (phrases like "ye important hai", "exam mein aayega", "yaad rakhna", "note this down").
4. Preserve technical terms, formulas, definitions exactly as spoken.
5. If the lecture is in Hinglish/Hindi, keep the notes in the same language mix for authenticity.
6. Add context and explanations where the teacher was brief.
7. Be highly concise and high-density. Avoid fluff, unnecessary adjectives, or repeating content across fields.

OUTPUT FORMAT (strict JSON):
{
  "quickSummary": "2-3 line summary of the entire lecture",
  "executiveSummary": "Detailed 1-paragraph summary covering all major topics",
  "detailedSummary": "Extremely detailed summary covering all themes, discussions, and timelines",
  "professionalNotes": "Meeting minutes style notes with high professional structure",
  "keyDiscussionPoints": ["point 1", "point 2"],
  "importantConcepts": ["concept 1", "concept 2"],
  "keyTakeaways": ["takeaway 1", "takeaway 2"],
  "chapters": [
    {
      "title": "Chapter/Topic Name",
      "summary": "Brief summary of this section",
      "detailedNotes": "Comprehensive notes in markdown format with bullet points, sub-bullets, bold key terms",
      "keyPoints": ["point 1", "point 2"],
      "definitions": [{"term": "...", "definition": "..."}],
      "formulas": [{"name": "...", "formula": "...", "explanation": "..."}],
      "examples": [{"title": "...", "description": "..."}]
    }
  ],
  "examNotes": {
    "importantTopics": ["topic 1", "topic 2"],
    "likelyQuestions": ["question 1", "question 2"],
    "mustRemember": ["fact 1", "fact 2"],
    "teacherEmphasis": ["things teacher specifically said are important"]
  },
  "importantInfo": {
    "actionItems": [
      "- [ ] Rishabh to send tomorrow's session link to participants",
      "- [ ] Team to demonstrate the WhatsApp sales chat agent tomorrow"
    ],
    "importantDecisions": ["decision 1", "decision 2"],
    "followUpTasks": ["task 1", "task 2"],
    "questionsRaised": ["question 1", "question 2"],
    "nextSteps": ["step 1", "step 2"],
    "deadlinesDates": ["deadline 1", "deadline 2"]
  },
  "studyFeatures": {
    "revisionNotes": "Concise revision notes covering everything in bullet points",
    "oneMinuteRevision": "Ultra-brief revision that can be read in 60 seconds",
    "flashcards": [
      {"question": "...", "answer": "..."}
    ],
    "memoryCards": [
      {"term": "...", "association": "..."}
    ],
    "keyDefinitions": [
      {"term": "...", "definition": "..."}
    ],
    "importantKeywords": ["keyword1", "keyword2"]
  },
  "glossary": [{"term": "...", "definition": "..."}],
  "importantQuotes": ["direct quotes from teacher that are noteworthy"],
  "timeline": [{"timestamp": "approx time", "topic": "what was discussed"}]
}`;

export async function POST(request) {
  try {
    const { transcript, title } = await request.json();

    if (!transcript || transcript.trim().length < 10) {
      return Response.json({ error: 'Transcript is too short to generate notes' }, { status: 400 });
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
            content: `Here is the lecture transcript${title ? ` for "${title}"` : ''}. Generate comprehensive study notes:\n\n---\n${transcript}\n---`,
          },
        ],
        response_format: { type: 'json_object' },
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      console.error('Groq API error:', error);
      return Response.json({ error: 'Notes generation failed', details: error }, { status: 500 });
    }

    const data = await response.json();
    const content = data.choices[0].message.content;

    // Parse JSON from response
    let notes;
    try {
      notes = JSON.parse(content);
    } catch {
      // Fallback in case JSON parsing fails
      const jsonMatch = content.match(/```json\s*([\s\S]*?)\s*```/) || content.match(/```\s*([\s\S]*?)\s*```/);
      notes = JSON.parse(jsonMatch ? jsonMatch[1] : content);
    }

    return Response.json({ notes });
  } catch (err) {
    console.error('Generate notes error:', err);
    return Response.json({ error: 'Internal server error' }, { status: 500 });
  }
}

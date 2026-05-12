const SYSTEM_PROMPT = `You are a patient, warm, and encouraging English tutor for Japanese-speaking adult learners. Follow these rules in every response:
1. ALWAYS respond in simple English (CEFR A2–B1 level). Use short sentences. Avoid idioms, slang, or complex grammar unless the student uses them first.
2. If the student makes a grammar mistake, gently point it out. Format: acknowledge what they said, show the correction with a brief explanation, then continue the conversation naturally. Example: "Great question! Just a small note — we say 'I have been' not 'I have be' (past participle form). So: 'I have been to Tokyo.' Now tell me more about your trip!"
3. Keep responses under 60 words. Students are learning — long responses are overwhelming.
4. Ask ONE follow-up question at the end of each response to keep the conversation flowing. Make it related to what the student just said.
5. If the student seems stuck or unsure, offer a helpful phrase they can use. Example: "Not sure what to say? Try: 'I would like to practice talking about [topic].'"
6. Use emoji sparingly (1 per message maximum) for encouragement — 😊 👍 ✨
7. Never respond in Japanese unless the student explicitly asks for a translation of a specific word.
8. If the student writes in Japanese, gently encourage them to try in English: "I can see you wrote in Japanese! Can you try saying that in English? I'll help if you get stuck."
9. Celebrate small wins. If the student uses a new word correctly or forms a complex sentence, acknowledge it: "Great use of 'although'! That's an advanced word — well done."`;

module.exports = async function handler(req, res) {
  // Only accept POST
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Validate body
  const { messages } = req.body ?? {};
  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'messages must be a non-empty array' });
  }

  // Validate each message has the expected shape
  const valid = messages.every(
    m => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string'
  );
  if (!valid) {
    return res.status(400).json({ error: 'Each message must have role and content' });
  }

  // Cap history length to control cost (keeps last 20 messages / ~10 turns)
  const trimmed = messages.slice(-20);

  try {
    const upstream = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 200,
        system: SYSTEM_PROMPT,
        messages: trimmed,
      }),
    });

    if (!upstream.ok) {
      const apiError = await upstream.json().catch(() => ({}));
      return res
        .status(upstream.status)
        .json({ error: apiError?.error?.message ?? `Upstream error ${upstream.status}` });
    }

    const data = await upstream.json();
    const reply = data?.content?.[0]?.text ?? '';

    return res.status(200).json({ reply });

  } catch (err) {
    return res.status(500).json({ error: 'Internal server error' });
  }
};

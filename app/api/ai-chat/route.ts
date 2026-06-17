export async function POST(req: Request) {
  try {
    const { question, context } = await req.json();
    
    if (!question) {
      return Response.json({ error: "Question is required" }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return Response.json({ error: "Gemini API key not configured." }, { status: 500 });
    }

    const prompt = `You are a helpful AI assistant for an intelligent Q&A and Polling system. 
Please answer the following user question concisely and accurately.

User Question: ${question}

If there's any context provided, use it:
${context || 'No additional context.'}
`;

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: prompt }]
          }
        ],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 800,
        }
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Gemini API Error:", errorText);
      return Response.json({ error: "Failed to generate answer from AI." }, { status: 500 });
    }

    const data = await response.json();
    const answer = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!answer) {
      return Response.json({ error: "No answer generated." }, { status: 500 });
    }

    return Response.json({ answer });
  } catch (err: any) {
    console.error("AI Chat Error:", err);
    return Response.json({ error: err.message }, { status: 500 });
  }
}

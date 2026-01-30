/**
 * Google Gemini API Integration
 */

const TIMEOUT_MS = 60000; // 60 seconds

/**
 * Fetch with timeout
 */
async function fetchWithTimeout(url: string, options: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal
    });
    clearTimeout(timeoutId);
    return response;
  } catch (error: any) {
    clearTimeout(timeoutId);
    if (error.name === 'AbortError') {
      throw new Error('Request timeout - please try with shorter text or check your connection');
    }
    throw error;
  }
}

export async function translateWithGemini(
  text: string,
  targetLang: string,
  apiKey: string,
  model: string
): Promise<string> {
  console.log(`[Gemini] Starting translation with model: ${model}, text length: ${text.length}`);
  
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  // Detect if this is a single word or short phrase
  const wordCount = text.trim().split(/\s+/).length;
  const isShortText = wordCount <= 5 && !text.includes('\n');
  
  const prompt = isShortText 
    ? `Translate "${text}" to ${targetLang}.

IMPORTANT: 
- Give ONLY the most common translations
- Provide 3-4 most common meanings (minimum 3, maximum 4)
- Do NOT add explanations, examples, or part of speech labels
- Do NOT use markdown formatting (no *, -, #, etc.)
- Just provide the simple translations separated by commas as plain text

Example:
Input: "applications"
Output: uygulamalar, başvurular, tatbikatlar`
    : `Translate the following text to ${targetLang}. 

IMPORTANT INSTRUCTIONS:
- Preserve the original structure: Keep all headings, paragraphs, and line breaks exactly as they appear in the original
- Maintain formatting: If there are titles, subtitles, or section headers, keep them as titles/subtitles/headers in the translation
- Only translate the text content, do not add explanations or notes
- Do not modify the structure or organization of the content

Text to translate:

${text}`;

  try {
    const response = await fetchWithTimeout(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: prompt
              }
            ]
          }
        ],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 4096
        }
      })
    }, TIMEOUT_MS);

    if (!response.ok) {
      let errorMessage = `HTTP ${response.status}`;
      try {
        const errorData = await response.json();
        errorMessage = errorData.error?.message || JSON.stringify(errorData);
      } catch {
        errorMessage = await response.text();
      }
      console.error(`[Gemini] API error:`, errorMessage);
      throw new Error(`Gemini API error: ${errorMessage}`);
    }

    const data = await response.json();
    
    if (!data.candidates || data.candidates.length === 0) {
      console.error('[Gemini] No candidates in response:', data);
      throw new Error('Gemini returned no translation candidates');
    }

    if (!data.candidates[0]?.content?.parts?.[0]?.text) {
      console.error('[Gemini] Invalid response structure:', data);
      throw new Error('Invalid response format from Gemini');
    }

    const translation = data.candidates[0].content.parts[0].text.trim();
    console.log(`[Gemini] Translation successful, output length: ${translation.length}`);
    return translation;
  } catch (error: any) {
    console.error('[Gemini] Translation failed:', error);
    throw new Error(error.message || 'Gemini translation failed');
  }
}


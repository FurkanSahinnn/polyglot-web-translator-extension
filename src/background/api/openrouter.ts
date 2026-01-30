/**
 * OpenRouter API Integration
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

export async function translateWithOpenRouter(
  text: string,
  targetLang: string,
  apiKey: string,
  model: string
): Promise<string> {
  console.log(`[OpenRouter] Starting translation with model: ${model}, text length: ${text.length}`);
  
  const url = 'https://openrouter.ai/api/v1/chat/completions';

  // Detect if this is a single word or short phrase
  const wordCount = text.trim().split(/\s+/).length;
  const isShortText = wordCount <= 5 && !text.includes('\n');
  
  try {
    const response = await fetchWithTimeout(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'HTTP-Referer': 'https://github.com/ai-translator-extension',
        'X-Title': 'AI Translator Extension'
      },
      body: JSON.stringify({
        model: model,
        messages: isShortText
          ? [
              {
                role: 'system',
                content: 'You are a concise translator. Provide only the translation without explanations, examples, or formatting.'
              },
              {
                role: 'user',
                content: `Translate "${text}" to ${targetLang}.

IMPORTANT: 
- Provide 3-4 most common translations (minimum 3, maximum 4)
- Do NOT add explanations, examples, or part of speech labels
- Do NOT use markdown or special formatting
- Just provide the simple translations separated by commas as plain text

Example:
"applications" → "uygulamalar, başvurular, tatbikatlar"`
              }
            ]
          : [
              {
                role: 'system',
                content: 'You are a professional translator. Translate accurately while preserving the original structure, headings, paragraphs, and line breaks. Maintain any formatting hierarchy (titles, subtitles, sections). Only provide the translation without explanations.'
              },
              {
                role: 'user',
                content: `Translate the following text to ${targetLang}. Keep the exact structure and formatting:\n\n${text}`
              }
            ],
        temperature: 0.3,
        max_tokens: 4096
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
      console.error(`[OpenRouter] API error:`, errorMessage);
      throw new Error(`OpenRouter API error: ${errorMessage}`);
    }

    const data = await response.json();

    if (!data.choices || data.choices.length === 0) {
      console.error('[OpenRouter] No choices in response:', data);
      throw new Error('OpenRouter returned no translation choices');
    }

    if (!data.choices[0]?.message?.content) {
      console.error('[OpenRouter] Invalid response structure:', data);
      throw new Error('Invalid response format from OpenRouter');
    }

    const translation = data.choices[0].message.content.trim();
    console.log(`[OpenRouter] Translation successful, output length: ${translation.length}`);
    return translation;
  } catch (error: any) {
    console.error('[OpenRouter] Translation failed:', error);
    throw new Error(error.message || 'OpenRouter translation failed');
  }
}

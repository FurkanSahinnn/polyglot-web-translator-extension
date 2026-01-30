/**
 * Anthropic Claude API Integration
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

export async function translateWithClaude(
  text: string,
  targetLang: string,
  apiKey: string,
  model: string
): Promise<string> {
  console.log(`[Claude] Starting translation with model: ${model}, text length: ${text.length}`);
  
  const url = 'https://api.anthropic.com/v1/messages';

  // Detect if this is a single word or short phrase
  const wordCount = text.trim().split(/\s+/).length;
  const isShortText = wordCount <= 5 && !text.includes('\n');
  
  try {
    const response = await fetchWithTimeout(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: model,
        max_tokens: 4096,
        messages: [
          {
            role: 'user',
            content: isShortText
              ? `Translate "${text}" to ${targetLang}.

IMPORTANT: 
- Provide 3-4 most common translations (minimum 3, maximum 4)
- Do NOT add explanations, examples, parts of speech, or alternatives
- Do NOT use markdown formatting (no bold, italics, bullets, etc.)
- Just give the simple translations separated by commas as plain text

Example:
"applications" → "uygulamalar, başvurular, tatbikatlar"`
              : `Translate the following text to ${targetLang}.

IMPORTANT: Preserve the original structure completely:
- Keep all headings, titles, and subtitles as headings/titles/subtitles
- Maintain paragraph breaks and line breaks exactly as shown
- Keep the formatting hierarchy intact
- Only translate the text content, do not add any explanations

Text to translate:

${text}`
          }
        ],
        temperature: 0.3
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
      console.error(`[Claude] API error:`, errorMessage);
      throw new Error(`Claude API error: ${errorMessage}`);
    }

    const data = await response.json();

    if (!data.content || data.content.length === 0) {
      console.error('[Claude] No content in response:', data);
      throw new Error('Claude returned no translation content');
    }

    if (!data.content[0]?.text) {
      console.error('[Claude] Invalid response structure:', data);
      throw new Error('Invalid response format from Claude');
    }

    const translation = data.content[0].text.trim();
    console.log(`[Claude] Translation successful, output length: ${translation.length}`);
    return translation;
  } catch (error: any) {
    console.error('[Claude] Translation failed:', error);
    throw new Error(error.message || 'Claude translation failed');
  }
}

/**
 * API Key Validation Functions
 */

/**
 * Validate Gemini API Key
 */
export async function validateGeminiKey(apiKey: string, model: string): Promise<{ valid: boolean; error?: string }> {
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: 'Hello'
              }
            ]
          }
        ],
        generationConfig: {
          maxOutputTokens: 10
        }
      })
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      return {
        valid: false,
        error: error.error?.message || `API error: ${response.status}`
      };
    }

    return { valid: true };
  } catch (error: any) {
    return {
      valid: false,
      error: error.message || 'Network error'
    };
  }
}

/**
 * Validate OpenAI API Key
 */
export async function validateOpenAIKey(apiKey: string, model: string): Promise<{ valid: boolean; error?: string }> {
  try {
    const url = 'https://api.openai.com/v1/chat/completions';
    
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: model,
        messages: [
          {
            role: 'user',
            content: 'Hello'
          }
        ],
        max_tokens: 5
      })
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      return {
        valid: false,
        error: error.error?.message || `API error: ${response.status}`
      };
    }

    return { valid: true };
  } catch (error: any) {
    return {
      valid: false,
      error: error.message || 'Network error'
    };
  }
}

/**
 * Validate Claude API Key
 */
export async function validateClaudeKey(apiKey: string, model: string): Promise<{ valid: boolean; error?: string }> {
  try {
    const url = 'https://api.anthropic.com/v1/messages';
    
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: model,
        max_tokens: 10,
        messages: [
          {
            role: 'user',
            content: 'Hello'
          }
        ]
      })
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      return {
        valid: false,
        error: error.error?.message || `API error: ${response.status}`
      };
    }

    return { valid: true };
  } catch (error: any) {
    return {
      valid: false,
      error: error.message || 'Network error'
    };
  }
}

/**
 * Validate OpenRouter API Key
 */
export async function validateOpenRouterKey(apiKey: string, model: string): Promise<{ valid: boolean; error?: string }> {
  try {
    const url = 'https://openrouter.ai/api/v1/chat/completions';
    
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'HTTP-Referer': 'https://github.com/ai-translator-extension',
        'X-Title': 'AI Translator Extension'
      },
      body: JSON.stringify({
        model: model,
        messages: [
          {
            role: 'user',
            content: 'Hello'
          }
        ],
        max_tokens: 5
      })
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      return {
        valid: false,
        error: error.error?.message || `API error: ${response.status}`
      };
    }

    return { valid: true };
  } catch (error: any) {
    return {
      valid: false,
      error: error.message || 'Network error'
    };
  }
}


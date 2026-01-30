import { useState, useEffect, useCallback } from 'react';
import { storage } from '@/shared/browser-api';
import { STORAGE_KEYS, PROVIDERS, DEFAULT_PREFERENCES, COMMON_LANGUAGES } from '@/shared/constants';
import { useTheme } from '@/shared/useTheme';
import { useLanguage } from '@/shared/useLanguage';
import { languageNames, type LanguageCode } from '@/shared/i18n';
import type { 
  UserPreferences, 
  ApiKeys, 
  ProviderType, 
  DynamicModels, 
  DynamicModelItem,
  GeminiModelResponse,
  OpenRouterModelResponse,
  OpenAIModelResponse,
  AnthropicModelResponse
} from '@/shared/types';

// Popüler model prefixleri (sıralama için)
const POPULAR_MODEL_PREFIXES = ['gpt-4', 'gpt-4o', 'claude-3', 'gemini', 'llama-3'];

// Filtrelenecek model ID/isim kalıpları (chat dışı modeller)
const NON_CHAT_MODEL_PATTERNS = [
  'embedding', 'embed', 'tts', 'whisper', 'audio', 'diffusion', 
  'flux', 'dall-e', 'realtime', 'aqa', 'vision-preview', 'moderation'
];

export default function Options() {
  const [activeTab, setActiveTab] = useState<'providers' | 'preferences'>('providers');
  const [apiKeys, setApiKeys] = useState<ApiKeys>({});
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [isLoading, setIsLoading] = useState(true);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [validatingKeys, setValidatingKeys] = useState<Record<string, boolean>>({});
  
  // Theme hook
  const { isDark, setTheme } = useTheme();
  
  // Language hook
  const { t, setLanguage } = useLanguage();
  
  // Dinamik model state'leri
  const [dynamicModels, setDynamicModels] = useState<DynamicModels>({});
  const [fetchingModels, setFetchingModels] = useState<Record<string, boolean>>({});
  const [modelFetchErrors, setModelFetchErrors] = useState<Record<string, string>>({});

  // Track if initial model fetch has been done
  const [initialFetchDone, setInitialFetchDone] = useState(false);
  
  // Privacy modal state
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const data = await storage.get<{ 
        apiKeys: ApiKeys; 
        preferences: UserPreferences;
        dynamicModels: DynamicModels;
      }>([
        STORAGE_KEYS.API_KEYS,
        STORAGE_KEYS.PREFERENCES,
        STORAGE_KEYS.DYNAMIC_MODELS
      ]);

      const loadedApiKeys = data.apiKeys || {};
      const loadedPreferences = data.preferences || DEFAULT_PREFERENCES;
      const loadedDynamicModels = data.dynamicModels || {};

      setApiKeys(loadedApiKeys);
      setPreferences(loadedPreferences);
      setDynamicModels(loadedDynamicModels);
      
      // Return loaded data for initial fetch
      return { apiKeys: loadedApiKeys, dynamicModels: loadedDynamicModels };
    } catch (error) {
      console.error('Failed to load settings:', error);
      return null;
    } finally {
      setIsLoading(false);
    }
  };

  // Auto-fetch models on initial load
  useEffect(() => {
    if (!isLoading && !initialFetchDone) {
      setInitialFetchDone(true);
      
      // Fetch models for providers with saved API keys
      const fetchAllModels = async () => {
        // OpenRouter: Always fetch (no key required)
        if (!dynamicModels.openrouter || dynamicModels.openrouter.length === 0) {
          fetchOpenRouterModels();
        }
        
        // Gemini: Fetch if key exists
        if (apiKeys.gemini && (!dynamicModels.gemini || dynamicModels.gemini.length === 0)) {
          fetchGeminiModels(apiKeys.gemini);
        }
        
        // OpenAI: Fetch if key exists
        if (apiKeys.openai && (!dynamicModels.openai || dynamicModels.openai.length === 0)) {
          fetchOpenAIModels(apiKeys.openai);
        }
        
        // Anthropic: Fetch if key exists
        if (apiKeys.claude && (!dynamicModels.claude || dynamicModels.claude.length === 0)) {
          fetchAnthropicModels(apiKeys.claude);
        }
      };
      
      fetchAllModels();
    }
  }, [isLoading, initialFetchDone, apiKeys, dynamicModels]);

  /**
   * Gemini modelleri çek
   */
  const fetchGeminiModels = useCallback(async (apiKey: string) => {
    if (!apiKey || !apiKey.trim()) {
      setModelFetchErrors(prev => ({ ...prev, gemini: t.options.apiKeyRequired }));
      return;
    }

    setFetchingModels(prev => ({ ...prev, gemini: true }));
    setModelFetchErrors(prev => ({ ...prev, gemini: '' }));

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey.trim()}`;
      const response = await fetch(url);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error?.message || `HTTP ${response.status}`);
      }

      const data: GeminiModelResponse = await response.json();
      
      // Filtreleme: generateContent desteklemeli + embedding/aqa içermemeli
      const filteredModels: DynamicModelItem[] = data.models
        .filter(model => {
          const modelId = model.name.replace('models/', '').toLowerCase();
          
          // generateContent desteği zorunlu
          if (!model.supportedGenerationMethods?.includes('generateContent')) {
            return false;
          }
          
          // embedding ve aqa modelleri hariç
          if (modelId.includes('embedding') || modelId.includes('aqa')) {
            return false;
          }
          
          return true;
        })
        .map(model => ({
          value: model.name.replace('models/', ''),
          label: model.displayName || model.name.replace('models/', '')
        }))
        // Gemini Pro ve Flash modelleri üste al
        .sort((a, b) => {
          const aId = a.value.toLowerCase();
          const bId = b.value.toLowerCase();
          const aIsPopular = aId.includes('gemini-2') || aId.includes('gemini-1.5');
          const bIsPopular = bId.includes('gemini-2') || bId.includes('gemini-1.5');
          if (aIsPopular && !bIsPopular) return -1;
          if (!aIsPopular && bIsPopular) return 1;
          return a.label.localeCompare(b.label);
        });

      setDynamicModels(prev => ({ ...prev, gemini: filteredModels }));
      
      // Storage'a kaydet
      const currentDynamic = await storage.get<{ dynamicModels: DynamicModels }>([STORAGE_KEYS.DYNAMIC_MODELS]);
      await storage.set({
        [STORAGE_KEYS.DYNAMIC_MODELS]: {
          ...currentDynamic.dynamicModels,
          gemini: filteredModels
        }
      });

      console.log(`Gemini: ${filteredModels.length} chat model yüklendi`);
    } catch (error: any) {
      console.error('Gemini model fetch hatası:', error);
      setModelFetchErrors(prev => ({ 
        ...prev, 
        gemini: error.message || 'Modeller yüklenemedi' 
      }));
    } finally {
      setFetchingModels(prev => ({ ...prev, gemini: false }));
    }
  }, []);

  /**
   * OpenRouter modelleri çek
   */
  const fetchOpenRouterModels = useCallback(async () => {
    setFetchingModels(prev => ({ ...prev, openrouter: true }));
    setModelFetchErrors(prev => ({ ...prev, openrouter: '' }));

    try {
      const url = 'https://openrouter.ai/api/v1/models';
      const response = await fetch(url);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error?.message || `HTTP ${response.status}`);
      }

      const data: OpenRouterModelResponse = await response.json();
      
      // Filtreleme: Sadece text chat modelleri
      const filteredModels = data.data.filter(model => {
        const idLower = model.id.toLowerCase();
        const nameLower = (model.name || '').toLowerCase();
        
        // Non-chat model kalıpları
        const isNonChat = NON_CHAT_MODEL_PATTERNS.some(pattern => 
          idLower.includes(pattern) || nameLower.includes(pattern)
        );
        if (isNonChat) return false;
        
        // Architecture kontrolü - text->image modelleri hariç
        if (model.architecture?.modality) {
          const modality = model.architecture.modality.toLowerCase();
          if (modality.includes('image') || modality.includes('audio')) {
            return false;
          }
        }
        
        return true;
      });

      // Sıralama: Popüler modeller üstte, diğerleri alfabetik
      const popularModels: DynamicModelItem[] = [];
      const otherModels: DynamicModelItem[] = [];

      filteredModels.forEach(model => {
        const idLower = model.id.toLowerCase();
        const item: DynamicModelItem = {
          value: model.id,
          label: model.name || model.id
        };
        
        // Popüler model kontrolü
        const isPopular = POPULAR_MODEL_PREFIXES.some(prefix => idLower.includes(prefix));
        if (isPopular) {
          popularModels.push(item);
        } else {
          otherModels.push(item);
        }
      });

      // Popüler modelleri kendi içinde sırala (gpt-4 > claude-3 > gemini > llama)
      popularModels.sort((a, b) => {
        const order = ['gpt-4o', 'gpt-4', 'claude-3.5', 'claude-3', 'gemini-2', 'gemini-1.5', 'llama-3'];
        const aIndex = order.findIndex(p => a.value.toLowerCase().includes(p));
        const bIndex = order.findIndex(p => b.value.toLowerCase().includes(p));
        if (aIndex !== -1 && bIndex !== -1) return aIndex - bIndex;
        if (aIndex !== -1) return -1;
        if (bIndex !== -1) return 1;
        return a.label.localeCompare(b.label);
      });

      // Diğer modelleri alfabetik sırala
      otherModels.sort((a, b) => a.label.localeCompare(b.label));

      const sortedModels = [...popularModels, ...otherModels];

      setDynamicModels(prev => ({ ...prev, openrouter: sortedModels }));
      
      // Storage'a kaydet
      const currentDynamic = await storage.get<{ dynamicModels: DynamicModels }>([STORAGE_KEYS.DYNAMIC_MODELS]);
      await storage.set({
        [STORAGE_KEYS.DYNAMIC_MODELS]: {
          ...currentDynamic.dynamicModels,
          openrouter: sortedModels
        }
      });

      console.log(`OpenRouter: ${sortedModels.length} chat model yüklendi (${popularModels.length} popüler)`);
    } catch (error: any) {
      console.error('OpenRouter model fetch hatası:', error);
      setModelFetchErrors(prev => ({ 
        ...prev, 
        openrouter: error.message || 'Modeller yüklenemedi' 
      }));
    } finally {
      setFetchingModels(prev => ({ ...prev, openrouter: false }));
    }
  }, []);

  /**
   * OpenAI modelleri çek
   */
  const fetchOpenAIModels = useCallback(async (apiKey: string) => {
    if (!apiKey || !apiKey.trim()) {
      setModelFetchErrors(prev => ({ ...prev, openai: t.options.apiKeyRequired }));
      return;
    }

    setFetchingModels(prev => ({ ...prev, openai: true }));
    setModelFetchErrors(prev => ({ ...prev, openai: '' }));

    try {
      const response = await fetch('https://api.openai.com/v1/models', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${apiKey.trim()}`
        }
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error?.message || `HTTP ${response.status}`);
      }

      const data: OpenAIModelResponse = await response.json();
      
      // Filtreleme: Sadece gpt ile başlayan ve chat modelleri
      const filteredModels = data.data.filter(model => {
        const idLower = model.id.toLowerCase();
        
        // gpt ile başlamalı
        if (!idLower.startsWith('gpt')) {
          return false;
        }
        
        // Non-chat model kalıpları hariç
        const isNonChat = ['audio', 'whisper', 'dall-e', 'tts', 'realtime', 'instruct'].some(
          pattern => idLower.includes(pattern)
        );
        if (isNonChat) return false;
        
        return true;
      });

      // Sıralama: gpt-4o > gpt-4 > gpt-3.5
      const sortedModels: DynamicModelItem[] = filteredModels
        .map(model => ({
          value: model.id,
          label: model.id // OpenAI'da displayName yok, id kullanılıyor
        }))
        .sort((a, b) => {
          const aId = a.value.toLowerCase();
          const bId = b.value.toLowerCase();
          
          // gpt-4o en üstte
          if (aId.includes('gpt-4o') && !bId.includes('gpt-4o')) return -1;
          if (!aId.includes('gpt-4o') && bId.includes('gpt-4o')) return 1;
          
          // gpt-4 ikinci
          if (aId.includes('gpt-4') && !bId.includes('gpt-4')) return -1;
          if (!aId.includes('gpt-4') && bId.includes('gpt-4')) return 1;
          
          return a.value.localeCompare(b.value);
        });

      setDynamicModels(prev => ({ ...prev, openai: sortedModels }));
      
      // Storage'a kaydet
      const currentDynamic = await storage.get<{ dynamicModels: DynamicModels }>([STORAGE_KEYS.DYNAMIC_MODELS]);
      await storage.set({
        [STORAGE_KEYS.DYNAMIC_MODELS]: {
          ...currentDynamic.dynamicModels,
          openai: sortedModels
        }
      });

      console.log(`OpenAI: ${sortedModels.length} chat model yüklendi`);
    } catch (error: any) {
      console.error('OpenAI model fetch hatası:', error);
      setModelFetchErrors(prev => ({ 
        ...prev, 
        openai: error.message || 'Modeller yüklenemedi' 
      }));
    } finally {
      setFetchingModels(prev => ({ ...prev, openai: false }));
    }
  }, []);

  /**
   * Anthropic (Claude) modelleri çek
   */
  const fetchAnthropicModels = useCallback(async (apiKey: string) => {
    if (!apiKey || !apiKey.trim()) {
      setModelFetchErrors(prev => ({ ...prev, claude: t.options.apiKeyRequired }));
      return;
    }

    setFetchingModels(prev => ({ ...prev, claude: true }));
    setModelFetchErrors(prev => ({ ...prev, claude: '' }));

    try {
      const response = await fetch('https://api.anthropic.com/v1/models', {
        method: 'GET',
        headers: {
          'x-api-key': apiKey.trim(),
          'anthropic-version': '2023-06-01',
          'content-type': 'application/json'
        }
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error?.message || `HTTP ${response.status}`);
      }

      const data: AnthropicModelResponse = await response.json();
      
      // Filtreleme: type === 'model' olanlar (genelde hepsi chat)
      const filteredModels = data.data.filter(model => {
        // type kontrolü varsa
        if (model.type && model.type !== 'model') {
          return false;
        }
        return true;
      });

      // Sıralama: En yeni modeller üstte (claude-3.5 > claude-3 > claude-2)
      const sortedModels: DynamicModelItem[] = filteredModels
        .map(model => ({
          value: model.id,
          label: model.display_name || model.id
        }))
        .sort((a, b) => {
          const aId = a.value.toLowerCase();
          const bId = b.value.toLowerCase();
          
          // claude-3.7 en üstte
          if (aId.includes('claude-3-7') && !bId.includes('claude-3-7')) return -1;
          if (!aId.includes('claude-3-7') && bId.includes('claude-3-7')) return 1;
          
          // claude-3.5 ikinci
          if (aId.includes('claude-3-5') && !bId.includes('claude-3-5')) return -1;
          if (!aId.includes('claude-3-5') && bId.includes('claude-3-5')) return 1;
          
          // claude-3 üçüncü
          if (aId.includes('claude-3') && !bId.includes('claude-3')) return -1;
          if (!aId.includes('claude-3') && bId.includes('claude-3')) return 1;
          
          return a.value.localeCompare(b.value);
        });

      setDynamicModels(prev => ({ ...prev, claude: sortedModels }));
      
      // Storage'a kaydet
      const currentDynamic = await storage.get<{ dynamicModels: DynamicModels }>([STORAGE_KEYS.DYNAMIC_MODELS]);
      await storage.set({
        [STORAGE_KEYS.DYNAMIC_MODELS]: {
          ...currentDynamic.dynamicModels,
          claude: sortedModels
        }
      });

      console.log(`Anthropic: ${sortedModels.length} model yüklendi`);
    } catch (error: any) {
      console.error('Anthropic model fetch hatası:', error);
      setModelFetchErrors(prev => ({ 
        ...prev, 
        claude: error.message || 'Modeller yüklenemedi' 
      }));
    } finally {
      setFetchingModels(prev => ({ ...prev, claude: false }));
    }
  }, []);

  /**
   * Get models for provider - Only dynamic models, no fallback
   */
  const getModelsForProvider = useCallback((provider: ProviderType): DynamicModelItem[] => {
    return dynamicModels[provider] || [];
  }, [dynamicModels]);

  /**
   * Check if provider needs API key for models
   */
  const providerNeedsApiKey = useCallback((provider: ProviderType): boolean => {
    // OpenRouter doesn't require API key
    if (provider === 'openrouter') return false;
    return true;
  }, []);

  /**
   * Check if provider has API key
   */
  const providerHasApiKey = useCallback((provider: ProviderType): boolean => {
    return !!(apiKeys[provider] && apiKeys[provider]!.trim());
  }, [apiKeys]);

  /**
   * Handle API key blur - auto fetch models
   */
  const handleApiKeyBlur = useCallback(async (provider: ProviderType) => {
    const key = apiKeys[provider];
    if (!key || !key.trim()) return;
    
    // Fetch models for this provider
    switch (provider) {
      case 'gemini':
        await fetchGeminiModels(key);
        break;
      case 'openai':
        await fetchOpenAIModels(key);
        break;
      case 'claude':
        await fetchAnthropicModels(key);
        break;
      case 'openrouter':
        await fetchOpenRouterModels();
        break;
    }
  }, [apiKeys, fetchGeminiModels, fetchOpenAIModels, fetchAnthropicModels, fetchOpenRouterModels]);

  /**
   * Refresh models button handler
   */
  const handleFetchModels = useCallback(async (provider: ProviderType) => {
    switch (provider) {
      case 'gemini': {
        const key = apiKeys.gemini;
        if (key) {
          await fetchGeminiModels(key);
        } else {
          setModelFetchErrors(prev => ({ ...prev, gemini: t.options.apiKeyRequired }));
        }
        break;
      }
      case 'openai': {
        const key = apiKeys.openai;
        if (key) {
          await fetchOpenAIModels(key);
        } else {
          setModelFetchErrors(prev => ({ ...prev, openai: t.options.apiKeyRequired }));
        }
        break;
      }
      case 'claude': {
        const key = apiKeys.claude;
        if (key) {
          await fetchAnthropicModels(key);
        } else {
          setModelFetchErrors(prev => ({ ...prev, claude: t.options.apiKeyRequired }));
        }
        break;
      }
      case 'openrouter': {
        await fetchOpenRouterModels();
        break;
      }
    }
  }, [apiKeys, fetchGeminiModels, fetchOpenAIModels, fetchAnthropicModels, fetchOpenRouterModels]);

  const validateApiKey = async (provider: ProviderType, key: string): Promise<boolean> => {
    if (!key || !key.trim()) {
      return true; // Empty keys are ok, just not validated
    }

    setValidatingKeys((prev) => ({ ...prev, [provider]: true }));
    setValidationErrors((prev) => ({ ...prev, [provider]: '' }));

    try {
      const model = preferences.selectedModels[provider];
      
      // Use Promise-based approach for better error handling
      const response = await new Promise<{ valid: boolean; error?: string }>((resolve, reject) => {
        chrome.runtime.sendMessage(
          {
            type: 'VALIDATE_API_KEY',
            payload: { provider, apiKey: key.trim(), model }
          },
          (response) => {
            if (chrome.runtime.lastError) {
              reject(new Error(chrome.runtime.lastError.message));
            } else if (response) {
              resolve(response);
            } else {
              reject(new Error('No response from background script'));
            }
          }
        );
      });

      if (response.valid) {
        setValidationErrors((prev) => ({ ...prev, [provider]: '' }));
        return true;
      } else {
        setValidationErrors((prev) => ({ 
          ...prev, 
          [provider]: response.error || 'Invalid API key' 
        }));
        return false;
      }
    } catch (error: any) {
      console.error('Validation error:', error);
      setValidationErrors((prev) => ({ 
        ...prev, 
        [provider]: error.message || 'Validation failed' 
      }));
      return false;
    } finally {
      setValidatingKeys((prev) => ({ ...prev, [provider]: false }));
    }
  };

  const handleSaveSettings = async () => {
    setSaveStatus('saving');
    setValidationErrors({});

    try {
      // Validate all non-empty API keys
      const providersToValidate = Object.entries(apiKeys).filter(([_, key]) => key && key.trim());
      
      if (providersToValidate.length > 0) {
        const validationResults = await Promise.all(
          providersToValidate.map(([provider, key]) => 
            validateApiKey(provider as ProviderType, key)
          )
        );

        const allValid = validationResults.every((result) => result);

        if (!allValid) {
          setSaveStatus('error');
          setTimeout(() => setSaveStatus('idle'), 3000);
          return;
        }
      }

      // All validations passed, save settings
      await storage.set({
        [STORAGE_KEYS.API_KEYS]: apiKeys,
        [STORAGE_KEYS.PREFERENCES]: preferences
      });
      
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus('idle'), 2000);
    } catch (error) {
      console.error('Failed to save settings:', error);
      setSaveStatus('error');
      setTimeout(() => setSaveStatus('idle'), 3000);
    }
  };

  const handleApiKeyChange = (provider: ProviderType, value: string) => {
    setApiKeys((prev) => ({
      ...prev,
      [provider]: value.trim()
    }));
  };

  const handlePreferenceChange = <K extends keyof UserPreferences>(
    key: K,
    value: UserPreferences[K]
  ) => {
    setPreferences((prev) => ({
      ...prev,
      [key]: value
    }));
  };

  const handleModelChange = (provider: ProviderType, model: string) => {
    setPreferences((prev) => ({
      ...prev,
      selectedModels: {
        ...prev.selectedModels,
        [provider]: model
      }
    }));
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="py-6">
            <div className="flex items-center gap-4">
              <img 
                src={isDark ? "/icons/polyglot_web_translator_logo_dark_theme.png" : "/icons/polyglot_web_translator_logo_white_theme.png"}
                alt="Polyglot Web Translator" 
                className="w-12 h-12"
              />
              <div>
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white">{t.options.title}</h1>
                <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
                  {t.options.subtitle}
                </p>
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex space-x-8 border-b border-gray-200 dark:border-gray-700">
            <button
              onClick={() => setActiveTab('providers')}
              className={`pb-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'providers'
                  ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-300'
              }`}
            >
              {t.options.tabProviders}
            </button>
            <button
              onClick={() => setActiveTab('preferences')}
              className={`pb-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'preferences'
                  ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-300'
              }`}
            >
              {t.options.tabPreferences}
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeTab === 'providers' && (
          <div className="space-y-6">
            <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
              <div className="flex">
                <div className="flex-shrink-0">
                  <svg
                    className="h-5 w-5 text-blue-400"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                  >
                    <path
                      fillRule="evenodd"
                      d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                      clipRule="evenodd"
                    />
                  </svg>
                </div>
                <div className="ml-3">
                  <p className="text-sm text-blue-700 dark:text-blue-200">
                    {t.options.apiKeyInfo}
                  </p>
                </div>
              </div>
            </div>

            {Object.entries(PROVIDERS).map(([key, provider]) => (
              <div
                key={key}
                className="bg-white dark:bg-gray-800 shadow rounded-lg p-6"
              >
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-lg font-medium text-gray-900 dark:text-white">
                      {provider.displayName}
                    </h3>
                  </div>
                  {apiKeys[key as ProviderType] && (
                    <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400">
                      {t.options.configured}
                    </span>
                  )}
                </div>

                <div className="space-y-4">
                  {/* API Key Input */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                      {t.options.apiKey}
                    </label>
                    <div className="relative">
                      <input
                        type="password"
                        value={apiKeys[key as ProviderType] || ''}
                        onChange={(e) => {
                          handleApiKeyChange(key as ProviderType, e.target.value);
                          // Clear validation error when user types
                          setValidationErrors((prev) => ({ ...prev, [key]: '' }));
                        }}
                        onBlur={() => handleApiKeyBlur(key as ProviderType)}
                        placeholder={t.options.apiKeyPlaceholder.replace('{provider}', provider.displayName)}
                        className={`block w-full px-3 py-2 border rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white sm:text-sm ${
                          validationErrors[key] 
                            ? 'border-red-500 dark:border-red-500' 
                            : 'border-gray-300 dark:border-gray-600'
                        }`}
                      />
                      {validatingKeys[key] && (
                        <div className="absolute right-3 top-2.5">
                          <div className="animate-spin h-5 w-5 border-2 border-blue-600 border-t-transparent rounded-full"></div>
                        </div>
                      )}
                    </div>
                    {validationErrors[key] && (
                      <p className="mt-2 text-sm text-red-600 dark:text-red-400">
                        ❌ {validationErrors[key]}
                      </p>
                    )}
                    <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                      {t.options.apiKeyValidation}
                    </p>
                  </div>

                  {/* Model Selection - Always shown */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        {t.options.modelLabel}
                      </label>
                      {/* Refresh Models button - shown when models are loaded */}
                      {getModelsForProvider(key as ProviderType).length > 0 && (
                        <button
                          type="button"
                          onClick={() => handleFetchModels(key as ProviderType)}
                          disabled={fetchingModels[key]}
                          className="inline-flex items-center px-3 py-1 text-xs font-medium rounded-md text-blue-700 bg-blue-100 hover:bg-blue-200 dark:text-blue-300 dark:bg-blue-900/30 dark:hover:bg-blue-900/50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        >
                          {fetchingModels[key] ? (
                            <>
                              <svg className="animate-spin -ml-0.5 mr-1.5 h-3 w-3" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                              </svg>
                              {t.options.refreshingModels}
                            </>
                          ) : (
                            <>
                              <svg className="mr-1 h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                              </svg>
                              {t.options.refreshModels}
                            </>
                          )}
                        </button>
                      )}
                    </div>
                    
                    {/* Model Select with states */}
                    {(() => {
                      const providerKey = key as ProviderType;
                      const models = getModelsForProvider(providerKey);
                      const isLoading = fetchingModels[key];
                      const needsKey = providerNeedsApiKey(providerKey);
                      const hasKey = providerHasApiKey(providerKey);
                      const isDisabled = isLoading || (needsKey && !hasKey && models.length === 0);
                      
                      return (
                        <select
                          value={preferences.selectedModels?.[providerKey] || ''}
                          onChange={(e) => handleModelChange(providerKey, e.target.value)}
                          disabled={isDisabled}
                          className={`block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white sm:text-sm ${
                            isDisabled ? 'opacity-60 cursor-not-allowed bg-gray-100 dark:bg-gray-800' : ''
                          }`}
                        >
                          {/* Loading state */}
                          {isLoading && (
                            <option value="">{t.options.modelsLoading}</option>
                          )}
                          
                          {/* No API key state (for providers that need it) */}
                          {!isLoading && needsKey && !hasKey && models.length === 0 && (
                            <option value="">{t.options.enterApiKeyForModels}</option>
                          )}
                          
                          {/* No models available */}
                          {!isLoading && models.length === 0 && (!needsKey || hasKey) && (
                            <option value="">{t.options.noModelsAvailable}</option>
                          )}
                          
                          {/* Models loaded - show select prompt + models */}
                          {!isLoading && models.length > 0 && (
                            <>
                              {!preferences.selectedModels?.[providerKey] && (
                                <option value="">{t.options.selectModel}</option>
                              )}
                              {models.map((model) => (
                                <option key={model.value} value={model.value}>
                                  {model.label}
                                </option>
                              ))}
                            </>
                          )}
                        </select>
                      );
                    })()}
                    
                    {/* Model fetch error */}
                    {modelFetchErrors[key] && (
                      <p className="mt-2 text-sm text-red-600 dark:text-red-400">
                        ⚠️ {modelFetchErrors[key]}
                      </p>
                    )}
                    
                    {/* Model count info */}
                    {dynamicModels[key as ProviderType] && dynamicModels[key as ProviderType]!.length > 0 && (
                      <p className="mt-2 text-xs text-green-600 dark:text-green-400">
                        ✓ {t.options.modelsLoaded.replace('{count}', String(dynamicModels[key as ProviderType]!.length))}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'preferences' && (
          <div className="space-y-6">
            <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-6">
              <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
                {t.options.translationSettings}
              </h3>

              <div className="space-y-4">
                {/* Default Provider */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    {t.options.defaultProvider}
                  </label>
                  <select
                    value={preferences.defaultProvider}
                    onChange={(e) =>
                      handlePreferenceChange('defaultProvider', e.target.value as ProviderType)
                    }
                    className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white sm:text-sm"
                  >
                    {Object.entries(PROVIDERS).map(([key]) => (
                      <option key={key} value={key}>
                        {t.providers[key as keyof typeof t.providers]}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Default Target Language */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    {t.options.defaultTargetLang}
                  </label>
                  <select
                    value={preferences.defaultTargetLang}
                    onChange={(e) => handlePreferenceChange('defaultTargetLang', e.target.value)}
                    className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white sm:text-sm"
                  >
                    {COMMON_LANGUAGES.map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {t.languages[lang.code as keyof typeof t.languages] || lang.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Auto Detect Language */}
                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="autoDetect"
                    checked={preferences.autoDetectLanguage}
                    onChange={(e) =>
                      handlePreferenceChange('autoDetectLanguage', e.target.checked)
                    }
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                  />
                  <label
                    htmlFor="autoDetect"
                    className="ml-2 block text-sm text-gray-900 dark:text-gray-300"
                  >
                    {t.options.autoDetectLang}
                  </label>
                </div>
              </div>
            </div>

            <div className="bg-white dark:bg-gray-800 shadow rounded-lg p-6">
              <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
                {t.options.interfaceSettings}
              </h3>

              <div className="space-y-4">
                {/* Theme */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    {t.options.theme}
                  </label>
                  <select
                    value={preferences.theme}
                    onChange={(e) => {
                      const newTheme = e.target.value as UserPreferences['theme'];
                      handlePreferenceChange('theme', newTheme);
                      // Apply theme immediately
                      setTheme(newTheme);
                    }}
                    className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white sm:text-sm"
                  >
                    <option value="auto">{t.options.themeAuto}</option>
                    <option value="light">{t.options.themeLight}</option>
                    <option value="dark">{t.options.themeDark}</option>
                  </select>
                  <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                    {t.options.themeHint}
                  </p>
                </div>

                {/* Language */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    {t.options.language}
                  </label>
                  <select
                    value={preferences.language || 'en'}
                    onChange={(e) => {
                      const newLang = e.target.value as LanguageCode;
                      handlePreferenceChange('language', newLang);
                      // Apply language immediately
                      setLanguage(newLang);
                    }}
                    className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white sm:text-sm"
                  >
                    {Object.entries(languageNames).map(([code, name]) => (
                      <option key={code} value={code}>{name}</option>
                    ))}
                  </select>
                  <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                    {t.options.languageHint}
                  </p>
                </div>

                {/* Display Mode */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    {t.options.displayMode}
                  </label>
                  <select
                    value={preferences.displayMode}
                    onChange={(e) =>
                      handlePreferenceChange(
                        'displayMode',
                        e.target.value as UserPreferences['displayMode']
                      )
                    }
                    className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 dark:bg-gray-700 dark:text-white sm:text-sm"
                  >
                    <option value="popup">{t.options.displayPopup}</option>
                    <option value="sidepanel">{t.options.displaySidepanel}</option>
                    <option value="both">{t.options.displayBoth}</option>
                  </select>
                </div>

                {/* Enable Features */}
                <div className="space-y-2">
                  <div className="flex items-center">
                    <input
                      type="checkbox"
                      id="floatingButton"
                      checked={preferences.enableFloatingButton}
                      onChange={(e) =>
                        handlePreferenceChange('enableFloatingButton', e.target.checked)
                      }
                      className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                    />
                    <label
                      htmlFor="floatingButton"
                      className="ml-2 block text-sm text-gray-900 dark:text-gray-300"
                    >
                      {t.options.floatingButton}
                    </label>
                  </div>

                  <div className="flex items-center">
                    <input
                      type="checkbox"
                      id="contextMenu"
                      checked={preferences.enableContextMenu}
                      onChange={(e) =>
                        handlePreferenceChange('enableContextMenu', e.target.checked)
                      }
                      className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                    />
                    <label
                      htmlFor="contextMenu"
                      className="ml-2 block text-sm text-gray-900 dark:text-gray-300"
                    >
                      {t.options.contextMenu}
                    </label>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Save Button */}
        <div className="flex flex-col items-end pt-4 space-y-2">
          {saveStatus === 'error' && (
            <p className="text-sm text-red-600 dark:text-red-400">
              ❌ {t.options.validationError}
            </p>
          )}
          <button
            onClick={handleSaveSettings}
            disabled={saveStatus === 'saving' || Object.values(validatingKeys).some(v => v)}
            className={`inline-flex items-center px-6 py-3 border border-transparent text-base font-medium rounded-md shadow-sm text-white focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed ${
              saveStatus === 'error' 
                ? 'bg-red-600 hover:bg-red-700' 
                : saveStatus === 'saved'
                ? 'bg-green-600 hover:bg-green-700'
                : 'bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700'
            }`}
          >
            {saveStatus === 'saving' && (
              <svg
                className="animate-spin -ml-1 mr-3 h-5 w-5 text-white"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
            )}
            {saveStatus === 'saved' 
              ? `✓ ${t.common.saved}` 
              : saveStatus === 'saving' 
              ? t.common.saving
              : saveStatus === 'error'
              ? t.common.fixErrors
              : t.common.save}
          </button>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 mt-8">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            {/* Left side - Security badge */}
            <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
              <svg className="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M5 9V7a5 5 0 0110 0v2a2 2 0 012 2v5a2 2 0 01-2 2H5a2 2 0 01-2-2v-5a2 2 0 012-2zm8-2v2H7V7a3 3 0 016 0z" clipRule="evenodd" />
              </svg>
              <span>{t.footer.localSecure}</span>
            </div>

            {/* Right side - Links */}
            <div className="flex items-center gap-4 text-sm">
              <a
                href="https://github.com/FurkanSahinnn/polyglot-web-translator-extension"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200 transition-colors"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.477 2 12c0 4.42 2.865 8.17 6.839 9.49.5.092.682-.217.682-.482 0-.237-.008-.866-.013-1.7-2.782.604-3.369-1.34-3.369-1.34-.454-1.156-1.11-1.463-1.11-1.463-.908-.62.069-.608.069-.608 1.003.07 1.531 1.03 1.531 1.03.892 1.529 2.341 1.087 2.91.831.092-.646.35-1.086.636-1.336-2.22-.253-4.555-1.11-4.555-4.943 0-1.091.39-1.984 1.029-2.683-.103-.253-.446-1.27.098-2.647 0 0 .84-.269 2.75 1.025A9.578 9.578 0 0112 6.836c.85.004 1.705.114 2.504.336 1.909-1.294 2.747-1.025 2.747-1.025.546 1.377.203 2.394.1 2.647.64.699 1.028 1.592 1.028 2.683 0 3.842-2.339 4.687-4.566 4.935.359.309.678.919.678 1.852 0 1.336-.012 2.415-.012 2.743 0 .267.18.578.688.48C19.138 20.167 22 16.418 22 12c0-5.523-4.477-10-10-10z" />
                </svg>
                {t.footer.github}
              </a>
              <span className="text-gray-300 dark:text-gray-600">|</span>
              <a
                href="https://buymeacoffee.com/furkansahinnn"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 text-yellow-600 dark:text-yellow-400 hover:text-yellow-700 dark:hover:text-yellow-300 transition-colors"
                title="Buy Me a Coffee"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M20.216 6.415l-.132-.666c-.119-.598-.388-1.163-1.001-1.379-.197-.069-.42-.098-.57-.241-.152-.143-.196-.366-.231-.572-.065-.378-.125-.756-.192-1.133-.057-.325-.102-.69-.25-.987-.195-.4-.597-.634-.996-.788a5.723 5.723 0 00-.626-.194c-1-.263-2.05-.36-3.077-.416a25.834 25.834 0 00-3.7.062c-.915.083-1.88.184-2.75.5-.318.116-.646.256-.888.501-.297.302-.393.77-.177 1.146.154.267.415.456.692.58.36.162.737.284 1.123.366 1.075.238 2.189.331 3.287.37 1.218.05 2.437.01 3.65-.118.299-.033.598-.073.896-.119.352-.054.578-.513.474-.834-.124-.383-.457-.531-.834-.473-.466.074-.96.108-1.382.146-1.177.08-2.358.082-3.536.006a22.228 22.228 0 01-1.157-.107c-.086-.01-.18-.025-.258-.036-.243-.036-.484-.08-.724-.13-.111-.027-.111-.185 0-.212h.005c.277-.06.557-.108.838-.147h.002c.131-.009.263-.032.394-.048a25.076 25.076 0 013.426-.12c.674.019 1.347.067 2.017.144l.228.031c.267.04.533.088.798.145.392.085.895.113 1.07.542.055.137.08.288.111.431l.319 1.484a.237.237 0 01-.199.284h-.003c-.037.006-.075.01-.112.015a36.704 36.704 0 01-4.743.295 37.059 37.059 0 01-4.699-.304c-.14-.017-.293-.042-.417-.06-.326-.048-.649-.108-.973-.161-.393-.065-.768-.032-1.123.161-.29.16-.527.404-.675.701-.154.316-.199.66-.267 1-.069.34-.176.707-.135 1.056.087.753.613 1.365 1.37 1.502a39.69 39.69 0 0011.343.376.483.483 0 01.535.53l-.071.697-1.018 9.907c-.041.41-.047.832-.125 1.237-.122.637-.553 1.028-1.182 1.171-.577.131-1.165.2-1.756.205-.656.004-1.31-.025-1.966-.022-.699.004-1.556-.06-2.095-.58-.475-.458-.54-1.174-.605-1.793l-.731-7.013-.322-3.094c-.037-.351-.286-.695-.678-.678-.336.015-.718.3-.678.679l.228 2.185.949 9.112c.147 1.344 1.174 2.068 2.446 2.272.742.12 1.503.144 2.257.156.966.016 1.942.053 2.892-.122 1.408-.258 2.465-1.198 2.616-2.657.34-3.332.683-6.663 1.024-9.995l.215-2.087a.484.484 0 01.39-.426c.402-.078.787-.212 1.074-.518.455-.488.546-1.124.385-1.766zm-1.478.772c-.145.137-.363.201-.578.233-2.416.359-4.866.54-7.308.46-1.748-.06-3.477-.254-5.207-.498-.17-.024-.353-.055-.47-.18-.22-.236-.111-.71-.054-.995.052-.26.152-.609.463-.646.484-.057 1.046.148 1.526.22.577.088 1.156.159 1.737.212 2.48.226 5.002.19 7.472-.14.45-.06.899-.13 1.345-.21.399-.072.84-.206 1.08.206.166.281.188.657.162.974a.544.544 0 01-.169.364z"/>
                </svg>
                <span className="text-xs">Coffee</span>
              </a>
              <span className="text-gray-300 dark:text-gray-600">|</span>
              <button
                onClick={() => setShowPrivacyModal(true)}
                className="flex items-center gap-1.5 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200 transition-colors"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
                {t.footer.privacyTerms}
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* Privacy Modal */}
      {showPrivacyModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:p-0">
            {/* Backdrop */}
            <div 
              className="fixed inset-0 bg-gray-500 dark:bg-gray-900 bg-opacity-75 dark:bg-opacity-75 transition-opacity"
              onClick={() => setShowPrivacyModal(false)}
            />

            {/* Modal */}
            <div className="relative bg-white dark:bg-gray-800 rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:max-w-2xl sm:w-full max-h-[80vh] flex flex-col">
              {/* Header */}
              <div className="bg-gradient-to-r from-blue-600 to-purple-600 px-6 py-4 flex items-center justify-between">
                <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                  {t.footer.privacyTitle}
                </h3>
                <button
                  onClick={() => setShowPrivacyModal(false)}
                  className="text-white/70 hover:text-white transition-colors"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Content */}
              <div className="px-6 py-4 overflow-y-auto flex-1">
                <p className="text-gray-600 dark:text-gray-400 mb-6">
                  {t.footer.privacyIntro}
                </p>

                {/* Privacy Policy Section */}
                <div className="mb-6">
                  <h4 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                    <span className="text-green-500">🔒</span> Privacy Policy
                  </h4>
                  
                  <div className="space-y-4">
                    <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg p-4">
                      <h5 className="font-medium text-green-800 dark:text-green-300 mb-1">{t.footer.zeroDataTitle}</h5>
                      <p className="text-sm text-green-700 dark:text-green-400">{t.footer.zeroDataDesc}</p>
                    </div>

                    <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
                      <h5 className="font-medium text-blue-800 dark:text-blue-300 mb-1">{t.footer.localStorageTitle}</h5>
                      <p className="text-sm text-blue-700 dark:text-blue-400">{t.footer.localStorageDesc}</p>
                    </div>

                    <div className="bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-lg p-4">
                      <h5 className="font-medium text-purple-800 dark:text-purple-300 mb-1">{t.footer.directCommTitle}</h5>
                      <p className="text-sm text-purple-700 dark:text-purple-400">{t.footer.directCommDesc}</p>
                    </div>
                  </div>
                </div>

                {/* Disclaimer Section */}
                <div>
                  <h4 className="text-lg font-semibold text-gray-900 dark:text-white mb-4 flex items-center gap-2">
                    <span className="text-yellow-500">⚠️</span> {t.footer.disclaimerTitle}
                  </h4>
                  
                  <div className="space-y-4">
                    <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
                      <h5 className="font-medium text-yellow-800 dark:text-yellow-300 mb-1">{t.footer.byokTitle}</h5>
                      <p className="text-sm text-yellow-700 dark:text-yellow-400">{t.footer.byokDesc}</p>
                    </div>

                    <div className="bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-lg p-4">
                      <h5 className="font-medium text-orange-800 dark:text-orange-300 mb-1">{t.footer.noLiabilityTitle}</h5>
                      <p className="text-sm text-orange-700 dark:text-orange-400">{t.footer.noLiabilityDesc}</p>
                    </div>

                    <div className="bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700 rounded-lg p-4">
                      <h5 className="font-medium text-gray-800 dark:text-gray-300 mb-1">{t.footer.licenseTitle}</h5>
                      <p className="text-sm text-gray-600 dark:text-gray-400">{t.footer.licenseDesc}</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="bg-gray-50 dark:bg-gray-900/50 px-6 py-3 flex justify-end border-t border-gray-200 dark:border-gray-700">
                <button
                  onClick={() => setShowPrivacyModal(false)}
                  className="px-4 py-2 bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-200 rounded-md hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
                >
                  {t.footer.closeModal}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

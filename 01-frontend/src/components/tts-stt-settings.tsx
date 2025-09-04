import { useState, useEffect } from "react"
import { invoke } from "@tauri-apps/api/core"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { toast } from "@/components/ui/use-toast"
import { Volume2, Mic, Settings2, CheckCircle, AlertCircle } from "lucide-react"

interface TTSSettings {
  provider: string
  voice?: string
  speed?: number
  pitch?: number
}

interface STTSettings {
  provider: string
  language?: string
  model?: string
  punctuation?: boolean
}

const TTS_PROVIDERS = [
  { 
    value: "openai", 
    label: "OpenAI TTS", 
    voices: ["alloy", "echo", "fable", "onyx", "nova", "shimmer"],
    description: "High-quality neural voices"
  },
  { 
    value: "cartesia", 
    label: "Cartesia", 
    voices: ["sonic", "british-male", "american-female"],
    description: "Real-time streaming TTS"
  },
  { 
    value: "elevenlabs", 
    label: "ElevenLabs", 
    voices: ["rachel", "domi", "bella", "antoni"],
    description: "Ultra-realistic AI voices"
  }
]

const STT_PROVIDERS = [
  { 
    value: "deepgram", 
    label: "Deepgram", 
    languages: ["en-US", "en-GB", "es", "fr", "de"],
    description: "Fast, accurate speech recognition"
  },
  { 
    value: "openai", 
    label: "OpenAI Whisper", 
    languages: ["en", "es", "fr", "de", "it", "pt", "ru", "ja", "ko", "zh"],
    description: "Multilingual speech recognition"
  }
]

export function TTSSTTSettings() {
  const [ttsSettings, setTTSSettings] = useState<TTSSettings>({
    provider: "openai",
    voice: "alloy",
    speed: 1.0,
    pitch: 1.0
  })
  
  const [sttSettings, setSTTSettings] = useState<STTSettings>({
    provider: "deepgram",
    language: "en-US",
    model: "nova-2",
    punctuation: true
  })

  const [isLoading, setIsLoading] = useState(false)
  const [apiKeyStatus, setApiKeyStatus] = useState<{[key: string]: boolean}>({})

  useEffect(() => {
    loadCurrentSettings()
    checkApiKeys()
  }, [])

  const loadCurrentSettings = async () => {
    try {
      // Load current TTS/STT settings from backend
      // This would connect to your profile system
      console.log("Loading TTS/STT settings...")
    } catch (error) {
      console.error("Failed to load settings:", error)
    }
  }

  const checkApiKeys = async () => {
    try {
      const keys = await invoke<any[]>("get_api_keys")
      const status: {[key: string]: boolean} = {}
      
      keys.forEach(key => {
        if (key.name === "OPENAI_API_KEY") {
          status.openai = !!key.key
        } else if (key.name === "CARTESIA_API_KEY") {
          status.cartesia = !!key.key
        } else if (key.name === "DEEPGRAM_API_KEY") {
          status.deepgram = !!key.key
        }
      })
      
      setApiKeyStatus(status)
    } catch (error) {
      console.error("Failed to check API keys:", error)
    }
  }

  const saveTTSSettings = async () => {
    setIsLoading(true)
    try {
      // Save TTS settings to backend
      await invoke("update_tts_settings", { settings: ttsSettings })
      toast({
        title: "TTS Settings Saved",
        description: `Now using ${TTS_PROVIDERS.find(p => p.value === ttsSettings.provider)?.label}`,
      })
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to save TTS settings",
        variant: "destructive"
      })
    } finally {
      setIsLoading(false)
    }
  }

  const saveSTTSettings = async () => {
    setIsLoading(true)
    try {
      // Save STT settings to backend
      await invoke("update_stt_settings", { settings: sttSettings })
      toast({
        title: "STT Settings Saved",
        description: `Now using ${STT_PROVIDERS.find(p => p.value === sttSettings.provider)?.label}`,
      })
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to save STT settings",
        variant: "destructive"
      })
    } finally {
      setIsLoading(false)
    }
  }

  const testTTS = async () => {
    try {
      await invoke("test_tts", { 
        provider: ttsSettings.provider,
        voice: ttsSettings.voice,
        text: "Hello! This is a test of the text-to-speech system."
      })
      toast({
        title: "TTS Test",
        description: "Playing test audio...",
      })
    } catch (error) {
      toast({
        title: "TTS Test Failed",
        description: "Could not play test audio",
        variant: "destructive"
      })
    }
  }

  const testSTT = async () => {
    try {
      await invoke("test_stt", { 
        provider: sttSettings.provider,
        language: sttSettings.language
      })
      toast({
        title: "STT Test",
        description: "Starting speech recognition test...",
      })
    } catch (error) {
      toast({
        title: "STT Test Failed",
        description: "Could not start speech recognition",
        variant: "destructive"
      })
    }
  }

  const getProviderStatus = (provider: string) => {
    const hasKey = apiKeyStatus[provider]
    return hasKey ? (
      <Badge variant="default" className="ml-2">
        <CheckCircle className="w-3 h-3 mr-1" />
        Ready
      </Badge>
    ) : (
      <Badge variant="destructive" className="ml-2">
        <AlertCircle className="w-3 h-3 mr-1" />
        API Key Missing
      </Badge>
    )
  }

  return (
    <div className="space-y-6">
      {/* Text-to-Speech Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Volume2 className="w-5 h-5" />
            Text-to-Speech Settings
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="tts-provider">TTS Provider</Label>
              <Select
                value={ttsSettings.provider}
                onValueChange={(value) => setTTSSettings(prev => ({ ...prev, provider: value }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select TTS provider" />
                </SelectTrigger>
                <SelectContent>
                  {TTS_PROVIDERS.map((provider) => (
                    <SelectItem key={provider.value} value={provider.value}>
                      <div className="flex items-center justify-between w-full">
                        {provider.label}
                        {getProviderStatus(provider.value)}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-sm text-muted-foreground">
                {TTS_PROVIDERS.find(p => p.value === ttsSettings.provider)?.description}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="tts-voice">Voice</Label>
              <Select
                value={ttsSettings.voice}
                onValueChange={(value) => setTTSSettings(prev => ({ ...prev, voice: value }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select voice" />
                </SelectTrigger>
                <SelectContent>
                  {TTS_PROVIDERS.find(p => p.value === ttsSettings.provider)?.voices?.map((voice) => (
                    <SelectItem key={voice} value={voice}>
                      {voice}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex gap-2">
            <Button onClick={saveTTSSettings} disabled={isLoading}>
              <Settings2 className="w-4 h-4 mr-2" />
              Save TTS Settings
            </Button>
            <Button onClick={testTTS} variant="outline">
              <Volume2 className="w-4 h-4 mr-2" />
              Test Voice
            </Button>
          </div>
        </CardContent>
      </Card>

      <Separator />

      {/* Speech-to-Text Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mic className="w-5 h-5" />
            Speech-to-Text Settings
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="stt-provider">STT Provider</Label>
              <Select
                value={sttSettings.provider}
                onValueChange={(value) => setSTTSettings(prev => ({ ...prev, provider: value }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select STT provider" />
                </SelectTrigger>
                <SelectContent>
                  {STT_PROVIDERS.map((provider) => (
                    <SelectItem key={provider.value} value={provider.value}>
                      <div className="flex items-center justify-between w-full">
                        {provider.label}
                        {getProviderStatus(provider.value)}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-sm text-muted-foreground">
                {STT_PROVIDERS.find(p => p.value === sttSettings.provider)?.description}
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="stt-language">Language</Label>
              <Select
                value={sttSettings.language}
                onValueChange={(value) => setSTTSettings(prev => ({ ...prev, language: value }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select language" />
                </SelectTrigger>
                <SelectContent>
                  {STT_PROVIDERS.find(p => p.value === sttSettings.provider)?.languages?.map((lang) => (
                    <SelectItem key={lang} value={lang}>
                      {lang}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex gap-2">
            <Button onClick={saveSTTSettings} disabled={isLoading}>
              <Settings2 className="w-4 h-4 mr-2" />
              Save STT Settings
            </Button>
            <Button onClick={testSTT} variant="outline">
              <Mic className="w-4 h-4 mr-2" />
              Test Recognition
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
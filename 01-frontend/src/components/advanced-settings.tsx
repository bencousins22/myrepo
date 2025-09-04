import { useState, useEffect } from "react"
import { invoke } from "@tauri-apps/api/core"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Slider } from "@/components/ui/slider"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Separator } from "@/components/ui/separator"
import { ScrollArea } from "@/components/ui/scroll-area"
import { 
  Settings, 
  Brain, 
  Zap, 
  Shield, 
  Palette, 
  HardDrive,
  Download,
  Upload,
  Plus,
  Trash2,
  Save,
  RotateCcw
} from "lucide-react"
import { toast } from "@/components/ui/use-toast"

interface ServerConfig {
  server_host: string
  server_port: number
  expose: boolean
  qr: boolean
  multimodal: boolean
  gpt5: boolean
  profile: string
  // Enhanced configuration
  model?: string
  provider?: string
  temperature?: number
  max_tokens?: number
  context_window?: number
  auto_run?: boolean
  safety_mode?: string
  budget_limit?: number
  custom_system_message?: string
  local_model?: string
  api_key?: string
  api_base?: string
}

interface ModelProvider {
  name: string
  api_base: string
  models: string[]
  requires_key: boolean
  supports_vision: boolean
  supports_tools: boolean
}

interface AppSettings {
  theme: string
  auto_start: boolean
  save_conversations: boolean
  terminal_font_size: number
  terminal_theme: string
  notification_enabled: boolean
  shortcuts_enabled: boolean
  last_used_profile: string
  model_providers: ModelProvider[]
  custom_profiles: CustomProfile[]
}

interface CustomProfile {
  id: string
  name: string
  config: ServerConfig
  created_at: string
}

interface AdvancedSettingsProps {
  config: ServerConfig
  onConfigChange: (config: ServerConfig) => void
  isServerRunning: boolean
}

const DEFAULT_PROVIDERS: ModelProvider[] = [
  {
    name: "OpenAI",
    api_base: "https://api.openai.com/v1",
    models: ["gpt-4", "gpt-4-turbo", "gpt-4o", "gpt-3.5-turbo"],
    requires_key: true,
    supports_vision: true,
    supports_tools: true
  },
  {
    name: "Anthropic",
    api_base: "https://api.anthropic.com",
    models: ["claude-3-opus", "claude-3-sonnet", "claude-3-haiku"],
    requires_key: true,
    supports_vision: true,
    supports_tools: true
  },
  {
    name: "Google",
    api_base: "https://generativelanguage.googleapis.com/v1beta",
    models: ["gemini-pro", "gemini-pro-vision", "gemini-1.5-pro"],
    requires_key: true,
    supports_vision: true,
    supports_tools: true
  },
  {
    name: "Local (LM Studio)",
    api_base: "http://localhost:1234/v1",
    models: ["local-model"],
    requires_key: false,
    supports_vision: false,
    supports_tools: true
  }
]

export function AdvancedSettings({ config, onConfigChange, isServerRunning }: AdvancedSettingsProps) {
  const [settings, setSettings] = useState<AppSettings>({
    theme: "dark",
    auto_start: false,
    save_conversations: true,
    terminal_font_size: 12,
    terminal_theme: "dark",
    notification_enabled: true,
    shortcuts_enabled: true,
    last_used_profile: "default",
    model_providers: DEFAULT_PROVIDERS,
    custom_profiles: []
  })
  const [selectedProvider, setSelectedProvider] = useState<string>("OpenAI")
  const [isEditingProfile, setIsEditingProfile] = useState(false)
  const [newProfileName, setNewProfileName] = useState("")

  useEffect(() => {
    loadSettings()
  }, [])

  const loadSettings = async () => {
    try {
      const loadedSettings = await invoke<AppSettings>("get_app_settings")
      setSettings(loadedSettings)
    } catch (error) {
      console.error("Failed to load settings:", error)
      setSettings(prev => ({ ...prev, model_providers: DEFAULT_PROVIDERS }))
    }
  }

  const saveSettings = async () => {
    try {
      await invoke("save_app_settings", { settings })
      toast({
        title: "Settings Saved",
        description: "Your settings have been saved successfully"
      })
    } catch (error) {
      toast({
        title: "Error",
        description: `Failed to save settings: ${error}`,
        variant: "destructive"
      })
    }
  }

  const updateConfig = (updates: Partial<ServerConfig>) => {
    const newConfig = { ...config, ...updates }
    onConfigChange(newConfig)
  }

  const updateSettings = (updates: Partial<AppSettings>) => {
    setSettings(prev => ({ ...prev, ...updates }))
  }

  const getCurrentProvider = () => {
    return settings.model_providers.find(p => p.name === selectedProvider) || settings.model_providers[0]
  }

  const saveAsProfile = () => {
    if (!newProfileName.trim()) return

    const newProfile: CustomProfile = {
      id: Date.now().toString(),
      name: newProfileName,
      config: { ...config },
      created_at: new Date().toISOString()
    }

    updateSettings({
      custom_profiles: [...settings.custom_profiles, newProfile]
    })

    setNewProfileName("")
    setIsEditingProfile(false)
    
    toast({
      title: "Profile Saved",
      description: `Configuration saved as "${newProfileName}"`
    })
  }

  const loadProfile = (profile: CustomProfile) => {
    onConfigChange(profile.config)
    toast({
      title: "Profile Loaded",
      description: `Loaded configuration "${profile.name}"`
    })
  }

  const deleteProfile = (profileId: string) => {
    updateSettings({
      custom_profiles: settings.custom_profiles.filter(p => p.id !== profileId)
    })
    toast({
      title: "Profile Deleted",
      description: "Configuration profile has been deleted"
    })
  }

  const exportSettings = () => {
    const exportData = {
      version: "1.0",
      timestamp: new Date().toISOString(),
      settings,
      current_config: config
    }
    
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `01-settings-${new Date().toISOString().split('T')[0]}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

    const importSettings = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = (e: ProgressEvent<FileReader>) => {
      try {
        const importedData = JSON.parse(e.target?.result as string)
        if (importedData.settings) {
          setSettings(importedData.settings)
          if (importedData.current_config) {
            onConfigChange(importedData.current_config)
          }
          toast({
            title: "Settings Imported",
            description: "Settings have been imported successfully"
          })
        }
      } catch (error) {
        toast({
          title: "Import Error",
          description: "Failed to import settings file",
          variant: "destructive"
        })
      }
    }
    reader.readAsText(file)
  }

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Settings className="w-5 h-5" />
          Advanced Configuration
        </CardTitle>
      </CardHeader>

      <CardContent className="p-0">
        <Tabs defaultValue="ai-models" className="w-full">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="ai-models" className="flex items-center gap-1">
              <Brain className="w-4 h-4" />
              AI Models
            </TabsTrigger>
            <TabsTrigger value="reasoning" className="flex items-center gap-1">
              <Zap className="w-4 h-4" />
              Reasoning
            </TabsTrigger>
            <TabsTrigger value="security" className="flex items-center gap-1">
              <Shield className="w-4 h-4" />
              Security
            </TabsTrigger>
            <TabsTrigger value="interface" className="flex items-center gap-1">
              <Palette className="w-4 h-4" />
              Interface
            </TabsTrigger>
            <TabsTrigger value="profiles" className="flex items-center gap-1">
              <HardDrive className="w-4 h-4" />
              Profiles
            </TabsTrigger>
          </TabsList>

          <div className="p-4">
            {/* AI Models Configuration */}
            <TabsContent value="ai-models" className="space-y-6">
              <div className="space-y-4">
                <div>
                  <Label>Model Provider</Label>
                  <Select 
                    value={selectedProvider} 
                    onValueChange={setSelectedProvider}
                    disabled={isServerRunning}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {settings.model_providers.map(provider => (
                        <SelectItem key={provider.name} value={provider.name}>
                          <div className="flex items-center gap-2">
                            <span>{provider.name}</span>
                            {provider.requires_key && <Badge variant="outline" className="text-xs">API Key</Badge>}
                            {provider.supports_vision && <Badge variant="secondary" className="text-xs">Vision</Badge>}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>Model</Label>
                  <Select 
                    value={config.model || ""} 
                    onValueChange={(value) => updateConfig({ model: value })}
                    disabled={isServerRunning}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select a model" />
                    </SelectTrigger>
                    <SelectContent>
                      {getCurrentProvider().models.map(model => (
                        <SelectItem key={model} value={model}>{model}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {getCurrentProvider().requires_key && (
                  <div>
                    <Label>API Key</Label>
                    <Input
                      type="password"
                      value={config.api_key || ""}
                      onChange={(e) => updateConfig({ api_key: e.target.value })}
                      placeholder="Enter your API key"
                      disabled={isServerRunning}
                    />
                  </div>
                )}

                <div>
                  <Label>API Base URL</Label>
                  <Input
                    value={config.api_base || getCurrentProvider().api_base}
                    onChange={(e) => updateConfig({ api_base: e.target.value })}
                    placeholder="https://api.example.com/v1"
                    disabled={isServerRunning}
                  />
                </div>
              </div>
            </TabsContent>

            {/* Reasoning Configuration */}
            <TabsContent value="reasoning" className="space-y-6">
              <div className="space-y-6">
                <div>
                  <Label>Temperature: {config.temperature || 0}</Label>
                  <p className="text-sm text-muted-foreground mb-2">
                    Controls randomness. Higher values make output more creative.
                  </p>
                  <Slider
                    value={[config.temperature || 0]}
                    onValueChange={([value]) => updateConfig({ temperature: value })}
                    min={0}
                    max={2}
                    step={0.1}
                    className="w-full"
                    disabled={isServerRunning}
                  />
                </div>

                <div>
                  <Label>Max Tokens: {config.max_tokens || 1000}</Label>
                  <p className="text-sm text-muted-foreground mb-2">
                    Maximum length of the response.
                  </p>
                  <Slider
                    value={[config.max_tokens || 1000]}
                    onValueChange={([value]) => updateConfig({ max_tokens: value })}
                    min={100}
                    max={8000}
                    step={100}
                    className="w-full"
                    disabled={isServerRunning}
                  />
                </div>

                <div>
                  <Label>Context Window: {config.context_window || 4000}</Label>
                  <p className="text-sm text-muted-foreground mb-2">
                    Amount of conversation history to remember.
                  </p>
                  <Slider
                    value={[config.context_window || 4000]}
                    onValueChange={([value]) => updateConfig({ context_window: value })}
                    min={1000}
                    max={32000}
                    step={1000}
                    className="w-full"
                    disabled={isServerRunning}
                  />
                </div>

                <div>
                  <Label>Custom System Message</Label>
                  <Textarea
                    value={config.custom_system_message || ""}
                    onChange={(e) => updateConfig({ custom_system_message: e.target.value })}
                    placeholder="Enter a custom system prompt..."
                    className="mt-2"
                    rows={4}
                    disabled={isServerRunning}
                  />
                </div>
              </div>
            </TabsContent>

            {/* Security Configuration */}
            <TabsContent value="security" className="space-y-6">
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <Label>Auto-run Code</Label>
                    <p className="text-sm text-muted-foreground">
                      Automatically execute generated code without confirmation
                    </p>
                  </div>
                  <Switch
                    checked={config.auto_run || false}
                    onCheckedChange={(checked) => updateConfig({ auto_run: checked })}
                    disabled={isServerRunning}
                  />
                </div>

                <div>
                  <Label>Safety Mode</Label>
                  <Select 
                    value={config.safety_mode || "ask"} 
                    onValueChange={(value) => updateConfig({ safety_mode: value })}
                    disabled={isServerRunning}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="off">Off - No safety checks</SelectItem>
                      <SelectItem value="ask">Ask - Prompt before execution</SelectItem>
                      <SelectItem value="auto">Auto - Automatic safety scanning</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>Budget Limit (USD)</Label>
                  <Input
                    type="number"
                    value={config.budget_limit || ""}
                    onChange={(e) => updateConfig({ budget_limit: parseFloat(e.target.value) })}
                    placeholder="10.00"
                    step="0.01"
                    disabled={isServerRunning}
                  />
                  <p className="text-sm text-muted-foreground mt-1">
                    Maximum amount to spend on API calls per session
                  </p>
                </div>

                <Separator />

                <div className="space-y-4">
                  <h4 className="font-medium">Network Security</h4>
                  
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Expose to Internet</Label>
                      <p className="text-sm text-muted-foreground">
                        Make server accessible over the internet via ngrok
                      </p>
                    </div>
                    <Switch
                      checked={config.expose}
                      onCheckedChange={(checked) => updateConfig({ expose: checked })}
                      disabled={isServerRunning}
                    />
                  </div>
                </div>
              </div>
            </TabsContent>

            {/* Interface Configuration */}
            <TabsContent value="interface" className="space-y-6">
              <div className="space-y-6">
                <div>
                  <Label>Theme</Label>
                  <Select 
                    value={settings.theme} 
                    onValueChange={(value) => updateSettings({ theme: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="light">Light</SelectItem>
                      <SelectItem value="dark">Dark</SelectItem>
                      <SelectItem value="system">System</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label>Terminal Font Size: {settings.terminal_font_size}px</Label>
                  <Slider
                    value={[settings.terminal_font_size]}
                    onValueChange={([value]) => updateSettings({ terminal_font_size: value })}
                    min={8}
                    max={24}
                    step={1}
                    className="w-full"
                  />
                </div>

                <div>
                  <Label>Terminal Theme</Label>
                  <Select 
                    value={settings.terminal_theme} 
                    onValueChange={(value) => updateSettings({ terminal_theme: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="dark">Dark</SelectItem>
                      <SelectItem value="light">Light</SelectItem>
                      <SelectItem value="monokai">Monokai</SelectItem>
                      <SelectItem value="solarized">Solarized</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <Separator />

                <div className="space-y-4">
                  <h4 className="font-medium">Behavior</h4>
                  
                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Auto-start Server</Label>
                      <p className="text-sm text-muted-foreground">
                        Automatically start server when app launches
                      </p>
                    </div>
                    <Switch
                      checked={settings.auto_start}
                      onCheckedChange={(checked) => updateSettings({ auto_start: checked })}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Save Conversations</Label>
                      <p className="text-sm text-muted-foreground">
                        Automatically save conversation history
                      </p>
                    </div>
                    <Switch
                      checked={settings.save_conversations}
                      onCheckedChange={(checked) => updateSettings({ save_conversations: checked })}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <Label>Enable Notifications</Label>
                      <p className="text-sm text-muted-foreground">
                        Show system notifications for important events
                      </p>
                    </div>
                    <Switch
                      checked={settings.notification_enabled}
                      onCheckedChange={(checked) => updateSettings({ notification_enabled: checked })}
                    />
                  </div>
                </div>
              </div>
            </TabsContent>

            {/* Profiles Configuration */}
            <TabsContent value="profiles" className="space-y-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-medium">Configuration Profiles</h4>
                  <div className="flex items-center gap-2">
                    <input
                      type="file"
                      accept=".json"
                      onChange={importSettings}
                      className="hidden"
                      id="import-settings"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => document.getElementById('import-settings')?.click()}
                    >
                      <Upload className="w-4 h-4 mr-2" />
                      Import
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={exportSettings}
                    >
                      <Download className="w-4 h-4 mr-2" />
                      Export
                    </Button>
                  </div>
                </div>

                <Card>
                  <CardContent className="p-4">
                    {isEditingProfile ? (
                      <div className="flex items-center gap-2">
                        <Input
                          placeholder="Profile name..."
                          value={newProfileName}
                          onChange={(e) => setNewProfileName(e.target.value)}
                          className="flex-1"
                        />
                        <Button size="sm" onClick={saveAsProfile} disabled={!newProfileName.trim()}>
                          <Save className="w-4 h-4" />
                        </Button>
                        <Button 
                          size="sm" 
                          variant="outline" 
                          onClick={() => setIsEditingProfile(false)}
                        >
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <Button
                        variant="outline"
                        onClick={() => setIsEditingProfile(true)}
                        className="w-full"
                      >
                        <Plus className="w-4 h-4 mr-2" />
                        Save Current Configuration
                      </Button>
                    )}
                  </CardContent>
                </Card>

                <ScrollArea className="h-64">
                  <div className="space-y-2">
                    {settings.custom_profiles.map(profile => (
                      <Card key={profile.id} className="p-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <h5 className="font-medium">{profile.name}</h5>
                            <p className="text-sm text-muted-foreground">
                              Created: {new Date(profile.created_at).toLocaleDateString()}
                            </p>
                          </div>
                          <div className="flex items-center gap-1">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => loadProfile(profile)}
                              disabled={isServerRunning}
                            >
                              Load
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => deleteProfile(profile.id)}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                </ScrollArea>
              </div>
            </TabsContent>
          </div>

          <Separator />
          
          <div className="p-4 flex justify-between">
            <Button
              variant="outline"
              onClick={() => window.location.reload()}
            >
              <RotateCcw className="w-4 h-4 mr-2" />
              Reset to Defaults
            </Button>
            
            <Button onClick={saveSettings}>
              <Save className="w-4 h-4 mr-2" />
              Save All Settings
            </Button>
          </div>
        </Tabs>
      </CardContent>
    </Card>
  )
}
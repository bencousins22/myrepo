import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { lazy, Suspense } from "react"
import {
  Settings,
  Key,
  User,
  Brain,
  Globe,
  Video,
  QrCode,
  Smartphone,
  Shield,
  Monitor,
  Terminal,
  Activity,
  Database,
  Network,
  Code,
  CreditCard,
  Bell,
  Palette,
  Volume2
} from "lucide-react"

// Lazy load all existing components
const ApiKeyManager = lazy(() => import("./api-key-manager").then(module => ({ default: module.ApiKeyManager })))
const SkillsManager = lazy(() => import("./skills-manager").then(module => ({ default: module.SkillsManager })))
const ProfileManager = lazy(() => import("./profile-manager").then(module => ({ default: module.ProfileManager })))
const AdvancedSettings = lazy(() => import("./advanced-settings").then(module => ({ default: module.AdvancedSettings })))
const TTSSTTSettings = lazy(() => import("./tts-stt-settings").then(module => ({ default: module.TTSSTTSettings })))
const WebResearch = lazy(() => import("./web-research").then(module => ({ default: module.WebResearch })))
const ErrorRecoverySystem = lazy(() => import("./error-recovery-system").then(module => ({ default: module.ErrorRecoverySystem })))
const LiveKitVideoChat = lazy(() => import("./livekit/livekit-video-chat").then(module => ({ default: module.LiveKitVideoChat })))
const EnhancedGoogleAuth = lazy(() => import("./enhanced-google-auth").then(module => ({ default: module.EnhancedGoogleAuth })))

const LoadingSpinner = () => (
  <div className="flex items-center justify-center py-8">
    <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mr-2" />
    <span className="text-slate-600">Loading...</span>
  </div>
)

interface EnterpriseSettingsPanelProps {
  isOpen: boolean
  onOpenChange: (open: boolean) => void
  serverStatus?: any
  onServerAction?: (action: string) => void
}

export function EnterpriseSettingsPanel({ 
  isOpen, 
  onOpenChange, 
  serverStatus,
  onServerAction 
}: EnterpriseSettingsPanelProps) {
  const [activeTab, setActiveTab] = useState("general")

  const settingsSections = [
    { id: "general", label: "General", icon: Settings },
    { id: "profile", label: "Profile", icon: User },
    { id: "api-keys", label: "API Keys", icon: Key },
    { id: "skills", label: "Skills", icon: Brain },
    { id: "server", label: "Server", icon: Monitor },
    { id: "terminal", label: "Terminal", icon: Terminal },
    { id: "video", label: "Video Chat", icon: Video },
    { id: "mobile", label: "Mobile", icon: Smartphone },
    { id: "research", label: "Research", icon: Globe },
    { id: "security", label: "Security", icon: Shield },
    { id: "recovery", label: "Recovery", icon: Activity },
    { id: "audio", label: "Audio", icon: Volume2 }
  ]

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl h-[80vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings className="w-5 h-5" />
            Enterprise Settings
          </DialogTitle>
        </DialogHeader>
        
        <div className="flex h-full gap-6">
          {/* Settings Navigation */}
          <div className="w-48 flex-shrink-0">
            <ScrollArea className="h-full">
              <div className="space-y-2 p-2">
                {settingsSections.map((section) => (
                  <Button
                    key={section.id}
                    variant={activeTab === section.id ? "default" : "ghost"}
                    className="w-full justify-start"
                    onClick={() => setActiveTab(section.id)}
                  >
                    <section.icon className="w-4 h-4 mr-2" />
                    {section.label}
                  </Button>
                ))}
              </div>
            </ScrollArea>
          </div>

          <Separator orientation="vertical" />

          {/* Settings Content */}
          <div className="flex-1">
            <ScrollArea className="h-full">
              <div className="p-4">
                {/* General Settings */}
                {activeTab === "general" && (
                  <div className="space-y-6">
                    <div>
                      <h3 className="text-lg font-medium mb-4">General Settings</h3>
                      <div className="grid grid-cols-2 gap-4">
                        <Card>
                          <CardHeader className="pb-3">
                            <CardTitle className="text-sm">Theme</CardTitle>
                          </CardHeader>
                          <CardContent>
                            <div className="flex gap-2">
                              <Button variant="outline" size="sm">Light</Button>
                              <Button variant="default" size="sm">Dark</Button>
                              <Button variant="outline" size="sm">Auto</Button>
                            </div>
                          </CardContent>
                        </Card>
                        
                        <Card>
                          <CardHeader className="pb-3">
                            <CardTitle className="text-sm">Notifications</CardTitle>
                          </CardHeader>
                          <CardContent>
                            <div className="flex items-center gap-2">
                              <Bell className="w-4 h-4" />
                              <Badge variant="secondary">Enabled</Badge>
                            </div>
                          </CardContent>
                        </Card>
                      </div>
                    </div>
                  </div>
                )}

                {/* Profile Management */}
                {activeTab === "profile" && (
                  <div>
                    <h3 className="text-lg font-medium mb-4">Profile Management</h3>
                    <Suspense fallback={<LoadingSpinner />}>
                      <ProfileManager />
                    </Suspense>
                  </div>
                )}

                {/* API Keys */}
                {activeTab === "api-keys" && (
                  <div>
                    <h3 className="text-lg font-medium mb-4">API Key Management</h3>
                    <Suspense fallback={<LoadingSpinner />}>
                      <ApiKeyManager />
                    </Suspense>
                  </div>
                )}

                {/* Skills Manager */}
                {activeTab === "skills" && (
                  <div>
                    <h3 className="text-lg font-medium mb-4">Skills Management</h3>
                    <Suspense fallback={<LoadingSpinner />}>
                      <SkillsManager />
                    </Suspense>
                  </div>
                )}

                {/* Server Settings */}
                {activeTab === "server" && (
                  <div>
                    <h3 className="text-lg font-medium mb-4">Server Configuration</h3>
                    <Suspense fallback={<LoadingSpinner />}>
                      <AdvancedSettings
                        config={serverStatus}
                        onConfigChange={onServerAction}
                        isServerRunning={serverStatus?.running || false}
                      />
                    </Suspense>
                  </div>
                )}

                {/* Terminal Settings */}
                {activeTab === "terminal" && (
                  <div>
                    <h3 className="text-lg font-medium mb-4">Terminal Configuration</h3>
                    <div className="grid grid-cols-1 gap-4">
                      <Card>
                        <CardHeader>
                          <CardTitle className="text-sm flex items-center gap-2">
                            <Terminal className="w-4 h-4" />
                            Terminal Settings
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="space-y-4">
                            <div className="flex items-center justify-between">
                              <span className="text-sm">Font Size</span>
                              <Badge variant="outline">14px</Badge>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-sm">Color Scheme</span>
                              <Badge variant="outline">Dark</Badge>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-sm">Auto-completion</span>
                              <Badge variant="default">Enabled</Badge>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </div>
                  </div>
                )}

                {/* Video Chat */}
                {activeTab === "video" && (
                  <div>
                    <h3 className="text-lg font-medium mb-4">Video Chat Settings</h3>
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-sm flex items-center gap-2">
                          <Video className="w-4 h-4" />
                          LiveKit Configuration
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <Suspense fallback={<LoadingSpinner />}>
                          <div className="space-y-4">
                            <div className="flex items-center justify-between">
                              <span className="text-sm">Video Quality</span>
                              <Badge variant="outline">HD</Badge>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-sm">Audio Quality</span>
                              <Badge variant="outline">High</Badge>
                            </div>
                            <div className="flex items-center justify-between">
                              <span className="text-sm">Connection Status</span>
                              <Badge variant="default" className="bg-green-500">Connected</Badge>
                            </div>
                          </div>
                        </Suspense>
                      </CardContent>
                    </Card>
                  </div>
                )}

                {/* Mobile Settings */}
                {activeTab === "mobile" && (
                  <div>
                    <h3 className="text-lg font-medium mb-4">Mobile Integration</h3>
                    <div className="grid grid-cols-1 gap-4">
                      <Card>
                        <CardHeader>
                          <CardTitle className="text-sm flex items-center gap-2">
                            <QrCode className="w-4 h-4" />
                            QR Code Setup
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="flex items-center justify-center p-8 border-2 border-dashed rounded-lg">
                            <div className="text-center">
                              <QrCode className="w-16 h-16 mx-auto mb-4 text-slate-400" />
                              <p className="text-sm text-slate-600">QR Code will appear here when server is running</p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </div>
                  </div>
                )}

                {/* Web Research */}
                {activeTab === "research" && (
                  <div>
                    <h3 className="text-lg font-medium mb-4">Web Research Tools</h3>
                    <Suspense fallback={<LoadingSpinner />}>
                      <WebResearch />
                    </Suspense>
                  </div>
                )}

                {/* Security */}
                {activeTab === "security" && (
                  <div>
                    <h3 className="text-lg font-medium mb-4">Security Settings</h3>
                    <div className="grid grid-cols-1 gap-4">
                      <Card>
                        <CardHeader>
                          <CardTitle className="text-sm flex items-center gap-2">
                            <Shield className="w-4 h-4" />
                            Authentication
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <Suspense fallback={<LoadingSpinner />}>
                            <EnhancedGoogleAuth onAuthSuccess={() => {}} onSignOut={() => {}} />
                          </Suspense>
                        </CardContent>
                      </Card>
                    </div>
                  </div>
                )}

                {/* Error Recovery */}
                {activeTab === "recovery" && (
                  <div>
                    <h3 className="text-lg font-medium mb-4">Error Recovery System</h3>
                    <Suspense fallback={<LoadingSpinner />}>
                      <ErrorRecoverySystem
                        isEnabled={true}
                        onToggle={() => {}}
                        terminalOutput={[]}
                        onSendCommand={() => {}}
                        onRestartServer={() => {}}
                      />
                    </Suspense>
                  </div>
                )}

                {/* Audio Settings */}
                {activeTab === "audio" && (
                  <div>
                    <h3 className="text-lg font-medium mb-4">Audio Settings</h3>
                    <Suspense fallback={<LoadingSpinner />}>
                      <TTSSTTSettings />
                    </Suspense>
                  </div>
                )}
              </div>
            </ScrollArea>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
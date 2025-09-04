import { useState, useEffect } from "react"
import { invoke } from "@tauri-apps/api/core"
import { ThemeProvider } from "@/components/theme-provider"
import { EnterpriseManusDashboard } from "@/components/enterprise-manus-dashboard"
import { EnhancedGoogleAuth } from "@/components/enhanced-google-auth"
import { AriaKitUIShowcase, EnhancedTooltip } from "@/components/enhanced-ariakit-ui"
import { Toaster } from "@/components/ui/toaster"
import "./styles/globals.css"
import "./styles/manus-theme.css"

interface UserAccount {
  id: string
  email: string
  name: string
  avatar_url?: string
  created_at: string
  subscription_tier: "free" | "pro" | "enterprise"
}

function App() {
  const [user, setUser] = useState<UserAccount | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    checkAuthStatus()

    // Fallback timeout to ensure loading state is cleared
    const fallbackTimeout = setTimeout(() => {
      if (isLoading) {
        console.log("Auth check timeout - clearing loading state")
        setIsLoading(false)
        setUser(null)
      }
    }, 3000) // 3 second timeout

    return () => clearTimeout(fallbackTimeout)
  }, [])

  const checkAuthStatus = async () => {
    try {
      // Add a delay to ensure Tauri is fully initialized
      await new Promise(resolve => setTimeout(resolve, 300))
      const userAccount = await invoke<UserAccount>("get_user_account")
      setUser(userAccount)
    } catch (error) {
      console.log("Auth check failed:", error)
      // User not authenticated - this is expected for new users
      setUser(null)
    } finally {
      // Always clear loading state
      setIsLoading(false)
    }
  }

  const handleAuthSuccess = (userAccount: UserAccount) => {
    setUser(userAccount)
  }

  const handleSignOut = () => {
    setUser(null)
  }

  if (isLoading) {
    return (
      <ThemeProvider defaultTheme="light" storageKey="manus-ai-theme">
        <div className="h-screen w-screen overflow-hidden bg-gradient-to-br from-slate-50 to-blue-50 flex items-center justify-center">
          <div className="text-center">
            <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-slate-600">Loading Manus AI...</p>
          </div>
          <Toaster />
        </div>
      </ThemeProvider>
    )
  }

  return (
    <ThemeProvider defaultTheme="light" storageKey="manus-ai-theme">
      <div className="h-screen w-screen overflow-hidden">
        {user ? (
          <div>
            <EnterpriseManusDashboard />
            {/* Development showcase - can be removed in production */}
            {process.env.NODE_ENV === 'development' && (
              <div className="fixed bottom-4 right-4 z-50">
                <EnhancedTooltip content="View Ariakit UI Components">
                  <button 
                    onClick={() => window.open('/ariakit-showcase', '_blank')}
                    className="bg-blue-500 text-white px-4 py-2 rounded-full shadow-lg hover:bg-blue-600"
                  >
                    UI Demo
                  </button>
                </EnhancedTooltip>
              </div>
            )}
          </div>
        ) : (
          <div className="h-screen flex items-center justify-center p-6 bg-gradient-to-br from-slate-50 to-blue-50">
            <div className="w-full max-w-md">
              <div className="text-center mb-8">
                <h1 className="text-3xl font-bold text-slate-900 mb-2">Manus AI</h1>
                <p className="text-slate-600">Your AI-powered assistant</p>
              </div>
              <EnhancedGoogleAuth onAuthSuccess={handleAuthSuccess} onSignOut={handleSignOut} />
            </div>
          </div>
        )}
        <Toaster />
      </div>
    </ThemeProvider>
  )
}

export default App

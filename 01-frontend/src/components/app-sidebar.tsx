import React from "react"
import { Activity, Terminal as TerminalIcon, Settings, Bot, Code, Smartphone, Key, Shield, Database, Globe, Lock, Monitor, Video } from "lucide-react"
import { cn } from "@/lib/utils"

type NavKey =
  | "overview"
  | "terminal"
  | "dev-terminal"
  | "video-chat"
  | "settings"
  | "profiles"
  | "skills"
  | "mobile"

interface AppSidebarProps {
  current: NavKey
  onSelect: (key: NavKey) => void
}

const items: { key: NavKey; label: string; icon: React.ComponentType<{ className: string }> }[] = [
  { key: "overview", label: "Overview", icon: Activity },
  { key: "terminal", label: "Terminal", icon: TerminalIcon },
  { key: "dev-terminal", label: "Dev Terminal", icon: Monitor },
  { key: "video-chat", label: "Video Chat", icon: Video },
  { key: "settings", label: "Settings", icon: Settings },
  { key: "profiles", label: "Profiles", icon: Bot },
  { key: "skills", label: "Skills", icon: Code },
  { key: "mobile", label: "Mobile", icon: Smartphone },
]

export function AppSidebar({ current, onSelect }: AppSidebarProps) {
  return (
    <aside className="hidden md:block w-56 pr-4 border-r">
      <nav className="py-4 space-y-1">
        {items.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => onSelect(key)}
            className={cn(
              "w-full flex items-center gap-2 px-3 py-2 rounded-md text-sm transition-colors",
              current === key
                ? "bg-primary text-primary-foreground"
                : "hover:bg-muted text-foreground"
            )}
          >
            <Icon className="w-4 h-4" />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <div className="mt-4">
        <div className="px-3 text-xs uppercase text-muted-foreground">Tools</div>
        <div className="mt-1 space-y-1 px-1">
          {[
            { key: "api-keys", label: "API Keys", icon: Key },
            { key: "recovery", label: "Recovery", icon: Shield },
            { key: "monitoring", label: "Monitoring", icon: Database },
            { key: "research", label: "Research", icon: Globe },
            { key: "auth", label: "Auth", icon: Lock }
          ].map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => window.dispatchEvent(new CustomEvent("app:navigate", { detail: { tab: key } }))}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-md text-sm text-foreground hover:bg-muted transition-colors"
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </button>
            ))}
        </div>
      </div>
    </aside>
  )
}


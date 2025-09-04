"use client"

import { useCallback, useEffect } from "react"
import { useHotkeys } from "react-hotkeys-hook"
import { Brain, Settings, Terminal as TerminalIcon, Info, LogOut, ZoomIn, ZoomOut, Maximize2, Minimize2, FileDown, FolderOpen } from "lucide-react"
import { WindowTitlebar } from "tauri-controls"
import { invoke, isTauri } from "@tauri-apps/api/core"

import {
  Menubar,
  MenubarContent,
  MenubarItem,
  MenubarMenu,
  MenubarSeparator,
  MenubarShortcut,
  MenubarTrigger,
} from "@/components/ui/menubar"

import { AboutDialog } from "./about-dialog"
import { MenuModeToggle } from "./menu-mode-toggle"
import { Dialog, DialogTrigger } from "./ui/dialog"
import { toast } from "@/components/ui/use-toast"

export function Menu() {
  const closeWindow = useCallback(async () => {
    const { getCurrent } = await import("@tauri-apps/plugin-window")
    const win = getCurrent()
    win.close()
  }, [])

  const minimizeWindow = useCallback(async () => {
    const { getCurrent } = await import("@tauri-apps/plugin-window")
    const win = getCurrent()
    win.minimize()
  }, [])

  const toggleFullscreen = useCallback(async () => {
    const { getCurrent } = await import("@tauri-apps/plugin-window")
    const win = getCurrent()
    const key = "app-fullscreen"
    const current = localStorage.getItem(key) === "true"
    await win.setFullscreen(!current)
    localStorage.setItem(key, (!current).toString())
  }, [])

  const setZoom = useCallback((next: number) => {
    const clamped = Math.max(0.5, Math.min(2, next))
    document.body.style.zoom = String(clamped)
    localStorage.setItem("app-zoom", String(clamped))
    toast({ title: "Zoom", description: `${Math.round(clamped * 100)}%` })
  }, [])

  const zoomIn = useCallback(() => {
    const cur = parseFloat(localStorage.getItem("app-zoom") || "1") || 1
    setZoom(cur + 0.1)
  }, [setZoom])

  const zoomOut = useCallback(() => {
    const cur = parseFloat(localStorage.getItem("app-zoom") || "1") || 1
    setZoom(cur - 0.1)
  }, [setZoom])

  const zoomReset = useCallback(() => {
    setZoom(1)
  }, [setZoom])

  const navigateToTab = useCallback((tab: string) => {
    window.dispatchEvent(new CustomEvent("app:navigate", { detail: { tab } }))
  }, [])

  const clearTerminal = useCallback(() => {
    window.dispatchEvent(new Event("app:clear-terminal"))
  }, [])

  const newTerminalSession = useCallback(async () => {
    try {
      await invoke("create_terminal_session", { cwd: null, env_vars: null })
      navigateToTab("terminal")
      toast({ title: "New terminal session", description: "Session created" })
    } catch (e) {
      toast({ title: "Failed to create session", description: String(e), variant: "destructive" })
    }
  }, [navigateToTab])

  const openConfiguration = useCallback(() => {
    navigateToTab("settings")
  }, [navigateToTab])

  const exportLogs = useCallback(async () => {
    try {
      await invoke("export_logs")
      toast({ title: "Logs exported", description: "Saved to Downloads" })
    } catch (e) {
      toast({ title: "Export failed", description: String(e), variant: "destructive" })
    }
  }, [])

  // Apply saved zoom on mount
  useEffect(() => {
    const saved = parseFloat(localStorage.getItem("app-zoom") || "1")
    if (!Number.isNaN(saved) && saved !== 1) {
      document.body.style.zoom = String(saved)
    }
  }, [])

  // Keyboard shortcuts
  useHotkeys('meta+,', () => navigateToTab('settings'))
  useHotkeys('meta+n', () => newTerminalSession())
  useHotkeys('shift+meta+e', () => exportLogs())
  useHotkeys('meta+=', () => zoomIn())
  useHotkeys('meta+-', () => zoomOut())
  useHotkeys('meta+0', () => zoomReset())
  useHotkeys('ctrl+meta+f', () => toggleFullscreen())
  useHotkeys('meta+k', () => clearTerminal())

  return (
    <>
      {isTauri() && (
        <WindowTitlebar>
          <Menubar className="rounded-none border-b border-none pl-2 lg:pl-3">
            <MenubarMenu>
              <div className="inline-flex h-fit w-fit items-center text-cyan-500">
                <Brain className="h-5 w-5" />
              </div>
            </MenubarMenu>

            <MenubarMenu>
              <MenubarTrigger className="font-bold">Aria AI Terminal</MenubarTrigger>
              <Dialog modal={false}>
                <MenubarContent>
                  <DialogTrigger asChild>
                    <MenubarItem>
                      <Info className="w-4 h-4 mr-2" />
                      About Aria AI Terminal
                    </MenubarItem>
                  </DialogTrigger>

                  <MenubarSeparator />
                  <MenubarItem onClick={() => navigateToTab("settings") }>
                    <Settings className="w-4 h-4 mr-2" />
                    Preferences... <MenubarShortcut>⌘,</MenubarShortcut>
                  </MenubarItem>
                  <MenubarSeparator />
                  <MenubarItem onClick={minimizeWindow}>
                    Minimize <MenubarShortcut>⌘M</MenubarShortcut>
                  </MenubarItem>
                  <MenubarSeparator />
                  <MenubarItem onClick={closeWindow}>
                    <LogOut className="w-4 h-4 mr-2" />
                    Quit Aria AI Terminal <MenubarShortcut>⌘Q</MenubarShortcut>
                  </MenubarItem>
                </MenubarContent>
                <AboutDialog />
              </Dialog>
            </MenubarMenu>

            <MenubarMenu>
              <MenubarTrigger>File</MenubarTrigger>
              <MenubarContent>
                <MenubarItem onClick={newTerminalSession}>
                  <TerminalIcon className="w-4 h-4 mr-2" />
                  New Terminal Session <MenubarShortcut>⌘N</MenubarShortcut>
                </MenubarItem>
                <MenubarItem onClick={openConfiguration}>
                  <FolderOpen className="w-4 h-4 mr-2" />
                  Open Configuration... <MenubarShortcut>⌘O</MenubarShortcut>
                </MenubarItem>
                <MenubarSeparator />
                <MenubarItem onClick={exportLogs}>
                  <FileDown className="w-4 h-4 mr-2" />
                  Export Logs… <MenubarShortcut>⇧⌘E</MenubarShortcut>
                </MenubarItem>
                <MenubarItem onClick={closeWindow}>
                  Close Window <MenubarShortcut>⌘W</MenubarShortcut>
                </MenubarItem>
              </MenubarContent>
            </MenubarMenu>

            <MenubarMenu>
              <MenubarTrigger>Edit</MenubarTrigger>
              <MenubarContent>
                <MenubarItem>
                  Select All <MenubarShortcut>⌘A</MenubarShortcut>
                </MenubarItem>
                <MenubarSeparator />
                <MenubarItem onClick={clearTerminal}>
                  Clear Terminal <MenubarShortcut>⌘K</MenubarShortcut>
                </MenubarItem>
              </MenubarContent>
            </MenubarMenu>

            <MenubarMenu>
              <MenubarTrigger>View</MenubarTrigger>
              <MenubarContent>
                <MenubarItem onClick={toggleFullscreen}>
                  Toggle Full Screen <MenubarShortcut>⌃⌘F</MenubarShortcut>
                </MenubarItem>
                <MenubarSeparator />
                <MenubarItem onClick={zoomIn}>
                  <ZoomIn className="w-4 h-4 mr-2" />
                  Zoom In <MenubarShortcut>⌘+</MenubarShortcut>
                </MenubarItem>
                <MenubarItem onClick={zoomOut}>
                  <ZoomOut className="w-4 h-4 mr-2" />
                  Zoom Out <MenubarShortcut>⌘-</MenubarShortcut>
                </MenubarItem>
                <MenubarItem onClick={zoomReset}>
                  Actual Size <MenubarShortcut>⌘0</MenubarShortcut>
                </MenubarItem>
              </MenubarContent>
            </MenubarMenu>

            <MenubarMenu>
              <MenubarTrigger>Tools</MenubarTrigger>
              <MenubarContent>
                <MenubarItem onClick={() => navigateToTab("terminal") }>
                  <TerminalIcon className="w-4 h-4 mr-2" />
                  Terminal Settings
                </MenubarItem>
                <MenubarItem onClick={() => navigateToTab("settings") }>
                  <Brain className="w-4 h-4 mr-2" />
                  AI Model Configuration
                </MenubarItem>
                <MenubarSeparator />
                <MenubarItem onClick={() => navigateToTab("settings") }>
                  <Settings className="w-4 h-4 mr-2" />
                  Advanced Settings
                </MenubarItem>
              </MenubarContent>
            </MenubarMenu>

            <MenuModeToggle />
          </Menubar>
        </WindowTitlebar>
      )}
    </>
  )
}

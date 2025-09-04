"use client"

import * as React from "react"
import { ThemeProvider as NextThemesProvider } from "next-themes"
import { ThemeProviderProps } from "next-themes/dist/types"

export function ThemeProvider({ children, ...props }: ThemeProviderProps) {
  return (
    <NextThemesProvider
      {...props}
      enableSystem={true}
      disableTransitionOnChange={false}
      storageKey="alice-ai-theme"
      themes={['light', 'dark']}
      defaultTheme="dark"
      attribute="class"
    >
      {children}
    </NextThemesProvider>
  )
}

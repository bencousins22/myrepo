# 🧪 Comprehensive Testing Strategy & Implementation Guide

## 📋 **Overview**

This document outlines the complete testing strategy for the AI Terminal Application, covering unit tests, integration tests, end-to-end tests, accessibility testing, and performance testing.

---

## 🎯 **Testing Objectives**

### **Primary Goals**
- **Quality Assurance**: Ensure all features work as expected
- **Reliability**: Maintain 99.9% uptime and stability
- **Performance**: Meet sub-3-second load time requirements
- **Accessibility**: Achieve WCAG 2.1 AAA compliance
- **Security**: Prevent vulnerabilities and data breaches
- **User Experience**: Deliver intuitive and responsive interfaces

### **Success Metrics**
- **Unit Test Coverage**: ≥90%
- **Integration Test Coverage**: ≥80%
- **E2E Test Coverage**: ≥70%
- **Accessibility Score**: 100/100
- **Performance Budget**: <3s load time, <100ms response time
- **Security Score**: A+ rating on security headers

---

## 🔧 **Testing Infrastructure Setup**

### **1. Development Dependencies Installation**

```bash
# Core testing framework
npm install --save-dev \
  @testing-library/react@^14.0.0 \
  @testing-library/jest-dom@^6.1.0 \
  @testing-library/user-event@^14.5.0 \
  jest@^29.7.0 \
  jest-environment-jsdom@^29.7.0 \
  ts-jest@^29.1.0

# Mocking and fixtures
npm install --save-dev \
  msw@^2.0.0 \
  @faker-js/faker@^8.3.0 \
  jest-canvas-mock@^2.5.0

# E2E testing
npm install --save-dev \
  @playwright/test@^1.40.0 \
  playwright@^1.40.0

# Accessibility testing
npm install --save-dev \
  @axe-core/react@^4.8.0 \
  jest-axe@^8.0.0 \
  pa11y@^8.0.0

# Performance testing
npm install --save-dev \
  lighthouse@^11.4.0 \
  puppeteer@^21.5.0 \
  @web/test-runner@^0.18.0

# Visual testing
npm install --save-dev \
  @storybook/react-vite@^7.6.0 \
  @storybook/addon-essentials@^7.6.0 \
  @storybook/addon-a11y@^7.6.0 \
  chromatic@^10.0.0

# Code quality
npm install --save-dev \
  eslint-plugin-testing-library@^6.2.0 \
  eslint-plugin-jest-dom@^5.1.0 \
  @typescript-eslint/eslint-plugin@^6.13.0
```

### **2. Jest Configuration**

```javascript
// jest.config.js
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'jsdom',
  setupFilesAfterEnv: ['<rootDir>/src/test-utils/setup-tests.ts'],
  moduleNameMapping: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '\\.(css|less|scss|sass)$': 'identity-obj-proxy',
    '\\.(jpg|jpeg|png|gif|eot|otf|webp|svg|ttf|woff|woff2|mp4|webm|wav|mp3|m4a|aac|oga)$': 
      '<rootDir>/src/test-utils/file-mock.js'
  },
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/*.d.ts',
    '!src/**/*.stories.{ts,tsx}',
    '!src/test-utils/**',
    '!src/main.tsx',
    '!src/vite-env.d.ts'
  ],
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 85,
      lines: 90,
      statements: 90
    }
  },
  testMatch: [
    '<rootDir>/src/**/__tests__/**/*.{ts,tsx}',
    '<rootDir>/src/**/*.{spec,test}.{ts,tsx}'
  ],
  transform: {
    '^.+\\.(ts|tsx)$': 'ts-jest'
  },
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json', 'node']
}
```

### **3. Test Utilities Setup**

```typescript
// src/test-utils/setup-tests.ts
import '@testing-library/jest-dom'
import 'jest-canvas-mock'
import { configure } from '@testing-library/react'
import { server } from './mocks/server'
import { toHaveNoViolations } from 'jest-axe'

// Extend Jest matchers
expect.extend(toHaveNoViolations)

// Configure testing library
configure({
  testIdAttribute: 'data-testid',
  asyncUtilTimeout: 5000
})

// Mock API server setup
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }))
afterEach(() => server.resetHandlers())
afterAll(() => server.close())

// Mock window APIs
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: jest.fn().mockImplementation(query => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  }))
})

// Mock Tauri APIs
window.__TAURI__ = {
  invoke: jest.fn().mockResolvedValue({}),
  event: {
    listen: jest.fn().mockResolvedValue(() => {}),
    emit: jest.fn().mockResolvedValue(undefined)
  }
}

// Mock ResizeObserver
class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}
window.ResizeObserver = ResizeObserverMock
```

```typescript
// src/test-utils/render-utils.tsx
import React, { ReactElement } from 'react'
import { render, RenderOptions } from '@testing-library/react'
import { ThemeProvider } from 'next-themes'
import { NotificationProvider } from '@/components/notification-system'
import { BrowserRouter } from 'react-router-dom'

// Custom render function with providers
interface CustomRenderOptions extends Omit<RenderOptions, 'wrapper'> {
  initialTheme?: 'light' | 'dark' | 'system'
  withNotifications?: boolean
  withRouter?: boolean
}

const AllTheProviders: React.FC<{
  children: React.ReactNode
  options?: CustomRenderOptions
}> = ({ children, options = {} }) => {
  const {
    initialTheme = 'light',
    withNotifications = true,
    withRouter = false
  } = options

  let wrapped = (
    <ThemeProvider
      attribute="class"
      defaultTheme={initialTheme}
      enableSystem={false}
      disableTransitionOnChange
    >
      {children}
    </ThemeProvider>
  )

  if (withNotifications) {
    wrapped = <NotificationProvider>{wrapped}</NotificationProvider>
  }

  if (withRouter) {
    wrapped = <BrowserRouter>{wrapped}</BrowserRouter>
  }

  return wrapped
}

const customRender = (
  ui: ReactElement,
  options?: CustomRenderOptions
) => {
  return render(ui, {
    wrapper: ({ children }) => (
      <AllTheProviders options={options}>{children}</AllTheProviders>
    ),
    ...options
  })
}

export * from '@testing-library/react'
export { customRender as render }
```

### **4. MSW (Mock Service Worker) Setup**

```typescript
// src/test-utils/mocks/server.ts
import { setupServer } from 'msw/node'
import { handlers } from './handlers'

export const server = setupServer(...handlers)
```

```typescript
// src/test-utils/mocks/handlers.ts
import { rest } from 'msw'

export const handlers = [
  // Auth endpoints
  rest.post('/api/auth/login', (req, res, ctx) => {
    return res(
      ctx.status(200),
      ctx.json({
        user: {
          id: 'test-user-1',
          email: 'test@example.com',
          name: 'Test User'
        },
        token: 'mock-jwt-token'
      })
    )
  }),

  // Team endpoints
  rest.get('/api/teams/:teamId/members', (req, res, ctx) => {
    return res(
      ctx.status(200),
      ctx.json([
        {
          id: 'member-1',
          name: 'John Doe',
          email: 'john@example.com',
          role: 'admin',
          status: 'online'
        }
      ])
    )
  }),

  // Task endpoints
  rest.get('/api/projects/:projectId/tasks', (req, res, ctx) => {
    return res(
      ctx.status(200),
      ctx.json([
        {
          id: 'task-1',
          title: 'Test Task',
          status: 'todo',
          priority: 'medium',
          assignees: ['member-1'],
          createdAt: new Date().toISOString()
        }
      ])
    )
  }),

  rest.post('/api/projects/:projectId/tasks', (req, res, ctx) => {
    return res(
      ctx.status(201),
      ctx.json({
        id: 'new-task-id',
        title: 'New Task',
        status: 'todo'
      })
    )
  }),

  // Uplink endpoints
  rest.get('/api/uplinks', (req, res, ctx) => {
    return res(
      ctx.status(200),
      ctx.json([
        {
          id: 'uplink-1',
          name: '01 AI Assistant',
          type: '01-ai',
          status: 'connected',
          lastSync: new Date().toISOString()
        }
      ])
    )
  }),

  // Error simulation
  rest.get('/api/error-test', (req, res, ctx) => {
    return res(
      ctx.status(500),
      ctx.json({ error: 'Internal Server Error' })
    )
  })
]
```

---

## 🧪 **Unit Testing Strategy**

### **Component Testing Examples**

```typescript
// src/components/__tests__/command-palette.test.tsx
import { render, screen, fireEvent, waitFor } from '@/test-utils/render-utils'
import { axe, toHaveNoViolations } from 'jest-axe'
import { CommandPalette } from '@/components/command-palette'

expect.extend(toHaveNoViolations)

describe('CommandPalette', () => {
  const defaultProps = {
    isOpen: true,
    onOpenChange: jest.fn(),
    onNavigate: jest.fn(),
    serverStatus: { running: true, url: 'http://localhost:3000' },
    onServerToggle: jest.fn(),
    onServerRestart: jest.fn()
  }

  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('Rendering', () => {
    test('renders command palette when open', () => {
      render(<CommandPalette {...defaultProps} />)
      
      expect(screen.getByPlaceholderText(/type a command or search/i)).toBeInTheDocument()
      expect(screen.getByText(/navigation/i)).toBeInTheDocument()
    })

    test('does not render when closed', () => {
      render(<CommandPalette {...defaultProps} isOpen={false} />)
      
      expect(screen.queryByPlaceholderText(/type a command or search/i)).not.toBeInTheDocument()
    })
  })

  describe('Search Functionality', () => {
    test('filters commands based on search input', async () => {
      render(<CommandPalette {...defaultProps} />)
      
      const searchInput = screen.getByPlaceholderText(/type a command or search/i)
      
      fireEvent.change(searchInput, { target: { value: 'terminal' } })
      
      await waitFor(() => {
        expect(screen.getByText(/go to terminal/i)).toBeInTheDocument()
        expect(screen.queryByText(/go to settings/i)).not.toBeInTheDocument()
      })
    })

    test('shows "no commands found" when no matches', async () => {
      render(<CommandPalette {...defaultProps} />)
      
      const searchInput = screen.getByPlaceholderText(/type a command or search/i)
      
      fireEvent.change(searchInput, { target: { value: 'nonexistentcommand' } })
      
      await waitFor(() => {
        expect(screen.getByText(/no commands found/i)).toBeInTheDocument()
      })
    })
  })

  describe('Keyboard Navigation', () => {
    test('navigates with arrow keys', async () => {
      render(<CommandPalette {...defaultProps} />)
      
      const searchInput = screen.getByPlaceholderText(/type a command or search/i)
      
      fireEvent.keyDown(searchInput, { key: 'ArrowDown' })
      
      // First command should be focused/selected
      await waitFor(() => {
        const firstCommand = screen.getByText(/go to overview/i)
        expect(firstCommand.closest('[aria-selected="true"]')).toBeInTheDocument()
      })
    })

    test('executes command on Enter', async () => {
      render(<CommandPalette {...defaultProps} />)
      
      const searchInput = screen.getByPlaceholderText(/type a command or search/i)
      
      fireEvent.keyDown(searchInput, { key: 'ArrowDown' })
      fireEvent.keyDown(searchInput, { key: 'Enter' })
      
      await waitFor(() => {
        expect(defaultProps.onNavigate).toHaveBeenCalledWith('overview')
      })
    })
  })

  describe('Server Commands', () => {
    test('shows correct server toggle command based on status', () => {
      render(<CommandPalette {...defaultProps} />)
      
      expect(screen.getByText(/stop server/i)).toBeInTheDocument()
    })

    test('shows start server when server is stopped', () => {
      render(<CommandPalette 
        {...defaultProps} 
        serverStatus={{ running: false, url: '' }}
      />)
      
      expect(screen.getByText(/start server/i)).toBeInTheDocument()
    })

    test('executes server toggle command', async () => {
      render(<CommandPalette {...defaultProps} />)
      
      const serverCommand = screen.getByText(/stop server/i)
      fireEvent.click(serverCommand)
      
      await waitFor(() => {
        expect(defaultProps.onServerToggle).toHaveBeenCalled()
        expect(defaultProps.onOpenChange).toHaveBeenCalledWith(false)
      })
    })
  })

  describe('Accessibility', () => {
    test('has no accessibility violations', async () => {
      const { container } = render(<CommandPalette {...defaultProps} />)
      const results = await axe(container)
      
      expect(results).toHaveNoViolations()
    })

    test('supports screen readers with proper ARIA labels', () => {
      render(<CommandPalette {...defaultProps} />)
      
      expect(screen.getByRole('dialog')).toHaveAccessibleName()
      expect(screen.getByRole('combobox')).toHaveAttribute('aria-expanded')
      expect(screen.getByRole('listbox')).toBeInTheDocument()
    })

    test('manages focus properly', async () => {
      render(<CommandPalette {...defaultProps} />)
      
      const searchInput = screen.getByPlaceholderText(/type a command or search/i)
      
      await waitFor(() => {
        expect(searchInput).toHaveFocus()
      })
    })
  })

  describe('Theme Integration', () => {
    test('works with dark theme', () => {
      render(<CommandPalette {...defaultProps} />, { initialTheme: 'dark' })
      
      const dialog = screen.getByRole('dialog')
      expect(dialog).toHaveClass('dark') // Assuming theme classes are applied
    })
  })

  describe('Error Handling', () => {
    test('handles command execution errors gracefully', async () => {
      const onNavigateError = jest.fn(() => {
        throw new Error('Navigation failed')
      })
      
      render(<CommandPalette {...defaultProps} onNavigate={onNavigateError} />)
      
      const command = screen.getByText(/go to overview/i)
      fireEvent.click(command)
      
      // Should not crash the component
      expect(screen.getByRole('dialog')).toBeInTheDocument()
    })
  })
})
```

### **Hook Testing Example**

```typescript
// src/hooks/__tests__/use-notifications.test.ts
import { renderHook, act } from '@testing-library/react'
import { useNotifications, NotificationProvider } from '@/components/notification-system'

describe('useNotifications', () => {
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <NotificationProvider>{children}</NotificationProvider>
  )

  test('should notify and dismiss notifications', () => {
    const { result } = renderHook(() => useNotifications(), { wrapper })

    act(() => {
      const id = result.current.notify({
        type: 'success',
        title: 'Test Notification',
        message: 'This is a test'
      })

      expect(result.current.notifications).toHaveLength(1)
      expect(result.current.notifications[0].title).toBe('Test Notification')

      result.current.dismiss(id)
      expect(result.current.notifications).toHaveLength(0)
    })
  })

  test('should handle notification priorities correctly', () => {
    const { result } = renderHook(() => useNotifications(), { wrapper })

    act(() => {
      result.current.notify({
        type: 'error',
        title: 'Critical Error',
        priority: 'critical',
        persistent: true
      })

      result.current.notify({
        type: 'info',
        title: 'Info Message',
        priority: 'low'
      })
    })

    expect(result.current.notifications).toHaveLength(2)
    // Critical notification should be first
    expect(result.current.notifications[0].priority).toBe('critical')
  })
})
```

### **Utility Testing Example**

```typescript
// src/lib/__tests__/accessibility.test.ts
import { 
  getContrastRatio, 
  meetsWCAGAA, 
  meetsWCAGAAA,
  FocusManager 
} from '@/lib/accessibility'

describe('Accessibility Utils', () => {
  describe('Color Contrast', () => {
    test('calculates contrast ratio correctly', () => {
      const ratio = getContrastRatio('#000000', '#FFFFFF')
      expect(ratio).toBe(21) // Perfect contrast
    })

    test('validates WCAG AA compliance', () => {
      expect(meetsWCAGAA('#000000', '#FFFFFF')).toBe(true)
      expect(meetsWCAGAA('#777777', '#FFFFFF')).toBe(false)
    })

    test('validates WCAG AAA compliance', () => {
      expect(meetsWCAGAAA('#000000', '#FFFFFF')).toBe(true)
      expect(meetsWCAGAAA('#595959', '#FFFFFF')).toBe(false)
    })
  })

  describe('Focus Management', () => {
    let focusManager: FocusManager

    beforeEach(() => {
      document.body.innerHTML = `
        <button id="btn1">Button 1</button>
        <input id="input1" type="text">
        <button id="btn2">Button 2</button>
      `
      focusManager = FocusManager.getInstance()
    })

    test('moves focus to next element', () => {
      document.getElementById('btn1')?.focus()
      focusManager.focusNext()
      expect(document.activeElement?.id).toBe('input1')
    })

    test('moves focus to previous element', () => {
      document.getElementById('input1')?.focus()
      focusManager.focusPrevious()
      expect(document.activeElement?.id).toBe('btn1')
    })

    test('traps focus within container', () => {
      const container = document.createElement('div')
      container.innerHTML = `
        <button id="first">First</button>
        <button id="last">Last</button>
      `
      document.body.appendChild(container)

      const cleanup = focusManager.trapFocus(container)
      
      // Focus should be trapped within container
      const firstBtn = container.querySelector('#first') as HTMLElement
      const lastBtn = container.querySelector('#last') as HTMLElement
      
      firstBtn.focus()
      // Simulate tab on last element
      const tabEvent = new KeyboardEvent('keydown', { key: 'Tab' })
      lastBtn.dispatchEvent(tabEvent)
      
      expect(document.activeElement).toBe(firstBtn)
      
      cleanup()
    })
  })
})
```

---

## 🔗 **Integration Testing Strategy**

### **API Integration Tests**

```typescript
// src/api/__tests__/team-api.test.ts
import { rest } from 'msw'
import { server } from '@/test-utils/mocks/server'
import { TeamAPI } from '@/api/team-api'

describe('Team API Integration', () => {
  test('fetches team members successfully', async () => {
    const teamApi = new TeamAPI()
    const members = await teamApi.getMembers('team-123')
    
    expect(members).toHaveLength(1)
    expect(members[0]).toMatchObject({
      id: 'member-1',
      name: 'John Doe',
      email: 'john@example.com'
    })
  })

  test('handles API errors gracefully', async () => {
    server.use(
      rest.get('/api/teams/:teamId/members', (req, res, ctx) => {
        return res(ctx.status(500))
      })
    )

    const teamApi = new TeamAPI()
    
    await expect(teamApi.getMembers('team-123')).rejects.toThrow()
  })

  test('retries failed requests', async () => {
    let callCount = 0
    server.use(
      rest.get('/api/teams/:teamId/members', (req, res, ctx) => {
        callCount++
        if (callCount < 3) {
          return res(ctx.status(500))
        }
        return res(ctx.status(200), ctx.json([]))
      })
    )

    const teamApi = new TeamAPI()
    const members = await teamApi.getMembers('team-123')
    
    expect(callCount).toBe(3)
    expect(members).toEqual([])
  })
})
```

### **Real-time Integration Tests**

```typescript
// src/services/__tests__/realtime-service.test.ts
import { RealtimeService } from '@/services/realtime-service'
import WS from 'jest-websocket-mock'

describe('Realtime Service Integration', () => {
  let server: WS
  let service: RealtimeService

  beforeEach(async () => {
    server = new WS('ws://localhost:10101')
    service = new RealtimeService('ws://localhost:10101')
    await server.connected
  })

  afterEach(() => {
    WS.clean()
  })

  test('connects to websocket server', async () => {
    expect(service.isConnected()).toBe(true)
  })

  test('receives real-time updates', async () => {
    const updateHandler = jest.fn()
    service.on('task_update', updateHandler)

    server.send(JSON.stringify({
      type: 'task_update',
      data: { taskId: 'task-123', status: 'completed' }
    }))

    expect(updateHandler).toHaveBeenCalledWith({
      taskId: 'task-123',
      status: 'completed'
    })
  })

  test('handles connection failures', async () => {
    const errorHandler = jest.fn()
    service.on('error', errorHandler)

    server.error()

    expect(errorHandler).toHaveBeenCalled()
  })

  test('reconnects automatically', async () => {
    server.close()
    
    // Wait for reconnection attempt
    await new Promise(resolve => setTimeout(resolve, 1100))
    
    // Should attempt to reconnect
    expect(service.getReconnectAttempts()).toBeGreaterThan(0)
  })
})
```

---

## 🌐 **End-to-End Testing Strategy**

### **Playwright E2E Tests**

```typescript
// tests/e2e/team-collaboration.spec.ts
import { test, expect } from '@playwright/test'

test.describe('Team Collaboration Features', () => {
  test.beforeEach(async ({ page }) => {
    // Setup: Login and navigate to team dashboard
    await page.goto('/login')
    await page.fill('[data-testid="email-input"]', 'test@example.com')
    await page.fill('[data-testid="password-input"]', 'password123')
    await page.click('[data-testid="login-button"]')
    
    await expect(page).toHaveURL('/dashboard')
  })

  test('should create and assign tasks collaboratively', async ({ page }) => {
    // Navigate to team planner
    await page.click('[data-testid="team-planner-tab"]')
    
    // Create new task
    await page.click('[data-testid="new-task-button"]')
    await page.fill('[data-testid="task-title-input"]', 'E2E Test Task')
    await page.fill('[data-testid="task-description-textarea"]', 'Task created via E2E test')
    await page.selectOption('[data-testid="task-priority-select"]', 'high')
    
    // Assign to team member
    await page.click('[data-testid="assignee-selector"]')
    await page.click('[data-testid="member-option-john-doe"]')
    
    await page.click('[data-testid="create-task-button"]')
    
    // Verify task appears in kanban board
    await expect(page.locator('[data-testid="task-card"]')).toContainText('E2E Test Task')
    await expect(page.locator('[data-testid="task-card"]')).toContainText('John Doe')
  })

  test('should move tasks between columns via drag and drop', async ({ page }) => {
    // Assume task exists in 'todo' column
    const taskCard = page.locator('[data-testid="task-card-123"]')
    const inProgressColumn = page.locator('[data-testid="column-in-progress"]')
    
    // Drag task from todo to in-progress
    await taskCard.dragTo(inProgressColumn)
    
    // Verify task moved
    await expect(inProgressColumn.locator('[data-testid="task-card-123"]')).toBeVisible()
    
    // Verify real-time update notification
    await expect(page.locator('[data-testid="notification"]')).toContainText('Task moved to In Progress')
  })

  test('should display real-time collaboration indicators', async ({ page, context }) => {
    // Open second tab to simulate another user
    const secondPage = await context.newPage()
    await secondPage.goto('/dashboard')
    
    // Login as different user
    await secondPage.fill('[data-testid="email-input"]', 'user2@example.com')
    await secondPage.fill('[data-testid="password-input"]', 'password123')
    await secondPage.click('[data-testid="login-button"]')
    
    await secondPage.click('[data-testid="team-planner-tab"]')
    
    // First user should see second user's presence
    await expect(page.locator('[data-testid="user-presence-user2"]')).toBeVisible()
    await expect(page.locator('[data-testid="user-presence-user2"]')).toHaveClass(/online/)
  })

  test('should sync uplinks automatically', async ({ page }) => {
    // Navigate to uplinks tab
    await page.click('[data-testid="uplinks-tab"]')
    
    // Verify uplink status
    const aiUplink = page.locator('[data-testid="uplink-01-ai"]')
    await expect(aiUplink.locator('[data-testid="status-indicator"]')).toHaveClass(/connected/)
    
    // Trigger manual sync
    await aiUplink.locator('[data-testid="sync-button"]').click()
    
    // Verify sync status changes
    await expect(aiUplink.locator('[data-testid="status-indicator"]')).toHaveClass(/syncing/)
    
    // Wait for sync completion
    await expect(aiUplink.locator('[data-testid="status-indicator"]')).toHaveClass(/connected/, { timeout: 10000 })
    
    // Verify last sync time updated
    await expect(aiUplink.locator('[data-testid="last-sync-time"]')).toContainText('Just now')
  })
})

test.describe('Command Palette', () => {
  test('should open with keyboard shortcut and execute commands', async ({ page }) => {
    await page.goto('/dashboard')
    
    // Open command palette with Cmd+K (or Ctrl+K)
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+k' : 'Control+k')
    
    // Verify command palette opens
    await expect(page.locator('[data-testid="command-palette"]')).toBeVisible()
    
    // Search for terminal command
    await page.fill('[data-testid="command-search"]', 'terminal')
    
    // Verify filtered results
    await expect(page.locator('[data-testid="command-item"]')).toContainText('Go to Terminal')
    
    // Execute command with Enter
    await page.keyboard.press('Enter')
    
    // Verify navigation
    await expect(page.locator('[data-testid="terminal-tab"]')).toHaveAttribute('aria-selected', 'true')
  })
})

test.describe('Accessibility', () => {
  test('should be keyboard navigable', async ({ page }) => {
    await page.goto('/dashboard')
    
    // Navigate using tab key
    await page.keyboard.press('Tab')
    await expect(page.locator(':focus')).toBeVisible()
    
    // Ensure focus moves logically
    const focusedElement = await page.locator(':focus').getAttribute('data-testid')
    expect(focusedElement).toBeTruthy()
    
    // Test arrow key navigation in lists
    await page.click('[data-testid="team-planner-tab"]')
    await page.keyboard.press('ArrowDown')
    
    // Focus should move to next item
    const newFocusedElement = await page.locator(':focus').getAttribute('data-testid')
    expect(newFocusedElement).not.toBe(focusedElement)
  })

  test('should work with screen readers', async ({ page }) => {
    await page.goto('/dashboard')
    
    // Check for proper ARIA labels
    await expect(page.locator('[role="main"]')).toHaveAttribute('aria-label')
    await expect(page.locator('[role="navigation"]')).toHaveAttribute('aria-label')
    
    // Check for accessible form labels
    await page.click('[data-testid="new-task-button"]')
    await expect(page.locator('#task-title')).toHaveAttribute('aria-labelledby')
  })
})

test.describe('Performance', () => {
  test('should load within performance budget', async ({ page }) => {
    const startTime = Date.now()
    
    await page.goto('/dashboard')
    await page.waitForLoadState('networkidle')
    
    const loadTime = Date.now() - startTime
    expect(loadTime).toBeLessThan(3000) // 3 second budget
  })

  test('should handle large datasets efficiently', async ({ page }) => {
    // Mock API to return large dataset
    await page.route('/api/projects/*/tasks', async route => {
      const largeTasks = Array.from({ length: 1000 }, (_, i) => ({
        id: `task-${i}`,
        title: `Task ${i}`,
        status: i % 4 === 0 ? 'todo' : i % 4 === 1 ? 'in-progress' : i % 4 === 2 ? 'review' : 'done',
        priority: 'medium',
        assignees: [],
        createdAt: new Date().toISOString()
      }))
      
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(largeTasks)
      })
    })
    
    await page.goto('/dashboard')
    await page.click('[data-testid="team-planner-tab"]')
    
    // Verify virtualization is working (not all tasks rendered)
    const taskCards = await page.locator('[data-testid="task-card"]').count()
    expect(taskCards).toBeLessThan(100) // Should virtualize, not render all 1000
  })
})
```

---

## ♿ **Accessibility Testing**

### **Automated Accessibility Testing**

```typescript
// tests/accessibility/a11y.test.ts
import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test.describe('Accessibility Tests', () => {
  test('should pass axe accessibility scan on dashboard', async ({ page }) => {
    await page.goto('/dashboard')
    
    const accessibilityScanResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze()
    
    expect(accessibilityScanResults.violations).toEqual([])
  })

  test('should pass accessibility scan on team planner', async ({ page }) => {
    await page.goto('/dashboard')
    await page.click('[data-testid="team-planner-tab"]')
    
    const accessibilityScanResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .exclude('[data-testid="third-party-widget"]') // Exclude third-party components
      .analyze()
    
    expect(accessibilityScanResults.violations).toEqual([])
  })

  test('should maintain focus management in modals', async ({ page }) => {
    await page.goto('/dashboard')
    await page.click('[data-testid="new-task-button"]')
    
    // Focus should be trapped in modal
    const focusedElement = page.locator(':focus')
    await expect(focusedElement).toBeVisible()
    
    // Tab should cycle through modal elements only
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    await page.keyboard.press('Tab')
    
    // Focus should still be within modal
    const modalContainer = page.locator('[role="dialog"]')
    const currentFocus = page.locator(':focus')
    
    expect(await modalContainer.locator(':focus').count()).toBeGreaterThan(0)
  })
})
```

### **Manual Accessibility Testing Checklist**

```markdown
## Manual Accessibility Testing Checklist

### Keyboard Navigation
- [ ] All interactive elements are reachable via keyboard
- [ ] Tab order is logical and follows visual flow
- [ ] Focus indicators are visible and clear
- [ ] Escape key closes modals and dropdowns
- [ ] Enter/Space activates buttons and links
- [ ] Arrow keys navigate through lists and menus

### Screen Reader Compatibility
- [ ] All images have appropriate alt text
- [ ] Form controls have proper labels
- [ ] Page structure uses semantic HTML
- [ ] Dynamic content changes are announced
- [ ] Error messages are associated with form fields
- [ ] Loading states are announced

### Visual Accessibility
- [ ] Text meets WCAG AA color contrast requirements (4.5:1)
- [ ] Important elements meet WCAG AAA requirements (7:1)
- [ ] Text is readable at 200% zoom
- [ ] Interface works without color as the only indicator
- [ ] Focus indicators are visible in high contrast mode

### Motor Accessibility
- [ ] Click targets are at least 44px × 44px
- [ ] Sufficient spacing between interactive elements
- [ ] No content requires precise mouse movements
- [ ] Time limits can be extended or disabled
- [ ] Auto-playing content can be paused

### Cognitive Accessibility
- [ ] Error messages are clear and helpful
- [ ] Form validation is immediate and helpful
- [ ] Complex processes are broken into steps
- [ ] Help text is available where needed
- [ ] Consistent navigation and layout throughout
```

---

## 🚀 **Performance Testing**

### **Lighthouse Performance Testing**

```javascript
// tests/performance/lighthouse.test.js
const lighthouse = require('lighthouse')
const chromeLauncher = require('chrome-launcher')

describe('Performance Tests', () => {
  let chrome
  
  beforeAll(async () => {
    chrome = await chromeLauncher.launch({ chromeFlags: ['--headless'] })
  })
  
  afterAll(async () => {
    await chrome.kill()
  })

  test('dashboard meets performance benchmarks', async () => {
    const options = {
      logLevel: 'info',
      output: 'json',
      onlyCategories: ['performance'],
      port: chrome.port
    }
    
    const runnerResult = await lighthouse('http://localhost:3000/dashboard', options)
    const performanceScore = runnerResult.lhr.categories.performance.score * 100
    
    expect(performanceScore).toBeGreaterThan(90) // 90+ performance score
    
    // Specific metrics
    const metrics = runnerResult.lhr.audits
    expect(metrics['first-contentful-paint'].numericValue).toBeLessThan(1800) // 1.8s
    expect(metrics['largest-contentful-paint'].numericValue).toBeLessThan(2500) // 2.5s
    expect(metrics['cumulative-layout-shift'].numericValue).toBeLessThan(0.1) // 0.1 CLS
  })

  test('bundle size is within budget', async () => {
    const options = {
      logLevel: 'info',
      output: 'json',
      onlyCategories: ['performance'],
      port: chrome.port
    }
    
    const runnerResult = await lighthouse('http://localhost:3000/dashboard', options)
    const totalByteWeight = runnerResult.lhr.audits['total-byte-weight'].numericValue
    
    expect(totalByteWeight).toBeLessThan(1024 * 1024 * 2) // 2MB budget
  })
})
```

### **Load Testing**

```javascript
// tests/performance/load-test.js
import { check, sleep } from 'k6'
import http from 'k6/http'

export let options = {
  stages: [
    { duration: '2m', target: 100 }, // Ramp up to 100 users
    { duration: '5m', target: 100 }, // Stay at 100 users
    { duration: '2m', target: 200 }, // Ramp up to 200 users
    { duration: '5m', target: 200 }, // Stay at 200 users
    { duration: '2m', target: 0 },   // Ramp down to 0 users
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'], // 95% of requests under 500ms
    http_req_failed: ['rate<0.02'],   // Error rate under 2%
  },
}

export default function () {
  // Test dashboard loading
  let response = http.get('http://localhost:3000/dashboard')
  check(response, {
    'dashboard loads successfully': (r) => r.status === 200,
    'response time < 500ms': (r) => r.timings.duration < 500,
  })

  sleep(1)

  // Test API endpoints
  response = http.get('http://localhost:3000/api/teams/team-123/tasks', {
    headers: { Authorization: 'Bearer test-token' },
  })
  check(response, {
    'tasks API responds': (r) => r.status === 200,
    'API response time < 200ms': (r) => r.timings.duration < 200,
  })

  sleep(1)
}
```

---

## 📊 **Test Reporting & Metrics**

### **Coverage Reporting**

```javascript
// jest.coverage.config.js
module.exports = {
  ...require('./jest.config.js'),
  collectCoverage: true,
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html', 'json-summary'],
  coveragePathIgnorePatterns: [
    '/node_modules/',
    '/coverage/',
    '/dist/',
    '/tests/',
    '.stories.tsx',
    '.test.tsx',
    '.spec.tsx',
  ],
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/*.d.ts',
    '!src/main.tsx',
    '!src/vite-env.d.ts',
  ],
  coverageThreshold: {
    global: {
      branches: 80,
      functions: 85,
      lines: 90,
      statements: 90,
    },
    './src/components/': {
      branches: 85,
      functions: 90,
      lines: 95,
      statements: 95,
    },
  },
}
```

### **Test Scripts in package.json**

```json
{
  "scripts": {
    "test": "jest",
    "test:watch": "jest --watch",
    "test:coverage": "jest --coverage",
    "test:ci": "jest --ci --coverage --watchAll=false",
    "test:e2e": "playwright test",
    "test:e2e:headed": "playwright test --headed",
    "test:e2e:debug": "playwright test --debug",
    "test:accessibility": "pa11y-ci --sitemap http://localhost:3000/sitemap.xml",
    "test:performance": "lighthouse http://localhost:3000 --chrome-flags='--headless'",
    "test:load": "k6 run tests/performance/load-test.js",
    "test:visual": "chromatic --project-token=$CHROMATIC_PROJECT_TOKEN",
    "test:all": "npm run test:ci && npm run test:e2e && npm run test:accessibility"
  }
}
```

This comprehensive testing strategy ensures high-quality, reliable, accessible, and performant software that meets enterprise standards and provides excellent user experience across all platforms and devices.
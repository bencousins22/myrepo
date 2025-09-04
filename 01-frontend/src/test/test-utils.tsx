import React, { ReactElement } from 'react';
import { render, RenderOptions } from '@testing-library/react';
import { ThemeProvider } from '@/components/theme-provider';
// import { NotificationProvider } from '@/components/notification-system'; // Uncomment when available

// Custom render function options
interface CustomRenderOptions extends Omit<RenderOptions, 'wrapper'> {
  initialTheme?: 'light' | 'dark' | 'system';
  withNotifications?: boolean;
  withRouter?: boolean;
}

// All providers wrapper component
const AllTheProviders: React.FC<{
  children: React.ReactNode;
  options?: CustomRenderOptions;
}> = ({ children, options = {} }) => {
  const {
    initialTheme = 'light',
    withNotifications = true,
    withRouter = false
  } = options;

  const wrapped = (
    <ThemeProvider
      attribute="class"
      defaultTheme={initialTheme}
      enableSystem={false}
      disableTransitionOnChange
    >
      {children}
    </ThemeProvider>
  );

  // Uncomment when NotificationProvider is available
  // if (withNotifications) {
  //   wrapped = <NotificationProvider>{wrapped}</NotificationProvider>;
  // }

  // Uncomment when routing is needed
  // if (withRouter) {
  //   wrapped = <BrowserRouter>{wrapped}</BrowserRouter>;
  // }

  return wrapped;
};

// Custom render function
const customRender = (
  ui: ReactElement,
  options?: CustomRenderOptions
) => {
  return render(ui, {
    wrapper: ({ children }) => (
      <AllTheProviders options={options}>{children}</AllTheProviders>
    ),
    ...options
  });
};

// Test data factories using faker (when installed)
export const createMockUser = (overrides = {}) => ({
  id: 'user-' + Math.random().toString(36).substr(2, 9),
  name: 'Test User',
  email: 'test@example.com',
  role: 'admin',
  status: 'online',
  avatar: '/avatars/test-user.png',
  ...overrides
});

export const createMockTask = (overrides = {}) => ({
  id: 'task-' + Math.random().toString(36).substr(2, 9),
  title: 'Test Task',
  description: 'Test task description',
  status: 'todo' as const,
  priority: 'medium' as const,
  assignees: [],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  dueDate: null,
  tags: [],
  ...overrides
});

export const createMockProject = (overrides = {}) => ({
  id: 'project-' + Math.random().toString(36).substr(2, 9),
  name: 'Test Project',
  description: 'Test project description',
  status: 'active' as const,
  members: [createMockUser()],
  tasks: [],
  createdAt: new Date().toISOString(),
  ...overrides
});

export const createMockUplink = (overrides = {}) => ({
  id: 'uplink-' + Math.random().toString(36).substr(2, 9),
  name: '01 AI Assistant',
  type: '01-ai' as const,
  status: 'connected' as const,
  lastSync: new Date().toISOString(),
  config: {},
  ...overrides
});

// Helper functions for testing
export const waitForElementToBeRemoved = async (callback: () => HTMLElement | null) => {
  const { waitForElementToBeRemoved: rtlWaitForElementToBeRemoved } = await import('@testing-library/react');
  return rtlWaitForElementToBeRemoved(callback);
};

export const createEvent = {
  // Create keyboard events
  keyDown: (key: string, options = {}) => ({
    key,
    keyCode: key.charCodeAt(0),
    which: key.charCodeAt(0),
    ...options
  }),
  
  // Create mouse events
  click: (options = {}) => ({
    button: 0,
    buttons: 1,
    ...options
  }),
  
  // Create drag events
  dragStart: (dataTransfer = {}) => ({
    dataTransfer: {
      setData: jest.fn(),
      getData: jest.fn(),
      ...dataTransfer
    }
  })
};

// Mock implementations for common APIs
export const mockApis = {
  // Mock WebSocket
  WebSocket: jest.fn().mockImplementation(() => ({
    send: jest.fn(),
    close: jest.fn(),
    readyState: 1, // OPEN
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    onopen: null,
    onmessage: null,
    onerror: null,
    onclose: null
  })),
  
  // Mock Intersection Observer
  IntersectionObserver: jest.fn().mockImplementation(() => ({
    observe: jest.fn(),
    unobserve: jest.fn(),
    disconnect: jest.fn(),
    root: null,
    rootMargin: '',
    thresholds: []
  })),
  
  // Mock Mutation Observer
  MutationObserver: jest.fn().mockImplementation(() => ({
    observe: jest.fn(),
    disconnect: jest.fn(),
    takeRecords: jest.fn(() => [])
  }))
};

// Accessibility testing helpers (when jest-axe is installed)
export const axeMatchers = {
  // toHaveNoViolations: expect.extend(toHaveNoViolations) // Uncomment when jest-axe is available
};

// Performance testing helpers
export const performanceHelpers = {
  measureRender: async (component: ReactElement) => {
    const start = performance.now();
    const result = customRender(component);
    const end = performance.now();
    
    return {
      ...result,
      renderTime: end - start
    };
  },
  
  expectRenderTime: (time: number, maxTime: number) => {
    expect(time).toBeLessThan(maxTime);
  }
};

// Export everything from testing library
export * from '@testing-library/react';
export { customRender as render };
export { default as userEvent } from '@testing-library/user-event';

// Export common testing patterns
export const commonSelectors = {
  getByTestId: (testId: string) => `[data-testid="${testId}"]`,
  getByAriaLabel: (label: string) => `[aria-label="${label}"]`,
  getByRole: (role: string) => `[role="${role}"]`,
  getByText: (text: string) => `//*[text()="${text}"]`,
  getFirstFocusable: () => 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
};

// Test environment helpers
export const testEnv = {
  isDevelopment: process.env.NODE_ENV === 'development',
  isTest: process.env.NODE_ENV === 'test',
  isProduction: process.env.NODE_ENV === 'production',
};

// Async testing helpers
export const asyncHelpers = {
  flushPromises: () => new Promise(resolve => setTimeout(resolve, 0)),
  waitForNextTick: () => new Promise(resolve => process.nextTick(resolve)),
  sleep: (ms: number) => new Promise(resolve => setTimeout(resolve, ms)),
};
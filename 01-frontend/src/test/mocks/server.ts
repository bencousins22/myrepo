// MSW server setup for Node.js testing environment
// Note: Uncomment when MSW is installed

/*
import { setupServer } from 'msw/node';
import { handlers } from './handlers';

// Setup requests interception using the given handlers
export const server = setupServer(...handlers);
*/

// Placeholder export when MSW is not installed
export const server = {
  listen: () => {},
  resetHandlers: () => {},
  close: () => {}
};
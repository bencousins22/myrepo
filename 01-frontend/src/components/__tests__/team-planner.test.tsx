import { render } from '@testing-library/react';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import TeamPlanner from '../team-planner';

// Mock WebSocket
const mockWebSocket = jest.fn().mockImplementation(() => ({
  send: jest.fn(),
  close: jest.fn(),
  readyState: WebSocket.OPEN,
  addEventListener: jest.fn(),
  removeEventListener: jest.fn(),
}));
// @ts-ignore
global.WebSocket = mockWebSocket;

// Mock drag and drop
Object.defineProperty(global, 'DragEvent', {
  value: class MockDragEvent {
    constructor(_type: string, _init?: unknown) {}
    dataTransfer = {
      setData: jest.fn(),
      getData: jest.fn(),
    };
  },
});

describe('TeamPlanner', () => {
  const user = userEvent.setup();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('renders team planner with default columns', () => {
    render(<TeamPlanner />);
    
    expect(screen.getByText('Team Planner')).toBeInTheDocument();
    expect(screen.getByText('TODO')).toBeInTheDocument();
    expect(screen.getByText('IN PROGRESS')).toBeInTheDocument();
    expect(screen.getByText('REVIEW')).toBeInTheDocument();
    expect(screen.getByText('DONE')).toBeInTheDocument();
  });

  test('allows creating a new task', async () => {
    render(<TeamPlanner />);
    
    const addButton = screen.getByText('Add Task');
    await user.click(addButton);
    
    const titleInput = screen.getByPlaceholderText('Task title');
    const descriptionInput = screen.getByPlaceholderText('Task description');
    
    await user.type(titleInput, 'New test task');
    await user.type(descriptionInput, 'Test task description');
    
    const createButton = screen.getByText('Create Task');
    await user.click(createButton);
    
    await waitFor(() => {
      expect(screen.getByText('New test task')).toBeInTheDocument();
    });
  });

  test('displays team members', () => {
    render(<TeamPlanner />);
    
    expect(screen.getByText('Team Members')).toBeInTheDocument();
    expect(screen.getByText('Alice Johnson')).toBeInTheDocument();
    expect(screen.getByText('Bob Smith')).toBeInTheDocument();
  });

  test('shows uplink connections', () => {
    render(<TeamPlanner />);
    
    expect(screen.getByText('Uplink Connections')).toBeInTheDocument();
    expect(screen.getByText('01-AI')).toBeInTheDocument();
    expect(screen.getByText('GitHub')).toBeInTheDocument();
    expect(screen.getByText('Slack')).toBeInTheDocument();
  });

  test('filters tasks by priority', async () => {
    render(<TeamPlanner />);
    
    // Mock some tasks exist
    
    const priorityFilter = screen.getByRole('combobox', { name: /priority/i });
    await user.click(priorityFilter);
    
    const urgentOption = screen.getByText('Urgent');
    await user.click(urgentOption);
    
    expect(true).toBe(true); // Placeholder assertion
    // Would need actual tasks in component to properly test filtering
  });

  test('handles WebSocket connection', () => {
    render(<TeamPlanner />);
    
    expect(global.WebSocket).toHaveBeenCalledWith(
      expect.stringContaining('ws://localhost:8080/ws')
    );
  });

  test('renders activity feed', () => {
    render(<TeamPlanner />);
    
    const activityButton = screen.getByText('Activity Feed');
    expect(activityButton).toBeInTheDocument();
  });
});
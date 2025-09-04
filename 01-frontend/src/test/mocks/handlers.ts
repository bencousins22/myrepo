// MSW handlers for API mocking
// Note: Uncomment and use when MSW is installed

/*
import { rest } from 'msw';

export const handlers = [
  // Auth endpoints
  rest.post('/api/auth/login', (req, res, ctx) => {
    return res(
      ctx.status(200),
      ctx.json({
        user: {
          id: 'test-user-1',
          email: 'test@example.com',
          name: 'Test User',
          role: 'admin',
          avatar: '/avatars/test-user.png'
        },
        token: 'mock-jwt-token'
      })
    );
  }),

  rest.post('/api/auth/logout', (req, res, ctx) => {
    return res(ctx.status(200), ctx.json({ success: true }));
  }),

  rest.get('/api/auth/me', (req, res, ctx) => {
    const token = req.headers.get('Authorization');
    if (!token) {
      return res(ctx.status(401), ctx.json({ error: 'Unauthorized' }));
    }

    return res(
      ctx.status(200),
      ctx.json({
        id: 'test-user-1',
        email: 'test@example.com',
        name: 'Test User',
        role: 'admin'
      })
    );
  }),

  // Team endpoints
  rest.get('/api/teams', (req, res, ctx) => {
    return res(
      ctx.status(200),
      ctx.json([
        {
          id: 'team-1',
          name: 'Development Team',
          description: 'Main development team',
          members: [
            {
              id: 'member-1',
              name: 'Alice Johnson',
              email: 'alice@example.com',
              role: 'admin',
              status: 'online',
              avatar: '/avatars/alice.png'
            },
            {
              id: 'member-2',
              name: 'Bob Smith',
              email: 'bob@example.com',
              role: 'member',
              status: 'offline',
              avatar: '/avatars/bob.png'
            }
          ]
        }
      ])
    );
  }),

  rest.get('/api/teams/:teamId/members', (req, res, ctx) => {
    return res(
      ctx.status(200),
      ctx.json([
        {
          id: 'member-1',
          name: 'Alice Johnson',
          email: 'alice@example.com',
          role: 'admin',
          status: 'online',
          avatar: '/avatars/alice.png'
        },
        {
          id: 'member-2',
          name: 'Bob Smith',
          email: 'bob@example.com',
          role: 'member',
          status: 'offline',
          avatar: '/avatars/bob.png'
        }
      ])
    );
  }),

  // Project endpoints
  rest.get('/api/projects', (req, res, ctx) => {
    return res(
      ctx.status(200),
      ctx.json([
        {
          id: 'project-1',
          name: 'AI Terminal',
          description: 'Advanced AI terminal interface',
          status: 'active',
          members: ['member-1', 'member-2'],
          createdAt: new Date().toISOString()
        }
      ])
    );
  }),

  // Task endpoints
  rest.get('/api/projects/:projectId/tasks', (req, res, ctx) => {
    const { projectId } = req.params;
    
    return res(
      ctx.status(200),
      ctx.json([
        {
          id: 'task-1',
          title: 'Implement user authentication',
          description: 'Add login and registration functionality',
          status: 'todo',
          priority: 'high',
          assignees: ['member-1'],
          projectId,
          createdAt: new Date().toISOString(),
          dueDate: null,
          tags: ['authentication', 'security']
        },
        {
          id: 'task-2',
          title: 'Design dashboard UI',
          description: 'Create responsive dashboard interface',
          status: 'in-progress',
          priority: 'medium',
          assignees: ['member-2'],
          projectId,
          createdAt: new Date().toISOString(),
          dueDate: null,
          tags: ['ui', 'design']
        },
        {
          id: 'task-3',
          title: 'Setup testing framework',
          description: 'Configure Jest and React Testing Library',
          status: 'done',
          priority: 'medium',
          assignees: ['member-1'],
          projectId,
          createdAt: new Date().toISOString(),
          dueDate: null,
          tags: ['testing', 'infrastructure']
        }
      ])
    );
  }),

  rest.post('/api/projects/:projectId/tasks', (req, res, ctx) => {
    const { projectId } = req.params;
    
    return res(
      ctx.status(201),
      ctx.json({
        id: 'task-' + Math.random().toString(36).substr(2, 9),
        title: 'New Task',
        description: 'Task description',
        status: 'todo',
        priority: 'medium',
        assignees: [],
        projectId,
        createdAt: new Date().toISOString(),
        dueDate: null,
        tags: []
      })
    );
  }),

  rest.patch('/api/tasks/:taskId', (req, res, ctx) => {
    const { taskId } = req.params;
    
    return res(
      ctx.status(200),
      ctx.json({
        id: taskId,
        title: 'Updated Task',
        status: 'in-progress',
        updatedAt: new Date().toISOString()
      })
    );
  }),

  rest.delete('/api/tasks/:taskId', (req, res, ctx) => {
    return res(ctx.status(204));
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
          lastSync: new Date().toISOString(),
          config: {
            apiKey: '***masked***',
            endpoint: 'https://api.01.ai'
          }
        },
        {
          id: 'uplink-2',
          name: 'GitHub Integration',
          type: 'github',
          status: 'connected',
          lastSync: new Date().toISOString(),
          config: {
            token: '***masked***',
            repos: ['owner/repo']
          }
        },
        {
          id: 'uplink-3',
          name: 'Slack Notifications',
          type: 'slack',
          status: 'disconnected',
          lastSync: null,
          config: {
            webhookUrl: '***masked***'
          }
        }
      ])
    );
  }),

  rest.post('/api/uplinks/:uplinkId/sync', (req, res, ctx) => {
    return res(
      ctx.status(200),
      ctx.json({
        id: req.params.uplinkId,
        status: 'syncing',
        lastSync: new Date().toISOString()
      })
    );
  }),

  // Notification endpoints
  rest.get('/api/notifications', (req, res, ctx) => {
    return res(
      ctx.status(200),
      ctx.json([
        {
          id: 'notification-1',
          type: 'task_assigned',
          title: 'New task assigned',
          message: 'You have been assigned to "Implement authentication"',
          read: false,
          createdAt: new Date().toISOString()
        },
        {
          id: 'notification-2',
          type: 'uplink_connected',
          title: 'Uplink connected',
          message: '01 AI Assistant has been successfully connected',
          read: true,
          createdAt: new Date().toISOString()
        }
      ])
    );
  }),

  // WebSocket simulation (for real-time features)
  rest.get('/api/ws/connect', (req, res, ctx) => {
    return res(
      ctx.status(200),
      ctx.json({
        socketId: 'socket-' + Math.random().toString(36).substr(2, 9),
        status: 'connected'
      })
    );
  }),

  // Error simulation endpoints
  rest.get('/api/error/500', (req, res, ctx) => {
    return res(
      ctx.status(500),
      ctx.json({ error: 'Internal Server Error' })
    );
  }),

  rest.get('/api/error/404', (req, res, ctx) => {
    return res(
      ctx.status(404),
      ctx.json({ error: 'Not Found' })
    );
  }),

  rest.get('/api/error/403', (req, res, ctx) => {
    return res(
      ctx.status(403),
      ctx.json({ error: 'Forbidden' })
    );
  }),

  // Slow endpoint for testing loading states
  rest.get('/api/slow', (req, res, ctx) => {
    return res(
      ctx.delay(2000),
      ctx.status(200),
      ctx.json({ message: 'This was slow' })
    );
  })
];
*/

// Placeholder export when MSW is not installed
export const handlers: any[] = [];
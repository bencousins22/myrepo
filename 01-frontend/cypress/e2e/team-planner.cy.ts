describe('Team Planner E2E Tests', () => {
  beforeEach(() => {
    cy.visit('/');
    // Navigate to team planner tab
    cy.get('[data-testid="team-planner-tab"]').click();
  });

  it('should display the team planner interface', () => {
    cy.contains('Team Planner').should('be.visible');
    cy.contains('TODO').should('be.visible');
    cy.contains('IN PROGRESS').should('be.visible');
    cy.contains('REVIEW').should('be.visible');
    cy.contains('DONE').should('be.visible');
  });

  it('should create a new task', () => {
    cy.get('[data-testid="add-task-btn"]').click();
    
    cy.get('[data-testid="task-title-input"]')
      .type('E2E Test Task');
    
    cy.get('[data-testid="task-description-input"]')
      .type('This is a test task created by Cypress');
    
    cy.get('[data-testid="task-priority-select"]').click();
    cy.contains('High').click();
    
    cy.get('[data-testid="create-task-btn"]').click();
    
    cy.contains('E2E Test Task').should('be.visible');
  });

  it('should drag and drop tasks between columns', () => {
    // First create a task
    cy.get('[data-testid="add-task-btn"]').click();
    cy.get('[data-testid="task-title-input"]').type('Draggable Task');
    cy.get('[data-testid="create-task-btn"]').click();
    
    // Drag task from TODO to IN PROGRESS
    cy.get('[data-testid="task-Draggable Task"]')
      .drag('[data-testid="column-in-progress"]');
    
    cy.get('[data-testid="column-in-progress"]')
      .should('contain', 'Draggable Task');
  });

  it('should filter tasks by assignee', () => {
    cy.get('[data-testid="assignee-filter"]').click();
    cy.contains('Alice Johnson').click();
    
    // Should only show tasks assigned to Alice
    cy.get('[data-testid^="task-"]').each(($task) => {
      cy.wrap($task).should('contain', 'Alice Johnson');
    });
  });

  it('should show team member status indicators', () => {
    cy.get('[data-testid="team-members-panel"]')
      .should('be.visible');
    
    cy.get('[data-testid="member-Alice Johnson"]')
      .find('[data-testid="status-indicator"]')
      .should('be.visible');
  });

  it('should display uplink connection status', () => {
    cy.get('[data-testid="uplink-panel"]')
      .should('be.visible');
    
    cy.get('[data-testid="uplink-01-AI"]')
      .should('contain', 'Connected')
      .or('contain', 'Disconnected');
    
    cy.get('[data-testid="uplink-GitHub"]')
      .should('be.visible');
  });

  it('should sync with external services', () => {
    cy.get('[data-testid="sync-all-btn"]').click();
    
    cy.get('[data-testid="sync-status"]')
      .should('contain', 'Syncing...')
      .then(() => {
        cy.get('[data-testid="sync-status"]')
          .should('contain', 'Synced', { timeout: 10000 });
      });
  });

  it('should show activity feed', () => {
    cy.get('[data-testid="activity-feed-btn"]').click();
    
    cy.get('[data-testid="activity-feed"]')
      .should('be.visible');
    
    cy.get('[data-testid="activity-item"]')
      .should('have.length.greaterThan', 0);
  });

  it('should handle real-time updates', () => {
    // Simulate real-time update (would need WebSocket mock)
    cy.window().then((win) => {
      win.dispatchEvent(new CustomEvent('taskUpdate', {
        detail: {
          id: '1',
          title: 'Updated Task Title',
          status: 'in-progress'
        }
      }));
    });
    
    cy.contains('Updated Task Title').should('be.visible');
  });
});
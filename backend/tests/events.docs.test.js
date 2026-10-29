import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { swaggerSpec } from '../src/docs/swagger.js';

describe('Events OpenAPI / Swagger Documentation', () => {
  it('should export valid OpenAPI specification with version 0.6.0', () => {
    expect(swaggerSpec.openapi).toBe('3.0.3');
    expect(swaggerSpec.info.version).toBe('0.6.0');
    expect(swaggerSpec.tags.some((t) => t.name === 'Events')).toBe(true);
  });

  it('should serve /api-docs/json with full events paths and component schemas', async () => {
    const res = await request(app).get('/api-docs/json');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('application/json');
    expect(res.body.info.version).toBe('0.6.0');

    // 1. Verify all 9 paths exist
    const paths = res.body.paths;
    expect(paths['/api/events']).toBeDefined();
    expect(paths['/api/events'].get).toBeDefined();
    expect(paths['/api/events'].post).toBeDefined();

    expect(paths['/api/events/moderation']).toBeDefined();
    expect(paths['/api/events/moderation'].get).toBeDefined();

    expect(paths['/api/events/{id}']).toBeDefined();
    expect(paths['/api/events/{id}'].get).toBeDefined();
    expect(paths['/api/events/{id}'].patch).toBeDefined();
    expect(paths['/api/events/{id}'].delete).toBeDefined();

    expect(paths['/api/events/{id}/publish']).toBeDefined();
    expect(paths['/api/events/{id}/publish'].post).toBeDefined();

    expect(paths['/api/events/{id}/cancel']).toBeDefined();
    expect(paths['/api/events/{id}/cancel'].post).toBeDefined();

    expect(paths['/api/events/{id}/moderate']).toBeDefined();
    expect(paths['/api/events/{id}/moderate'].post).toBeDefined();

    // 2. Verify tagging and grouping
    expect(paths['/api/events'].get.tags).toContain('Events');
    expect(paths['/api/events'].post.tags).toContain('Events');
    expect(paths['/api/events/moderation'].get.tags).toContain('Admin');
    expect(paths['/api/events/{id}/moderate'].post.tags).toContain('Admin');

    // 3. Verify component schemas
    const schemas = res.body.components.schemas;
    expect(schemas.Event).toBeDefined();
    expect(schemas.EventResponse).toBeDefined();
    expect(schemas.EventListResponse).toBeDefined();
    expect(schemas.CreateEventRequest).toBeDefined();
    expect(schemas.UpdateEventRequest).toBeDefined();
    expect(schemas.CancelEventRequest).toBeDefined();
    expect(schemas.ModerateEventRequest).toBeDefined();
  });
});

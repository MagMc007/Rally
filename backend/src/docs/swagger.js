import swaggerUi from 'swagger-ui-express';

export const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Rally Event Management & Ticketing API',
    version: '1.0.0',
    description:
      'Backend API for the Rally smart event management and ticketing platform. Built with Express, Prisma ORM, PostgreSQL, and Supabase Authentication.',
    contact: {
      name: 'Rally Engineering Team',
      email: 'admin@rally.events',
    },
  },
  servers: [
    {
      url: 'http://localhost:5000',
      description: 'Local Development Server',
    },
  ],
  tags: [
    {
      name: 'Auth',
      description: 'Authentication and session verification endpoints',
    },
    {
      name: 'Users',
      description: 'User profile management and public directory projections',
    },
    {
      name: 'Organizers',
      description: 'Organizer onboarding, verification claims, and status management',
    },
    {
      name: 'Events',
      description: 'Event creation, public search & discovery, lifecycle management, and moderation',
    },
    {
      name: 'Tickets',
      description: 'Ticket tier creation, inventory allocation, and pricing management',
    },
    {
      name: 'Orders',
      description: 'Order placement, 10-minute inventory holds, order history, and cancellation',
    },
    {
      name: 'Payments',
      description: 'Chapa hosted payment checkout initialization, payment status verification, and webhook callbacks',
    },
    {
      name: 'Admin',
      description: 'Administrative operations, role governance, and platform management',
    },
    {
      name: 'Notifications',
      description: 'Transactional email notification dispatching and delivery tracking',
    },
    {
      name: 'System',
      description: 'Health checks and platform diagnostics',
    },
  ],
  paths: {
    '/health': {
      get: {
        tags: ['System'],
        summary: 'System health check and database ping',
        description:
          'Verifies service liveliness and active database connectivity via a raw query ping.',
        responses: {
          200: {
            description: 'Service is healthy and database is connected',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/HealthResponse',
                },
              },
            },
          },
          503: {
            description: 'Service unavailable or database unreachable',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/ErrorEnvelope',
                },
              },
            },
          },
        },
      },
    },
    '/': {
      get: {
        tags: ['System'],
        summary: 'API metadata and version information',
        responses: {
          200: {
            description: 'API information',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: {
                      type: 'object',
                      properties: {
                        name: { type: 'string', example: 'Rally API' },
                        version: { type: 'string', example: '1.0.0' },
                        status: { type: 'string', example: 'operational' },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/api/auth/signup': {
      post: {
        tags: ['Auth'],
        summary: 'Register a new user account',
        description:
          'Creates a new user identity in Supabase Auth, provisions their record in PostgreSQL, and establishes httpOnly session cookies.',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: {
                    type: 'string',
                    format: 'email',
                    example: 'jane.doe@example.com',
                  },
                  password: {
                    type: 'string',
                    format: 'password',
                    minLength: 6,
                    example: 'securePassword123',
                  },
                  name: {
                    type: 'string',
                    example: 'Jane Doe',
                    description: 'Optional display name (defaults to email username if omitted)',
                  },
                  phone: {
                    type: 'string',
                    example: '+1234567890',
                    description: 'Optional contact phone number stored in Supabase auth.users',
                  },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: 'User registered successfully',
            headers: {
              'Set-Cookie': {
                description: 'Sets httpOnly access_token and refresh_token cookies',
                schema: {
                  type: 'string',
                  example: 'access_token=eyJ...; Path=/; HttpOnly; SameSite=Lax',
                },
              },
            },
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: {
                      type: 'object',
                      properties: {
                        user: { $ref: '#/components/schemas/UserProfile' },
                      },
                    },
                    message: { type: 'string', example: 'User registered successfully' },
                  },
                },
              },
            },
          },
          400: {
            description: 'Validation failed (e.g. invalid email or password too short)',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          409: {
            description: 'User with this email already exists',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          429: { $ref: '#/components/responses/RateLimitExceeded' },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Authenticate user credentials',
        description:
          'Verifies user credentials against Supabase Auth, synchronizes their profile, and attaches httpOnly session cookies (access_token and refresh_token).',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: {
                    type: 'string',
                    format: 'email',
                    example: 'jane.doe@example.com',
                  },
                  password: {
                    type: 'string',
                    format: 'password',
                    example: 'securePassword123',
                  },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Logged in successfully',
            headers: {
              'Set-Cookie': {
                description: 'Sets httpOnly access_token and refresh_token cookies',
                schema: {
                  type: 'string',
                  example: 'access_token=eyJ...; Path=/; HttpOnly; SameSite=Lax',
                },
              },
            },
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: {
                      type: 'object',
                      properties: {
                        user: { $ref: '#/components/schemas/UserProfile' },
                      },
                    },
                    message: { type: 'string', example: 'Logged in successfully' },
                  },
                },
              },
            },
          },
          400: {
            description: 'Missing email or password',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          401: {
            description: 'Invalid email or password',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          429: { $ref: '#/components/responses/RateLimitExceeded' },
        },
      },
    },
    '/api/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Refresh session cookies and rotate tokens',
        description:
          'Uses the httpOnly refresh_token cookie (or request body) to obtain a new access_token and a rotated refresh_token from Supabase Auth.',
        requestBody: {
          required: false,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  refreshToken: {
                    type: 'string',
                    description: 'Optional refresh token if not provided in cookie',
                    example: 'd1964147-38e6-4279-9943-98285fb702ec',
                  },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Session refreshed successfully with rotated tokens',
            headers: {
              'Set-Cookie': {
                description: 'Sets updated httpOnly access_token and rotated refresh_token cookies',
                schema: {
                  type: 'string',
                  example: 'access_token=eyJ...; Path=/; HttpOnly; SameSite=Lax',
                },
              },
            },
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: {
                      type: 'object',
                      properties: {
                        user: { $ref: '#/components/schemas/UserProfile' },
                      },
                    },
                    message: { type: 'string', example: 'Session refreshed successfully' },
                  },
                },
              },
            },
          },
          401: {
            description: 'Invalid, missing, or expired refresh token',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          429: { $ref: '#/components/responses/RateLimitExceeded' },
        },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Current authenticated user profile',
        description:
          'Resolves the authenticated user from the Supabase Bearer token. Triggers an idempotent synchronization upsert into the application schema if the user row is missing.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        responses: {
          200: {
            description: 'Authenticated user profile retrieved successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: { $ref: '#/components/schemas/UserProfile' },
                  },
                },
              },
            },
          },
          401: {
            description: 'Missing, malformed, or expired Bearer token',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/auth/session': {
      post: {
        tags: ['Auth'],
        summary: 'Establish session cookies',
        description:
          'Receives Supabase access and refresh tokens from the client and sets secure, httpOnly session cookies (access_token and optionally refresh_token).',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['accessToken'],
                properties: {
                  accessToken: {
                    type: 'string',
                    description: 'Supabase JWT access token',
                    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
                  },
                  refreshToken: {
                    type: 'string',
                    description: 'Supabase refresh token (optional)',
                    example: 'd1964147-38e6-4279-9943-98285fb702ec',
                  },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Session cookies set successfully',
            headers: {
              'Set-Cookie': {
                description: 'Sets httpOnly access_token and refresh_token cookies',
                schema: {
                  type: 'string',
                  example: 'access_token=eyJ...; Path=/; HttpOnly; SameSite=Lax',
                },
              },
            },
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string', example: 'Session cookie set' },
                  },
                },
              },
            },
          },
          400: {
            description: 'Access token is required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Clear session cookies and log out',
        description: 'Clears the access_token and refresh_token session cookies.',
        responses: {
          200: {
            description: 'Logged out successfully',
            headers: {
              'Set-Cookie': {
                description: 'Clears access_token and refresh_token cookies',
                schema: {
                  type: 'string',
                  example: 'access_token=; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT',
                },
              },
            },
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string', example: 'Logged out successfully' },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/api/users/me': {
      get: {
        tags: ['Users'],
        summary: 'Retrieve own profile',
        description:
          'Returns the full private profile of the currently authenticated user, including their verified email.',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'Profile retrieved successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: { $ref: '#/components/schemas/UserProfile' },
                  },
                },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
      patch: {
        tags: ['Users'],
        summary: 'Update own profile',
        description:
          'Updates display name and unique username. The username is validated to be 3–30 lowercase alphanumeric characters and checked for uniqueness.',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/UpdateProfileRequest' },
            },
          },
        },
        responses: {
          200: {
            description: 'Profile updated successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: { $ref: '#/components/schemas/UserProfile' },
                  },
                },
              },
            },
          },
          400: {
            description: 'Validation failed (e.g. invalid username regex or empty body)',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          409: {
            description: 'Username is already taken by another account',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/users/{id}': {
      get: {
        tags: ['Users'],
        summary: 'Get public user profile',
        description:
          'Retrieves a public user projection by UUID. Excludes email, internal metadata, and credentials.',
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'User primary key UUID',
            schema: {
              type: 'string',
              format: 'uuid',
              example: '33333333-3333-3333-3333-333333333333',
            },
          },
        ],
        responses: {
          200: {
            description: 'Public profile projection',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: { $ref: '#/components/schemas/PublicUserProfile' },
                  },
                },
              },
            },
          },
          400: {
            description: 'Invalid UUID format in URL parameter',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          404: {
            description: 'User not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/users': {
      get: {
        tags: ['Admin'],
        summary: 'List users with filters and pagination',
        description:
          'Administrative endpoint returning user accounts. Supports case-insensitive searching on name or username, role filtering, and standard pagination.',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'role',
            in: 'query',
            required: false,
            description: 'Filter by role',
            schema: {
              type: 'string',
              enum: ['USER', 'ORGANIZER', 'ADMIN'],
            },
          },
          {
            name: 'search',
            in: 'query',
            required: false,
            description: 'Case-insensitive substring search for name or username',
            schema: { type: 'string' },
          },
          {
            name: 'page',
            in: 'query',
            required: false,
            description: 'Page index (1-based)',
            schema: { type: 'integer', default: 1, minimum: 1 },
          },
          {
            name: 'limit',
            in: 'query',
            required: false,
            description: 'Number of items per page',
            schema: { type: 'integer', default: 20, minimum: 1, maximum: 100 },
          },
        ],
        responses: {
          200: {
            description: 'Paginated user list',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: {
                      type: 'array',
                      items: { $ref: '#/components/schemas/UserListItem' },
                    },
                    meta: { $ref: '#/components/schemas/PaginationMeta' },
                  },
                },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Access forbidden: Administrator privileges required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/users/{id}/role': {
      patch: {
        tags: ['Admin'],
        summary: 'Change user role',
        description:
          'Updates the role of a target user. Executed within an atomic database transaction. Prevents demoting the last remaining active administrator (returns 409 Conflict). Generates an audit log.',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'Target user UUID',
            schema: {
              type: 'string',
              format: 'uuid',
              example: '44444444-4444-4444-4444-444444444444',
            },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/UpdateRoleRequest' },
            },
          },
        },
        responses: {
          200: {
            description: 'User role updated successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: {
                      type: 'object',
                      properties: {
                        id: { type: 'string', format: 'uuid' },
                        name: { type: 'string' },
                        username: { type: 'string', nullable: true },
                        role: {
                          type: 'string',
                          enum: ['USER', 'ORGANIZER', 'ADMIN'],
                        },
                        updatedAt: { type: 'string', format: 'date-time' },
                      },
                    },
                  },
                },
              },
            },
          },
          400: {
            description: 'Validation error (invalid UUID or role enum value)',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Access forbidden: Administrator privileges required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          404: {
            description: 'Target user not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          409: {
            description: 'Cannot demote the last remaining administrator',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/notifications/test': {
      post: {
        tags: ['Notifications', 'Admin'],
        summary: 'Enqueue test transactional email notification (Admin only, non-production)',
        description:
          'Enqueues a test transactional notification to the background worker queue. Available exclusively to administrators in development/testing environments.',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/SendTestNotificationRequest',
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Notification enqueued successfully',
            content: {
              'application/json': {
                schema: {
                  $ref: '#/components/schemas/SendTestNotificationResponse',
                },
              },
            },
          },
          400: {
            description: 'Invalid request payload or template identifier',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          401: {
            description: 'Authentication token missing or invalid',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden: Insufficient privileges (ADMIN required) or called in production',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/organizers/apply': {
      post: {
        tags: ['Organizers'],
        summary: 'Submit organizer verification application',
        description:
          'Submits an application to obtain the organizer role. If previously rejected, re-submits and resets status to PENDING.',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ApplyOrganizerRequest' },
            },
          },
        },
        responses: {
          201: {
            description: 'Application submitted successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/OrganizerVerificationResponse' },
              },
            },
          },
          400: {
            description: 'Validation failed for submitted payload',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          409: {
            description: 'Conflict: Non-USER role or duplicate pending application',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          429: { $ref: '#/components/responses/RateLimitExceeded' },
        },
      },
    },
    '/api/organizers/application': {
      get: {
        tags: ['Organizers'],
        summary: 'Get own organizer verification application',
        description:
          'Retrieves the current authenticated user’s own organizer verification application and review state.',
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: 'Verification application retrieved successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/OrganizerVerificationResponse' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          404: {
            description: 'No verification application found for current user',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/organizers/dashboard': {
      get: {
        tags: ['Organizers'],
        summary: 'Organizer dashboard summary and totals across all events',
        description:
          'Retrieves cross-event sales metrics, ticket sales volume, upcoming published events count, and financial totals for an organizer.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        responses: {
          200: {
            description: 'Dashboard metrics retrieved successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/OrganizerDashboardResponse' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Insufficient permissions (requires ORGANIZER or ADMIN role)',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/organizers/payouts/balance': {
      get: {
        tags: ['Organizers'],
        summary: 'Retrieve live available withdrawal balance',
        description:
          'Computes available payout balance by subtracting processed refunds and active payouts from net sales on completed events.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        responses: {
          200: {
            description: 'Payout balance metrics retrieved successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/PayoutBalanceResponse' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden: Requires ORGANIZER role',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/organizers/payouts': {
      post: {
        tags: ['Organizers'],
        summary: 'Order a self-service payout disbursement',
        description:
          'Submits a withdrawal request using 3-phase execution: in-transaction row lock and balance reservation, gateway transfer dispatch, and completion with email receipt.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/OrderPayoutRequest' },
            },
          },
        },
        responses: {
          201: {
            description: 'Payout request processed successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/PayoutResponse' },
              },
            },
          },
          400: {
            description: 'Validation failed or withdrawal below minimum threshold',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden: Requires ORGANIZER role',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          409: {
            description: 'Conflict: Insufficient available balance',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          429: { $ref: '#/components/responses/RateLimitExceeded' },
        },
      },
      get: {
        tags: ['Organizers'],
        summary: 'List organizer payouts',
        description:
          'Retrieves a paginated list of payout disbursement requests belonging to the authenticated organizer.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          {
            name: 'status',
            in: 'query',
            required: false,
            description: 'Filter by payout status',
            schema: {
              type: 'string',
              enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'],
            },
          },
          {
            name: 'from',
            in: 'query',
            required: false,
            description: 'Filter by lower creation date bound (ISO 8601)',
            schema: { type: 'string', format: 'date-time' },
          },
          {
            name: 'to',
            in: 'query',
            required: false,
            description: 'Filter by upper creation date bound (ISO 8601)',
            schema: { type: 'string', format: 'date-time' },
          },
          {
            name: 'page',
            in: 'query',
            required: false,
            description: 'Page index (default 1)',
            schema: { type: 'integer', minimum: 1, default: 1 },
          },
          {
            name: 'limit',
            in: 'query',
            required: false,
            description: 'Number of items per page (default 20, max 100)',
            schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
          },
        ],
        responses: {
          200: {
            description: 'Paginated list of organizer payouts',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/OrganizerPayoutsListResponse' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden: Requires ORGANIZER role',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/organizers/payouts/{id}': {
      get: {
        tags: ['Organizers'],
        summary: 'Get single organizer payout details',
        description:
          'Retrieves detailed status and destination banking information for a payout. Ownership is strictly enforced.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'Payout UUID or unique payoutReference',
            schema: { type: 'string' },
          },
        ],
        responses: {
          200: {
            description: 'Payout details retrieved successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/PayoutResponse' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden: You do not own this payout record',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          404: {
            description: 'Payout not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/organizers/payouts/{id}/verify': {
      post: {
        tags: ['Organizers'],
        summary: 'Re-verify live gateway payout status',
        description:
          'Queries the payment gateway directly to verify and settle any pending or processing payout disbursement.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'Payout UUID or unique payoutReference',
            schema: { type: 'string' },
          },
        ],
        responses: {
          200: {
            description: 'Payout status verified and updated successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/PayoutResponse' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden: You do not own this payout record',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          404: {
            description: 'Payout not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/organizers/payouts/webhook': {
      post: {
        tags: ['Organizers'],
        summary: 'Payment gateway payout webhook callback',
        description:
          'Receives asynchronous transfer status notifications from Chapa. Authenticated cryptographically using HMAC-SHA256 signature in the x-chapa-signature header.',
        parameters: [
          {
            name: 'x-chapa-signature',
            in: 'header',
            required: true,
            description: 'HMAC-SHA256 signature computed using webhook secret',
            schema: { type: 'string' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['reference'],
                properties: {
                  reference: { type: 'string', example: 'PO-20261109-1234' },
                  status: { type: 'string', example: 'success' },
                  event: { type: 'string', example: 'transfer.success' },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Webhook processed successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: { type: 'object' },
                  },
                },
              },
            },
          },
          401: {
            description: 'Invalid or missing webhook signature',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Webhook source IP is not in CHAPA_WEBHOOK_IPS allowlist',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/payouts/webhook': {
      post: {
        tags: ['Organizers'],
        summary: 'Payout webhook callback alias',
        description:
          'Gateway alias for organizer payout transfer status notifications. Authenticated via HMAC-SHA256 signature in the x-chapa-signature header.',
        parameters: [
          {
            name: 'x-chapa-signature',
            in: 'header',
            required: true,
            description: 'HMAC-SHA256 signature computed using webhook secret',
            schema: { type: 'string' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['reference'],
                properties: {
                  reference: { type: 'string', example: 'PO-20261109-1234' },
                  status: { type: 'string', example: 'success' },
                  event: { type: 'string', example: 'transfer.success' },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Webhook processed successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: { type: 'object' },
                  },
                },
              },
            },
          },
          401: {
            description: 'Invalid or missing webhook signature',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Webhook source IP is not in CHAPA_WEBHOOK_IPS allowlist',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/organizers/applications': {
      get: {
        tags: ['Admin'],
        summary: 'List organizer verification applications',
        description:
          'Retrieves a paginated list of verification applications with optional status filtering. Accessible only by platform administrators.',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'status',
            in: 'query',
            description: 'Filter applications by review status',
            schema: {
              $ref: '#/components/schemas/VerificationStatus',
            },
          },
          {
            name: 'page',
            in: 'query',
            description: '1-based page number',
            schema: { type: 'integer', default: 1, minimum: 1 },
          },
          {
            name: 'limit',
            in: 'query',
            description: 'Maximum items per page',
            schema: { type: 'integer', default: 20, minimum: 1, maximum: 100 },
          },
        ],
        responses: {
          200: {
            description: 'Paginated applications list retrieved successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/OrganizerVerificationListResponse' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden: Admin privilege required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/organizers/applications/{id}': {
      get: {
        tags: ['Admin'],
        summary: 'View organizer verification application details',
        description:
          'Retrieves detailed information for a specific verification application, including applicant profile and review status.',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'Verification application UUID',
            schema: { type: 'string', format: 'uuid' },
          },
        ],
        responses: {
          200: {
            description: 'Application details retrieved successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/OrganizerVerificationResponse' },
              },
            },
          },
          400: {
            description: 'Invalid UUID format',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden: Admin privilege required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          404: {
            description: 'Application not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/organizers/applications/{id}/approve': {
      patch: {
        tags: ['Admin'],
        summary: 'Approve organizer verification application',
        description:
          'Approves a pending verification application, atomically promotes the applicant account to the ORGANIZER role, and dispatches confirmation email.',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'Verification application UUID',
            schema: { type: 'string', format: 'uuid' },
          },
        ],
        responses: {
          200: {
            description: 'Application approved and user promoted to ORGANIZER',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/OrganizerVerificationResponse' },
              },
            },
          },
          400: {
            description: 'Invalid UUID format',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden: Admin privilege required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          404: {
            description: 'Application not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          409: {
            description: 'Application is not in PENDING state or has already been resolved',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/organizers/applications/{id}/reject': {
      patch: {
        tags: ['Admin'],
        summary: 'Reject organizer verification application',
        description:
          'Rejects a pending verification application with a mandatory moderation reason and dispatches notification email.',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'Verification application UUID',
            schema: { type: 'string', format: 'uuid' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/RejectOrganizerRequest' },
            },
          },
        },
        responses: {
          200: {
            description: 'Application rejected with reason recorded',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/OrganizerVerificationResponse' },
              },
            },
          },
          400: {
            description: 'Validation failed or missing rejectionReason',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden: Admin privilege required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          404: {
            description: 'Application not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          409: {
            description: 'Application is not in PENDING state or has already been resolved',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/events': {
      get: {
        tags: ['Events'],
        summary: 'Discover public events or list created events',
        description:
          'Dual-purpose event listing and discovery endpoint:\n\n' +
          '• **Public Discovery Mode (Default)**: Retrieves publicly discoverable events across all organizers with keyword full-text search, category, location, and date range filters. Only active events (PUBLISHED, CLOSED, COMPLETED) are returned.\n\n' +
          '• **Organizer Personal Events Mode (?mine=true)**: When mine=true is provided with organizer credentials (session cookie or Bearer token), returns only events created by the authenticated organizer. Includes all lifecycle states (DRAFT, PUBLISHED, CLOSED, CANCELLED, COMPLETED), ordered by newest first.',
        security: [{}, { bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          {
            name: 'search',
            in: 'query',
            description: 'Keyword search query matching title or description',
            schema: { type: 'string' },
            example: 'tech conference',
          },
          {
            name: 'category',
            in: 'query',
            description: 'Filter events by category',
            schema: {
              type: 'string',
              enum: [
                'CONFERENCE',
                'WORKSHOP',
                'CONCERT',
                'MUSIC',
                'TECHNOLOGY',
                'BUSINESS',
                'ARTS',
                'EXHIBITION',
                'SPORTS',
                'NETWORKING',
                'COMMUNITY',
                'EDUCATION',
                'ENTERTAINMENT',
                'OTHER',
              ],
            },
            example: 'TECHNOLOGY',
          },
          {
            name: 'city',
            in: 'query',
            description: 'Filter events by city name (case-insensitive substring match)',
            schema: { type: 'string' },
            example: 'Addis Ababa',
          },
          {
            name: 'venue',
            in: 'query',
            description: 'Filter events by venue name (case-insensitive substring match)',
            schema: { type: 'string' },
            example: 'Millennium Hall',
          },
          {
            name: 'location',
            in: 'query',
            description: 'Substring match against event location venue or city (legacy fallback)',
            schema: { type: 'string' },
            example: 'Addis Ababa',
          },
          {
            name: 'startDate',
            in: 'query',
            description: 'Minimum event start datetime',
            schema: { type: 'string', format: 'date-time' },
            example: '2026-11-01T00:00:00.000Z',
          },
          {
            name: 'endDate',
            in: 'query',
            description: 'Maximum event start datetime',
            schema: { type: 'string', format: 'date-time' },
            example: '2026-11-30T23:59:59.000Z',
          },
          {
            name: 'status',
            in: 'query',
            description: 'Event status filter (public calls support PUBLISHED, CLOSED, COMPLETED)',
            schema: {
              type: 'string',
              enum: ['DRAFT', 'PUBLISHED', 'CLOSED', 'CANCELLED', 'COMPLETED'],
            },
            example: 'PUBLISHED',
          },
          {
            name: 'mine',
            in: 'query',
            description:
              'Filter events created exclusively by the authenticated organizer (requires ORGANIZER or ADMIN role via session cookie or Bearer token). When true, returns all drafts, published, and cancelled events for the caller.',
            schema: { type: 'boolean', default: false },
            example: true,
          },
          {
            name: 'page',
            in: 'query',
            description: 'Page number for pagination',
            schema: { type: 'integer', minimum: 1, default: 1 },
            example: 1,
          },
          {
            name: 'limit',
            in: 'query',
            description: 'Items per page',
            schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
            example: 20,
          },
        ],
        responses: {
          200: {
            description: 'Events discovered successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/EventListResponse' },
              },
            },
          },
          400: {
            description: 'Validation error',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          401: {
            description: 'Unauthorized when querying ?mine=true without authentication',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden when querying ?mine=true without organizer role',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          429: { $ref: '#/components/responses/RateLimitExceeded' },
        },
      },
      post: {
        tags: ['Events'],
        summary: 'Create a new event',
        description:
          'Creates a new event in DRAFT status. Caller must possess the ORGANIZER role. Records audit log and dispatches organizer confirmation email.',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/CreateEventRequest' },
            },
          },
        },
        responses: {
          201: {
            description: 'Event created successfully in DRAFT status',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/EventResponse' },
              },
            },
          },
          400: {
            description: 'Validation error (e.g. invalid date order, missing required fields)',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          401: {
            description: 'Unauthorized',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden - requires ORGANIZER or ADMIN role',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/events/moderation': {
      get: {
        tags: ['Admin', 'Events'],
        summary: 'List events requiring administrative moderation',
        description:
          'Lists flagged or review-pending events for administrative oversight. Restricted to platform administrators.',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'status',
            in: 'query',
            description: 'Filter by specific moderation status',
            schema: {
              type: 'string',
              enum: ['APPROVED', 'FLAGGED', 'REMOVED'],
            },
            example: 'FLAGGED',
          },
          {
            name: 'page',
            in: 'query',
            schema: { type: 'integer', minimum: 1, default: 1 },
            example: 1,
          },
          {
            name: 'limit',
            in: 'query',
            schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
            example: 20,
          },
        ],
        responses: {
          200: {
            description: 'Moderation queue events retrieved successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/EventModerationListResponse' },
              },
            },
          },
          401: {
            description: 'Unauthorized',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden - requires ADMIN role',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/events/{id}': {
      get: {
        tags: ['Events'],
        summary: 'Retrieve event details',
        description:
          'Retrieves detailed event information. DRAFT, CANCELLED, or REMOVED events can only be viewed by the owning organizer or platform administrators.',
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'Event UUID',
            schema: { type: 'string', format: 'uuid' },
            example: '55555555-5555-5555-5555-555555555555',
          },
        ],
        responses: {
          200: {
            description: 'Event details retrieved successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/EventResponse' },
              },
            },
          },
          400: {
            description: 'Invalid UUID parameter',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          404: {
            description: 'Event not found or not viewable by caller',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          429: { $ref: '#/components/responses/RateLimitExceeded' },
        },
      },
      patch: {
        tags: ['Events'],
        summary: 'Edit event details',
        description:
          'Modifies event details. Caller must be the event owner or platform administrator. Dangerous edits on published events are audited, while edits to cancelled or completed events are rejected.',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'Event UUID',
            schema: { type: 'string', format: 'uuid' },
            example: '55555555-5555-5555-5555-555555555555',
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/UpdateEventRequest' },
            },
          },
        },
        responses: {
          200: {
            description: 'Event updated successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/EventResponse' },
              },
            },
          },
          400: {
            description: 'Validation error',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          401: {
            description: 'Unauthorized',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden - caller does not own the event',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          404: {
            description: 'Event not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          409: {
            description: 'Conflict - event is already cancelled or completed',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
      delete: {
        tags: ['Events'],
        summary: 'Delete draft event',
        description:
          'Permanently deletes an event in DRAFT status. Active, published, or sold events cannot be deleted and must be cancelled instead.',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'Event UUID',
            schema: { type: 'string', format: 'uuid' },
            example: '55555555-5555-5555-5555-555555555555',
          },
        ],
        responses: {
          200: {
            description: 'Event deleted successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/EventDeleteResponse' },
              },
            },
          },
          400: {
            description: 'Invalid UUID format',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          401: {
            description: 'Unauthorized',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden - caller does not own the event',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          404: {
            description: 'Event not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          409: {
            description: 'Conflict - only draft events can be deleted',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/events/{id}/publish': {
      post: {
        tags: ['Events'],
        summary: 'Publish event',
        description:
          'Atomically publishes an event, transitioning status from DRAFT to PUBLISHED. Event start time must be in the future.',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'Event UUID',
            schema: { type: 'string', format: 'uuid' },
            example: '55555555-5555-5555-5555-555555555555',
          },
        ],
        responses: {
          200: {
            description: 'Event published successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/EventResponse' },
              },
            },
          },
          400: {
            description: 'Invalid UUID format',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          401: {
            description: 'Unauthorized',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden - caller does not own the event',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          404: {
            description: 'Event not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          409: {
            description: 'Conflict - event starts in the past or is not in DRAFT status',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/events/{id}/cancel': {
      post: {
        tags: ['Events'],
        summary: 'Cancel event',
        description:
          'Cancels an event and triggers transactional cancellation cascade hooks. Caller must be the event owner or platform administrator.',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'Event UUID',
            schema: { type: 'string', format: 'uuid' },
            example: '55555555-5555-5555-5555-555555555555',
          },
        ],
        requestBody: {
          required: false,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/CancelEventRequest' },
            },
          },
        },
        responses: {
          200: {
            description: 'Event cancelled successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/EventResponse' },
              },
            },
          },
          400: {
            description: 'Validation error',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          401: {
            description: 'Unauthorized',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden - caller does not own the event',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          404: {
            description: 'Event not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          409: {
            description: 'Conflict - event is already cancelled or completed',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/events/{id}/moderate': {
      post: {
        tags: ['Admin', 'Events'],
        summary: 'Moderate event status',
        description:
          'Applies an administrative moderation action (APPROVE, REMOVE, or FLAG) to an event with mandatory reason logging.',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'Event UUID',
            schema: { type: 'string', format: 'uuid' },
            example: '55555555-5555-5555-5555-555555555555',
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ModerateEventRequest' },
            },
          },
        },
        responses: {
          200: {
            description: 'Event moderation action applied successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/EventResponse' },
              },
            },
          },
          400: {
            description: 'Validation error (e.g. missing reason when flagging or removing)',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          401: {
            description: 'Unauthorized',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden - requires ADMIN role',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          404: {
            description: 'Event not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/events/{id}/sales': {
      get: {
        tags: ['Organizers', 'Events'],
        summary: 'Retrieve per-event sales breakdown and revenue aggregates',
        description:
          'Retrieves event-scoped financial analytics including gross revenue, platform commission, net revenue, ticket tier capacities and sales, and refund summaries with optional date range boundaries. Accessible by the owning organizer or platform administrators.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'Event UUID',
            schema: { type: 'string', format: 'uuid' },
          },
          {
            name: 'from',
            in: 'query',
            required: false,
            description: 'Lower boundary ISO 8601 datetime',
            schema: { type: 'string', format: 'date-time' },
          },
          {
            name: 'to',
            in: 'query',
            required: false,
            description: 'Upper boundary ISO 8601 datetime',
            schema: { type: 'string', format: 'date-time' },
          },
        ],
        responses: {
          200: {
            description: 'Event sales figures retrieved successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/EventSalesResponse' },
              },
            },
          },
          400: {
            description: 'Validation error (e.g. invalid UUID format or from > to)',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden (caller does not own this event and is not an administrator)',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          404: {
            description: 'Event not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/events/{id}/attendees': {
      get: {
        tags: ['Organizers', 'Events'],
        summary: 'List event attendees with search and filtering',
        description:
          'Retrieves a paginated list of attendees and issued tickets for an event. Supports filtering by ticket tier, status, check-in completion, and text search across attendee name, username, or ticket code. Accessible by the owning organizer or platform administrators.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'Event UUID',
            schema: { type: 'string', format: 'uuid' },
          },
          {
            name: 'page',
            in: 'query',
            required: false,
            description: 'Page index (1-based, default 1)',
            schema: { type: 'integer', default: 1, minimum: 1 },
          },
          {
            name: 'limit',
            in: 'query',
            required: false,
            description: 'Items per page (default 20, max 100)',
            schema: { type: 'integer', default: 20, minimum: 1, maximum: 100 },
          },
          {
            name: 'search',
            in: 'query',
            required: false,
            description: 'Search string across attendee name, username, or ticket code',
            schema: { type: 'string' },
          },
          {
            name: 'ticketTypeId',
            in: 'query',
            required: false,
            description: 'Filter by ticket tier UUID',
            schema: { type: 'string', format: 'uuid' },
          },
          {
            name: 'status',
            in: 'query',
            required: false,
            description: 'Filter by ticket status',
            schema: { type: 'string', enum: ['VALID', 'USED', 'CANCELLED'] },
          },
          {
            name: 'checkedIn',
            in: 'query',
            required: false,
            description: 'Filter by check-in completion status',
            schema: { type: 'boolean' },
          },
        ],
        responses: {
          200: {
            description: 'Attendee roster retrieved successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/EventAttendeesResponse' },
              },
            },
          },
          400: {
            description: 'Validation error (e.g. invalid UUID format or invalid query parameter)',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden (caller does not own this event and is not an administrator)',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          404: {
            description: 'Event not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/events/{id}/attendees/export': {
      get: {
        tags: ['Organizers', 'Events'],
        summary: 'Export event attendee list as CSV',
        description:
          'Streams a spreadsheet-ready RFC 4180 CSV export of event attendees using memory-bounded cursor chunking. Features formula injection protection and a UTF-8 BOM for Microsoft Excel compatibility. Accessible by the owning organizer or platform administrators.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'Event UUID',
            schema: { type: 'string', format: 'uuid' },
          },
          {
            name: 'search',
            in: 'query',
            required: false,
            description: 'Search string across attendee name, username, or ticket code',
            schema: { type: 'string' },
          },
          {
            name: 'ticketTypeId',
            in: 'query',
            required: false,
            description: 'Filter by ticket tier UUID',
            schema: { type: 'string', format: 'uuid' },
          },
          {
            name: 'status',
            in: 'query',
            required: false,
            description: 'Filter by ticket status',
            schema: { type: 'string', enum: ['VALID', 'USED', 'CANCELLED'] },
          },
          {
            name: 'checkedIn',
            in: 'query',
            required: false,
            description: 'Filter by check-in completion status',
            schema: { type: 'boolean' },
          },
        ],
        responses: {
          200: {
            description: 'CSV document attachment stream with UTF-8 BOM',
            content: {
              'text/csv': {
                schema: { type: 'string', format: 'binary' },
              },
            },
          },
          400: {
            description: 'Validation error (e.g. invalid UUID format)',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden (caller does not own this event and is not an administrator)',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          404: {
            description: 'Event not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/events/{id}/analytics': {
      get: {
        tags: ['Organizers', 'Events'],
        summary: 'Retrieve event analytics, check-in rates, and daily sales trends',
        description:
          'Provides key event performance indicators including check-in percentage, ticket sell-through rate, order conversion proxies, and daily sales aggregation buckets over time. Accessible by the owning organizer or platform administrators.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'Event UUID',
            schema: { type: 'string', format: 'uuid' },
          },
          {
            name: 'from',
            in: 'query',
            required: false,
            description: 'Lower boundary ISO 8601 datetime',
            schema: { type: 'string', format: 'date-time' },
          },
          {
            name: 'to',
            in: 'query',
            required: false,
            description: 'Upper boundary ISO 8601 datetime',
            schema: { type: 'string', format: 'date-time' },
          },
        ],
        responses: {
          200: {
            description: 'Event analytics metrics retrieved successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/EventAnalyticsResponse' },
              },
            },
          },
          400: {
            description: 'Validation error (e.g. invalid UUID format or from > to)',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden (caller does not own this event and is not an administrator)',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          404: {
            description: 'Event not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/events/{eventId}/ticket-types': {
        post: {
          tags: ['Tickets'],
          summary: 'Create a new ticket tier for an event',
          description:
            'Configures a new sellable ticket tier with defined price, capacity quantity, and individual purchase limits. Requires verified Organizer ownership or Admin privilege.',
          security: [{ bearerAuth: [] }],
          parameters: [
            {
              name: 'eventId',
              in: 'path',
              required: true,
              description: 'Target Event UUID',
              schema: { type: 'string', format: 'uuid' },
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/CreateTicketTypeRequest' },
              },
            },
          },
          responses: {
            201: {
              description: 'Ticket type created successfully',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/TicketTypeEnvelope' },
                },
              },
            },
            400: {
              description: 'Validation error or invalid capacity/pricing format',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ErrorEnvelope' },
                },
              },
            },
            401: {
              description: 'Authentication missing or invalid token',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ErrorEnvelope' },
                },
              },
            },
            403: {
              description: 'Forbidden - caller does not own the event',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ErrorEnvelope' },
                },
              },
            },
            404: {
              description: 'Event not found',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ErrorEnvelope' },
                },
              },
            },
            409: {
              description: 'Conflict - event is cancelled or completed',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ErrorEnvelope' },
                },
              },
            },
          },
        },
        get: {
          tags: ['Tickets'],
          summary: 'List ticket tiers configured for an event',
          description:
            'Lists all ticket tiers for an event, computing live availability. Accessible publicly for PUBLISHED events, or restricted to the organizer/admin for DRAFT events.',
          parameters: [
            {
              name: 'eventId',
              in: 'path',
              required: true,
              description: 'Target Event UUID',
              schema: { type: 'string', format: 'uuid' },
            },
          ],
          responses: {
            200: {
              description: 'List of ticket tiers with availability metrics',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/TicketTypeListEnvelope' },
                },
              },
            },
            404: {
              description: 'Event not found or draft event hidden from public',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ErrorEnvelope' },
                },
              },
            },
            429: { $ref: '#/components/responses/RateLimitExceeded' },
          },
        },
      },
      '/api/ticket-types/{id}': {
        patch: {
          tags: ['Tickets'],
          summary: "Update an existing ticket tier's attributes",
          description:
            'Modifies tier name, description, price, total capacity quantity, or purchase limits. Reducing capacity acquires a row lock and ensures quantity is not reduced below sold_quantity.',
          security: [{ bearerAuth: [] }],
          parameters: [
            {
              name: 'id',
              in: 'path',
              required: true,
              description: 'Ticket Type UUID',
              schema: { type: 'string', format: 'uuid' },
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/UpdateTicketTypeRequest' },
              },
            },
          },
          responses: {
            200: {
              description: 'Ticket type updated successfully',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/TicketTypeEnvelope' },
                },
              },
            },
            400: {
              description: 'Validation failed or capacity reduction below sold quantity',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ErrorEnvelope' },
                },
              },
            },
            401: {
              description: 'Authentication missing or invalid token',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ErrorEnvelope' },
                },
              },
            },
            403: {
              description: 'Forbidden - caller does not own the associated event',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ErrorEnvelope' },
                },
              },
            },
            404: {
              description: 'Ticket type not found',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ErrorEnvelope' },
                },
              },
            },
            409: {
              description: 'Conflict - event is cancelled or completed',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ErrorEnvelope' },
                },
              },
            },
          },
        },
        delete: {
          tags: ['Tickets'],
          summary: 'Remove an unsold ticket tier',
          description:
            'Deletes a ticket tier. Rejects deletion if any tickets have been purchased or held (sold_quantity > 0).',
          security: [{ bearerAuth: [] }],
          parameters: [
            {
              name: 'id',
              in: 'path',
              required: true,
              description: 'Ticket Type UUID',
              schema: { type: 'string', format: 'uuid' },
            },
          ],
          responses: {
            200: {
              description: 'Ticket tier deleted successfully',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      success: { type: 'boolean', example: true },
                      data: {
                        type: 'object',
                        properties: {
                          message: { type: 'string', example: 'Ticket type deleted successfully' },
                        },
                      },
                    },
                  },
                },
              },
            },
            401: {
              description: 'Authentication missing or invalid token',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ErrorEnvelope' },
                },
              },
            },
            403: {
              description: 'Forbidden - caller does not own the associated event',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ErrorEnvelope' },
                },
              },
            },
            404: {
              description: 'Ticket type not found',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ErrorEnvelope' },
                },
              },
            },
            409: {
              description: 'Conflict - cannot delete tier with sold tickets or cancelled event',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ErrorEnvelope' },
                },
              },
            },
          },
        },
      },
    '/api/tickets': {
      get: {
        tags: ['Tickets'],
        summary: "List authenticated user's purchased tickets",
        description:
          "Retrieves a paginated list of tickets owned by the current user with optional filtering by status and event ID.",
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'status',
            in: 'query',
            required: false,
            description: 'Filter tickets by lifecycle status',
            schema: { type: 'string', enum: ['VALID', 'USED', 'CANCELLED'] },
          },
          {
            name: 'eventId',
            in: 'query',
            required: false,
            description: 'Filter tickets by associated event UUID',
            schema: { type: 'string', format: 'uuid' },
          },
          {
            name: 'page',
            in: 'query',
            required: false,
            description: 'Page number (default: 1)',
            schema: { type: 'integer', minimum: 1, default: 1 },
          },
          {
            name: 'limit',
            in: 'query',
            required: false,
            description: 'Number of items per page (default: 20, max: 100)',
            schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
          },
        ],
        responses: {
          200: {
            description: 'Tickets retrieved successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/TicketListEnvelope' },
              },
            },
          },
          401: {
            description: 'Authentication missing or invalid token',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/tickets/check-in': {
      post: {
        tags: ['Tickets'],
        summary: 'Gate check-in scanner verification and admission redemption',
        description:
          'Validates a cryptographic HMAC-SHA256 signed QR token and atomically marks the ticket as USED. Rejects double-scans, wrong event admissions, and cancelled passes.',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/TicketCheckInRequest' },
            },
          },
        },
        responses: {
          200: {
            description: 'Ticket successfully verified and checked in',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/TicketCheckInEnvelope' },
              },
            },
          },
          400: {
            description: 'Validation failed, invalid QR signature, or wrong event',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          401: {
            description: 'Authentication missing or invalid token',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden - caller does not own the associated event',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          404: {
            description: 'Not Found - ticket or event does not exist',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          409: {
            description: 'Conflict - ticket already used (double-scan) or ticket cancelled',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          429: { $ref: '#/components/responses/RateLimitExceeded' },
        },
      },
    },
    '/api/tickets/{id}': {
      get: {
        tags: ['Tickets'],
        summary: 'Get ticket pass details by ID',
        description:
          'Retrieves full details for a specific ticket pass. Accessible by the purchasing attendee, the event organizer, or an administrator.',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'Ticket UUID',
            schema: { type: 'string', format: 'uuid' },
          },
        ],
        responses: {
          200: {
            description: 'Ticket retrieved successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/TicketEnvelope' },
              },
            },
          },
          401: {
            description: 'Authentication missing or invalid token',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          404: {
            description: 'Ticket not found or caller lacks permission',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/tickets/{id}/qr': {
      get: {
        tags: ['Tickets'],
        summary: 'Get signed QR code for an active ticket pass',
        description:
          'Retrieves the cryptographic QR code representation for an active ticket pass. Can be rendered as a JSON data URL or streamed directly as binary image/png.',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'Ticket UUID',
            schema: { type: 'string', format: 'uuid' },
          },
          {
            name: 'allowUsed',
            in: 'query',
            required: false,
            description: 'Allow viewing QR code for an already checked-in ticket',
            schema: { type: 'boolean', default: false },
          },
          {
            name: 'format',
            in: 'query',
            required: false,
            description: 'Output format: json (default) with data URL or binary png image',
            schema: { type: 'string', enum: ['json', 'png'], default: 'json' },
          },
        ],
        responses: {
          200: {
            description: 'QR code generated successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/TicketQrEnvelope' },
              },
              'image/png': {
                schema: {
                  type: 'string',
                  format: 'binary',
                  description: 'Binary PNG image data for the QR code',
                },
              },
            },
          },
          401: {
            description: 'Authentication missing or invalid token',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          404: {
            description: 'Ticket not found or caller lacks permission',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          409: {
            description: 'Conflict - ticket is cancelled or already used without allowUsed=true',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/orders': {
      post: {
        tags: ['Orders'],
        summary: 'Create order and reserve inventory hold',
        description:
          'Creates a checkout order and reserves inventory for 10 minutes using race-safe row-level locking. If the user already has an active, unexpired hold for this ticket tier, the existing order is returned idempotently. For free ticket tiers (total amount = 0), the order immediately transitions to PAID.',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/CreateOrderRequest' },
            },
          },
        },
        responses: {
          201: {
            description: 'Order created and inventory held successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/OrderEnvelope' },
              },
            },
          },
          400: {
            description: 'Validation failure (e.g. invalid UUID, quantity < 1 or > 10)',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          404: {
            description: 'Ticket tier or parent event not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          409: {
            description: 'Conflict: insufficient stock, purchase limit exceeded, or event not open for purchase',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          429: { $ref: '#/components/responses/RateLimitExceeded' },
        },
      },
      get: {
        tags: ['Orders'],
        summary: 'List own orders with status and pagination filters',
        description:
          'Retrieves a paginated collection of orders belonging to the authenticated user. Supports filtering by order lifecycle status.',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'status',
            in: 'query',
            required: false,
            description: 'Filter orders by status',
            schema: { $ref: '#/components/schemas/OrderStatus' },
          },
          {
            name: 'page',
            in: 'query',
            required: false,
            description: '1-based page number',
            schema: { type: 'integer', default: 1, minimum: 1 },
          },
          {
            name: 'limit',
            in: 'query',
            required: false,
            description: 'Maximum records per page',
            schema: { type: 'integer', default: 20, minimum: 1, maximum: 100 },
          },
        ],
        responses: {
          200: {
            description: 'Paginated user orders list',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/OrderListEnvelope' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/orders/{id}': {
      get: {
        tags: ['Orders'],
        summary: 'Get order details by ID',
        description:
          'Retrieves full details of an order, including ticket tier information and event summary. Accessible only by the order owner.',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'Order primary UUID',
            schema: { type: 'string', format: 'uuid' },
          },
        ],
        responses: {
          200: {
            description: 'Order details retrieved successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/OrderEnvelope' },
              },
            },
          },
          400: {
            description: 'Invalid UUID format in path parameter',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden: You do not have permission to view this order',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          404: {
            description: 'Order not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/orders/{id}/cancel': {
      post: {
        tags: ['Orders'],
        summary: 'Cancel pending order and release held stock',
        description:
          'Explicitly cancels an active PENDING checkout order before hold expiration, releasing reserved stock back into available tier capacity. Accessible only by the order owner.',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'Order primary UUID',
            schema: { type: 'string', format: 'uuid' },
          },
        ],
        responses: {
          200: {
            description: 'Order cancelled and reserved stock restored',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/CancelOrderEnvelope' },
              },
            },
          },
          400: {
            description: 'Invalid UUID format in path parameter',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden: You do not have permission to cancel this order',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          404: {
            description: 'Order not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          409: {
            description: 'Conflict: Order is not in PENDING status',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/payments': {
      post: {
        tags: ['Payments'],
        summary: 'Initiate hosted checkout payment for an order hold',
        description:
          'Validates an active PENDING order hold, calculates platform service fees, inserts a pending payment record, and calls Chapa to generate a hosted checkout URL. Returns the checkout URL for customer redirection.',
        security: [{ bearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/InitiatePaymentRequest' },
            },
          },
        },
        responses: {
          201: {
            description: 'Payment initialized and Chapa checkout URL generated',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/InitiatePaymentEnvelope' },
              },
            },
          },
          400: {
            description: 'Invalid input or order does not require payment',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden: You do not own this order',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          404: {
            description: 'Order not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          409: {
            description: 'Order checkout hold has expired or is not pending',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          429: { $ref: '#/components/responses/RateLimitExceeded' },
        },
      },
    },
    '/api/payments/{id}': {
      get: {
        tags: ['Payments'],
        summary: 'Retrieve payment details and status',
        description:
          'Returns status and transaction information for a specific payment. Accessible by the order owner or an administrator.',
        security: [{ bearerAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'Payment primary UUID',
            schema: { type: 'string', format: 'uuid' },
          },
        ],
        responses: {
          200: {
            description: 'Payment record retrieved successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/PaymentDetailsEnvelope' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden: You do not have permission to view this payment',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          404: {
            description: 'Payment not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/payments/webhook': {
      post: {
        tags: ['Payments'],
        summary: 'Receive Chapa payment webhook notification',
        description:
          'Public webhook endpoint invoked asynchronously by Chapa upon transaction status changes. Authenticated via HMAC-SHA256 signature in the x-chapa-signature header. Re-verifies authenticity directly with Chapa servers before executing idempotent order fulfillment.',
        parameters: [
          {
            name: 'x-chapa-signature',
            in: 'header',
            required: true,
            description: 'HMAC-SHA256 signature calculated from the raw request body',
            schema: { type: 'string' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  event: { type: 'string', example: 'charge.success' },
                  tx_ref: { type: 'string', example: 'rally_12345678_abcdef01' },
                  reference: { type: 'string', example: 'chapa_tx_998877' },
                  status: { type: 'string', example: 'success' },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Webhook processed successfully or acknowledged idempotently',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: {
                      type: 'object',
                      properties: {
                        processed: { type: 'boolean', example: true },
                        status: { type: 'string', example: 'SUCCESS' },
                      },
                    },
                  },
                },
              },
            },
          },
          400: {
            description: 'Malformed payload or missing transaction reference',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          401: {
            description: 'Invalid or missing cryptographic webhook signature',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Webhook source IP is not in CHAPA_WEBHOOK_IPS allowlist',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/webhooks/chapa': {
      post: {
        tags: ['Payments'],
        summary: 'Chapa payment webhook callback alias',
        description:
          'Gateway alias for Chapa payment webhook callbacks. Authenticated via HMAC-SHA256 signature in the x-chapa-signature header and independently verified with Chapa before order fulfillment.',
        parameters: [
          {
            name: 'x-chapa-signature',
            in: 'header',
            required: true,
            description: 'HMAC-SHA256 signature calculated from the raw request body',
            schema: { type: 'string' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  event: { type: 'string', example: 'charge.success' },
                  tx_ref: { type: 'string', example: 'rally_12345678_abcdef01' },
                  reference: { type: 'string', example: 'chapa_tx_998877' },
                  status: { type: 'string', example: 'success' },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: 'Webhook processed successfully or acknowledged idempotently',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: {
                      type: 'object',
                      properties: {
                        processed: { type: 'boolean', example: true },
                        status: { type: 'string', example: 'SUCCESS' },
                      },
                    },
                  },
                },
              },
            },
          },
          400: {
            description: 'Malformed payload or missing transaction reference',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          401: {
            description: 'Invalid or missing cryptographic webhook signature',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Webhook source IP is not in CHAPA_WEBHOOK_IPS allowlist',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/payments/{id}/refund': {
      post: {
        tags: ['Payments'],
        summary: 'Request a refund or execute direct admin refund',
        description:
          'Submits a refund request for a paid order. Customers may submit requests for events that have not started and have zero used tickets. Administrators calling this endpoint will create and automatically execute a direct refund through Chapa.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'UUID of the payment to be refunded',
            schema: { type: 'string', format: 'uuid' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/RequestRefundPayload' },
            },
          },
        },
        responses: {
          201: {
            description: 'Refund request submitted successfully (Customer flow)',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/RefundEnvelope' },
              },
            },
          },
          200: {
            description: 'Direct refund executed successfully (Admin flow)',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/RefundEnvelope' },
              },
            },
          },
          400: {
            description: 'Validation failed or missing reason',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: "Forbidden: customer cannot refund another user's order",
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          404: {
            description: 'Payment record not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          409: {
            description:
              'Conflict: payment not SUCCESS, order not PAID, open refund exists, or tickets already used',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          429: { $ref: '#/components/responses/RateLimitExceeded' },
        },
      },
    },
    '/api/admin/refunds': {
      get: {
        tags: ['Admin'],
        summary: 'List refund requests with filters and pagination',
        description:
          'Retrieves a paginated list of refund requests for administrative review. Supports filtering by RefundStatus (REQUESTED, APPROVED, REJECTED, PROCESSED, FAILED).',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          {
            name: 'status',
            in: 'query',
            required: false,
            description: 'Filter refunds by status',
            schema: {
              type: 'string',
              enum: ['REQUESTED', 'APPROVED', 'REJECTED', 'PROCESSED', 'FAILED'],
            },
          },
          {
            name: 'page',
            in: 'query',
            required: false,
            description: 'Page index (1-based)',
            schema: { type: 'integer', minimum: 1, default: 1 },
          },
          {
            name: 'limit',
            in: 'query',
            required: false,
            description: 'Number of items per page',
            schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
          },
        ],
        responses: {
          200: {
            description: 'Paginated list of refund requests',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/RefundListEnvelope' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden: Administrator privileges required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/admin/refunds/{id}/approve': {
      post: {
        tags: ['Admin'],
        summary: 'Approve and execute a refund request',
        description:
          'Approves a pending refund request using the 3-phase execution architecture: locks database state, executes the payout via Chapa API outside the transaction, and finalizes database status, invalidating tickets and releasing ticket inventory.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'UUID of the refund request to approve',
            schema: { type: 'string', format: 'uuid' },
          },
        ],
        responses: {
          200: {
            description: 'Refund approved and executed successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/RefundEnvelope' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden: Administrator privileges required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          404: {
            description: 'Refund record not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          409: {
            description:
              'Conflict: refund already processed/rejected or tickets already checked in',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          502: {
            description: 'Payment gateway execution failure (retryable by admin)',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/admin/refunds/{id}/reject': {
      post: {
        tags: ['Admin'],
        summary: 'Reject a refund request with explanation',
        description:
          'Rejects a pending refund request with a mandatory explanation. Dispatches a notification email to the customer with reviewer notes.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'UUID of the refund request to reject',
            schema: { type: 'string', format: 'uuid' },
          },
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/RejectRefundPayload' },
            },
          },
        },
        responses: {
          200: {
            description: 'Refund request rejected successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/RefundEnvelope' },
              },
            },
          },
          400: {
            description:
              'Validation failed: rejectionReason is required (min 5 characters)',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden: Administrator privileges required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          404: {
            description: 'Refund record not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          409: {
            description: 'Conflict: refund is not in REQUESTED status',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/admin/dashboard': {
      get: {
        tags: ['Admin'],
        summary: 'Executive platform overview and operational summary',
        description:
          'Retrieves real-time platform metrics covering registered users, active organizers, event lifecycle distributions, Gross Merchandise Value (GMV), platform fee collections, and actionable pending queues.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        responses: {
          200: {
            description: 'Platform overview metrics retrieved successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/AdminDashboardResponse' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden: Administrator privileges required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/admin/transactions': {
      get: {
        tags: ['Admin'],
        summary: 'List platform transactions with filters and pagination',
        description:
          'Returns a paginated ledger of platform transactions with filtering by status, date range, organizer, and customer search query.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          {
            name: 'status',
            in: 'query',
            required: false,
            description: 'Filter by payment status',
            schema: {
              type: 'string',
              enum: ['PENDING', 'SUCCESS', 'FAILED', 'REFUNDED'],
            },
          },
          {
            name: 'startDate',
            in: 'query',
            required: false,
            description: 'Lower timestamp boundary (ISO 8601)',
            schema: { type: 'string', format: 'date-time' },
          },
          {
            name: 'endDate',
            in: 'query',
            required: false,
            description: 'Upper timestamp boundary (ISO 8601)',
            schema: { type: 'string', format: 'date-time' },
          },
          {
            name: 'organizerId',
            in: 'query',
            required: false,
            description: 'Filter by organizer UUID',
            schema: { type: 'string', format: 'uuid' },
          },
          {
            name: 'search',
            in: 'query',
            required: false,
            description: 'Substring search on transaction reference or customer name',
            schema: { type: 'string' },
          },
          {
            name: 'page',
            in: 'query',
            required: false,
            description: 'Page index (1-based)',
            schema: { type: 'integer', minimum: 1, default: 1 },
          },
          {
            name: 'limit',
            in: 'query',
            required: false,
            description: 'Page size limit',
            schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
          },
        ],
        responses: {
          200: {
            description: 'Paginated transactions ledger',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/AdminTransactionsResponse' },
              },
            },
          },
          400: {
            description: 'Validation failed',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden: Administrator privileges required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/admin/transactions/{id}': {
      get: {
        tags: ['Admin'],
        summary: 'Retrieve comprehensive transaction details',
        description:
          'Deep-inspection projection for a single transaction by UUID or external gateway reference, including order, buyer, ticket tiers, issued tickets, and refunds history.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'Transaction primary key UUID or Chapa transaction reference',
            schema: { type: 'string' },
          },
        ],
        responses: {
          200: {
            description: 'Comprehensive transaction details',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/AdminTransactionDetailResponse' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden: Administrator privileges required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          404: {
            description: 'Transaction not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/admin/settlements': {
      get: {
        tags: ['Admin'],
        summary: 'Organizer settlements overview',
        description:
          'Aggregated settlement ledger calculating net payout eligibility per organizer for completed events, deducting platform fees and processed refunds.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          {
            name: 'from',
            in: 'query',
            required: false,
            description: 'Lower timestamp boundary (ISO 8601)',
            schema: { type: 'string', format: 'date-time' },
          },
          {
            name: 'to',
            in: 'query',
            required: false,
            description: 'Upper timestamp boundary (ISO 8601)',
            schema: { type: 'string', format: 'date-time' },
          },
          {
            name: 'search',
            in: 'query',
            required: false,
            description: 'Search organizer by name, username, or business name',
            schema: { type: 'string' },
          },
          {
            name: 'page',
            in: 'query',
            required: false,
            description: 'Page index (1-based)',
            schema: { type: 'integer', minimum: 1, default: 1 },
          },
          {
            name: 'limit',
            in: 'query',
            required: false,
            description: 'Items per page',
            schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
          },
        ],
        responses: {
          200: {
            description: 'Organizer settlements overview ledger',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/AdminSettlementsResponse' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden: Administrator privileges required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/admin/settlements/{id}': {
      get: {
        tags: ['Admin'],
        summary: 'Organizer event-level settlement ledger breakdown',
        description:
          'Retrieves event-by-event and order-level breakdown for a specific organizer, identifying settlement eligibility, revenue splits, and refund adjustments.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'Organizer UUID',
            schema: { type: 'string', format: 'uuid' },
          },
          {
            name: 'from',
            in: 'query',
            required: false,
            description: 'Lower timestamp boundary (ISO 8601)',
            schema: { type: 'string', format: 'date-time' },
          },
          {
            name: 'to',
            in: 'query',
            required: false,
            description: 'Upper timestamp boundary (ISO 8601)',
            schema: { type: 'string', format: 'date-time' },
          },
        ],
        responses: {
          200: {
            description: 'Organizer settlement ledger detail',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/AdminSettlementDetailResponse' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden: Administrator privileges required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          404: {
            description: 'Organizer not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/admin/platform-fees': {
      get: {
        tags: ['Admin'],
        summary: 'Platform commission fee configuration and history',
        description:
          'Retrieves current active platform commission rate, total platform fees collected across all transactions, and history of rate modifications.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        responses: {
          200: {
            description: 'Platform fee settings and audit history',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/AdminPlatformFeesResponse' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden: Administrator privileges required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
      patch: {
        tags: ['Admin'],
        summary: 'Update platform commission fee percentage',
        description:
          'Updates the global platform commission percentage rate within an atomic transaction and records an immutable audit log entry.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/UpdatePlatformFeePayload' },
            },
          },
        },
        responses: {
          200: {
            description: 'Platform fee percentage updated successfully',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    success: { type: 'boolean', example: true },
                    data: {
                      type: 'object',
                      properties: {
                        currentRate: { type: 'string', example: '7.50' },
                        updatedAt: { type: 'string', format: 'date-time' },
                        historyEntry: {
                          type: 'object',
                          properties: {
                            id: { type: 'string', format: 'uuid' },
                            feePercent: { type: 'string', example: '7.50' },
                            effectiveFrom: { type: 'string', format: 'date-time' },
                            reason: { type: 'string', example: 'Annual commission adjustment' },
                            changedBy: {
                              type: 'object',
                              nullable: true,
                              properties: {
                                id: { type: 'string', format: 'uuid' },
                                name: { type: 'string', example: 'Admin User' },
                                username: { type: 'string', example: 'admin' },
                              },
                            },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          400: {
            description: 'Validation failed (e.g. fee percentage outside 0-100 range)',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden: Administrator privileges required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/admin/audit-logs': {
      get: {
        tags: ['Admin'],
        summary: 'Query platform audit logs with filters and pagination',
        description:
          'Searches immutable platform audit logs by actor, action identifier, entity type, entity UUID, and date range.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          {
            name: 'userId',
            in: 'query',
            required: false,
            description: 'Actor user UUID',
            schema: { type: 'string', format: 'uuid' },
          },
          {
            name: 'action',
            in: 'query',
            required: false,
            description: 'Action identifier (e.g. EVENT_PUBLISHED, PLATFORM_FEE_CHANGED)',
            schema: { type: 'string' },
          },
          {
            name: 'entityType',
            in: 'query',
            required: false,
            description: 'Entity type (e.g. EVENT, USER, ORDER, PAYMENT)',
            schema: { type: 'string' },
          },
          {
            name: 'entityId',
            in: 'query',
            required: false,
            description: 'Entity UUID',
            schema: { type: 'string', format: 'uuid' },
          },
          {
            name: 'from',
            in: 'query',
            required: false,
            description: 'Lower timestamp boundary (ISO 8601)',
            schema: { type: 'string', format: 'date-time' },
          },
          {
            name: 'to',
            in: 'query',
            required: false,
            description: 'Upper timestamp boundary (ISO 8601)',
            schema: { type: 'string', format: 'date-time' },
          },
          {
            name: 'page',
            in: 'query',
            required: false,
            description: 'Page index (1-based)',
            schema: { type: 'integer', minimum: 1, default: 1 },
          },
          {
            name: 'limit',
            in: 'query',
            required: false,
            description: 'Page size limit',
            schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
          },
        ],
        responses: {
          200: {
            description: 'Paginated audit logs list',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/AdminAuditLogsResponse' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden: Administrator privileges required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/admin/audit-logs/{id}': {
      get: {
        tags: ['Admin'],
        summary: 'Retrieve single audit log entry by ID',
        description:
          'Retrieves a single immutable audit log record including actor details, entity identifiers, and before/after metadata.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'Audit log UUID',
            schema: { type: 'string', format: 'uuid' },
          },
        ],
        responses: {
          200: {
            description: 'Audit log entry retrieved successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/AdminAuditLogDetailResponse' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden: Administrator privileges required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          404: {
            description: 'Audit log entry not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/admin/payouts': {
      get: {
        tags: ['Admin'],
        summary: 'Surveillance query listing all organizer payouts across platform',
        description:
          'Provides read-only oversight of all organizer payout disbursements. Note: Admins possess surveillance capabilities only and cannot alter or cancel organizer payouts.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          {
            name: 'status',
            in: 'query',
            required: false,
            description: 'Filter by payout status',
            schema: {
              type: 'string',
              enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'],
            },
          },
          {
            name: 'organizerId',
            in: 'query',
            required: false,
            description: 'Filter payouts by organizer UUID',
            schema: { type: 'string', format: 'uuid' },
          },
          {
            name: 'search',
            in: 'query',
            required: false,
            description: 'Search by reference, bank account, account name, or organizer identity',
            schema: { type: 'string' },
          },
          {
            name: 'startDate',
            in: 'query',
            required: false,
            description: 'Lower timestamp boundary (ISO 8601)',
            schema: { type: 'string', format: 'date-time' },
          },
          {
            name: 'endDate',
            in: 'query',
            required: false,
            description: 'Upper timestamp boundary (ISO 8601)',
            schema: { type: 'string', format: 'date-time' },
          },
          {
            name: 'page',
            in: 'query',
            required: false,
            description: 'Page index (default 1)',
            schema: { type: 'integer', minimum: 1, default: 1 },
          },
          {
            name: 'limit',
            in: 'query',
            required: false,
            description: 'Items per page (default 20, max 100)',
            schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
          },
        ],
        responses: {
          200: {
            description: 'Paginated platform payouts list',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/AdminPayoutsListResponse' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden: Requires ADMIN role',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/admin/payouts/{id}': {
      get: {
        tags: ['Admin'],
        summary: 'Inspect detailed platform payout record',
        description:
          'Retrieves detailed banking information, failure telemetry, and organizer business profile for a specific payout.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        parameters: [
          {
            name: 'id',
            in: 'path',
            required: true,
            description: 'Payout UUID or unique payoutReference',
            schema: { type: 'string' },
          },
        ],
        responses: {
          200: {
            description: 'Payout details retrieved successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/AdminPayoutDetailResponse' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden: Requires ADMIN role',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          404: {
            description: 'Payout not found',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
    '/api/admin/platform-settings': {
      patch: {
        tags: ['Admin'],
        summary: 'Update platform-wide settings (minimum withdrawal threshold)',
        description:
          'Configures platform governance settings such as minPayoutAmount. Updates are recorded in immutable audit logs.',
        security: [{ bearerAuth: [] }, { cookieAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/UpdatePlatformSettingsRequest' },
            },
          },
        },
        responses: {
          200: {
            description: 'Platform settings updated successfully',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/PlatformSettingsResponse' },
              },
            },
          },
          400: {
            description: 'Validation failed: minPayoutAmount must be non-negative',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          401: {
            description: 'Authentication required',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
          403: {
            description: 'Forbidden: Requires ADMIN role',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/ErrorEnvelope' },
              },
            },
          },
        },
      },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Provide your Supabase JWT access token: Bearer <token>',
      },
      cookieAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: 'access_token',
        description: 'Session cookie containing the Supabase JWT access token: access_token=<jwt>',
      },
    },
    responses: {
      RateLimitExceeded: {
        description: 'Rate limit exceeded. Retry after the duration specified in the Retry-After header.',
        headers: {
          'Retry-After': {
            description: 'Seconds to wait before retrying the request',
            schema: { type: 'integer', example: 60 },
          },
        },
        content: {
          'application/json': {
            schema: { $ref: '#/components/schemas/ErrorEnvelope' },
          },
        },
      },
    },
    schemas: {
      UserProfile: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
            format: 'uuid',
            example: '33333333-3333-3333-3333-333333333333',
          },
          email: {
            type: 'string',
            format: 'email',
            example: 'user@example.com',
            nullable: true,
          },
          name: {
            type: 'string',
            example: 'Jane Doe',
          },
          username: {
            type: 'string',
            example: 'janedoe',
            nullable: true,
          },
          role: {
            type: 'string',
            enum: ['USER', 'ORGANIZER', 'ADMIN'],
            example: 'USER',
          },
          createdAt: {
            type: 'string',
            format: 'date-time',
            example: '2026-01-01T00:00:00.000Z',
          },
          updatedAt: {
            type: 'string',
            format: 'date-time',
            example: '2026-01-01T00:00:00.000Z',
          },
        },
      },
      PublicUserProfile: {
        type: 'object',
        description: 'Public profile projection excluding email and credentials',
        properties: {
          id: {
            type: 'string',
            format: 'uuid',
            example: '33333333-3333-3333-3333-333333333333',
          },
          name: {
            type: 'string',
            example: 'Jane Doe',
          },
          username: {
            type: 'string',
            example: 'janedoe',
            nullable: true,
          },
          role: {
            type: 'string',
            enum: ['USER', 'ORGANIZER', 'ADMIN'],
            example: 'ORGANIZER',
          },
          createdAt: {
            type: 'string',
            format: 'date-time',
            example: '2026-01-01T00:00:00.000Z',
          },
        },
      },
      UserListItem: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
            format: 'uuid',
            example: '11111111-1111-1111-1111-111111111111',
          },
          name: { type: 'string', example: 'System Admin' },
          username: { type: 'string', example: 'admin', nullable: true },
          role: {
            type: 'string',
            enum: ['USER', 'ORGANIZER', 'ADMIN'],
            example: 'ADMIN',
          },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      UpdateProfileRequest: {
        type: 'object',
        properties: {
          name: {
            type: 'string',
            minLength: 1,
            maxLength: 255,
            example: 'Jane Smith',
          },
          username: {
            type: 'string',
            minLength: 3,
            maxLength: 30,
            pattern: '^[a-z0-9_]+$',
            example: 'janesmith',
          },
        },
      },
      UpdateRoleRequest: {
        type: 'object',
        required: ['role'],
        properties: {
          role: {
            type: 'string',
            enum: ['USER', 'ORGANIZER', 'ADMIN'],
            example: 'ORGANIZER',
          },
        },
      },
      PaginationMeta: {
        type: 'object',
        properties: {
          page: { type: 'integer', example: 1 },
          limit: { type: 'integer', example: 20 },
          total: { type: 'integer', example: 42 },
          totalPages: { type: 'integer', example: 3 },
          hasNext: { type: 'boolean', example: true },
          hasPrev: { type: 'boolean', example: false },
        },
      },
      HealthResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'object',
            properties: {
              status: { type: 'string', example: 'healthy' },
              timestamp: { type: 'string', format: 'date-time' },
              uptime: { type: 'number', example: 345.12 },
              database: {
                type: 'object',
                properties: {
                  status: { type: 'string', example: 'connected' },
                  latency: { type: 'string', example: '3ms' },
                },
              },
            },
          },
        },
      },
      ErrorEnvelope: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          error: {
            type: 'object',
            properties: {
              code: {
                type: 'string',
                example: 'VALIDATION_ERROR',
              },
              message: {
                type: 'string',
                example: 'Validation failed',
              },
              details: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    field: { type: 'string', example: 'username' },
                    message: {
                      type: 'string',
                      example: 'Username must not exceed 30 characters',
                    },
                    code: { type: 'string', example: 'too_big' },
                  },
                },
              },
            },
          },
        },
      },
      AuditAction: {
        type: 'string',
        description: 'Auditable domain action identifier',
        enum: [
          'USER_ROLE_CHANGED',
          'USER_PROFILE_UPDATED',
          'ORGANIZER_APPLIED',
          'ORGANIZER_APPROVED',
          'ORGANIZER_REJECTED',
          'EVENT_CREATED',
          'EVENT_UPDATED',
          'EVENT_DELETED',
          'EVENT_PUBLISHED',
          'EVENT_CANCELLED',
          'EVENT_MODERATED',
          'TICKET_TYPE_CREATED',
          'TICKET_TYPE_UPDATED',
          'TICKET_TYPE_DELETED',
          'TICKET_CHECKED_IN',
          'ORDER_CREATED',
          'ORDER_CANCELLED',
          'ORDER_EXPIRED',
          'PAYMENT_SUCCEEDED',
          'PAYMENT_FAILED',
          'REFUND_REQUESTED',
          'REFUND_APPROVED',
          'REFUND_REJECTED',
          'PLATFORM_FEE_CHANGED',
        ],
        example: 'USER_ROLE_CHANGED',
      },
      AuditEntityType: {
        type: 'string',
        description: 'Audited entity category',
        enum: [
          'USER',
          'ORGANIZER_VERIFICATION',
          'EVENT',
          'TICKET_TYPE',
          'ORDER',
          'PAYMENT',
          'TICKET',
          'REFUND',
          'PLATFORM_SETTINGS',
        ],
        example: 'USER',
      },
      AuditLog: {
        type: 'object',
        description: 'Immutable record of an administrative or critical domain action',
        properties: {
          id: {
            type: 'string',
            format: 'uuid',
            example: 'a0000000-0000-0000-0000-000000000001',
          },
          userId: {
            type: 'string',
            format: 'uuid',
            nullable: true,
            description: 'Actor UUID who initiated the action, or null for system events',
            example: '11111111-1111-1111-1111-111111111111',
          },
          action: {
            $ref: '#/components/schemas/AuditAction',
          },
          entityType: {
            $ref: '#/components/schemas/AuditEntityType',
          },
          entityId: {
            type: 'string',
            format: 'uuid',
            description: 'Target entity UUID modified by the action',
            example: '44444444-4444-4444-4444-444444444444',
          },
          metadata: {
            type: 'object',
            nullable: true,
            description: 'Payload capturing before/after state representations',
            example: {
              before: { role: 'USER' },
              after: { role: 'ORGANIZER' },
            },
          },
          ipAddress: {
            type: 'string',
            nullable: true,
            description: 'Client IP address originating the request',
            example: '192.168.1.1',
          },
          createdAt: {
            type: 'string',
            format: 'date-time',
            example: '2026-10-26T12:00:00.000Z',
          },
          user: {
            type: 'object',
            nullable: true,
            description: 'Projection of the actor user',
            properties: {
              id: { type: 'string', format: 'uuid' },
              name: { type: 'string' },
              username: { type: 'string', nullable: true },
              role: { type: 'string', enum: ['USER', 'ORGANIZER', 'ADMIN'] },
            },
          },
        },
      },
      AuditLogListResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'array',
            items: {
              $ref: '#/components/schemas/AuditLog',
            },
          },
          meta: {
            $ref: '#/components/schemas/PaginationMeta',
          },
        },
      },
      NotificationStatus: {
        type: 'string',
        enum: ['PENDING', 'SENT', 'FAILED'],
        example: 'SENT',
      },
      NotificationTemplate: {
        type: 'string',
        enum: [
          'organizer_application_received_admin',
          'organizer_approved',
          'organizer_rejected',
          'event_created',
          'order_confirmation',
          'ticket_email',
          'refund_status',
          'waitlist_available',
          'event_reminder',
          'event_cancelled',
        ],
        example: 'organizer_application_received_admin',
      },
      SendTestNotificationRequest: {
        type: 'object',
        required: ['to'],
        properties: {
          to: {
            type: 'string',
            format: 'email',
            example: 'admin@rally.events',
          },
          template: {
            $ref: '#/components/schemas/NotificationTemplate',
          },
          data: {
            type: 'object',
            description: 'Key-value map of dynamic template variables',
            example: {
              applicantName: 'Jane Doe',
              applicantEmail: 'jane@example.com',
              businessName: 'Jane Events LLC',
              reviewUrl: 'https://rally.events/admin/verifications/123',
            },
          },
        },
      },
      SendTestNotificationResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          message: { type: 'string', example: 'Test notification enqueued successfully' },
          data: {
            type: 'object',
            properties: {
              jobId: { type: 'string', example: 'job-987654321' },
              notificationLogId: { type: 'string', format: 'uuid', example: '55555555-5555-5555-5555-555555555555' },
              recipient: { type: 'string', format: 'email', example: 'admin@rally.events' },
              template: { type: 'string', example: 'organizer_application_received_admin' },
            },
          },
        },
      },
      NotificationLog: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
            format: 'uuid',
            example: '55555555-5555-5555-5555-555555555555',
          },
          userId: {
            type: 'string',
            format: 'uuid',
            nullable: true,
            example: '11111111-1111-1111-1111-111111111111',
          },
          type: {
            type: 'string',
            example: 'ORGANIZER_APPLICATION_ADMIN',
          },
          entityId: {
            type: 'string',
            format: 'uuid',
            nullable: true,
            example: '22222222-2222-2222-2222-222222222222',
          },
          recipient: {
            type: 'string',
            format: 'email',
            example: 'admin@rally.events',
          },
          subject: {
            type: 'string',
            example: 'New Organizer Application: Jane Events LLC',
          },
          template: {
            type: 'string',
            example: 'organizer_application_received_admin',
          },
          status: {
            $ref: '#/components/schemas/NotificationStatus',
          },
          attempts: {
            type: 'integer',
            example: 1,
          },
          error: {
            type: 'string',
            nullable: true,
            example: null,
          },
          sentAt: {
            type: 'string',
            format: 'date-time',
            nullable: true,
            example: '2026-10-27T12:00:00.000Z',
          },
          createdAt: {
            type: 'string',
            format: 'date-time',
            example: '2026-10-27T12:00:00.000Z',
          },
          updatedAt: {
            type: 'string',
            format: 'date-time',
            example: '2026-10-27T12:00:00.000Z',
          },
        },
      },
      VerificationStatus: {
        type: 'string',
        enum: ['PENDING', 'APPROVED', 'REJECTED'],
        example: 'PENDING',
      },
      ApplyOrganizerRequest: {
        type: 'object',
        required: ['businessName'],
        properties: {
          businessName: {
            type: 'string',
            minLength: 2,
            maxLength: 255,
            example: 'Addis Live Events',
          },
          phone: {
            type: 'string',
            maxLength: 50,
            nullable: true,
            example: '+251911223344',
          },
          description: {
            type: 'string',
            maxLength: 2000,
            nullable: true,
            example: 'Full-service event management and live concert organizers.',
          },
          documentUrl: {
            type: 'string',
            format: 'uri',
            nullable: true,
            example: 'https://example.com/docs/business-license.pdf',
          },
        },
      },
      RejectOrganizerRequest: {
        type: 'object',
        required: ['rejectionReason'],
        properties: {
          rejectionReason: {
            type: 'string',
            minLength: 5,
            maxLength: 1000,
            example: 'Official business registration documentation is incomplete.',
          },
        },
      },
      OrganizerVerification: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
            format: 'uuid',
            example: '55555555-5555-5555-5555-555555555555',
          },
          userId: {
            type: 'string',
            format: 'uuid',
            example: '33333333-3333-3333-3333-333333333333',
          },
          applicantEmail: {
            type: 'string',
            format: 'email',
            example: 'applicant@example.com',
          },
          businessName: {
            type: 'string',
            example: 'Addis Live Events',
          },
          phone: {
            type: 'string',
            nullable: true,
            example: '+251911223344',
          },
          description: {
            type: 'string',
            nullable: true,
            example: 'Full-service event management and live concert organizers.',
          },
          documentUrl: {
            type: 'string',
            format: 'uri',
            nullable: true,
            example: 'https://example.com/docs/business-license.pdf',
          },
          status: {
            $ref: '#/components/schemas/VerificationStatus',
          },
          submittedAt: {
            type: 'string',
            format: 'date-time',
            example: '2026-10-28T12:00:00.000Z',
          },
          reviewedAt: {
            type: 'string',
            format: 'date-time',
            nullable: true,
            example: '2026-10-28T14:30:00.000Z',
          },
          reviewedBy: {
            type: 'string',
            format: 'uuid',
            nullable: true,
            example: '11111111-1111-1111-1111-111111111111',
          },
          rejectionReason: {
            type: 'string',
            nullable: true,
            example: null,
          },
          createdAt: {
            type: 'string',
            format: 'date-time',
            example: '2026-10-28T12:00:00.000Z',
          },
          updatedAt: {
            type: 'string',
            format: 'date-time',
            example: '2026-10-28T14:30:00.000Z',
          },
          user: {
            type: 'object',
            properties: {
              id: { type: 'string', format: 'uuid' },
              name: { type: 'string', example: 'John Doe' },
              username: { type: 'string', example: 'johndoe', nullable: true },
              role: { type: 'string', example: 'USER' },
            },
          },
          reviewer: {
            type: 'object',
            nullable: true,
            properties: {
              id: { type: 'string', format: 'uuid' },
              name: { type: 'string', example: 'Admin User' },
              username: { type: 'string', example: 'admin', nullable: true },
            },
          },
        },
      },
      OrganizerVerificationResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            $ref: '#/components/schemas/OrganizerVerification',
          },
        },
      },
      OrganizerVerificationListResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'array',
            items: {
              $ref: '#/components/schemas/OrganizerVerification',
            },
          },
          meta: {
            $ref: '#/components/schemas/PaginationMeta',
          },
        },
      },
      Event: {
        type: 'object',
        description: 'Complete event domain entity representation',
        properties: {
          id: {
            type: 'string',
            format: 'uuid',
            example: '55555555-5555-5555-5555-555555555555',
          },
          organizerId: {
            type: 'string',
            format: 'uuid',
            example: '22222222-2222-2222-2222-222222222222',
          },
          title: {
            type: 'string',
            example: 'Rally Annual Developer Summit 2026',
          },
          description: {
            type: 'string',
            nullable: true,
            example: 'The flagship gathering for engineers and designers building modern platforms.',
          },
          bannerUrl: {
            type: 'string',
            nullable: true,
            example: 'https://cdn.rally.events/banners/summit-2026.png',
          },
          category: {
            type: 'string',
            example: 'TECHNOLOGY',
          },
          venue: {
            type: 'string',
            example: 'Millennium Hall, Bole',
          },
          city: {
            type: 'string',
            example: 'Addis Ababa',
          },
          location: {
            type: 'string',
            example: 'Millennium Hall, Bole, Addis Ababa',
          },
          policies: {
            type: 'string',
            nullable: true,
            example: 'No outside food or drinks. Tickets are non-transferable.',
          },
          latitude: {
            type: 'string',
            nullable: true,
            example: '9.0108000',
          },
          longitude: {
            type: 'string',
            nullable: true,
            example: '38.7618000',
          },
          startAt: {
            type: 'string',
            format: 'date-time',
            example: '2026-11-15T09:00:00.000Z',
          },
          endAt: {
            type: 'string',
            format: 'date-time',
            example: '2026-11-15T18:00:00.000Z',
          },
          status: {
            type: 'string',
            enum: ['DRAFT', 'PUBLISHED', 'CLOSED', 'CANCELLED', 'COMPLETED'],
            example: 'PUBLISHED',
          },
          moderationStatus: {
            type: 'string',
            enum: ['APPROVED', 'FLAGGED', 'REMOVED'],
            example: 'APPROVED',
          },
          moderationReason: {
            type: 'string',
            nullable: true,
            example: null,
          },
          createdAt: {
            type: 'string',
            format: 'date-time',
            example: '2026-10-29T10:00:00.000Z',
          },
          updatedAt: {
            type: 'string',
            format: 'date-time',
            example: '2026-10-29T12:00:00.000Z',
          },
          organizer: {
            type: 'object',
            properties: {
              id: { type: 'string', format: 'uuid' },
              name: { type: 'string', example: 'Rally Tech Collective' },
              username: { type: 'string', example: 'rallytech', nullable: true },
            },
          },
          ticketTypesSummary: {
            type: 'array',
            items: { type: 'object' },
            example: [],
          },
        },
      },
      EventResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            $ref: '#/components/schemas/Event',
          },
        },
      },
      EventListResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'array',
            items: {
              $ref: '#/components/schemas/Event',
            },
          },
          meta: {
            $ref: '#/components/schemas/PaginationMeta',
          },
        },
      },
      EventModerationListResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'array',
            items: {
              $ref: '#/components/schemas/Event',
            },
          },
          meta: {
            $ref: '#/components/schemas/PaginationMeta',
          },
        },
      },
      EventDeleteResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'object',
            properties: {
              id: { type: 'string', format: 'uuid' },
              deleted: { type: 'boolean', example: true },
            },
          },
        },
      },
      CreateEventRequest: {
        type: 'object',
        required: ['title', 'category', 'venue', 'city', 'startAt', 'endAt'],
        properties: {
          title: {
            type: 'string',
            minLength: 3,
            maxLength: 150,
            example: 'Rally Annual Developer Summit 2026',
          },
          description: {
            type: 'string',
            maxLength: 5000,
            example: 'The flagship gathering for engineers and designers building modern platforms.',
          },
          bannerUrl: {
            type: 'string',
            format: 'uri',
            example: 'https://cdn.rally.events/banners/summit-2026.png',
          },
          category: {
            type: 'string',
            enum: [
              'CONFERENCE',
              'WORKSHOP',
              'CONCERT',
              'MUSIC',
              'TECHNOLOGY',
              'BUSINESS',
              'ARTS',
              'EXHIBITION',
              'SPORTS',
              'NETWORKING',
              'COMMUNITY',
              'EDUCATION',
              'ENTERTAINMENT',
              'OTHER',
            ],
            example: 'TECHNOLOGY',
          },
          venue: {
            type: 'string',
            minLength: 2,
            maxLength: 255,
            example: 'Millennium Hall, Bole',
          },
          city: {
            type: 'string',
            minLength: 2,
            maxLength: 100,
            example: 'Addis Ababa',
          },
          policies: {
            type: 'string',
            maxLength: 10000,
            example: 'Entry requires signed QR ticket. Non-refundable within 48 hours of event.',
          },
          latitude: {
            type: 'number',
            minimum: -90,
            maximum: 90,
            example: 9.0108,
          },
          longitude: {
            type: 'number',
            minimum: -180,
            maximum: 180,
            example: 38.7618,
          },
          startAt: {
            type: 'string',
            format: 'date-time',
            example: '2026-11-15T09:00:00.000Z',
          },
          endAt: {
            type: 'string',
            format: 'date-time',
            example: '2026-11-15T18:00:00.000Z',
          },
        },
      },
      UpdateEventRequest: {
        type: 'object',
        properties: {
          title: {
            type: 'string',
            minLength: 3,
            maxLength: 150,
            example: 'Updated Developer Summit 2026',
          },
          description: {
            type: 'string',
            maxLength: 5000,
            example: 'Updated conference program overview.',
          },
          bannerUrl: {
            type: 'string',
            format: 'uri',
            example: 'https://cdn.rally.events/banners/summit-new.png',
          },
          category: {
            type: 'string',
            example: 'TECHNOLOGY',
          },
          venue: {
            type: 'string',
            minLength: 2,
            maxLength: 255,
            example: 'Skylight Hotel Convention Center',
          },
          city: {
            type: 'string',
            minLength: 2,
            maxLength: 100,
            example: 'Addis Ababa',
          },
          policies: {
            type: 'string',
            maxLength: 10000,
            example: 'Updated admission policy: doors close at 8 PM.',
          },
          latitude: {
            type: 'number',
            minimum: -90,
            maximum: 90,
            example: 8.995,
          },
          longitude: {
            type: 'number',
            minimum: -180,
            maximum: 180,
            example: 38.789,
          },
          startAt: {
            type: 'string',
            format: 'date-time',
            example: '2026-11-16T09:00:00.000Z',
          },
          endAt: {
            type: 'string',
            format: 'date-time',
            example: '2026-11-16T18:00:00.000Z',
          },
        },
      },
      CancelEventRequest: {
        type: 'object',
        properties: {
          cancellationReason: {
            type: 'string',
            maxLength: 1000,
            example: 'Unforeseen logistical circumstances requiring event postponement.',
          },
        },
      },
      ModerateEventRequest: {
        type: 'object',
        required: ['action'],
        properties: {
          action: {
            type: 'string',
            enum: ['APPROVE', 'REMOVE', 'FLAG'],
            example: 'REMOVE',
          },
          reason: {
            type: 'string',
            minLength: 5,
            maxLength: 1000,
            example: 'Inappropriate or misleading event listing content.',
          },
        },
      },
      TicketType: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
            format: 'uuid',
            example: '66666666-6666-6666-6666-666666666666',
          },
          eventId: {
            type: 'string',
            format: 'uuid',
            example: '55555555-5555-5555-5555-555555555555',
          },
          name: {
            type: 'string',
            example: 'Early Bird Pass',
          },
          description: {
            type: 'string',
            nullable: true,
            example: 'Discounted admission for early supporters.',
          },
          price: {
            type: 'string',
            example: '150.00',
            description: 'Formatted monetary value string in ETB',
          },
          quantity: {
            type: 'integer',
            example: 100,
            description: 'Total capacity allocated for this tier',
          },
          soldQuantity: {
            type: 'integer',
            example: 25,
            description: 'Cumulative quantity held and sold',
          },
          available: {
            type: 'integer',
            example: 75,
            description: 'Live available capacity remaining for purchase',
          },
          maxPurchasable: {
            type: 'integer',
            minimum: 0,
            maximum: 10,
            example: 4,
            description:
              'Maximum tickets this caller can put on one order, after stock, the per-order cap of 10, and remaining personal purchaseLimit',
          },
          purchaseLimit: {
            type: 'integer',
            nullable: true,
            example: 4,
            description: 'Maximum tickets allowed per user across orders',
          },
          createdAt: {
            type: 'string',
            format: 'date-time',
            example: '2026-11-01T10:00:00.000Z',
          },
          updatedAt: {
            type: 'string',
            format: 'date-time',
            example: '2026-11-01T10:00:00.000Z',
          },
        },
      },
      CreateTicketTypeRequest: {
        type: 'object',
        required: ['name', 'price', 'quantity'],
        properties: {
          name: {
            type: 'string',
            minLength: 1,
            maxLength: 100,
            example: 'Early Bird Pass',
          },
          description: {
            type: 'string',
            maxLength: 1000,
            example: 'Discounted admission for early supporters.',
          },
          price: {
            type: 'number',
            minimum: 0,
            example: 150,
            description: 'Monetary price in ETB (use 0 for free tickets)',
          },
          quantity: {
            type: 'integer',
            minimum: 1,
            example: 100,
            description: 'Total capacity available for sale',
          },
          purchaseLimit: {
            type: 'integer',
            minimum: 1,
            example: 4,
            description: 'Maximum tickets allowed per user',
          },
        },
      },
      UpdateTicketTypeRequest: {
        type: 'object',
        description: 'Partial update payload for ticket tier attributes',
        properties: {
          name: {
            type: 'string',
            minLength: 1,
            maxLength: 100,
            example: 'Early Bird Pass - Extended',
          },
          description: {
            type: 'string',
            maxLength: 1000,
            example: 'Extended deadline tier for supporters.',
          },
          price: {
            type: 'number',
            minimum: 0,
            example: 175,
          },
          quantity: {
            type: 'integer',
            minimum: 1,
            example: 150,
          },
          purchaseLimit: {
            type: 'integer',
            minimum: 1,
            example: 6,
          },
        },
      },
      TicketTypeEnvelope: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: { $ref: '#/components/schemas/TicketType' },
        },
      },
      TicketTypeListEnvelope: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'array',
            items: { $ref: '#/components/schemas/TicketType' },
          },
        },
      },
      TicketStatus: {
        type: 'string',
        enum: ['VALID', 'USED', 'CANCELLED'],
        example: 'VALID',
      },
      Ticket: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
            format: 'uuid',
            example: '88888888-8888-8888-8888-888888888888',
          },
          ticketCode: {
            type: 'string',
            example: 'RLY-A3X9K7M2',
            description: 'Unique Crockford Base32 human-readable ticket code',
          },
          orderId: {
            type: 'string',
            format: 'uuid',
            example: '77777777-7777-7777-7777-777777777777',
          },
          eventId: {
            type: 'string',
            format: 'uuid',
            example: '55555555-5555-5555-5555-555555555555',
          },
          status: {
            $ref: '#/components/schemas/TicketStatus',
          },
          checkedInAt: {
            type: 'string',
            format: 'date-time',
            nullable: true,
            example: null,
          },
          createdAt: {
            type: 'string',
            format: 'date-time',
            example: '2026-11-02T10:00:00.000Z',
          },
          event: {
            type: 'object',
            properties: {
              title: { type: 'string', example: 'Addis Tech Summit 2026' },
              location: { type: 'string', example: 'Millennium Hall, Addis Ababa' },
              startAt: { type: 'string', format: 'date-time', example: '2026-12-15T09:00:00.000Z' },
              endAt: { type: 'string', format: 'date-time', example: '2026-12-15T18:00:00.000Z' },
              coverImage: { type: 'string', nullable: true, example: 'https://example.com/cover.jpg' },
              organizer: {
                type: 'object',
                properties: {
                  id: { type: 'string', format: 'uuid' },
                  name: { type: 'string', example: 'Tech Ethiopia' },
                },
              },
            },
          },
          order: {
            type: 'object',
            properties: {
              id: { type: 'string', format: 'uuid' },
              ticketTypeId: { type: 'string', format: 'uuid' },
              quantity: { type: 'integer', example: 1 },
              ticketType: {
                type: 'object',
                properties: {
                  name: { type: 'string', example: 'General Admission' },
                  price: { type: 'string', example: '250.00' },
                },
              },
              user: {
                type: 'object',
                properties: {
                  id: { type: 'string', format: 'uuid' },
                  name: { type: 'string', example: 'Abebe Bikila' },
                },
              },
            },
          },
        },
      },
      TicketEnvelope: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: { $ref: '#/components/schemas/Ticket' },
        },
      },
      TicketListEnvelope: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'array',
            items: { $ref: '#/components/schemas/Ticket' },
          },
          meta: { $ref: '#/components/schemas/PaginationMeta' },
        },
      },
      TicketQrResponse: {
        type: 'object',
        properties: {
          ticketId: { type: 'string', format: 'uuid' },
          ticketCode: { type: 'string', example: 'RLY-A3X9K7M2' },
          status: { type: 'string', example: 'VALID' },
          qrDataUrl: { type: 'string', example: 'data:image/png;base64,iVBORw0KGgo...' },
          qrToken: { type: 'string', example: 'v1.33333333-3333-3333-3333-333333333333.55555555-5555-5555-5555-555555555555.1793577600000.signature' },
          format: { type: 'string', example: 'json' },
        },
      },
      TicketQrEnvelope: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: { $ref: '#/components/schemas/TicketQrResponse' },
        },
      },
      TicketCheckInRequest: {
        type: 'object',
        required: ['eventId'],
        description: 'Check-in admission payload. Must provide eventId and at least one of qrToken or ticketCode.',
        properties: {
          qrToken: {
            type: 'string',
            example: 'v1.33333333-3333-3333-3333-333333333333.55555555-5555-5555-5555-555555555555.1793577600000.signature',
            description: 'Signed HMAC-SHA256 QR token string decoded from barcode scan',
          },
          ticketCode: {
            type: 'string',
            example: 'RLY-A3X9K7M2',
            description: 'Human-readable ticket code fallback when optical QR scan is unavailable',
          },
          eventId: {
            type: 'string',
            format: 'uuid',
            example: '55555555-5555-5555-5555-555555555555',
            description: 'Event UUID where admission is taking place',
          },
        },
      },
      TicketCheckInResult: {
        type: 'object',
        properties: {
          ticketId: { type: 'string', format: 'uuid' },
          ticketCode: { type: 'string', example: 'RLY-A3X9K7M2' },
          status: { type: 'string', example: 'USED' },
          checkedInAt: { type: 'string', format: 'date-time', example: '2026-11-02T16:30:00.000Z' },
          attendeeName: { type: 'string', example: 'Abebe Bikila' },
          ticketTypeName: { type: 'string', example: 'VIP Pass' },
          eventTitle: { type: 'string', example: 'Addis Tech Summit 2026' },
        },
      },
      TicketCheckInEnvelope: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: { $ref: '#/components/schemas/TicketCheckInResult' },
        },
      },
      OrderStatus: {
        type: 'string',
        enum: ['PENDING', 'PAID', 'CANCELLED', 'REFUNDED'],
        example: 'PENDING',
      },
      CreateOrderRequest: {
        type: 'object',
        required: ['ticketTypeId', 'quantity'],
        properties: {
          ticketTypeId: {
            type: 'string',
            format: 'uuid',
            example: '77777777-7777-7777-7777-777777777777',
          },
          quantity: {
            type: 'integer',
            minimum: 1,
            maximum: 10,
            example: 2,
            description: 'Number of tickets to hold and purchase (max 10)',
          },
        },
      },
      Order: {
        type: 'object',
        properties: {
          id: {
            type: 'string',
            format: 'uuid',
            example: '550e8400-e29b-41d4-a716-446655440000',
          },
          userId: {
            type: 'string',
            format: 'uuid',
            example: '33333333-3333-3333-3333-333333333333',
          },
          ticketTypeId: {
            type: 'string',
            format: 'uuid',
            example: '77777777-7777-7777-7777-777777777777',
          },
          quantity: {
            type: 'integer',
            example: 2,
          },
          totalAmount: {
            type: 'string',
            example: '350.00',
            description: 'Total monetary amount in ETB',
          },
          status: {
            $ref: '#/components/schemas/OrderStatus',
          },
          expiresAt: {
            type: 'string',
            format: 'date-time',
            nullable: true,
            example: '2026-10-30T14:10:00.000Z',
          },
          remainingHoldSeconds: {
            type: 'integer',
            example: 590,
            description: 'Remaining seconds before inventory hold expires',
          },
          createdAt: {
            type: 'string',
            format: 'date-time',
            example: '2026-10-30T14:00:00.000Z',
          },
          updatedAt: {
            type: 'string',
            format: 'date-time',
            example: '2026-10-30T14:00:00.000Z',
          },
          ticketType: {
            type: 'object',
            nullable: true,
            properties: {
              id: { type: 'string', format: 'uuid' },
              name: { type: 'string', example: 'VIP Pass' },
              price: { type: 'string', example: '175.00' },
              eventId: { type: 'string', format: 'uuid' },
              event: {
                type: 'object',
                properties: {
                  id: { type: 'string', format: 'uuid' },
                  title: { type: 'string', example: 'Addis Tech Expo 2026' },
                  location: { type: 'string', example: 'Millennium Hall' },
                  startAt: { type: 'string', format: 'date-time' },
                  endAt: { type: 'string', format: 'date-time' },
                },
              },
            },
          },
          refund: {
            type: 'object',
            nullable: true,
            properties: {
              id: { type: 'string', format: 'uuid', example: '99999999-9999-9999-9999-999999999999' },
              status: { $ref: '#/components/schemas/RefundStatus' },
              amount: { type: 'string', example: '350.00' },
              reason: { type: 'string', example: 'Event postponed' },
              rejectionReason: { type: 'string', nullable: true, example: null },
              chapaRefundRef: { type: 'string', nullable: true, example: 'rf_123456' },
              createdAt: { type: 'string', format: 'date-time' },
              updatedAt: { type: 'string', format: 'date-time' },
            },
          },
          payment: {
            type: 'object',
            nullable: true,
            description: 'Latest payment transaction for the order',
            properties: {
              id: { type: 'string', format: 'uuid', example: '11111111-1111-1111-1111-111111111111' },
              transactionId: { type: 'string', example: 'rally_12345678_abcdef01' },
              amount: { type: 'string', example: '350.00' },
              status: { $ref: '#/components/schemas/PaymentStatus' },
              paymentMethod: { type: 'string', nullable: true, example: 'telebirr' },
              paidAt: { type: 'string', format: 'date-time', nullable: true },
              createdAt: { type: 'string', format: 'date-time' },
              updatedAt: { type: 'string', format: 'date-time' },
            },
          },
          tickets: {
            type: 'array',
            nullable: true,
            description: 'Issued tickets once the order enters PAID status, otherwise null',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string', format: 'uuid', example: '88888888-8888-8888-8888-888888888888' },
                ticketCode: { type: 'string', example: 'RLY-A3X9K7M2' },
                status: { $ref: '#/components/schemas/TicketStatus' },
                checkedInAt: { type: 'string', format: 'date-time', nullable: true },
                createdAt: { type: 'string', format: 'date-time' },
              },
            },
          },
        },
      },
      OrderEnvelope: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: { $ref: '#/components/schemas/Order' },
        },
      },
      OrderListEnvelope: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'array',
            items: { $ref: '#/components/schemas/Order' },
          },
          meta: { $ref: '#/components/schemas/PaginationMeta' },
        },
      },
      CancelOrderResponse: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          status: { type: 'string', example: 'CANCELLED' },
          message: {
            type: 'string',
            example: 'Order cancelled successfully and reserved inventory released',
          },
        },
      },
      CancelOrderEnvelope: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: { $ref: '#/components/schemas/CancelOrderResponse' },
        },
      },
      InitiatePaymentRequest: {
        type: 'object',
        required: ['orderId'],
        properties: {
          orderId: {
            type: 'string',
            format: 'uuid',
            description: 'UUID of the held order to pay for',
            example: '12345678-1234-1234-1234-123456789abc',
          },
        },
      },
      InitiatePaymentResponse: {
        type: 'object',
        properties: {
          paymentId: { type: 'string', format: 'uuid' },
          orderId: { type: 'string', format: 'uuid' },
          transactionId: { type: 'string', example: 'rally_12345678_abcdef01' },
          checkoutUrl: {
            type: 'string',
            format: 'uri',
            example: 'https://checkout.chapa.co/checkout/payment/mock-checkout-hash',
          },
          amount: { type: 'string', example: '350.00' },
          currency: { type: 'string', example: 'ETB' },
          status: { type: 'string', example: 'PENDING' },
        },
      },
      InitiatePaymentEnvelope: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: { $ref: '#/components/schemas/InitiatePaymentResponse' },
        },
      },
      PaymentDetails: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          orderId: { type: 'string', format: 'uuid' },
          transactionId: { type: 'string', example: 'rally_12345678_abcdef01' },
          amount: { type: 'string', example: '350.00' },
          currency: { type: 'string', example: 'ETB' },
          status: { type: 'string', example: 'SUCCESS' },
          paymentMethod: { type: 'string', example: 'telebirr' },
          platformFee: { type: 'string', example: '17.50' },
          organizerAmount: { type: 'string', example: '332.50' },
          paidAt: { type: 'string', format: 'date-time' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      PaymentDetailsEnvelope: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: { $ref: '#/components/schemas/PaymentDetails' },
        },
      },
      RequestRefundPayload: {
        type: 'object',
        required: ['reason'],
        properties: {
          reason: {
            type: 'string',
            minLength: 5,
            maxLength: 1000,
            example: 'Unable to attend due to emergency scheduling conflict',
          },
        },
      },
      RejectRefundPayload: {
        type: 'object',
        required: ['rejectionReason'],
        properties: {
          rejectionReason: {
            type: 'string',
            minLength: 5,
            maxLength: 1000,
            example: 'Tickets have passed the permissible refund cutoff window',
          },
        },
      },
      RefundDetails: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          orderId: { type: 'string', format: 'uuid' },
          paymentId: { type: 'string', format: 'uuid' },
          requestedBy: { type: 'string', format: 'uuid' },
          amount: { type: 'string', example: '250.00' },
          currency: { type: 'string', example: 'ETB' },
          reason: { type: 'string', example: 'Unable to attend event' },
          status: {
            type: 'string',
            enum: ['REQUESTED', 'APPROVED', 'REJECTED', 'PROCESSED', 'FAILED'],
            example: 'PROCESSED',
          },
          reviewedBy: { type: 'string', format: 'uuid', nullable: true },
          reviewedAt: { type: 'string', format: 'date-time', nullable: true },
          rejectionReason: { type: 'string', nullable: true },
          chapaRefundRef: {
            type: 'string',
            nullable: true,
            example: 'chapa_ref_12345',
          },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      RefundEnvelope: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: { $ref: '#/components/schemas/RefundDetails' },
        },
      },
      RefundListEnvelope: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'array',
            items: { $ref: '#/components/schemas/RefundDetails' },
          },
          meta: { $ref: '#/components/schemas/PaginationMeta' },
        },
      },
      OrganizerDashboardResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'object',
            properties: {
              totalEvents: { type: 'integer', example: 5 },
              upcomingEventsCount: { type: 'integer', example: 2 },
              eventsByStatus: {
                type: 'object',
                additionalProperties: { type: 'integer' },
                example: { PUBLISHED: 3, DRAFT: 2 },
              },
              totalTicketsSold: { type: 'integer', example: 120 },
              financials: {
                type: 'object',
                properties: {
                  grossRevenue: { type: 'string', example: '12000.00' },
                  platformFees: { type: 'string', example: '600.00' },
                  netRevenue: { type: 'string', example: '11400.00' },
                  refundedAmount: { type: 'string', example: '500.00' },
                  successfulPaymentsCount: { type: 'integer', example: 60 },
                  refundedPaymentsCount: { type: 'integer', example: 2 },
                  totalRefundsCount: { type: 'integer', example: 2 },
                },
              },
            },
          },
        },
      },
      EventSalesResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'object',
            properties: {
              event: {
                type: 'object',
                properties: {
                  id: { type: 'string', format: 'uuid' },
                  title: { type: 'string', example: 'Tech Conference 2026' },
                  status: { type: 'string', example: 'PUBLISHED' },
                  startAt: { type: 'string', format: 'date-time' },
                  endAt: { type: 'string', format: 'date-time' },
                },
              },
              revenue: {
                type: 'object',
                properties: {
                  grossRevenue: { type: 'string', example: '25000.00' },
                  platformFees: { type: 'string', example: '1250.00' },
                  netRevenue: { type: 'string', example: '23750.00' },
                  refundedAmount: { type: 'string', example: '500.00' },
                  successfulPaymentsCount: { type: 'integer', example: 100 },
                  refundedPaymentsCount: { type: 'integer', example: 2 },
                },
              },
              ticketTiers: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string', format: 'uuid' },
                    name: { type: 'string', example: 'VIP Pass' },
                    price: { type: 'string', example: '250.00' },
                    capacity: { type: 'integer', example: 200 },
                    soldQuantity: { type: 'integer', example: 100 },
                    remainingQuantity: { type: 'integer', example: 100 },
                  },
                },
              },
              refunds: {
                type: 'object',
                properties: {
                  totalCount: { type: 'integer', example: 2 },
                  totalAmount: { type: 'string', example: '500.00' },
                  breakdown: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        status: { type: 'string', example: 'PROCESSED' },
                        count: { type: 'integer', example: 2 },
                        amount: { type: 'string', example: '500.00' },
                      },
                    },
                  },
                },
              },
              timeFilter: {
                type: 'object',
                properties: {
                  from: { type: 'string', format: 'date-time', nullable: true },
                  to: { type: 'string', format: 'date-time', nullable: true },
                },
              },
            },
          },
        },
      },
      EventAttendeesResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                ticketId: { type: 'string', format: 'uuid' },
                ticketCode: { type: 'string', example: 'RLY-ABCD1234' },
                status: { type: 'string', example: 'VALID' },
                checkedIn: { type: 'boolean', example: false },
                checkedInAt: { type: 'string', format: 'date-time', nullable: true },
                purchasedAt: { type: 'string', format: 'date-time' },
                attendee: {
                  type: 'object',
                  nullable: true,
                  properties: {
                    id: { type: 'string', format: 'uuid' },
                    name: { type: 'string', example: 'Jane Doe' },
                    username: { type: 'string', example: 'janedoe' },
                    email: { type: 'string', format: 'email', example: 'jane@example.com' },
                  },
                },
                ticketTier: {
                  type: 'object',
                  nullable: true,
                  properties: {
                    id: { type: 'string', format: 'uuid' },
                    name: { type: 'string', example: 'General Admission' },
                    price: { type: 'string', example: '100.00' },
                  },
                },
                orderId: { type: 'string', format: 'uuid', nullable: true },
              },
            },
          },
          meta: { $ref: '#/components/schemas/PaginationMeta' },
        },
      },
      EventAnalyticsResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'object',
            properties: {
              event: {
                type: 'object',
                properties: {
                  id: { type: 'string', format: 'uuid' },
                  title: { type: 'string', example: 'Festival 2026' },
                  status: { type: 'string', example: 'PUBLISHED' },
                },
              },
              checkInStats: {
                type: 'object',
                properties: {
                  totalTickets: { type: 'integer', example: 200 },
                  validTickets: { type: 'integer', example: 180 },
                  checkedInTickets: { type: 'integer', example: 90 },
                  cancelledTickets: { type: 'integer', example: 20 },
                  checkInRatePercentage: { type: 'number', example: 50 },
                },
              },
              capacityStats: {
                type: 'object',
                properties: {
                  totalCapacity: { type: 'integer', example: 300 },
                  totalSoldQuantity: { type: 'integer', example: 180 },
                  sellThroughRatePercentage: { type: 'number', example: 60 },
                },
              },
              ordersSummary: {
                type: 'object',
                additionalProperties: { type: 'integer' },
                example: { PAID: 90, CANCELLED: 10 },
              },
              dailySales: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    date: { type: 'string', example: '2026-07-01' },
                    ticketsSold: { type: 'integer', example: 45 },
                    grossRevenue: { type: 'string', example: '4500.00' },
                    platformFees: { type: 'string', example: '225.00' },
                    netRevenue: { type: 'string', example: '4275.00' },
                  },
                },
              },
            },
          },
        },
      },
      AdminDashboardResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'object',
            properties: {
              users: {
                type: 'object',
                properties: {
                  total: { type: 'integer', example: 1250 },
                  byRole: {
                    type: 'object',
                    properties: {
                      USER: { type: 'integer', example: 1100 },
                      ORGANIZER: { type: 'integer', example: 145 },
                      ADMIN: { type: 'integer', example: 5 },
                    },
                  },
                },
              },
              organizers: {
                type: 'object',
                properties: {
                  totalApproved: { type: 'integer', example: 145 },
                  pendingApplications: { type: 'integer', example: 8 },
                },
              },
              events: {
                type: 'object',
                properties: {
                  total: { type: 'integer', example: 340 },
                  byStatus: {
                    type: 'object',
                    properties: {
                      DRAFT: { type: 'integer', example: 45 },
                      PUBLISHED: { type: 'integer', example: 120 },
                      CLOSED: { type: 'integer', example: 15 },
                      CANCELLED: { type: 'integer', example: 10 },
                      COMPLETED: { type: 'integer', example: 150 },
                    },
                  },
                  flaggedForModeration: { type: 'integer', example: 3 },
                },
              },
              financials: {
                type: 'object',
                properties: {
                  grossMerchandiseValue: { type: 'string', example: '3500000.00' },
                  platformFeesCollected: { type: 'string', example: '175000.00' },
                  netOrganizerRevenue: { type: 'string', example: '3325000.00' },
                  totalRefundedAmount: { type: 'string', example: '25000.00' },
                  successfulPaymentsCount: { type: 'integer', example: 5400 },
                  refundedPaymentsCount: { type: 'integer', example: 35 },
                },
              },
              actionablePending: {
                type: 'object',
                properties: {
                  pendingOrganizerApplications: { type: 'integer', example: 8 },
                  pendingRefundRequests: { type: 'integer', example: 4 },
                  flaggedEvents: { type: 'integer', example: 3 },
                },
              },
            },
          },
        },
      },
      AdminTransactionsResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string', format: 'uuid' },
                transactionId: { type: 'string', example: 'rally-ord-12345' },
                amount: { type: 'string', example: '500.00' },
                status: { type: 'string', example: 'SUCCESS' },
                paymentMethod: { type: 'string', example: 'Telebirr' },
                platformFee: { type: 'string', example: '25.00' },
                organizerAmount: { type: 'string', example: '475.00' },
                paidAt: { type: 'string', format: 'date-time' },
                createdAt: { type: 'string', format: 'date-time' },
                order: {
                  type: 'object',
                  nullable: true,
                  properties: {
                    id: { type: 'string', format: 'uuid' },
                    quantity: { type: 'integer', example: 2 },
                    totalAmount: { type: 'string', example: '500.00' },
                    status: { type: 'string', example: 'PAID' },
                    user: {
                      type: 'object',
                      nullable: true,
                      properties: {
                        id: { type: 'string', format: 'uuid' },
                        name: { type: 'string', example: 'John Doe' },
                        username: { type: 'string', example: 'johndoe' },
                      },
                    },
                    ticketType: {
                      type: 'object',
                      nullable: true,
                      properties: {
                        id: { type: 'string', format: 'uuid' },
                        name: { type: 'string', example: 'VIP' },
                        price: { type: 'string', example: '250.00' },
                        event: {
                          type: 'object',
                          nullable: true,
                          properties: {
                            id: { type: 'string', format: 'uuid' },
                            title: { type: 'string', example: 'Addis Music Fest' },
                            organizer: {
                              type: 'object',
                              nullable: true,
                              properties: {
                                id: { type: 'string', format: 'uuid' },
                                name: { type: 'string', example: 'Event Producer' },
                                businessName: { type: 'string', example: 'Producer Ent' },
                              },
                            },
                          },
                        },
                      },
                    },
                  },
                },
                refunds: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      id: { type: 'string', format: 'uuid' },
                      amount: { type: 'string', example: '500.00' },
                      status: { type: 'string', example: 'PROCESSED' },
                    },
                  },
                },
              },
            },
          },
          meta: { $ref: '#/components/schemas/PaginationMeta' },
        },
      },
      AdminTransactionDetailResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'object',
            properties: {
              id: { type: 'string', format: 'uuid' },
              transactionId: { type: 'string', example: 'rally-ord-12345' },
              amount: { type: 'string', example: '500.00' },
              status: { type: 'string', example: 'SUCCESS' },
              paymentMethod: { type: 'string', example: 'Telebirr' },
              platformFee: { type: 'string', example: '25.00' },
              organizerAmount: { type: 'string', example: '475.00' },
              paidAt: { type: 'string', format: 'date-time' },
              createdAt: { type: 'string', format: 'date-time' },
              buyer: {
                type: 'object',
                nullable: true,
                properties: {
                  id: { type: 'string', format: 'uuid' },
                  name: { type: 'string', example: 'Jane Doe' },
                  username: { type: 'string', example: 'janedoe' },
                  email: { type: 'string', format: 'email', example: 'jane@example.com' },
                },
              },
              order: {
                type: 'object',
                nullable: true,
                properties: {
                  id: { type: 'string', format: 'uuid' },
                  quantity: { type: 'integer', example: 2 },
                  totalAmount: { type: 'string', example: '500.00' },
                  status: { type: 'string', example: 'PAID' },
                  createdAt: { type: 'string', format: 'date-time' },
                },
              },
              event: {
                type: 'object',
                nullable: true,
                properties: {
                  id: { type: 'string', format: 'uuid' },
                  title: { type: 'string', example: 'Summer Gala 2026' },
                  location: { type: 'string', example: 'Addis Ababa' },
                  startAt: { type: 'string', format: 'date-time' },
                  endAt: { type: 'string', format: 'date-time' },
                  status: { type: 'string', example: 'PUBLISHED' },
                  organizer: {
                    type: 'object',
                    nullable: true,
                    properties: {
                      id: { type: 'string', format: 'uuid' },
                      name: { type: 'string', example: 'Mega Events' },
                      businessName: { type: 'string', example: 'Mega Events LLC' },
                      email: { type: 'string', format: 'email', example: 'info@mega.com' },
                    },
                  },
                },
              },
              ticketType: {
                type: 'object',
                nullable: true,
                properties: {
                  id: { type: 'string', format: 'uuid' },
                  name: { type: 'string', example: 'VIP Pass' },
                  price: { type: 'string', example: '250.00' },
                },
              },
              tickets: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string', format: 'uuid' },
                    ticketCode: { type: 'string', example: 'RLY-ABC1234' },
                    status: { type: 'string', example: 'VALID' },
                    checkedInAt: { type: 'string', format: 'date-time', nullable: true },
                  },
                },
              },
              refunds: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string', format: 'uuid' },
                    amount: { type: 'string', example: '500.00' },
                    reason: { type: 'string', example: 'Event rescheduled' },
                    status: { type: 'string', example: 'PROCESSED' },
                    reviewedAt: { type: 'string', format: 'date-time', nullable: true },
                    reviewer: {
                      type: 'object',
                      nullable: true,
                      properties: {
                        id: { type: 'string', format: 'uuid' },
                        name: { type: 'string', example: 'Admin Reviewer' },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
      AdminSettlementsResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                organizer: {
                  type: 'object',
                  properties: {
                    id: { type: 'string', format: 'uuid' },
                    name: { type: 'string', example: 'Music Producer' },
                    username: { type: 'string', example: 'musicproducer' },
                    businessName: { type: 'string', example: 'Harmonic Sounds' },
                    email: { type: 'string', format: 'email', example: 'producer@harmonic.com' },
                  },
                },
                completedEventsCount: { type: 'integer', example: 4 },
                successfulPaymentsCount: { type: 'integer', example: 350 },
                grossSales: { type: 'string', example: '175000.00' },
                platformFees: { type: 'string', example: '8750.00' },
                netSales: { type: 'string', example: '166250.00' },
                refundsAmount: { type: 'string', example: '2500.00' },
                netPayableBalance: { type: 'string', example: '163750.00' },
              },
            },
          },
          meta: { $ref: '#/components/schemas/PaginationMeta' },
        },
      },
      AdminSettlementDetailResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'object',
            properties: {
              organizer: {
                type: 'object',
                properties: {
                  id: { type: 'string', format: 'uuid' },
                  name: { type: 'string', example: 'Music Producer' },
                  username: { type: 'string', example: 'musicproducer' },
                  businessName: { type: 'string', example: 'Harmonic Sounds' },
                  email: { type: 'string', format: 'email', example: 'producer@harmonic.com' },
                  phone: { type: 'string', example: '+251911234567', nullable: true },
                },
              },
              events: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string', format: 'uuid' },
                    title: { type: 'string', example: 'Grand Symphony' },
                    status: { type: 'string', example: 'COMPLETED' },
                    startAt: { type: 'string', format: 'date-time' },
                    endAt: { type: 'string', format: 'date-time' },
                    isSettlementEligible: { type: 'boolean', example: true },
                    grossSales: { type: 'string', example: '75000.00' },
                    platformFees: { type: 'string', example: '3750.00' },
                    netSales: { type: 'string', example: '71250.00' },
                    refundsAmount: { type: 'string', example: '1000.00' },
                    payableBalance: { type: 'string', example: '70250.00' },
                  },
                },
              },
              totals: {
                type: 'object',
                properties: {
                  grossSales: { type: 'string', example: '175000.00' },
                  platformFees: { type: 'string', example: '8750.00' },
                  netSales: { type: 'string', example: '166250.00' },
                  refundsAmount: { type: 'string', example: '2500.00' },
                  netPayableBalance: { type: 'string', example: '163750.00' },
                },
              },
            },
          },
        },
      },
      AdminPlatformFeesResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'object',
            properties: {
              currentRate: { type: 'string', example: '5.00' },
              totalCollected: { type: 'string', example: '185000.00' },
              history: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string', format: 'uuid' },
                    feePercent: { type: 'string', example: '5.00' },
                    effectiveFrom: { type: 'string', format: 'date-time' },
                    reason: { type: 'string', example: 'Initial platform baseline', nullable: true },
                    changedBy: {
                      type: 'object',
                      nullable: true,
                      properties: {
                        id: { type: 'string', format: 'uuid' },
                        name: { type: 'string', example: 'Admin User' },
                      },
                    },
                    createdAt: { type: 'string', format: 'date-time' },
                  },
                },
              },
            },
          },
        },
      },
      UpdatePlatformFeePayload: {
        type: 'object',
        required: ['feePercent'],
        properties: {
          feePercent: {
            type: 'number',
            minimum: 0,
            maximum: 100,
            example: 6.5,
            description: 'New global commission percentage rate',
          },
          reason: {
            type: 'string',
            maxLength: 500,
            example: 'Quarterly commission adjustment',
            description: 'Administrative reason for rate adjustment',
          },
        },
      },
      AdminAuditLogsResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string', format: 'uuid' },
                action: { type: 'string', example: 'EVENT_PUBLISHED' },
                entityType: { type: 'string', example: 'EVENT' },
                entityId: { type: 'string', format: 'uuid' },
                metadata: { type: 'object', nullable: true },
                ipAddress: { type: 'string', example: '192.168.1.1', nullable: true },
                createdAt: { type: 'string', format: 'date-time' },
                user: {
                  type: 'object',
                  nullable: true,
                  properties: {
                    id: { type: 'string', format: 'uuid' },
                    name: { type: 'string', example: 'Organizer User' },
                    username: { type: 'string', example: 'orguser' },
                    role: { type: 'string', example: 'ORGANIZER' },
                  },
                },
              },
            },
          },
          meta: { $ref: '#/components/schemas/PaginationMeta' },
        },
      },
      AdminAuditLogDetailResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'object',
            properties: {
              id: { type: 'string', format: 'uuid' },
              action: { type: 'string', example: 'PLATFORM_FEE_CHANGED' },
              entityType: { type: 'string', example: 'PLATFORM_SETTINGS' },
              entityId: { type: 'string', format: 'uuid' },
              metadata: {
                type: 'object',
                properties: {
                  previousFeePercent: { type: 'string', example: '5.00' },
                  newFeePercent: { type: 'string', example: '6.50' },
                  reason: { type: 'string', example: 'Periodic commission review' },
                },
              },
              ipAddress: { type: 'string', example: '127.0.0.1', nullable: true },
              createdAt: { type: 'string', format: 'date-time' },
              user: {
                type: 'object',
                nullable: true,
                properties: {
                  id: { type: 'string', format: 'uuid' },
                  name: { type: 'string', example: 'Super Admin' },
                  username: { type: 'string', example: 'superadmin' },
                  role: { type: 'string', example: 'ADMIN' },
                },
              },
            },
          },
        },
      },
      PayoutBalanceResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'object',
            properties: {
              completedNetSales: { type: 'string', example: '10000.00' },
              refundsDeducted: { type: 'string', example: '500.00' },
              totalPayoutsDeducted: { type: 'string', example: '2000.00' },
              availableBalance: { type: 'string', example: '7500.00' },
              minPayoutAmount: { type: 'string', example: '500.00' },
              activePayoutsCount: { type: 'integer', example: 2 },
              canWithdraw: { type: 'boolean', example: true },
            },
          },
        },
      },
      OrderPayoutRequest: {
        type: 'object',
        required: ['amount', 'bankName', 'accountNumber', 'accountName'],
        properties: {
          amount: { type: 'number', minimum: 0.01, example: 1500.00 },
          bankCode: { type: 'string', example: 'cbe', nullable: true },
          bankSlug: { type: 'string', example: 'cbe', nullable: true },
          bankName: { type: 'string', example: 'Commercial Bank of Ethiopia' },
          accountNumber: { type: 'string', example: '100012345678' },
          accountName: { type: 'string', example: 'Abebe Bikila' },
        },
      },
      PayoutEntity: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          organizerId: { type: 'string', format: 'uuid' },
          amount: { type: 'string', example: '1500.00' },
          status: {
            type: 'string',
            enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'],
            example: 'COMPLETED',
          },
          bankCode: { type: 'string', example: 'cbe', nullable: true },
          bankName: { type: 'string', example: 'Commercial Bank of Ethiopia' },
          accountNumber: { type: 'string', example: '100012345678' },
          accountName: { type: 'string', example: 'Abebe Bikila' },
          payoutReference: { type: 'string', example: 'PO-20261109-1234' },
          gatewayReference: { type: 'string', example: 'CHAPA-TRX-888', nullable: true },
          failureReason: { type: 'string', example: null, nullable: true },
          processedAt: { type: 'string', format: 'date-time', nullable: true },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      PayoutResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          message: { type: 'string', example: 'Payout request processed successfully' },
          data: { $ref: '#/components/schemas/PayoutEntity' },
        },
      },
      OrganizerPayoutsListResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'array',
            items: { $ref: '#/components/schemas/PayoutEntity' },
          },
          meta: { $ref: '#/components/schemas/PaginationMeta' },
        },
      },
      AdminPayoutEntity: {
        allOf: [
          { $ref: '#/components/schemas/PayoutEntity' },
          {
            type: 'object',
            properties: {
              organizer: {
                type: 'object',
                properties: {
                  id: { type: 'string', format: 'uuid' },
                  name: { type: 'string', example: 'Abebe Bikila' },
                  username: { type: 'string', example: 'abebeg' },
                  email: { type: 'string', format: 'email', example: 'abebe@example.com' },
                  businessName: { type: 'string', example: 'Abebe Productions' },
                  phone: { type: 'string', example: '+251911223344' },
                },
              },
            },
          },
        ],
      },
      AdminPayoutsListResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: {
            type: 'array',
            items: { $ref: '#/components/schemas/AdminPayoutEntity' },
          },
          meta: { $ref: '#/components/schemas/PaginationMeta' },
        },
      },
      AdminPayoutDetailResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          data: { $ref: '#/components/schemas/AdminPayoutEntity' },
        },
      },
      UpdatePlatformSettingsRequest: {
        type: 'object',
        required: ['minPayoutAmount'],
        properties: {
          minPayoutAmount: { type: 'number', minimum: 0, example: 500.00 },
        },
      },
      PlatformSettingsResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          message: { type: 'string', example: 'Platform settings updated successfully' },
          data: {
            type: 'object',
            properties: {
              id: { type: 'string', format: 'uuid' },
              minPayoutAmount: { type: 'string', example: '500.00' },
              updatedAt: { type: 'string', format: 'date-time' },
            },
          },
        },
      },
    },
  },
}

export { swaggerUi }
export default {
  swaggerSpec,
  swaggerUi
}

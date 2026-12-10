import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';

describe('Backend tooling smoke check', () => {
  it('initializes Express and responds via Supertest', async () => {
    const app = createApp();
    const response = await request(app).get('/__tooling-check__');

    expect(response.status).toBe(404);
  });
});

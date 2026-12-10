import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config({
  path: path.resolve(process.cwd(), '.env.test'),
  override: false,
});

process.env.NODE_ENV = 'test';

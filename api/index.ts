import dotenv from 'dotenv';
import { createDefaultApp } from '../backend/src/app';

dotenv.config();

/**
 * Thin Vercel Serverless Function entry point importing the standalone Express API app.
 * Bundles zero Vite dependencies so Vercel Node 20 functions cold-start cleanly.
 */
const { app } = createDefaultApp();

export default app;

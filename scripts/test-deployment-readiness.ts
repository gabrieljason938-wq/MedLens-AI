/**
 * MedLens AI - Production Deployment Readiness Verification Suite
 * Verifies production build artifacts, Docker configuration, environment templates,
 * anatomical model asset presence, server health endpoints, and SPA routing fallbacks.
 */

import fs from 'fs';
import path from 'path';

// Set environment for in-process production testing
process.env.NODE_ENV = 'production';
process.env.MEDLENS_DISABLE_AUTO_START = 'true';
process.env.GEMINI_API_KEY = 'test-key-for-deployment-audit';

import { createServerApp } from '../server';

console.log('🚀 =====================================================================');
console.log('🚀  MEDLENS AI PRODUCTION DEPLOYMENT READINESS VERIFICATION');
console.log('🚀 =====================================================================\n');

let totalChecks = 0;
let passedChecks = 0;

function check(title: string, condition: boolean, detail?: string) {
  totalChecks++;
  if (condition) {
    passedChecks++;
    console.log(`  ✅ [PASS] ${title}`);
  } else {
    console.error(`  ❌ [FAIL] ${title} ${detail ? `(${detail})` : ''}`);
  }
}

async function runDeploymentVerification() {
  const rootDir = process.cwd();
  const distDir = path.resolve(rootDir, 'dist');
  const distModelsDir = path.resolve(distDir, 'models', 'z-anatomy');

  // -------------------------------------------------------------------------
  // 1. Client & Server Production Build Artifacts
  // -------------------------------------------------------------------------
  console.log('[SECTION 1: Production Build Artifacts]');

  const indexHtml = path.resolve(distDir, 'index.html');
  check('dist/index.html generated', fs.existsSync(indexHtml));
  if (fs.existsSync(indexHtml)) {
    const htmlContent = fs.readFileSync(indexHtml, 'utf-8');
    check('dist/index.html includes root div', htmlContent.includes('id="root"'));
    check('dist/index.html links production stylesheet', htmlContent.includes('<link rel="stylesheet"'));
    check('dist/index.html loads entry module', htmlContent.includes('<script type="module"'));
  }

  const serverJs = path.resolve(distDir, 'server.js');
  check('dist/server.js compiled and present', fs.existsSync(serverJs));
  if (fs.existsSync(serverJs)) {
    const stat = fs.statSync(serverJs);
    check('dist/server.js size > 100KB', stat.size > 100 * 1024, `${Math.round(stat.size / 1024)} KB`);
  }

  const distAssetsDir = path.resolve(distDir, 'assets');
  check('dist/assets directory exists', fs.existsSync(distAssetsDir));
  if (fs.existsSync(distAssetsDir)) {
    const assetFiles = fs.readdirSync(distAssetsDir);
    check('dist/assets contains compiled JS bundles', assetFiles.some((f) => f.endsWith('.js')));
    check('dist/assets contains compiled CSS styles', assetFiles.some((f) => f.endsWith('.css')));
    check('dist/assets contains 3D Three.js vendor bundle', assetFiles.some((f) => f.includes('vendor-three')));
    check('dist/assets contains Firebase vendor bundle', assetFiles.some((f) => f.includes('vendor-firebase')));
  }

  // -------------------------------------------------------------------------
  // 2. Anatomical 3D Model Assets
  // -------------------------------------------------------------------------
  console.log('\n[SECTION 2: Anatomical 3D Model Assets]');

  check('dist/models/z-anatomy directory present', fs.existsSync(distModelsDir));
  const manifestPath = path.resolve(distModelsDir, 'manifest.json');
  check('z-anatomy manifest.json present in dist', fs.existsSync(manifestPath));
  if (fs.existsSync(manifestPath)) {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
    check('Manifest contains source & license', Boolean(manifest.source && manifest.license));
    check('Manifest defines layers array', Array.isArray(manifest.layers) && manifest.layers.length > 0);
  }

  const requiredGlbFiles = ['body.glb', 'cardiovascular.glb', 'joints.glb', 'lymphoid.glb', 'visceral.glb'];
  for (const glb of requiredGlbFiles) {
    const glbPath = path.resolve(distModelsDir, glb);
    check(`Anatomical GLB file present: ${glb}`, fs.existsSync(glbPath));
    if (fs.existsSync(glbPath)) {
      const glbStat = fs.statSync(glbPath);
      check(`GLB file valid size (>10KB): ${glb}`, glbStat.size > 10240, `${Math.round(glbStat.size / 1024)} KB`);
    }
  }

  // -------------------------------------------------------------------------
  // 3. Docker & Deployment Configuration
  // -------------------------------------------------------------------------
  console.log('\n[SECTION 3: Docker & Container Configuration]');

  const dockerfilePath = path.resolve(rootDir, 'Dockerfile');
  check('Dockerfile exists', fs.existsSync(dockerfilePath));
  if (fs.existsSync(dockerfilePath)) {
    const df = fs.readFileSync(dockerfilePath, 'utf-8');
    check('Dockerfile implements multi-stage builder', df.includes('AS builder'));
    check('Dockerfile implements production runner stage', df.includes('AS runner'));
    check('Dockerfile uses secure non-root user (USER node)', df.includes('USER node'));
    check('Dockerfile configures container HEALTHCHECK', df.includes('HEALTHCHECK'));
    check('Dockerfile binds to PORT environment variable', df.includes('EXPOSE 3000') && df.includes('${PORT:-3000}'));
    check('Dockerfile executes compiled dist/server.js', df.includes('["node", "dist/server.js"]'));
  }

  const dockerignorePath = path.resolve(rootDir, '.dockerignore');
  check('.dockerignore exists', fs.existsSync(dockerignorePath));
  if (fs.existsSync(dockerignorePath)) {
    const di = fs.readFileSync(dockerignorePath, 'utf-8');
    check('.dockerignore ignores node_modules', di.includes('node_modules/'));
    check('.dockerignore ignores .env secrets', di.includes('.env'));
    check('.dockerignore ignores dist directory', di.includes('dist/'));
  }

  // -------------------------------------------------------------------------
  // 4. Environment Variables & Security Hygiene
  // -------------------------------------------------------------------------
  console.log('\n[SECTION 4: Environment Variables & Security Documentation]');

  const envExamplePath = path.resolve(rootDir, '.env.example');
  check('.env.example template exists', fs.existsSync(envExamplePath));
  if (fs.existsSync(envExamplePath)) {
    const envContent = fs.readFileSync(envExamplePath, 'utf-8');
    check('.env.example documents GEMINI_API_KEY', envContent.includes('GEMINI_API_KEY'));
    check('.env.example documents VITE_FIREBASE_API_KEY', envContent.includes('VITE_FIREBASE_API_KEY'));
    check('.env.example documents VITE_FIREBASE_PROJECT_ID', envContent.includes('VITE_FIREBASE_PROJECT_ID'));
    check('.env.example documents VITE_FIREBASE_STORAGE_BUCKET', envContent.includes('VITE_FIREBASE_STORAGE_BUCKET'));
    check('.env.example documents PORT variable', envContent.includes('PORT='));
    check('.env.example documents APP_URL variable', envContent.includes('APP_URL='));
    check('.env.example documents ALLOWED_ORIGINS variable', envContent.includes('ALLOWED_ORIGINS='));
    check('.env.example warns against committing private keys', envContent.includes('NEVER commit'));
  }

  const gitignorePath = path.resolve(rootDir, '.gitignore');
  check('.gitignore exists', fs.existsSync(gitignorePath));
  if (fs.existsSync(gitignorePath)) {
    const gi = fs.readFileSync(gitignorePath, 'utf-8');
    check('.gitignore excludes .env files', gi.includes('.env'));
    check('.gitignore excludes service account keys', gi.includes('*service-account*.json'));
    check('.gitignore excludes dist build artifacts', gi.includes('dist/'));
    check('.gitignore excludes node_modules', gi.includes('node_modules/'));
  }

  // -------------------------------------------------------------------------
  // 5. Server Runtime, Health Endpoints & SPA Routing Fallback Test
  // -------------------------------------------------------------------------
  console.log('\n[SECTION 5: Production Server Runtime & Health Endpoints]');

  const app = createServerApp();
  const stack = (app as any)._router?.stack || [];

  // 5A: Route registrations
  const routes = stack.filter((l: any) => l.route).map((l: any) => l.route.path);
  check('/health route registered', routes.includes('/health'));
  check('/api/health route registered', routes.includes('/api/health'));
  check('SPA fallback wildcard route (*) registered', routes.includes('*'));

  // 5B: /health handler execution
  const healthLayer = stack.find((l: any) => l.route && l.route.path === '/health');
  let healthResult: any = null;
  const mockRes = {
    json: (data: any) => {
      healthResult = data;
    },
    status: function (this: any) {
      return this;
    },
    setHeader: () => {},
  };
  if (healthLayer && healthLayer.route?.stack?.[0]?.handle) {
    healthLayer.route.stack[0].handle({}, mockRes);
  }

  check('/health handler responds with status: healthy', healthResult?.status === 'healthy');
  check('/health handler identifies model asset', Boolean(healthResult?.modelAsset && healthResult.modelAsset.url));
  check('/health reports correct service name', healthResult?.service === 'medlens-ai');

  // 5C: Security Headers Middleware (Layer 3)
  const secMiddlewareLayer = stack[3];
  const secHeaders: Record<string, string> = {};
  const mockSecRes = {
    setHeader: (k: string, v: string) => {
      secHeaders[k.toLowerCase()] = String(v);
    },
  };
  let secNextCalled = false;
  if (secMiddlewareLayer && secMiddlewareLayer.handle) {
    secMiddlewareLayer.handle({ url: '/', headers: {} }, mockSecRes, () => {
      secNextCalled = true;
    });
  }
  check('Security headers middleware registered and active', secNextCalled);
  check('X-Content-Type-Options: nosniff header configured', secHeaders['x-content-type-options'] === 'nosniff');
  check('X-Frame-Options: DENY header configured', secHeaders['x-frame-options'] === 'DENY');
  check('Content-Security-Policy header configured', Boolean(secHeaders['content-security-policy']));

  // 5D: CORS Middleware Configuration (Layer 4)
  const corsMiddlewareLayer = stack[4];
  const corsHeaders: Record<string, string> = {};
  const mockCorsRes = {
    setHeader: (k: string, v: string) => {
      corsHeaders[k.toLowerCase()] = String(v);
    },
    status: function (this: any) {
      return this;
    },
    end: () => {},
  };
  let corsNextCalled = false;
  if (corsMiddlewareLayer && corsMiddlewareLayer.handle) {
    corsMiddlewareLayer.handle(
      { url: '/', headers: { origin: 'http://localhost:3000' } },
      mockCorsRes,
      () => {
        corsNextCalled = true;
      }
    );
  }
  check('CORS middleware allows local development origin', corsNextCalled);
  check('CORS Access-Control-Allow-Methods configured', Boolean(corsHeaders['access-control-allow-methods']));

  // 5E: SPA Fallback Wildcard Handler Execution
  const spaWildcardLayer = stack.find((l: any) => l.route && l.route.path === '*');
  let sentFile = '';
  let spaHeaders: Record<string, string> = {};
  const mockSpaRes = {
    setHeader: (k: string, v: string) => {
      spaHeaders[k.toLowerCase()] = String(v);
    },
    sendFile: (p: string) => {
      sentFile = p;
    },
  };
  if (spaWildcardLayer && spaWildcardLayer.route?.stack?.[0]?.handle) {
    spaWildcardLayer.route.stack[0].handle({}, mockSpaRes);
  }
  check('SPA wildcard route serves index.html', sentFile.endsWith('index.html') && fs.existsSync(sentFile));
  check('SPA wildcard sets no-cache header', (spaHeaders['cache-control'] || '').includes('no-cache'));

  // -------------------------------------------------------------------------
  // Summary
  // -------------------------------------------------------------------------
  console.log('\n=====================================================================');
  console.log(`🚀 DEPLOYMENT READINESS: ${passedChecks}/${totalChecks} CHECKS PASSED (${Math.round((passedChecks / totalChecks) * 100)}%)`);
  console.log('=====================================================================\n');

  if (passedChecks === totalChecks) {
    console.log('🎉 MEDLENS AI IS 100% PRODUCTION-DEPLOYABLE!');
  } else {
    console.error('⚠️ Some deployment checks failed.');
    process.exit(1);
  }
}

runDeploymentVerification().catch((err) => {
  console.error('Fatal deployment readiness test error:', err);
  process.exit(1);
});

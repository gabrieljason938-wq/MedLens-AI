import { UiText, ui } from '../../i18n/UiText';
import React, { lazy, Suspense } from 'react';
import type { AnatomyViewerProps } from './AnatomyViewer';

// Public routes do not download or initialize the dashboard's WebGL engine.
const Viewer = lazy(() => import('./AnatomyViewer').then(module => ({ default: module.AnatomyViewer })));
export const LazyAnatomyViewer: React.FC<AnatomyViewerProps> = props => (
  <Suspense fallback={<div role="status" className="flex h-[540px] items-center justify-center text-sm text-cyan-500"><UiText value={"Loading interactive anatomical atlas…"} /></div>}>
    <Viewer {...props} />
  </Suspense>
);

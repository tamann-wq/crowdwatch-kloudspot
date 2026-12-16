import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// Unmount rendered components between tests (auto-cleanup needs Vitest globals, which are not enabled).
afterEach(() => cleanup());

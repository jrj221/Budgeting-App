import type { ReactNode } from 'react';
import { useAppTheme } from '../contexts/theme-context';
import { SidebarNav, SIDEBAR_WIDTH } from './sidebar-nav';

export function AppShell({ children }: { children: ReactNode }) {
  const { scheme } = useAppTheme();

  return (
    <div style={{ minHeight: '100vh', backgroundColor: scheme.background, color: scheme.text }}>
      <SidebarNav />
      <main
        className="app-fade-in"
        style={{
          marginLeft: SIDEBAR_WIDTH,
          padding: '36px 56px 64px',
        }}
      >
        <div style={{ maxWidth: 1760, margin: '0 auto' }}>{children}</div>
      </main>
    </div>
  );
}

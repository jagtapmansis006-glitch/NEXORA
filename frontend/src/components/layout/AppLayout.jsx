import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import TopBar from './TopBar';

const pageMeta = {
  '/developer': { title: 'AI service', breadcrumb: 'Developer console' },
};

export default function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const meta = pageMeta[location.pathname] || { title: 'NEXORA', breadcrumb: null };

  return (
    <div className="app-shell flex h-screen overflow-hidden bg-surface-0">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          title={meta.title}
          breadcrumb={meta.breadcrumb}
          onMenuClick={() => setSidebarOpen(true)}
        />

        <main className="page-stage flex-1 overflow-hidden">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

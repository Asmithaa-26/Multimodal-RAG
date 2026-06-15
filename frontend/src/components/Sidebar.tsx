'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { 
  LayoutDashboard, 
  UploadCloud, 
  Search, 
  MessageSquare, 
  GitFork, 
  Settings as SettingsIcon, 
  ShieldAlert, 
  LogOut, 
  Activity,
  Terminal
} from 'lucide-react';

export default function Sidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const [username, setUsername] = useState('Analyst');
  const [role, setRole] = useState('viewer');

  useEffect(() => {
    const storedUsername = localStorage.getItem('sih_rag_username');
    const storedRole = localStorage.getItem('sih_rag_role');
    
    if (storedUsername) setUsername(storedUsername);
    if (storedRole) setRole(storedRole);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('sih_rag_token');
    localStorage.removeItem('sih_rag_role');
    localStorage.removeItem('sih_rag_username');
    router.replace('/login');
  };

  const navItems = [
    { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, roles: ['admin', 'analyst', 'viewer'] },
    { name: 'Upload Center', path: '/upload', icon: UploadCloud, roles: ['admin', 'analyst'] },
    { name: 'Semantic Search', path: '/search', icon: Search, roles: ['admin', 'analyst', 'viewer'] },
    { name: 'RAG Chat', path: '/chat', icon: MessageSquare, roles: ['admin', 'analyst', 'viewer'] },
    { name: 'Knowledge Graph', path: '/knowledge-graph', icon: GitFork, roles: ['admin', 'analyst'] },
    { name: 'Admin Console', path: '/admin', icon: ShieldAlert, roles: ['admin'] },
    { name: 'Settings', path: '/settings', icon: SettingsIcon, roles: ['admin', 'analyst', 'viewer'] },
  ];

  return (
    <aside className="w-64 bg-card border-r border-border flex flex-col h-screen font-mono shrink-0">
      {/* Brand Header */}
      <div className="p-6 border-b border-border flex items-center gap-3">
        <div className="h-2 w-2 rounded-full bg-secondary animate-ping" />
        <div>
          <div className="font-bold text-gray-200 text-sm tracking-wider font-sans">SIH-RAG CONSOLE</div>
          <div className="text-[9px] text-primary font-mono tracking-widest uppercase">SECURE LINK ACTV</div>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-4 py-6 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          // Check role permissions
          if (!item.roles.includes(role)) return null;
          
          const isActive = pathname === item.path;
          const Icon = item.icon;

          return (
            <Link
              key={item.name}
              href={item.path}
              className={`flex items-center gap-3 px-4 py-2.5 rounded text-xs transition-colors ${
                isActive 
                  ? 'bg-primary-glow border-l-2 border-primary text-primary font-semibold' 
                  : 'text-gray-400 hover:bg-border/30 hover:text-gray-100'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.name}</span>
            </Link>
          );
        })}
      </nav>

      {/* Operator Session Info */}
      <div className="p-4 border-t border-border bg-background/50">
        <div className="flex items-center gap-3 mb-4">
          <div className="h-8 w-8 rounded bg-border flex items-center justify-center text-primary font-sans font-bold text-sm">
            {username.slice(0, 2).toUpperCase()}
          </div>
          <div className="overflow-hidden">
            <div className="text-xs text-gray-300 font-semibold truncate">{username}</div>
            <div className="text-[9px] text-muted uppercase tracking-wider">{role}</div>
          </div>
        </div>

        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-3 px-4 py-2 text-xs text-alert hover:bg-alert/5 rounded border border-transparent hover:border-alert/20 transition-all"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>TERMINATE SESSION</span>
        </button>
      </div>
    </aside>
  );
}

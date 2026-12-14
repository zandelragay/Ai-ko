import React, { useState } from 'react';
import {
  Bell,
  BookOpen,
  Compass,
  FolderKanban,
  History,
  KeyRound,
  LayoutDashboard,
  LayoutGrid,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { NavSection } from '../types/studio';
import { SRibbonLogo } from './BrandLogo';

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  onNewApp: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenSettings: () => void;
  onOpenApiKeys: () => void;
  onOpenLocalModels: () => void;
  onOpenSearch: () => void;
  notifications: { id: string; text: string; time: string }[];
  projectCount: number;
}

export function Sidebar({
  activeSection,
  onSelectSection,
  onNewApp,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onOpenSettings,
  onOpenApiKeys,
  onOpenLocalModels,
  onOpenSearch,
  notifications,
  projectCount,
}: SidebarProps) {
  const [showNotifs, setShowNotifs] = useState(false);

  const navItemClass = (isActive: boolean) =>
    `w-full flex items-center gap-3 px-3 py-2 rounded-xl text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
      isActive
        ? 'bg-[#282a2c] text-white'
        : 'text-[#c4c7c5] hover:bg-[#1e1f20] hover:text-white'
    }`;

  const renderContent = (isMobileDrawer: boolean) => (
    <div className="flex flex-col h-full bg-[#131314] border-r border-[#3c4043]/60 select-none">
      {/* Header */}
      <div className="flex items-center justify-between px-3.5 py-3.5">
        <button
          type="button"
          onClick={() => {
            onSelectSection('welcome');
            if (isMobileDrawer) onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left cursor-pointer min-w-0"
        >
          <SRibbonLogo size={26} />
          {(!collapsed || isMobileDrawer) && (
            <div className="min-w-0">
              <div className="font-display font-semibold text-[15px] tracking-tight text-white leading-tight truncate">
                AI Studio
              </div>
              <div className="text-[11px] text-[#8ab4f8] font-medium leading-tight truncate">
                NEON Studio
              </div>
            </div>
          )}
        </button>

        {isMobileDrawer ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="p-2 rounded-lg text-[#9aa0a6] hover:text-white hover:bg-[#282a2c] cursor-pointer"
          >
            <X size={18} />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-lg text-[#9aa0a6] hover:text-white hover:bg-[#282a2c] cursor-pointer"
          >
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
        )}
      </div>

      {/* Navigation Sections */}
      <div className="flex-1 overflow-y-auto px-2.5 space-y-5 py-1">
        {/* EXPLORE */}
        <div>
          {(!collapsed || isMobileDrawer) && (
            <div className="px-3 pb-1.5 text-[11px] font-semibold tracking-wider text-[#8e918f]">
              EXPLORE
            </div>
          )}
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => {
                onSelectSection('playground');
                if (isMobileDrawer) onCloseMobile();
              }}
              className={navItemClass(activeSection === 'playground')}
              title="Playground"
            >
              <Compass size={17} className="shrink-0" />
              {(!collapsed || isMobileDrawer) && <span>Playground</span>}
            </button>
            <button
              type="button"
              onClick={() => {
                onSelectSection('history');
                if (isMobileDrawer) onCloseMobile();
              }}
              className={navItemClass(activeSection === 'history')}
              title="History"
            >
              <History size={17} className="shrink-0" />
              {(!collapsed || isMobileDrawer) && <span>History</span>}
            </button>
          </div>
        </div>

        {/* BUILD */}
        <div>
          {(!collapsed || isMobileDrawer) && (
            <div className="px-3 pb-1.5 text-[11px] font-semibold tracking-wider text-[#8e918f]">
              BUILD
            </div>
          )}
          <div className="space-y-1">
            <button
              type="button"
              onClick={() => {
                onNewApp();
                if (isMobileDrawer) onCloseMobile();
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-full text-[13px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeSection === 'welcome'
                  ? 'bg-[#d3e3fd] text-[#041e49]'
                  : 'bg-[#1e1f20] hover:bg-[#282a2c] text-[#a8c7fa] border border-[#3c4043]'
              }`}
              title="New app"
            >
              <Plus size={17} className="shrink-0" />
              {(!collapsed || isMobileDrawer) && <span>New app</span>}
            </button>

            <button
              type="button"
              onClick={() => {
                onSelectSection('my-apps');
                if (isMobileDrawer) onCloseMobile();
              }}
              className={navItemClass(activeSection === 'my-apps')}
              title="My apps"
            >
              <FolderKanban size={17} className="shrink-0" />
              {(!collapsed || isMobileDrawer) && (
                <span className="flex-1 flex items-center justify-between">
                  <span>My apps</span>
                  <span className="text-[11px] font-mono tabular-nums text-[#8e918f]">{projectCount}</span>
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                onSelectSection('gallery');
                if (isMobileDrawer) onCloseMobile();
              }}
              className={navItemClass(activeSection === 'gallery')}
              title="Gallery"
            >
              <LayoutGrid size={17} className="shrink-0" />
              {(!collapsed || isMobileDrawer) && <span>Gallery</span>}
            </button>

            <button
              type="button"
              onClick={() => {
                onSelectSection('passport');
                if (isMobileDrawer) onCloseMobile();
              }}
              className={navItemClass(activeSection === 'passport')}
              title="2026 Passport"
            >
              <Trophy size={17} className="shrink-0" />
              {(!collapsed || isMobileDrawer) && <span>2026 Passport</span>}
            </button>
          </div>
        </div>

        {/* MANAGE */}
        <div>
          {(!collapsed || isMobileDrawer) && (
            <div className="px-3 pb-1.5 text-[11px] font-semibold tracking-wider text-[#8e918f]">
              MANAGE
            </div>
          )}
          <div className="space-y-0.5">
            <button
              type="button"
              onClick={() => {
                onSelectSection('dashboard');
                if (isMobileDrawer) onCloseMobile();
              }}
              className={navItemClass(activeSection === 'dashboard')}
              title="Dashboard"
            >
              <LayoutDashboard size={17} className="shrink-0" />
              {(!collapsed || isMobileDrawer) && <span>Dashboard</span>}
            </button>
            <button
              type="button"
              onClick={() => {
                onSelectSection('documentation');
                if (isMobileDrawer) onCloseMobile();
              }}
              className={navItemClass(activeSection === 'documentation')}
              title="Documentation"
            >
              <BookOpen size={17} className="shrink-0" />
              {(!collapsed || isMobileDrawer) && <span>Documentation</span>}
            </button>
          </div>
        </div>
      </div>

      {/* Promo Card */}
      {(!collapsed || isMobileDrawer) && (
        <div className="px-3 pb-3">
          <button
            type="button"
            onClick={onOpenLocalModels}
            className="w-full text-left neon-gradient-border p-3 hover:brightness-110 transition-all cursor-pointer"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-white mb-1">
              <Sparkles size={14} className="text-[#8ab4f8] shrink-0" />
              <span>Unlock Pro Models</span>
            </div>
            <p className="text-[11px] leading-snug text-[#c4c7c5]">
              Access higher quota, latest online & local downloadable models, and more.
            </p>
          </button>
        </div>
      )}

      {/* Footer */}
      <div className="relative border-t border-[#3c4043]/60 px-2.5 py-2.5 space-y-2">
        {showNotifs && (
          <div className="absolute bottom-20 left-2 right-2 z-30 bg-[#1e1f20] border border-[#3c4043] rounded-xl p-3 shadow-2xl">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-white">Studio Activity</span>
              <button
                type="button"
                onClick={() => setShowNotifs(false)}
                className="text-[#9aa0a6] hover:text-white cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {notifications.map((n) => (
                <div key={n.id} className="text-[11px] text-[#c4c7c5] border-b border-[#3c4043]/50 pb-1.5 last:border-0">
                  <div>{n.text}</div>
                  <div className="text-[10px] text-[#8e918f]">{n.time}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className={`flex items-center ${collapsed && !isMobileDrawer ? 'flex-col gap-1' : 'justify-between px-1'}`}>
          <button
            type="button"
            onClick={() => setShowNotifs((v) => !v)}
            title="Notifications"
            className="p-2 rounded-lg text-[#c4c7c5] hover:text-white hover:bg-[#282a2c] cursor-pointer"
          >
            <Bell size={16} />
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            title="Advanced Settings"
            className="p-2 rounded-lg text-[#c4c7c5] hover:text-white hover:bg-[#282a2c] cursor-pointer"
          >
            <Settings size={16} />
          </button>
          <button
            type="button"
            onClick={onOpenSearch}
            title="Search Projects & Templates"
            className="p-2 rounded-lg text-[#c4c7c5] hover:text-white hover:bg-[#282a2c] cursor-pointer"
          >
            <Search size={16} />
          </button>
          <button
            type="button"
            onClick={onOpenApiKeys}
            title="API Key Manager"
            className="p-2 rounded-lg text-[#c4c7c5] hover:text-white hover:bg-[#282a2c] cursor-pointer"
          >
            <KeyRound size={16} />
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-xl hover:bg-[#1e1f20] transition-colors cursor-pointer"
          title="ragayzandel0@gmail.com"
        >
          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#4285f4] via-[#9b72cb] to-[#d96570] flex items-center justify-center text-xs font-bold text-white shrink-0">
            R
          </div>
          {(!collapsed || isMobileDrawer) && (
            <span className="text-xs text-[#c4c7c5] truncate">ragayzandel0@gmail.com</span>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden md:block shrink-0 transition-all duration-200 ${
          collapsed ? 'w-[68px]' : 'w-[248px]'
        }`}
      >
        {renderContent(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs" onClick={onCloseMobile} />
          <div className="relative z-10 w-[264px] h-full">{renderContent(true)}</div>
        </div>
      )}
    </>
  );
}

/**
 * Navigation.jsx - Primary Sidebar Navigation Component
 * Background is ALWAYS Primary (--theme-primary) in both Light & Dark mode.
 * All Navbar text is ALWAYS White (--theme-white) in both Light & Dark mode.
 */

import React, { useState, useEffect } from 'react';
import { NavLink, useLocation, Link } from 'react-router-dom';
import axios from 'axios';
import { API_BASE_URL } from '../services/api';
import { useTheme } from '../context/ThemeContext';

const Navigation = () => {
  const [openDropdown, setOpenDropdown] = useState('invoice');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [activeSession, setActiveSession] = useState(null);
  const location = useLocation();
  const { isDark, toggleTheme } = useTheme();

  useEffect(() => {
    checkActiveSession();
    const interval = setInterval(checkActiveSession, 20000);
    return () => clearInterval(interval);
  }, []);

  const checkActiveSession = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/session`);
      setActiveSession(res.data.data || null);
    } catch {
      setActiveSession(null);
    }
  };

  const menuItems = [
    {
      id: 'stats',
      label: 'Dashboard & Stats',
      path: '/stats',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      ),
    },
    {
      id: 'invoice',
      label: 'Invoices',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      ),
      children: [
        { path: '/create_invoice', label: 'Create Invoice' },
        { path: '/read_invoice', label: 'View All Invoices' },
        { path: '/update_invoice', label: 'Update Invoice' },
        { path: '/delete_invoice', label: 'Delete Invoices' },
        { path: '/recoveryDelete_invoice', label: 'Recovery Delete (Restore Stock)' },
      ],
    },
    {
      id: 'stock',
      label: 'Stock & Inventory',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
        </svg>
      ),
      children: [
        { path: '/read_stock', label: 'View Inventory' },
        { path: '/create_stock', label: 'Add Stock' },
        { path: '/update_stock', label: 'Update Stock' },
        { path: '/delete_stock', label: 'Delete Stock' },
      ],
    },
    {
      id: 'employee',
      label: 'Employees',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
        </svg>
      ),
      children: [
        { path: '/read_employee', label: 'View Employees' },
        { path: '/create_employee', label: 'Add Employee' },
        { path: '/update_employee', label: 'Update Employee' },
        { path: '/delete_employee', label: 'Delete Employee' },
      ],
    },
    {
      id: 'session',
      label: 'Sales Session',
      path: '/session',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
    {
      id: 'history',
      label: 'History & Reports',
      icon: (
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      ),
      children: [
        { path: '/sales_history', label: 'Sales History' },
        { path: '/stock_history', label: 'Stock Audit History' },
        { path: '/category_product_sales', label: 'Category Product Sales' },
      ],
    }
  ];

  const toggleDropdown = (id) => {
    setOpenDropdown(openDropdown === id ? null : id);
  };

  const isParentActive = (item) => {
    if (item.children) {
      return item.children.some(child => location.pathname === child.path);
    }
    return location.pathname === item.path;
  };

  const handleNavClick = () => {
    setIsMobileMenuOpen(false);
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full w-full bg-primary text-white border-r-2 border-accent select-none">
      {/* Brand Header */}
      <div className="p-4 border-b border-accent bg-primary">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center text-black font-black text-xl border-2 border-white">
            B
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-sm font-black text-white tracking-wider truncate">
              BISNI MANAGEMENT
            </h1>
            <p className="text-[11px] text-white font-medium">E-Commerce & Data Suite</p>
          </div>
        </div>

        {/* Live Active Session Status Pill */}
        <div className="mt-3 pt-3 border-t border-white">
          <Link
            to="/session"
            onClick={handleNavClick}
            className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all border ${
              activeSession
                ? 'bg-black text-white border-accent'
                : 'bg-primary text-white border-white'
            }`}
          >
            <div className="flex items-center gap-2 truncate">
              <span className={`w-2 h-2 rounded-full ${activeSession ? 'bg-accent animate-pulse' : 'bg-white'}`}></span>
              <span className="truncate text-white">
                {activeSession ? (activeSession.sessionIdentifier || 'Session Active') : 'No Active Session'}
              </span>
            </div>
            <span className="text-[10px] uppercase font-bold tracking-wider text-white">
              Manage →
            </span>
          </Link>
        </div>
      </div>

      {/* Quick Action Shortcuts */}
      <div className="px-3 pt-3 pb-1 grid grid-cols-2 gap-2">
        <Link
          to="/create_invoice"
          onClick={handleNavClick}
          className="flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl bg-black text-white hover:border-accent border-2 border-white font-bold text-xs transition-all"
        >
          <span>+</span>
          <span>New Invoice</span>
        </Link>
        <Link
          to="/create_stock"
          onClick={handleNavClick}
          className="flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl bg-primary text-white hover:border-accent border-2 border-white text-xs font-bold transition-all"
        >
          <span>+</span>
          <span>Add Stock</span>
        </Link>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-1 no-scrollbar">
        {menuItems.map((item) => (
          <div key={item.id}>
            {item.children ? (
              <div>
                <button
                  onClick={() => toggleDropdown(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                    isParentActive(item)
                      ? 'bg-black text-white border-accent'
                      : 'bg-primary text-white border-transparent hover:border-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="text-white">{item.icon}</span>
                    <span className="text-white">{item.label}</span>
                  </div>
                  <svg
                    className={`w-3.5 h-3.5 transition-transform duration-200 text-white ${
                      openDropdown === item.id ? 'rotate-180' : ''
                    }`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {openDropdown === item.id && (
                  <div className="ml-5 mt-1 pl-3 border-l-2 border-accent space-y-1">
                    {item.children.map((child) => (
                      <NavLink
                        key={child.path}
                        to={child.path}
                        onClick={handleNavClick}
                        className={({ isActive }) =>
                          `block px-2.5 py-1.5 rounded-xl text-xs transition-all border ${
                            isActive
                              ? 'bg-black text-white font-black border-accent'
                              : 'bg-primary text-white border-transparent hover:border-white font-medium'
                          }`
                        }
                      >
                        {child.label}
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <NavLink
                to={item.path}
                onClick={handleNavClick}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold transition-all border ${
                    isActive
                      ? 'bg-black text-white font-black border-accent'
                      : 'bg-primary text-white border-transparent hover:border-white'
                  }`
                }
              >
                <span className="text-white">{item.icon}</span>
                <span className="text-white">{item.label}</span>
              </NavLink>
            )}
          </div>
        ))}
      </nav>

      {/* Dark / Light Mode Switcher Card */}
      <div className="p-3 border-t border-accent bg-primary">
        <button
          onClick={toggleTheme}
          type="button"
          className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-black border-2 border-accent text-xs font-semibold text-white transition-all cursor-pointer"
          aria-label="Toggle Dark and Light mode"
        >
          <div className="flex items-center gap-2">
            <span className="text-base">{isDark ? '🌙' : '☀️'}</span>
            <div className="text-left">
              <p className="text-[11px] font-bold text-white leading-tight">
                {isDark ? 'Dark Mode' : 'Light Mode'}
              </p>
              <p className="text-[9px] text-white leading-tight">Click to switch</p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider bg-primary text-white border border-white">
            {isDark ? 'Dark' : 'Light'}
          </span>
        </button>

        {/* Footer Info */}
        <div className="mt-2 pt-2 border-t border-white flex items-center justify-between text-[10px] text-white">
          <span className="truncate text-white">Developed by M.Muzammil</span>
          <span className="text-white font-mono font-bold">v2.0</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Hamburger Header */}
      <div className="navbar-container lg:hidden fixed top-0 left-0 right-0 z-40 bg-primary border-b-2 border-accent px-4 py-2.5 flex items-center justify-between text-white">
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="p-1.5 rounded-xl bg-black text-white border border-white cursor-pointer"
            aria-label="Toggle menu"
          >
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {isMobileMenuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
          <span className="font-black text-sm tracking-wide text-white">Bisni Management</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={toggleTheme}
            type="button"
            className="p-1.5 rounded-xl bg-black text-white border border-accent transition-all text-xs flex items-center gap-1 font-bold px-2 cursor-pointer"
            title="Toggle Theme"
          >
            <span>{isDark ? '🌙' : '☀️'}</span>
            <span className="text-[10px] text-white hidden sm:inline">{isDark ? 'Dark' : 'Light'}</span>
          </button>

          {activeSession ? (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-black text-white border border-accent">
              Active
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-black text-white border border-white">
              No Session
            </span>
          )}
        </div>
      </div>

      {/* Mobile Backdrop */}
      {isMobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black z-40"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Desktop Sidebar */}
      <aside className="navbar-container hidden lg:flex w-64 h-screen flex-shrink-0 z-30">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      <aside
        className={`navbar-container lg:hidden fixed top-0 left-0 bottom-0 z-50 w-72 transform transition-transform duration-300 ease-in-out ${
          isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <SidebarContent />
      </aside>
    </>
  );
};

export default Navigation;

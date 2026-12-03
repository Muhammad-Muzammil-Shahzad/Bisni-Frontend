/**
 * ToastContext.jsx - Global Notification Context
 * Uses strictly the 4 centralized theme colors from theme.js:
 * - Primary bg -> White text
 * - Accent bg -> Black text
 * - Black bg -> White text
 */

import React, { createContext, useContext, useState, useCallback } from 'react';

const ToastContext = createContext(null);

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts(prev => prev.filter(toast => toast.id !== id));
  }, []);

  const showToast = useCallback((message, type = 'info', duration = 4000) => {
    if (!message) return;
    const id = Date.now() + Math.random();
    setToasts(prev => [...prev, { id, message, type }]);

    if (duration > 0) {
      setTimeout(() => {
        removeToast(id);
      }, duration);
    }
  }, [removeToast]);

  return (
    <ToastContext.Provider value={{ showToast, removeToast }}>
      {children}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map(toast => {
          let bgColor = 'bg-primary text-white border-2 border-accent';
          let iconBg = 'bg-accent text-black';
          let closeBtn = 'text-white border-white';
          let icon = 'ℹ️';

          if (toast.type === 'success') {
            bgColor = 'bg-primary text-white border-2 border-accent';
            iconBg = 'bg-accent text-black';
            closeBtn = 'text-white border-white';
            icon = '✓';
          } else if (toast.type === 'error') {
            bgColor = 'bg-black text-white border-2 border-accent';
            iconBg = 'bg-accent text-black';
            closeBtn = 'text-white border-white';
            icon = '✕';
          } else if (toast.type === 'warning') {
            bgColor = 'bg-accent text-black border-2 border-black';
            iconBg = 'bg-primary text-white';
            closeBtn = 'text-black border-black';
            icon = '⚠️';
          }

          return (
            <div
              key={toast.id}
              className={`pointer-events-auto flex items-center justify-between p-3.5 rounded-xl text-sm font-semibold transition-all transform duration-300 ${bgColor}`}
            >
              <div className="flex items-center space-x-2.5 mr-2">
                <span className={`flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-xs font-black ${iconBg}`}>
                  {icon}
                </span>
                <span className="break-words leading-tight">{toast.message}</span>
              </div>
              <button
                onClick={() => removeToast(toast.id)}
                className={`flex-shrink-0 ml-2 text-base leading-none px-1.5 py-0.5 rounded-xl border cursor-pointer ${closeBtn}`}
                aria-label="Close notification"
              >
                ✕
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    return {
      showToast: (msg) => console.log('Toast:', msg),
      removeToast: () => {}
    };
  }
  return context;
};

export default ToastContext;

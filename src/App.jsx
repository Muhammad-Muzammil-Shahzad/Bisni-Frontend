/**
 * App.jsx - Root Application Component
 * Defines application layout structure, routes mapping, and notification provider.
 */

import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Navigation from './components/Navigation';
import { ToastProvider } from './context/ToastContext';
import { ThemeProvider } from './context/ThemeContext';

// Employee Pages
import EmployeeCreate from './pages/Employee.create';
import EmployeeDelete from './pages/Employee.delete';
import EmployeeRead from './pages/Employee.read';
import EmployeeUpdate from './pages/Employee.update';

// Invoice Pages
import InvoiceCreate from './pages/Invoice.create';
import InvoiceRead from './pages/Invoice.read';
import InvoiceUpdate from './pages/Invoice.Update';
import RecoveryDeleteInvoices from './pages/Invoice.recoveryDelete';
import InvoiceDelete from './pages/Invoice.delete';

// Stock Pages
import StockCreate from './pages/Stock.create';
import StockRead from './pages/Stock.read';
import StockDelete from './pages/Stock.delete';
import StockUpdate from './pages/Stock.update';
import StockHistory from './pages/Stock.history';

// Session, Stats & Analytics Pages
import Session from './pages/Session';
import Stats from './pages/Stats';
import SalesHistory from './pages/Sales.History';
import CategoryProductSales from './pages/CategoryProductSales';

/**
 * Main App Component
 */
const App = () => {
  return (
    <ThemeProvider>
      <ToastProvider>
        <div className="flex h-screen bg-[var(--bg-app)] text-[var(--text-main)] overflow-hidden font-sans transition-colors duration-200">
          {/* Sidebar Navigation */}
          <Navigation />

          {/* Main Content Area */}
          <main className="flex-1 overflow-y-auto pt-14 lg:pt-0 bg-[var(--bg-app)]">
            <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
            <Routes>
              {/* Default Redirect to Dashboard */}
              <Route path="/" element={<Navigate to="/stats" replace />} />

              {/* Employee Routes */}
              <Route path="/read_employee" element={<EmployeeRead />} />
              <Route path="/create_employee" element={<EmployeeCreate />} />
              <Route path="/update_employee" element={<EmployeeUpdate />} />
              <Route path="/delete_employee" element={<EmployeeDelete />} />

              {/* Invoice Routes */}
              <Route path="/create_invoice" element={<InvoiceCreate />} />
              <Route path="/read_invoice" element={<InvoiceRead />} />
              <Route path="/update_invoice" element={<InvoiceUpdate />} />
              <Route path="/delete_invoice" element={<InvoiceDelete />} />
              <Route path="/recoveryDelete_invoice" element={<RecoveryDeleteInvoices />} />

              {/* Stock Inventory Routes */}
              <Route path="/read_stock" element={<StockRead />} />
              <Route path="/create_stock" element={<StockCreate />} />
              <Route path="/update_stock" element={<StockUpdate />} />
              <Route path="/delete_stock" element={<StockDelete />} />
              <Route path="/stock_history" element={<StockHistory />} />

              {/* Analytics & Session Routes */}
              <Route path="/stats" element={<Stats />} />
              <Route path="/session" element={<Session />} />
              <Route path="/sales_history" element={<SalesHistory />} />
              <Route path="/category_product_sales" element={<CategoryProductSales />} />

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/stats" replace />} />
            </Routes>
          </div>
        </main>
      </div>
    </ToastProvider>
  </ThemeProvider>
);
};

export default App;

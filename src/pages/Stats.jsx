/**
 * Stats.jsx - Executive Dashboard & Business Analytics
 * Uses strictly the 4 centralized theme colors from theme.js.
 */

import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../services/api';
import { formatPKR, formatNumber } from '../utils/formatters';
import { formatPakistanTime, getDateRangePreset } from '../utils/dateUtils';
import { exportToCSV } from '../utils/exportUtils';
import { useToast } from '../context/ToastContext';
import { Link } from 'react-router-dom';

const DashboardStats = () => {
  const [stats, setStats] = useState(null);
  const [activeSession, setActiveSession] = useState(null);
  const [activeSessionInvoices, setActiveSessionInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [filterType, setFilterType] = useState('all');
  const [filterDate, setFilterDate] = useState('');
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');
  const [filterEmployeeCategory, setFilterEmployeeCategory] = useState('');
  const [filterEmployeeName, setFilterEmployeeName] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const { showToast } = useToast();

  useEffect(() => {
    loadAllDashboardData();
    const interval = setInterval(() => {
      loadAllDashboardData(false);
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  const loadAllDashboardData = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true);
    setError(null);
    try {
      await Promise.all([
        fetchStats(),
        fetchActiveSessionAndInvoices()
      ]);
    } catch (err) {
      console.error('Error refreshing dashboard data:', err);
    } finally {
      if (showLoader) setLoading(false);
    }
  }, []);

  const fetchActiveSessionAndInvoices = async () => {
    try {
      const sessionRes = await axios.get(`${API_BASE_URL}/session`);
      const sessionData = sessionRes.data.data || null;
      setActiveSession(sessionData);

      if (sessionData && sessionData._id) {
        const invRes = await axios.get(`${API_BASE_URL}/invoice`, {
          params: { sessionId: sessionData._id }
        });
        setActiveSessionInvoices(invRes.data.data || invRes.data || []);
      } else {
        setActiveSessionInvoices([]);
      }
    } catch (err) {
      setActiveSession(null);
      setActiveSessionInvoices([]);
    }
  };

  const fetchStats = async (appliedFilters = {}) => {
    try {
      const params = new URLSearchParams();
      if (appliedFilters.date) params.append('date', appliedFilters.date);
      if (appliedFilters.startDate) params.append('startDate', appliedFilters.startDate);
      if (appliedFilters.endDate) params.append('endDate', appliedFilters.endDate);
      if (appliedFilters.employeeCategory) params.append('employeeCategory', appliedFilters.employeeCategory);
      if (appliedFilters.employeeName) params.append('employeeName', appliedFilters.employeeName);

      const queryString = params.toString();
      const url = queryString ? `${API_BASE_URL}/stats?${queryString}` : `${API_BASE_URL}/stats`;
      const response = await axios.get(url);
      setStats(response.data.data);
    } catch (err) {
      const errMsg = err.response?.data?.message || err.message || 'Failed to fetch statistics';
      setError(errMsg);
    }
  };

  const handleFilterApply = () => {
    const filters = {};
    if (filterType === 'date' && filterDate) filters.date = filterDate;
    if (filterType === 'range') {
      if (filterStartDate) filters.startDate = filterStartDate;
      if (filterEndDate) filters.endDate = filterEndDate;
    }
    if (filterEmployeeCategory) filters.employeeCategory = filterEmployeeCategory;
    if (filterEmployeeName) filters.employeeName = filterEmployeeName;
    fetchStats(filters);
    showToast('Filters applied to dashboard stats', 'info');
  };

  const handleClearFilters = () => {
    setFilterType('all');
    setFilterDate('');
    setFilterStartDate('');
    setFilterEndDate('');
    setFilterEmployeeCategory('');
    setFilterEmployeeName('');
    fetchStats({});
    showToast('Filters reset', 'info');
  };

  const handleQuickPreset = (preset) => {
    const { startDate, endDate } = getDateRangePreset(preset);
    setFilterType('range');
    setFilterStartDate(startDate);
    setFilterEndDate(endDate);
    fetchStats({ startDate, endDate });
    showToast(`Filtered by ${preset.replace('_', ' ')}`, 'info');
  };

  const handleExportTopProducts = () => {
    if (!stats || !stats.topSellingProducts || stats.topSellingProducts.length === 0) {
      showToast('No top selling products data to export', 'warning');
      return;
    }

    const columns = [
      { label: 'Product Name', key: 'productName' },
      { label: 'Category', key: 'productCategory' },
      { label: 'Total Units Sold', key: 'totalQuantitySold' },
      { label: 'Total Revenue Generated (PKR)', key: 'totalRevenue' }
    ];

    exportToCSV('top_selling_products.csv', columns, stats.topSellingProducts);
    showToast('Top selling products exported to CSV', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Quick Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface p-5 rounded-2xl border border-[var(--border-main)]">
        <div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight">
            Executive Dashboard
          </h1>
          <p className="text-xs sm:text-sm mt-0.5">
            Real-time business analytics, sales performance, and inventory health
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition flex items-center gap-1.5 cursor-pointer ${
              showFilters
                ? 'bg-accent text-black border-black'
                : 'bg-surface text-[var(--text-main)] border-[var(--border-main)] hover:bg-accent hover:text-black'
            }`}
          >
            <span>⚙</span>
            <span>{showFilters ? 'Hide Filters' : 'Filters & Presets'}</span>
          </button>
          <button
            onClick={() => loadAllDashboardData(true)}
            disabled={loading}
            className="px-3.5 py-2 rounded-xl bg-primary text-white border border-primary hover:border-accent text-xs font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <span>↻</span>
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-black text-white border-2 border-accent text-xs font-semibold flex items-center justify-between">
          <span>❌ {error}</span>
          <button onClick={() => setError(null)} className="px-2 py-0.5 rounded-xl bg-accent text-black font-bold cursor-pointer">✕</button>
        </div>
      )}

      {/* Collapsible Filter Bar */}
      {showFilters && (
        <div className="bg-surface p-5 rounded-2xl border border-[var(--border-main)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-main)] pb-2">
            <span className="text-xs font-black uppercase tracking-wider">
              Filter Statistics
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold mr-1">Presets:</span>
              <button
                onClick={() => handleQuickPreset('today')}
                className="px-2.5 py-1 rounded-xl bg-accent text-black border border-black text-[11px] font-bold cursor-pointer"
              >
                Today
              </button>
              <button
                onClick={() => handleQuickPreset('yesterday')}
                className="px-2.5 py-1 rounded-xl bg-accent text-black border border-black text-[11px] font-bold cursor-pointer"
              >
                Yesterday
              </button>
              <button
                onClick={() => handleQuickPreset('this_week')}
                className="px-2.5 py-1 rounded-xl bg-accent text-black border border-black text-[11px] font-bold cursor-pointer"
              >
                This Week
              </button>
              <button
                onClick={() => handleQuickPreset('this_month')}
                className="px-2.5 py-1 rounded-xl bg-accent text-black border border-black text-[11px] font-bold cursor-pointer"
              >
                This Month
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-bold mb-1">Filter Mode</label>
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="w-full px-3 py-1.5 rounded-xl text-xs"
              >
                <option value="all">All Time</option>
                <option value="date">Specific Date</option>
                <option value="range">Date Range</option>
              </select>
            </div>

            {filterType === 'date' && (
              <div>
                <label className="block text-[11px] font-bold mb-1">Select Date</label>
                <input
                  type="date"
                  value={filterDate}
                  onChange={(e) => setFilterDate(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-xl text-xs"
                />
              </div>
            )}

            {filterType === 'range' && (
              <>
                <div>
                  <label className="block text-[11px] font-bold mb-1">Start Date</label>
                  <input
                    type="date"
                    value={filterStartDate}
                    onChange={(e) => setFilterStartDate(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">End Date</label>
                  <input
                    type="date"
                    value={filterEndDate}
                    onChange={(e) => setFilterEndDate(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-xl text-xs"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-[11px] font-bold mb-1">Employee Name</label>
              <input
                type="text"
                placeholder="Filter by employee name..."
                value={filterEmployeeName}
                onChange={(e) => setFilterEmployeeName(e.target.value)}
                className="w-full px-3 py-1.5 rounded-xl text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-main)]">
            <button
              onClick={handleClearFilters}
              className="px-3 py-1.5 rounded-xl border border-[var(--border-main)] bg-surface text-xs font-bold cursor-pointer"
            >
              Reset
            </button>
            <button
              onClick={handleFilterApply}
              className="px-4 py-1.5 rounded-xl bg-primary text-white text-xs font-bold cursor-pointer"
            >
              Apply Filter
            </button>
          </div>
        </div>
      )}

      {/* Active Session Highlight Card (Primary component -> White text) */}
      {activeSession ? (
        <div className="bg-primary text-white p-5 rounded-2xl border-2 border-accent">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-accent">
            <div className="flex items-center gap-3">
              <span className="w-3 h-3 rounded-full bg-accent animate-pulse"></span>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs uppercase font-bold tracking-wider text-white">
                    Live Session Active
                  </span>
                  <span className="px-2.5 py-0.5 rounded-xl text-[10px] bg-black font-mono text-white border border-accent">
                    {activeSession.sessionIdentifier}
                  </span>
                </div>
                <p className="text-xs text-white mt-0.5">
                  Started at {formatPakistanTime(activeSession.sessionStartDateTime)}
                </p>
              </div>
            </div>

            <Link
              to="/session"
              className="px-3.5 py-1.5 rounded-xl bg-accent text-black text-xs font-black border border-black transition-all self-start sm:self-auto cursor-pointer"
            >
              Manage Session →
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4">
            <div>
              <p className="text-[11px] text-white">Session Revenue</p>
              <p className="text-lg font-black text-white">{formatPKR(activeSession.totalSales || 0)}</p>
            </div>
            <div>
              <p className="text-[11px] text-white">Items Sold</p>
              <p className="text-lg font-black text-white">{formatNumber(activeSession.totalItemsSold || 0)}</p>
            </div>
            <div>
              <p className="text-[11px] text-white">Session Invoices</p>
              <p className="text-lg font-black text-white">{formatNumber(activeSessionInvoices.length)}</p>
            </div>
            <div>
              <p className="text-[11px] text-white">Commission Pool</p>
              <p className="text-lg font-black text-white">{formatPKR(activeSession.totalCommission || 0)}</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-accent text-black border-2 border-black p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="text-lg">⚠️</span>
            <div>
              <p className="text-xs font-black text-black">No Sales Session Currently Active</p>
              <p className="text-[11px] text-black">
                Invoices require an active session to be created and properly attributed.
              </p>
            </div>
          </div>
          <Link
            to="/session"
            className="px-3.5 py-1.5 rounded-xl bg-primary text-white text-xs font-bold transition self-start sm:self-auto"
          >
            Start Session Now
          </Link>
        </div>
      )}

      {/* Core Business Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface p-5 rounded-2xl border border-[var(--border-main)] flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider">Total Revenue</span>
            <span className="p-2 rounded-xl bg-primary text-white text-sm">💰</span>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-black">
              {stats ? formatPKR(stats.overview?.totalRevenue) : '...'}
            </span>
            <p className="text-[11px] mt-0.5">Gross revenue from completed sales</p>
          </div>
        </div>

        <div className="bg-surface p-5 rounded-2xl border border-[var(--border-main)] flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider">Total Orders</span>
            <span className="p-2 rounded-xl bg-accent text-black border border-black text-sm">📄</span>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-black">
              {stats ? formatNumber(stats.overview?.totalOrders) : '...'}
            </span>
            <p className="text-[11px] mt-0.5">Generated customer sales invoices</p>
          </div>
        </div>

        <div className="bg-surface p-5 rounded-2xl border border-[var(--border-main)] flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider">Items Dispatched</span>
            <span className="p-2 rounded-xl bg-primary text-white text-sm">📦</span>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-black">
              {stats ? formatNumber(stats.overview?.totalItemsSold) : '...'}
            </span>
            <p className="text-[11px] mt-0.5">Total units sold across all lines</p>
          </div>
        </div>

        <div className="bg-surface p-5 rounded-2xl border border-[var(--border-main)] flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider">Avg Order Value</span>
            <span className="p-2 rounded-xl bg-accent text-black border border-black text-sm">📊</span>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-black">
              {stats ? formatPKR(stats.overview?.averageOrderValue) : '...'}
            </span>
            <p className="text-[11px] mt-0.5">Average ticket size per invoice</p>
          </div>
        </div>
      </div>

      {/* Stock Health & Top Selling Products Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Inventory Stock Health */}
        <div className="bg-surface p-5 rounded-2xl border border-[var(--border-main)]">
          <div className="flex items-center justify-between pb-3 border-b border-[var(--border-main)]">
            <div>
              <h2 className="text-sm font-black">Stock Inventory Health</h2>
              <p className="text-[11px]">Live inventory status indicators</p>
            </div>
            <Link
              to="/read_stock"
              className="px-2.5 py-1 rounded-xl bg-primary text-white text-xs font-bold"
            >
              View All →
            </Link>
          </div>

          <div className="space-y-3 mt-4">
            <div className="flex items-center justify-between p-3 rounded-xl bg-primary text-white border border-primary">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-white"></span>
                <span className="text-xs font-bold text-white">In Stock</span>
              </div>
              <span className="text-sm font-black text-white">
                {stats?.stockStatus ? formatNumber(stats.stockStatus.inStock) : 0} items
              </span>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-accent text-black border border-black">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-black"></span>
                <span className="text-xs font-bold text-black">Low Stock (≤10)</span>
              </div>
              <span className="text-sm font-black text-black">
                {stats?.stockStatus ? formatNumber(stats.stockStatus.lowStock) : 0} items
              </span>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-black text-white border-2 border-accent">
              <div className="flex items-center gap-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-accent"></span>
                <span className="text-xs font-bold text-white">Out of Stock (0)</span>
              </div>
              <span className="text-sm font-black text-white">
                {stats?.stockStatus ? formatNumber(stats.stockStatus.outOfStock) : 0} items
              </span>
            </div>
          </div>
        </div>

        {/* Top Selling Products Table */}
        <div className="lg:col-span-2 bg-surface p-5 rounded-2xl border border-[var(--border-main)] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-main)]">
              <div>
                <h2 className="text-sm font-black">Top Selling Products</h2>
                <p className="text-[11px]">Ranked by total quantity dispatched</p>
              </div>
              <button
                onClick={handleExportTopProducts}
                className="px-3 py-1.5 rounded-xl bg-accent text-black border border-black text-xs font-bold cursor-pointer"
              >
                Export CSV ↓
              </button>
            </div>

            <div className="overflow-x-auto mt-3">
              <table className="w-full text-left border-collapse text-xs border border-[var(--border-main)]">
                <thead>
                  <tr className="bg-primary text-white">
                    <th className="py-2.5 px-3 text-white">#</th>
                    <th className="py-2.5 px-3 text-white">Product</th>
                    <th className="py-2.5 px-3 text-white">Category</th>
                    <th className="py-2.5 px-3 text-right text-white">Units Sold</th>
                    <th className="py-2.5 px-3 text-right text-white">Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {stats?.topSellingProducts && stats.topSellingProducts.length > 0 ? (
                    stats.topSellingProducts.map((p, idx) => (
                      <tr key={p.productName} className="border-b border-[var(--border-main)]">
                        <td className="py-2.5 px-3 font-mono">{idx + 1}</td>
                        <td className="py-2.5 px-3 font-bold">{p.productName}</td>
                        <td className="py-2.5 px-3">{p.productCategory || 'N/A'}</td>
                        <td className="py-2.5 px-3 text-right font-bold">
                          {formatNumber(p.totalQuantitySold)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-black">
                          {formatPKR(p.totalRevenue)}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="5" className="py-6 text-center">
                        No product sales records yet
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DashboardStats;

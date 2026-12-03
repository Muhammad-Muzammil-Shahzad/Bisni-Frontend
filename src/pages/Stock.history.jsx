// StockHistory.jsx - Stock Audit Trail & Inventory History Component
import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../services/api';
import {
  formatPakistanTime,
  formatPakistanDateOnly,
  formatPakistanTimeOnly,
  convertPktDateToUtc
} from '../utils/dateUtils';
import { exportToCSV } from '../utils/exportUtils';

const PAGE_SIZE = 10;

const StockHistory = () => {
  const [history, setHistory] = useState([]);
  const [visibleHistory, setVisibleHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [selectedEntry, setSelectedEntry] = useState(null);
  const [filterOptions, setFilterOptions] = useState({
    productNames: [],
    productCategories: [],
    productColors: []
  });

  const [stats, setStats] = useState({
    total: 0,
    creates: 0,
    updates: 0,
    deletes: 0
  });

  const [totalRecords, setTotalRecords] = useState(0);

  const [filters, setFilters] = useState({
    actionType: '',
    productName: '',
    productCategory: '',
    productColor: '',
    date: '',
    startDate: '',
    endDate: ''
  });

  const [dateFilterType, setDateFilterType] = useState('all');

  const sentinelRef = useRef(null);
  const pageRef = useRef(0);

  useEffect(() => {
    fetchFilterOptions();
    fetchHistory(1, filters);
  }, []);

  const fetchFilterOptions = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/stock-history/filters`);
      setFilterOptions(response.data.data || {});
    } catch (error) {
      console.error('Error fetching filter options:', error);
    }
  };

  const fetchHistory = useCallback(async (page = 1, filterParams = filters) => {
    try {
      setLoading(true);
      setError(null);
      pageRef.current = 0;

      const params = new URLSearchParams();
      params.append('page', 1);
      params.append('limit', 1000);

      if (filterParams.actionType) params.append('actionType', filterParams.actionType);
      if (filterParams.productName) params.append('productName', filterParams.productName);
      if (filterParams.productCategory) params.append('productCategory', filterParams.productCategory);
      if (filterParams.productColor) params.append('productColor', filterParams.productColor);

      if (filterParams.date) {
        const dateFromUtc = convertPktDateToUtc(filterParams.date, false);
        const dateToUtc = convertPktDateToUtc(filterParams.date, true);
        params.append('startDate', dateFromUtc);
        params.append('endDate', dateToUtc);
      } else {
        if (filterParams.startDate) {
          params.append('startDate', convertPktDateToUtc(filterParams.startDate, false));
        }
        if (filterParams.endDate) {
          params.append('endDate', convertPktDateToUtc(filterParams.endDate, true));
        }
      }

      const response = await axios.get(`${API_BASE_URL}/stock-history?${params.toString()}`);

      const allRecords = response.data.data || [];
      setHistory(allRecords);
      setTotalRecords(response.data.pagination?.totalRecords || allRecords.length);
      setStats(response.data.statistics || { total: 0, creates: 0, updates: 0, deletes: 0 });

      const firstBatch = allRecords.slice(0, PAGE_SIZE);
      setVisibleHistory(firstBatch);
      setHasMore(allRecords.length > PAGE_SIZE);
    } catch (error) {
      console.error('Error fetching history:', error);
      setError(error.response?.data?.message || 'Failed to load stock history.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  const loadMore = useCallback(() => {
    if (loadingMore || !hasMore) return;

    setLoadingMore(true);
    const nextPage = pageRef.current + 1;
    const startIdx = nextPage * PAGE_SIZE;
    const endIdx = startIdx + PAGE_SIZE;

    setTimeout(() => {
      const nextBatch = history.slice(startIdx, endIdx);
      setVisibleHistory(prev => [...prev, ...nextBatch]);
      pageRef.current = nextPage;
      setHasMore(endIdx < history.length);
      setLoadingMore(false);
    }, 250);
  }, [loadingMore, hasMore, history]);

  useEffect(() => {
    if (!sentinelRef.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loadingMore && !loading) {
          loadMore();
        }
      },
      { rootMargin: '200px' }
    );

    observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, [loadMore, hasMore, loadingMore, loading]);

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters(prev => ({ ...prev, [name]: value }));
  };

  const applyFilters = () => {
    fetchHistory(1, filters);
  };

  const clearFilters = () => {
    const clearedFilters = {
      actionType: '',
      productName: '',
      productCategory: '',
      productColor: '',
      date: '',
      startDate: '',
      endDate: ''
    };
    setFilters(clearedFilters);
    setDateFilterType('all');
    fetchHistory(1, clearedFilters);
  };

  const clearMessages = () => {
    setError(null);
    setSuccess(null);
  };

  const formatDate = (dateString) => formatPakistanTime(dateString);
  const formatDateOnly = (dateString) => formatPakistanDateOnly(dateString);
  const formatTimeOnly = (dateString) => formatPakistanTimeOnly(dateString);

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amount || 0);
  };

  const getActionBadge = (actionType) => {
    switch (actionType) {
      case 'CREATE':
        return { classes: 'bg-primary text-white border border-primary', icon: '➕', label: 'Added' };
      case 'UPDATE':
        return { classes: 'bg-accent text-black border border-black', icon: '✏️', label: 'Updated' };
      case 'DELETE':
        return { classes: 'bg-black text-white border border-accent', icon: '🗑️', label: 'Deleted' };
      default:
        return { classes: 'bg-surface text-[var(--text-main)] border border-[var(--border-main)]', icon: '📝', label: actionType };
    }
  };

  const getQuantityChange = (entry) => {
    if (entry.actionType === 'CREATE') {
      return { text: `+${entry.productQuantity}` };
    }
    if (entry.actionType === 'DELETE') {
      return { text: `-${entry.productQuantity}` };
    }
    if (entry.actionType === 'UPDATE' && entry.previousValues) {
      const diff = entry.productQuantity - entry.previousValues.productQuantity;
      if (diff > 0) return { text: `+${diff}` };
      if (diff < 0) return { text: `${diff}` };
      return { text: '0' };
    }
    return { text: '-' };
  };

  const handleExportCSV = () => {
    if (!history.length) {
      setError('No history records available to export');
      return;
    }
    const columns = [
      { label: 'Action', key: 'actionType' },
      { label: 'Product Name', key: 'productName' },
      { label: 'Category', key: 'productCategory' },
      { label: 'Color', key: 'productColor' },
      { label: 'Price (Rs.)', key: 'productPurchasePrice' },
      { label: 'Quantity', key: 'productQuantity' },
      { label: 'Status', key: 'productStatus' },
      { label: 'Change Details', key: 'changesSummary' },
      { label: 'Date/Time (PKT)', key: (h) => formatPakistanTime(h.createdAt) }
    ];
    exportToCSV('stock_audit_history.csv', columns, history);
  };

  return (
    <div className="min-h-screen py-4 px-2 sm:px-4 lg:px-6 transition-colors">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 bg-surface p-4 rounded-2xl border border-[var(--border-main)]">
          <div>
            <h1 className="text-lg sm:text-xl font-black mb-0.5">STOCK AUDIT HISTORY</h1>
            <p className="text-xs">Track all stock operations, sales deductions, and adjustments with PKT timestamp</p>
          </div>
          <button
            onClick={handleExportCSV}
            className="px-3.5 py-2 rounded-xl bg-accent text-black border border-black text-xs font-black transition flex items-center justify-center gap-1.5 self-start sm:self-auto cursor-pointer"
          >
            <span>↓</span>
            <span>Export CSV</span>
          </button>
        </div>

        {/* Alert Messages */}
        {error && (
          <div className="mb-3 bg-black text-white border-2 border-accent p-3 rounded-xl text-xs">
            <div className="flex items-center justify-between gap-2">
              <span>❌ {error}</span>
              <button onClick={clearMessages} className="px-2 py-0.5 rounded-xl bg-accent text-black font-bold cursor-pointer">✕</button>
            </div>
          </div>
        )}
        {success && (
          <div className="mb-3 bg-primary text-white border-2 border-accent p-3 rounded-xl text-xs">
            <div className="flex items-center justify-between gap-2">
              <span>✅ {success}</span>
              <button onClick={clearMessages} className="px-2 py-0.5 rounded-xl bg-accent text-black font-bold cursor-pointer">✕</button>
            </div>
          </div>
        )}

        {/* Statistics Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
          <div className="bg-surface rounded-2xl p-3 border-2 border-[var(--border-main)]">
            <p className="text-xs font-bold">Total Records</p>
            <p className="text-lg sm:text-xl font-black">{stats.total}</p>
          </div>
          <div className="bg-primary text-white rounded-2xl p-3 border border-primary">
            <p className="text-xs font-bold text-white">Added</p>
            <p className="text-lg sm:text-xl font-black text-white">{stats.creates}</p>
          </div>
          <div className="bg-accent text-black rounded-2xl p-3 border border-black">
            <p className="text-xs font-bold text-black">Updated</p>
            <p className="text-lg sm:text-xl font-black text-black">{stats.updates}</p>
          </div>
          <div className="bg-black text-white rounded-2xl p-3 border-2 border-accent">
            <p className="text-xs font-bold text-white">Deleted</p>
            <p className="text-lg sm:text-xl font-black text-white">{stats.deletes}</p>
          </div>
        </div>

        {/* Filters Section */}
        <div className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden mb-4">
          <div className="bg-primary px-4 py-2.5 border-b-2 border-accent">
            <h2 className="text-xs sm:text-sm font-black text-white flex items-center">
              <svg className="w-4 h-4 mr-1.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
              </svg>
              Filters
            </h2>
          </div>

          <div className="p-3">
            {/* Action Type Quick Filters */}
            <div className="flex flex-wrap gap-2 mb-3">
              {[
                { key: '', label: 'All Actions' },
                { key: 'CREATE', label: '➕ Added' },
                { key: 'UPDATE', label: '✏️ Updated' },
                { key: 'DELETE', label: '🗑️ Deleted' },
                { key: 'SALE', label: '🛍️ Sold' },
                { key: 'RESTORE', label: '🔄 Restored' },
              ].map((btn) => (
                <button
                  key={btn.key || 'all'}
                  onClick={() => {
                    setFilters(prev => ({ ...prev, actionType: btn.key }));
                    fetchHistory(1, { ...filters, actionType: btn.key });
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    filters.actionType === btn.key
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface text-[var(--text-main)] border-[var(--border-main)] hover:bg-accent hover:text-black'
                  }`}
                >
                  {btn.label}
                </button>
              ))}
            </div>

            {/* Detailed Filters */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">Product Name</label>
                <select name="productName" value={filters.productName} onChange={handleFilterChange}
                  className="w-full px-2 py-1.5 rounded-xl text-xs">
                  <option value="">All Products</option>
                  {filterOptions.productNames?.map((name, idx) => (
                    <option key={idx} value={name}>{name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Category</label>
                <select name="productCategory" value={filters.productCategory} onChange={handleFilterChange}
                  className="w-full px-2 py-1.5 rounded-xl text-xs">
                  <option value="">All Categories</option>
                  {filterOptions.productCategories?.map((cat, idx) => (
                    <option key={idx} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Color</label>
                <select name="productColor" value={filters.productColor} onChange={handleFilterChange}
                  className="w-full px-2 py-1.5 rounded-xl text-xs">
                  <option value="">All Colors</option>
                  {filterOptions.productColors?.map((color, idx) => (
                    <option key={idx} value={color}>{color}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Date Filter Type</label>
                <select
                  value={dateFilterType}
                  onChange={(e) => {
                    setDateFilterType(e.target.value);
                    setFilters(prev => ({ ...prev, date: '', startDate: '', endDate: '' }));
                  }}
                  className="w-full px-2 py-1.5 rounded-xl text-xs"
                >
                  <option value="all">All Time</option>
                  <option value="specific">Specific Date</option>
                  <option value="range">Date Range</option>
                </select>
              </div>

              {dateFilterType === 'specific' && (
                <div>
                  <label className="block text-xs font-bold mb-1">Select Date</label>
                  <input type="date" name="date" value={filters.date} onChange={handleFilterChange}
                    className="w-full px-2 py-1.5 rounded-xl text-xs" />
                </div>
              )}

              {dateFilterType === 'range' && (
                <>
                  <div>
                    <label className="block text-xs font-bold mb-1">Start Date</label>
                    <input type="date" name="startDate" value={filters.startDate} onChange={handleFilterChange}
                      className="w-full px-2 py-1.5 rounded-xl text-xs" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">End Date</label>
                    <input type="date" name="endDate" value={filters.endDate} onChange={handleFilterChange}
                      className="w-full px-2 py-1.5 rounded-xl text-xs" />
                  </div>
                </>
              )}
            </div>

            <div className="flex flex-col sm:flex-row justify-end gap-2 mt-3">
              <button onClick={clearFilters}
                className="w-full sm:w-auto px-3 py-1.5 bg-surface text-[var(--text-main)] border border-[var(--border-main)] rounded-xl text-xs font-bold cursor-pointer">
                Clear Filters
              </button>
              <button onClick={applyFilters} disabled={loading}
                className="w-full sm:w-auto px-4 py-1.5 bg-primary text-white rounded-xl text-xs font-black disabled:opacity-50 cursor-pointer">
                {loading ? 'Searching...' : 'Apply Filters'}
              </button>
            </div>
          </div>
        </div>

        {/* History List */}
        <div className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden">
          <div className="bg-primary px-4 py-2.5 border-b-2 border-accent flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
            <h2 className="text-xs sm:text-sm font-black text-white">
              History Records
              <span className="ml-2 text-[10px] bg-accent text-black border border-black px-2 py-0.5 rounded-full font-black">
                {visibleHistory.length} of {history.length}
              </span>
            </h2>
            <button onClick={() => fetchHistory(1, filters)}
              className="w-full sm:w-auto px-3 py-1 bg-accent text-black border border-black rounded-xl text-xs font-bold cursor-pointer">
              🔄 Refresh
            </button>
          </div>

          {loading ? (
            <div className="flex justify-center items-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : history.length === 0 ? (
            <div className="text-center py-12">
              <span className="text-3xl">📋</span>
              <h3 className="mt-2 text-sm font-black">No History Records</h3>
              <p className="mt-1 text-xs">No stock operations recorded yet.</p>
            </div>
          ) : (
            <>
              {/* Mobile Card View */}
              <div className="block lg:hidden">
                {visibleHistory.map((entry) => {
                  const badge = getActionBadge(entry.actionType);
                  const qtyChange = getQuantityChange(entry);

                  return (
                    <div
                      key={entry._id}
                      className="border-b border-[var(--border-main)] p-3 transition duration-150 cursor-pointer"
                      onClick={() => setSelectedEntry(entry)}
                    >
                      <div className="flex justify-between items-start mb-2">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold ${badge.classes}`}>
                          {badge.icon} {badge.label}
                        </span>
                        <span className="text-xs font-black">
                          {qtyChange.text}
                        </span>
                      </div>

                      <div className="mb-2">
                        <p className="text-sm font-black">{entry.productName}</p>
                        <p className="text-xs">{entry.productCategory} • {entry.productColor}</p>
                      </div>

                      <div className="grid grid-cols-2 gap-1 text-xs">
                        <div>
                          <span className="font-semibold">Price:</span>
                          <span className="ml-1 font-bold">Rs. {formatCurrency(entry.productPurchasePrice)}</span>
                        </div>
                        <div>
                          <span className="font-semibold">Qty:</span>
                          <span className="ml-1 font-bold">{entry.productQuantity}</span>
                        </div>
                        <div className="col-span-2">
                          <span className="font-semibold">Date:</span>
                          <span className="ml-1">{formatDate(entry.createdAt)}</span>
                        </div>
                      </div>

                      {entry.changesSummary && (
                        <div className="mt-2 p-2 bg-surface border border-[var(--border-main)] rounded-xl text-xs truncate">
                          {entry.changesSummary}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table View */}
              <div className="overflow-x-auto hidden lg:block">
                <table className="min-w-full border-collapse">
                  <thead>
                    <tr className="bg-primary text-white">
                      <th className="px-3 py-2.5 text-left text-xs font-black uppercase text-white">Action</th>
                      <th className="px-3 py-2.5 text-left text-xs font-black uppercase text-white">Product</th>
                      <th className="px-3 py-2.5 text-left text-xs font-black uppercase text-white">Category</th>
                      <th className="px-3 py-2.5 text-left text-xs font-black uppercase text-white">Color</th>
                      <th className="px-3 py-2.5 text-right text-xs font-black uppercase text-white">Price</th>
                      <th className="px-3 py-2.5 text-center text-xs font-black uppercase text-white">Qty</th>
                      <th className="px-3 py-2.5 text-center text-xs font-black uppercase text-white">Change</th>
                      <th className="px-3 py-2.5 text-left text-xs font-black uppercase text-white">Date & Time</th>
                      <th className="px-3 py-2.5 text-center text-xs font-black uppercase w-20 text-white">Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleHistory.map((entry) => {
                      const badge = getActionBadge(entry.actionType);
                      const qtyChange = getQuantityChange(entry);

                      return (
                        <tr key={entry._id} className="border-b border-[var(--border-main)] transition duration-150">
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold ${badge.classes}`}>
                              {badge.icon} {badge.label}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap text-xs font-bold">{entry.productName}</td>
                          <td className="px-3 py-2.5 whitespace-nowrap text-xs">{entry.productCategory}</td>
                          <td className="px-3 py-2.5 whitespace-nowrap text-xs">{entry.productColor}</td>
                          <td className="px-3 py-2.5 whitespace-nowrap text-right text-xs font-bold">
                            Rs. {formatCurrency(entry.productPurchasePrice)}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap text-center text-xs font-bold">
                            {entry.productQuantity}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap text-center text-xs font-black">
                            {qtyChange.text}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap text-xs">
                            <div>{formatDateOnly(entry.createdAt)}</div>
                            <div className="text-[11px]">{formatTimeOnly(entry.createdAt)}</div>
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap text-center">
                            <button
                              onClick={() => setSelectedEntry(entry)}
                              className="inline-flex items-center px-2.5 py-1 bg-primary text-white rounded-xl text-xs font-bold cursor-pointer"
                            >
                              👁️ View
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div ref={sentinelRef} className="h-2"></div>

              {loadingMore && (
                <div className="flex justify-center items-center py-4 bg-surface border-t border-[var(--border-main)]">
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-primary mr-2"></div>
                  <span className="text-xs font-semibold">Loading more...</span>
                </div>
              )}

              {!hasMore && visibleHistory.length > 0 && (
                <div className="text-center py-4 bg-surface border-t border-[var(--border-main)]">
                  <span className="text-xs font-bold">✅ All {history.length} records loaded (Total tracked: {totalRecords})</span>
                </div>
              )}
            </>
          )}
        </div>

        {/* Detail Modal */}
        {selectedEntry && (
          <div className="fixed inset-0 bg-black flex items-center justify-center z-50 p-3">
            <div className="bg-surface rounded-2xl border-2 border-accent max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              <div className="bg-primary px-4 py-3 border-b-2 border-accent flex justify-between items-center">
                <h3 className="text-sm font-black text-white">
                  {getActionBadge(selectedEntry.actionType).icon} {getActionBadge(selectedEntry.actionType).label} - Details
                </h3>
                <button
                  onClick={() => setSelectedEntry(null)}
                  className="px-2 py-0.5 rounded-xl bg-accent text-black border border-black text-xs font-bold cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div className="p-4 space-y-4">
                <div className="bg-surface border border-[var(--border-main)] rounded-xl p-3">
                  <h4 className="text-xs font-black mb-2">Product Information</h4>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="font-semibold">Name:</span>
                      <span className="ml-1 font-bold">{selectedEntry.productName}</span>
                    </div>
                    <div>
                      <span className="font-semibold">Category:</span>
                      <span className="ml-1 font-bold">{selectedEntry.productCategory}</span>
                    </div>
                    <div>
                      <span className="font-semibold">Color:</span>
                      <span className="ml-1 font-bold">{selectedEntry.productColor}</span>
                    </div>
                    <div>
                      <span className="font-semibold">Price:</span>
                      <span className="ml-1 font-bold">Rs. {formatCurrency(selectedEntry.productPurchasePrice)}</span>
                    </div>
                    <div>
                      <span className="font-semibold">Quantity:</span>
                      <span className="ml-1 font-bold">{selectedEntry.productQuantity}</span>
                    </div>
                    <div>
                      <span className="font-semibold">Status:</span>
                      <span className="ml-1 font-bold">{selectedEntry.productStatus}</span>
                    </div>
                  </div>
                </div>

                {selectedEntry.actionType === 'UPDATE' && selectedEntry.previousValues && (
                  <div className="bg-accent text-black border-2 border-black rounded-xl p-3">
                    <h4 className="text-xs font-black mb-2">Previous Values</h4>
                    <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
                      <div>Name: <span className="font-black">{selectedEntry.previousValues.productName}</span></div>
                      <div>Category: <span className="font-black">{selectedEntry.previousValues.productCategory}</span></div>
                      <div>Color: <span className="font-black">{selectedEntry.previousValues.productColor}</span></div>
                      <div>Price: <span className="font-black">Rs. {formatCurrency(selectedEntry.previousValues.productPurchasePrice)}</span></div>
                      <div>Quantity: <span className="font-black">{selectedEntry.previousValues.productQuantity}</span></div>
                    </div>
                  </div>
                )}

                {selectedEntry.changesSummary && (
                  <div className="bg-primary text-white border border-accent rounded-xl p-3">
                    <h4 className="text-xs font-black text-white mb-1">Changes Summary</h4>
                    <p className="text-xs text-white">{selectedEntry.changesSummary}</p>
                  </div>
                )}

                <div className="bg-surface border border-[var(--border-main)] rounded-xl p-3">
                  <h4 className="text-xs font-black mb-2">Timestamp</h4>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="font-semibold">Date:</span>
                      <span className="ml-1 font-bold">{formatDateOnly(selectedEntry.createdAt)}</span>
                    </div>
                    <div>
                      <span className="font-semibold">Time:</span>
                      <span className="ml-1 font-bold">{formatTimeOnly(selectedEntry.createdAt)}</span>
                    </div>
                    <div className="col-span-2">
                      <span className="font-semibold">Full Timestamp:</span>
                      <span className="ml-1 font-bold">{formatDate(selectedEntry.createdAt)}</span>
                    </div>
                  </div>
                </div>

                <div className="text-xs text-center font-semibold">
                  Performed by: <span className="font-black">{selectedEntry.performedBy || 'System'}</span>
                </div>
              </div>

              <div className="px-4 py-3 border-t border-[var(--border-main)] flex justify-end">
                <button
                  onClick={() => setSelectedEntry(null)}
                  className="px-4 py-1.5 bg-primary text-white rounded-xl text-xs font-black cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default StockHistory;

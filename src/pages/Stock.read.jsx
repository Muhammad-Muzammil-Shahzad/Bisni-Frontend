// StockRead.jsx - Product Stock & Inventory Management Component
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../services/api';
import { getStockBadgeClass } from '../utils/formatters';
import { exportToCSV } from '../utils/exportUtils';

const StockRead = () => {
  const [stocks, setStocks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');
  const [viewMode, setViewMode] = useState('table');

  useEffect(() => {
    fetchStocks();
  }, []);

  const fetchStocks = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await axios.get(`${API_BASE_URL}/stock`);
      const stockData = response.data.data || response.data || [];

      const stocksWithStatus = stockData.map(stock => ({
        ...stock,
        calculatedStatus: getCalculatedStatus(stock.productQuantity)
      }));

      setStocks(stocksWithStatus);
      if (response.data.count !== undefined) {
        setSuccess(`${response.data.count} stock items loaded`);
      }
    } catch (error) {
      let errorMessage = 'Failed to load stock inventory.';
      if (error.response) {
        errorMessage = error.response.data?.message || `Server error (${error.response.status})`;
      } else if (error.request) {
        errorMessage = 'Cannot connect to server.';
      }
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const getCalculatedStatus = (quantity) => {
    const qty = parseInt(quantity) || 0;
    if (qty === 0) return 'Out of Stock';
    if (qty <= 10) return 'Low Stock';
    return 'In Stock';
  };

  const getUniqueCategories = () => {
    const categories = stocks.map(stock => stock.productCategory);
    return ['all', ...new Set(categories)].filter(Boolean);
  };

  const getFilteredStocks = () => {
    let filtered = [...stocks];

    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(stock =>
        stock.productName?.toLowerCase().includes(term) ||
        stock.productCategory?.toLowerCase().includes(term) ||
        stock.productColor?.toLowerCase().includes(term)
      );
    }

    if (statusFilter !== 'all') {
      filtered = filtered.filter(stock => stock.calculatedStatus === statusFilter);
    }

    if (categoryFilter !== 'all') {
      filtered = filtered.filter(stock => stock.productCategory === categoryFilter);
    }

    filtered.sort((a, b) => {
      let aValue = a[sortBy];
      let bValue = b[sortBy];

      if (sortBy === 'productName' || sortBy === 'productCategory' || sortBy === 'productColor' || sortBy === 'calculatedStatus') {
        aValue = (aValue || '').toLowerCase();
        bValue = (bValue || '').toLowerCase();
        return sortOrder === 'asc' ? aValue.localeCompare(bValue) : bValue.localeCompare(aValue);
      }

      return sortOrder === 'asc' ? ((aValue || 0) - (bValue || 0)) : ((bValue || 0) - (aValue || 0));
    });

    return filtered;
  };

  const filteredStocks = getFilteredStocks();

  const getStatistics = () => {
    const allStocks = stocks;
    const totalItems = allStocks.length;
    const totalQuantity = allStocks.reduce((sum, s) => sum + (parseInt(s.productQuantity) || 0), 0);
    const totalValue = allStocks.reduce((sum, s) => sum + ((parseFloat(s.productPurchasePrice) || 0) * (parseInt(s.productQuantity) || 0)), 0);
    const inStockCount = allStocks.filter(s => getCalculatedStatus(s.productQuantity) === 'In Stock').length;
    const lowStockCount = allStocks.filter(s => getCalculatedStatus(s.productQuantity) === 'Low Stock').length;
    const outOfStockCount = allStocks.filter(s => getCalculatedStatus(s.productQuantity) === 'Out of Stock').length;

    return { totalItems, totalQuantity, totalValue, inStockCount, lowStockCount, outOfStockCount };
  };

  const [restockItem, setRestockItem] = useState(null);
  const [restockQty, setRestockQty] = useState('');
  const [restockLoading, setRestockLoading] = useState(false);

  const handleQuickRestockSubmit = async (e) => {
    e.preventDefault();
    if (!restockItem) return;
    const addQty = parseInt(restockQty, 10);
    if (isNaN(addQty)) { setError('Please enter a valid quantity adjustment'); return; }

    setRestockLoading(true);
    try {
      const newQuantity = Math.max(0, restockItem.productQuantity + addQty);
      await axios.put(`${API_BASE_URL}/stock/${restockItem._id}`, {
        productQuantity: newQuantity
      });
      setSuccess(`Updated "${restockItem.productName}" stock to ${newQuantity}`);
      setStocks(prev => prev.map(s => s._id === restockItem._id ? { ...s, productQuantity: newQuantity } : s));
      setRestockItem(null);
      setRestockQty('');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update stock quantity');
    } finally {
      setRestockLoading(false);
    }
  };

  const handleExportCSV = () => {
    if (!filteredStocks.length) {
      setError('No stock inventory to export');
      return;
    }
    const columns = [
      { label: 'Product Name', key: 'productName' },
      { label: 'Category', key: 'productCategory' },
      { label: 'Color', key: 'productColor' },
      { label: 'Purchase Price (Rs.)', key: 'productPurchasePrice' },
      { label: 'Quantity', key: 'productQuantity' },
      { label: 'Status', key: (s) => getCalculatedStatus(s.productQuantity) },
      { label: 'Inventory Value (Rs.)', key: (s) => (s.productPurchasePrice * s.productQuantity).toFixed(2) }
    ];
    exportToCSV('stock_inventory_report.csv', columns, filteredStocks);
  };

  const stats = getStatistics();

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-PK', {
      maximumFractionDigits: 0
    }).format(amount || 0);
  };

  const getQuantityBadge = (quantity) => {
    const qty = parseInt(quantity) || 0;
    if (qty > 10) return 'bg-primary text-white border border-primary';
    if (qty > 0) return 'bg-accent text-black border border-black';
    return 'bg-black text-white border border-accent';
  };

  const clearMessages = () => { setError(null); setSuccess(null); };

  return (
    <div className="min-h-screen py-4 px-2 sm:px-4 lg:px-6 transition-colors">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-5">
          <h1 className="text-lg sm:text-xl font-black mb-1">STOCK INVENTORY</h1>
        </div>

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
        {!loading && stocks.length > 0 && (
          <div className="grid grid-cols-2 xs:grid-cols-3 lg:grid-cols-6 gap-2.5 mb-4">
            <div className="bg-surface rounded-2xl p-3 border border-[var(--border-main)]">
              <p className="text-xs font-bold">Total Items</p>
              <p className="text-base sm:text-lg font-black">{stats.totalItems}</p>
            </div>
            <div className="bg-surface rounded-2xl p-3 border border-[var(--border-main)]">
              <p className="text-xs font-bold">Total Quantity</p>
              <p className="text-base sm:text-lg font-black">{stats.totalQuantity}</p>
            </div>
            <div className="bg-surface rounded-2xl p-3 border border-[var(--border-main)]">
              <p className="text-xs font-bold">Inventory Value</p>
              <p className="text-base sm:text-lg font-black truncate">{formatCurrency(stats.totalValue)}</p>
            </div>
            <div className="bg-primary text-white rounded-2xl p-3 border border-primary">
              <p className="text-xs font-bold text-white">In Stock</p>
              <p className="text-base sm:text-lg font-black text-white">{stats.inStockCount}</p>
            </div>
            <div className="bg-accent text-black rounded-2xl p-3 border border-black">
              <p className="text-xs font-bold text-black">Low Stock</p>
              <p className="text-base sm:text-lg font-black text-black">{stats.lowStockCount}</p>
            </div>
            <div className="bg-black text-white rounded-2xl p-3 border-2 border-accent">
              <p className="text-xs font-bold text-white">Out of Stock</p>
              <p className="text-base sm:text-lg font-black text-white">{stats.outOfStockCount}</p>
            </div>
          </div>
        )}

        {/* Filters and Controls */}
        <div className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden mb-4">
          <div className="bg-primary px-4 py-2.5 border-b-2 border-accent flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
            <h2 className="text-xs sm:text-sm font-black text-white">
              Stock List {filteredStocks.length > 0 && `(${filteredStocks.length})`}
            </h2>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button onClick={fetchStocks}
                className="flex-1 sm:flex-none px-3 py-1.5 bg-black text-white border border-white rounded-xl text-xs font-bold cursor-pointer transition">
                🔄 Refresh
              </button>
              <button onClick={handleExportCSV}
                className="flex-1 sm:flex-none px-3 py-1.5 bg-accent text-black border border-black rounded-xl text-xs font-black flex items-center justify-center gap-1 cursor-pointer transition">
                <span>↓</span><span>Export CSV</span>
              </button>
              <button onClick={() => setViewMode(viewMode === 'table' ? 'cards' : 'table')}
                className="flex-1 sm:flex-none px-3 py-1.5 bg-white text-black border border-black rounded-xl text-xs font-bold cursor-pointer">
                {viewMode === 'table' ? '📋 Cards' : '📊 Table'}
              </button>
            </div>
          </div>

          <div className="p-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              <div className="relative">
                <input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search products..."
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-xl text-xs" />
                <svg className="absolute left-2.5 top-2 h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}
                className="px-2 py-1.5 rounded-xl text-xs w-full">
                <option value="all">All Status</option>
                <option value="In Stock">In Stock</option>
                <option value="Low Stock">Low Stock</option>
                <option value="Out of Stock">Out of Stock</option>
              </select>
              <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-2 py-1.5 rounded-xl text-xs w-full">
                <option value="all">All Categories</option>
                {getUniqueCategories().filter(c => c !== 'all').map(category => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </select>
              <div className="flex gap-1.5">
                <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}
                  className="flex-1 px-2 py-1.5 rounded-xl text-xs">
                  <option value="createdAt">Date</option>
                  <option value="productName">Name</option>
                  <option value="productCategory">Category</option>
                  <option value="productQuantity">Qty</option>
                  <option value="productPurchasePrice">Price</option>
                  <option value="calculatedStatus">Status</option>
                </select>
                <button onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                  className="px-3 py-1.5 bg-surface text-[var(--text-main)] border border-[var(--border-main)] rounded-xl text-xs font-bold cursor-pointer">
                  {sortOrder === 'asc' ? '↑' : '↓'}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden">
            <div className="flex justify-center items-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          </div>
        )}

        {/* Empty State */}
        {!loading && stocks.length === 0 && (
          <div className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden">
            <div className="text-center py-12">
              <span className="text-3xl">📦</span>
              <h3 className="mt-2 text-sm font-black">No Stock Items Found</h3>
              <p className="mt-1 text-xs">The inventory is currently empty.</p>
            </div>
          </div>
        )}

        {/* Table View */}
        {!loading && stocks.length > 0 && viewMode === 'table' && (
          <div className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden">
            {/* Mobile Card View */}
            <div className="block lg:hidden">
              {filteredStocks.length === 0 ? (
                <div className="text-center py-8">
                  <span className="text-xl">🔍</span>
                  <p className="mt-1 text-xs">No stock items match your filters</p>
                  <button onClick={() => { setSearchTerm(''); setStatusFilter('all'); setCategoryFilter('all'); }}
                    className="mt-2 px-3 py-1 rounded-xl bg-accent text-black border border-black text-xs font-bold cursor-pointer">Clear filters</button>
                </div>
              ) : (
                filteredStocks.map((stock) => {
                  const calculatedStatus = getCalculatedStatus(stock.productQuantity);
                  const badgeClass = getStockBadgeClass(calculatedStatus);
                  const totalValue = (parseFloat(stock.productPurchasePrice) || 0) * (parseInt(stock.productQuantity) || 0);

                  return (
                    <div key={stock._id} className="border-b border-[var(--border-main)] p-3 transition duration-150">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <div className="shrink-0 h-7 w-7 bg-primary text-white rounded-xl flex items-center justify-center">
                            <span className="font-bold text-xs">
                              {stock.productName?.charAt(0)?.toUpperCase() || '?'}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold truncate">{stock.productName}</div>
                            <div className="text-xs">{stock.productCategory} • {stock.productColor}</div>
                          </div>
                        </div>
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold shrink-0 ml-2 ${badgeClass}`}>
                          {calculatedStatus}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-xs ml-9">
                        <div>
                          <span className="font-semibold">Price:</span>
                          <span className="font-bold ml-1">Rs. {formatCurrency(stock.productPurchasePrice)}</span>
                        </div>
                        <div>
                          <span className="font-semibold">Qty:</span>
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold ml-1 ${getQuantityBadge(stock.productQuantity)}`}>
                            {stock.productQuantity}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="font-semibold">Value:</span>
                          <span className="font-black ml-1">Rs. {formatCurrency(totalValue)}</span>
                        </div>
                      </div>
                      <div className="mt-2 ml-9">
                        <button
                          type="button"
                          onClick={() => { setRestockItem(stock); setRestockQty(''); }}
                          className="px-2.5 py-1 bg-accent text-black border border-black rounded-xl text-[11px] font-bold cursor-pointer"
                        >
                          ± Restock
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop Table View */}
            <div className="overflow-x-auto hidden lg:block">
              <table className="min-w-full border-collapse">
                <thead>
                  <tr className="bg-primary text-white">
                    <th className="px-3 py-2.5 text-left text-xs font-black uppercase text-white">Product</th>
                    <th className="px-3 py-2.5 text-left text-xs font-black uppercase hidden md:table-cell text-white">Category</th>
                    <th className="px-3 py-2.5 text-left text-xs font-black uppercase hidden lg:table-cell text-white">Color</th>
                    <th className="px-3 py-2.5 text-right text-xs font-black uppercase text-white">Price</th>
                    <th className="px-3 py-2.5 text-center text-xs font-black uppercase text-white">Qty</th>
                    <th className="px-3 py-2.5 text-center text-xs font-black uppercase text-white">Status</th>
                    <th className="px-3 py-2.5 text-right text-xs font-black uppercase text-white">Value</th>
                    <th className="px-3 py-2.5 text-center text-xs font-black uppercase text-white">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStocks.map((stock) => {
                    const calculatedStatus = getCalculatedStatus(stock.productQuantity);
                    const badgeClass = getStockBadgeClass(calculatedStatus);
                    const totalValue = (parseFloat(stock.productPurchasePrice) || 0) * (parseInt(stock.productQuantity) || 0);

                    return (
                      <tr key={stock._id} className="border-b border-[var(--border-main)] transition duration-150">
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <div className="flex items-center">
                            <div className="shrink-0 h-7 w-7 bg-primary text-white rounded-xl flex items-center justify-center">
                              <span className="font-bold text-xs">
                                {stock.productName?.charAt(0)?.toUpperCase() || '?'}
                              </span>
                            </div>
                            <span className="ml-2 text-xs font-bold">{stock.productName}</span>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-xs hidden md:table-cell">{stock.productCategory}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-xs hidden lg:table-cell">{stock.productColor}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-right text-xs font-bold">
                          Rs. {formatCurrency(stock.productPurchasePrice)}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-center">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold ${getQuantityBadge(stock.productQuantity)}`}>
                            {stock.productQuantity}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-center">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold ${badgeClass}`}>
                            {calculatedStatus}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-right text-xs font-black">
                          Rs. {formatCurrency(totalValue)}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-center">
                          <button
                            type="button"
                            onClick={() => { setRestockItem(stock); setRestockQty(''); }}
                            className="px-2.5 py-1 bg-accent text-black rounded-xl text-[11px] font-bold border border-black transition cursor-pointer"
                          >
                            ± Restock
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {filteredStocks.length === 0 && (
              <div className="text-center py-8 hidden lg:block">
                <span className="text-xl">🔍</span>
                <p className="mt-1 text-xs">No stock items match your filters</p>
                <button onClick={() => { setSearchTerm(''); setStatusFilter('all'); setCategoryFilter('all'); }}
                  className="mt-2 px-3 py-1 rounded-xl bg-accent text-black border border-black text-xs font-bold cursor-pointer">Clear filters</button>
              </div>
            )}
          </div>
        )}

        {/* Cards View */}
        {!loading && stocks.length > 0 && viewMode === 'cards' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredStocks.map((stock) => {
              const calculatedStatus = getCalculatedStatus(stock.productQuantity);
              const badgeClass = getStockBadgeClass(calculatedStatus);
              const totalValue = (parseFloat(stock.productPurchasePrice) || 0) * (parseInt(stock.productQuantity) || 0);

              return (
                <div key={stock._id} className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden transition duration-200">
                  <div className="bg-primary px-4 py-3 border-b-2 border-accent">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 flex-1 min-w-0">
                        <div className="shrink-0 h-9 w-9 bg-accent text-black rounded-xl flex items-center justify-center border border-black">
                          <span className="font-black text-sm">
                            {stock.productName?.charAt(0)?.toUpperCase() || '?'}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-black text-white truncate">{stock.productName}</h3>
                          <span className={`inline-flex items-center mt-0.5 px-2 py-0.5 rounded-full text-xs font-bold ${badgeClass}`}>
                            {calculatedStatus}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="p-3">
                    <div className="grid grid-cols-2 gap-2 mb-3">
                      <div>
                        <p className="text-xs font-semibold">Category</p>
                        <p className="text-xs font-bold truncate">{stock.productCategory}</p>
                      </div>
                      <div>
                        <p className="text-xs font-semibold">Color</p>
                        <p className="text-xs font-bold truncate">{stock.productColor}</p>
                      </div>
                      <div>
                        <p className="text-xs font-semibold">Price</p>
                        <p className="text-xs font-bold">Rs. {formatCurrency(stock.productPurchasePrice)}</p>
                      </div>
                      <div>
                        <p className="text-xs font-semibold">Quantity</p>
                        <p className="text-xs font-black">{stock.productQuantity}</p>
                      </div>
                    </div>

                    <div className="bg-surface border border-[var(--border-main)] rounded-xl p-2.5">
                      <div className="flex justify-between items-center">
                        <span className="text-xs font-semibold">Total Value</span>
                        <span className="text-sm font-black">Rs. {formatCurrency(totalValue)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

            {filteredStocks.length === 0 && (
              <div className="col-span-full bg-surface rounded-2xl border border-[var(--border-main)] p-8 text-center">
                <span className="text-xl">🔍</span>
                <p className="mt-1 text-xs">No stock items match your filters</p>
                <button onClick={() => { setSearchTerm(''); setStatusFilter('all'); setCategoryFilter('all'); }}
                  className="mt-2 px-3 py-1 rounded-xl bg-accent text-black border border-black text-xs font-bold cursor-pointer">Clear filters</button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Quick Restock Modal */}
      {restockItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black p-4">
          <div className="bg-surface rounded-2xl max-w-sm w-full p-5 border-2 border-accent">
            <h3 className="text-sm font-black mb-1">
              Quick Restock Adjustment
            </h3>
            <p className="text-xs mb-3">
              {restockItem.productName} ({restockItem.productCategory}, {restockItem.productColor})
            </p>

            <div className="p-3 rounded-xl bg-surface border border-[var(--border-main)] mb-4 flex justify-between items-center text-xs">
              <span className="font-semibold">Current Quantity:</span>
              <span className="font-black text-sm">{restockItem.productQuantity}</span>
            </div>

            <form onSubmit={handleQuickRestockSubmit} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold mb-1">
                  Quantity to Add or Deduct (+10 or -5)
                </label>
                <input
                  type="number"
                  placeholder="e.g. 20 or -5"
                  value={restockQty}
                  onChange={(e) => setRestockQty(e.target.value)}
                  required
                  autoFocus
                  className="w-full px-3 py-2 rounded-xl text-sm"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRestockItem(null)}
                  className="flex-1 py-2 px-3 border border-[var(--border-main)] bg-surface rounded-xl text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={restockLoading}
                  className="flex-1 py-2 px-3 bg-primary text-white rounded-xl text-xs font-black cursor-pointer disabled:opacity-50"
                >
                  {restockLoading ? 'Saving...' : 'Save Stock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <style jsx='true'>{`
        @media (min-width: 480px) {
          .xs\\:grid-cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
        }
      `}</style>
    </div>
  );
};

export default StockRead;

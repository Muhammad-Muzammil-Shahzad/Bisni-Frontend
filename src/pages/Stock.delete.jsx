// StockDelete.jsx - Stock Removal Component
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../services/api';
import { getStockBadgeClass } from '../utils/formatters';

const StockDelete = () => {
  const [stocks, setStocks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [selectedStocks, setSelectedStocks] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [selectAll, setSelectAll] = useState(false);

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

    return filtered;
  };

  const filteredStocks = getFilteredStocks();

  const toggleStockSelection = (stockId) => {
    setSelectedStocks(prev =>
      prev.includes(stockId) ? prev.filter(id => id !== stockId) : [...prev, stockId]
    );
  };

  const handleSelectAll = () => {
    if (selectAll) {
      setSelectedStocks([]);
    } else {
      setSelectedStocks(filteredStocks.map(stock => stock._id));
    }
    setSelectAll(!selectAll);
  };

  useEffect(() => {
    if (filteredStocks.length > 0 && selectedStocks.length === filteredStocks.length) {
      setSelectAll(true);
    } else {
      setSelectAll(false);
    }
  }, [selectedStocks, filteredStocks]);

  const handleDeleteSingle = (stock) => {
    setDeleteConfirm({ type: 'single', stock });
  };

  const handleDeleteSelected = () => {
    if (selectedStocks.length === 0) {
      setError('Please select at least one stock item to delete');
      return;
    }
    const selectedItems = stocks.filter(stock => selectedStocks.includes(stock._id));
    setDeleteConfirm({ type: 'bulk', stocks: selectedItems, count: selectedStocks.length });
  };

  const executeDelete = async () => {
    if (!deleteConfirm) return;

    setDeleteLoading(true);
    setError(null);
    setSuccess(null);

    try {
      if (deleteConfirm.type === 'single') {
        const stockId = deleteConfirm.stock._id;
        await axios.delete(`${API_BASE_URL}/stock/${stockId}`);
        setSuccess(`"${deleteConfirm.stock.productName}" deleted successfully!`);
        setStocks(prev => prev.filter(stock => stock._id !== stockId));
        setSelectedStocks(prev => prev.filter(id => id !== stockId));
      } else if (deleteConfirm.type === 'bulk') {
        let deletedCount = 0;
        let failedCount = 0;
        const failedItems = [];

        for (const stock of deleteConfirm.stocks) {
          try {
            await axios.delete(`${API_BASE_URL}/stock/${stock._id}`);
            deletedCount++;
          } catch (error) {
            failedCount++;
            failedItems.push(stock.productName);
          }
        }

        const deletedIds = deleteConfirm.stocks.map(s => s._id);
        setStocks(prev => prev.filter(stock => !deletedIds.includes(stock._id)));
        setSelectedStocks([]);

        if (failedCount === 0) {
          setSuccess(`Successfully deleted ${deletedCount} stock item(s)!`);
        } else {
          setSuccess(`Deleted ${deletedCount} item(s). Failed: ${failedCount} (${failedItems.join(', ')})`);
        }
      }
    } catch (error) {
      let errorMessage = 'Failed to delete stock item(s).';
      if (error.response) {
        if (error.response.status === 404) errorMessage = 'Stock item not found.';
        else errorMessage = error.response.data?.message || `Server error (${error.response.status})`;
      } else if (error.request) {
        errorMessage = 'Cannot connect to server.';
      }
      setError(errorMessage);
    } finally {
      setDeleteLoading(false);
      setDeleteConfirm(null);
    }
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 2, maximumFractionDigits: 2
    }).format(amount || 0);
  };

  const getQtyBadge = (quantity) => {
    const qty = parseInt(quantity) || 0;
    if (qty > 10) return 'bg-primary text-white border border-primary';
    if (qty > 0) return 'bg-accent text-black border border-black';
    return 'bg-black text-white border border-accent';
  };

  const clearMessages = () => { setError(null); setSuccess(null); };

  return (
    <div className="min-h-screen py-4 px-2 sm:px-4 lg:px-6 transition-colors">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-5">
          <h1 className="text-lg sm:text-xl font-black mb-1">DELETE STOCK</h1>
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

        {/* Filters and Controls */}
        <div className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden mb-4">
          <div className="bg-primary px-4 py-2.5 border-b-2 border-accent flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
            <h2 className="text-xs sm:text-sm font-black text-white">
              Stock Inventory ({filteredStocks.length})
            </h2>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button onClick={fetchStocks}
                className="flex-1 sm:flex-none px-3 py-1.5 bg-accent text-black border border-black rounded-xl text-xs font-bold cursor-pointer">
                🔄 Refresh
              </button>
              {selectedStocks.length > 0 && (
                <button onClick={handleDeleteSelected}
                  className="flex-1 sm:flex-none px-3 py-1.5 bg-black text-white border border-accent rounded-xl text-xs font-bold cursor-pointer">
                  🗑️ Delete ({selectedStocks.length})
                </button>
              )}
            </div>
          </div>

          <div className="p-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              <div className="relative">
                <input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search by name, category, color..."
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
                className="px-2 py-1.5 rounded-xl text-xs w-full sm:col-span-2 lg:col-span-1">
                <option value="all">All Categories</option>
                {getUniqueCategories().filter(c => c !== 'all').map(category => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </select>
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

        {/* Stock Table/List */}
        {!loading && stocks.length > 0 && (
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
                  const displayStatus = stock.calculatedStatus || getCalculatedStatus(stock.productQuantity);
                  const badgeClass = getStockBadgeClass(displayStatus);
                  const totalValue = (parseFloat(stock.productPurchasePrice) || 0) * (parseInt(stock.productQuantity) || 0);
                  const isSelected = selectedStocks.includes(stock._id);

                  return (
                    <div key={stock._id} className={`border-b border-[var(--border-main)] p-3 transition duration-150 ${isSelected ? 'bg-accent text-black' : ''}`}>
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <input type="checkbox" checked={isSelected} onChange={() => toggleStockSelection(stock._id)}
                            className="h-3.5 w-3.5 rounded shrink-0 cursor-pointer" />
                          <div className="shrink-0 h-7 w-7 rounded-xl bg-primary text-white flex items-center justify-center">
                            <span className="font-bold text-xs">{stock.productName?.charAt(0)?.toUpperCase() || '?'}</span>
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold truncate">{stock.productName}</div>
                            <div className="text-xs">{stock.productCategory} • {stock.productColor}</div>
                          </div>
                        </div>
                        <button onClick={() => handleDeleteSingle(stock)}
                          className="shrink-0 ml-2 px-2.5 py-1 bg-black text-white border border-accent rounded-xl text-xs font-bold cursor-pointer">
                          🗑️
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-xs ml-9">
                        <div>
                          <span className="font-semibold">Price:</span>
                          <span className="font-bold ml-1">Rs. {formatCurrency(stock.productPurchasePrice)}</span>
                        </div>
                        <div>
                          <span className="font-semibold">Qty:</span>
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold ml-1 ${getQtyBadge(stock.productQuantity)}`}>
                            {stock.productQuantity}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="font-semibold">Value:</span>
                          <span className="font-black ml-1">Rs. {formatCurrency(totalValue)}</span>
                        </div>
                      </div>
                      <div className="mt-1.5 ml-9">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold ${badgeClass}`}>
                          {displayStatus}
                        </span>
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
                    <th className="px-2.5 py-2.5 text-center w-10 text-white">
                      <input type="checkbox" checked={selectAll} onChange={handleSelectAll}
                        className="h-3.5 w-3.5 rounded cursor-pointer" />
                    </th>
                    <th className="px-3 py-2.5 text-left text-xs font-black uppercase text-white">Product</th>
                    <th className="px-3 py-2.5 text-left text-xs font-black uppercase hidden md:table-cell text-white">Category</th>
                    <th className="px-3 py-2.5 text-left text-xs font-black uppercase hidden lg:table-cell text-white">Color</th>
                    <th className="px-3 py-2.5 text-right text-xs font-black uppercase text-white">Price</th>
                    <th className="px-3 py-2.5 text-center text-xs font-black uppercase text-white">Qty</th>
                    <th className="px-3 py-2.5 text-center text-xs font-black uppercase text-white">Status</th>
                    <th className="px-3 py-2.5 text-right text-xs font-black uppercase hidden lg:table-cell text-white">Value</th>
                    <th className="px-3 py-2.5 text-center text-xs font-black uppercase w-20 text-white">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStocks.map((stock) => {
                    const displayStatus = stock.calculatedStatus || getCalculatedStatus(stock.productQuantity);
                    const badgeClass = getStockBadgeClass(displayStatus);
                    const totalValue = (parseFloat(stock.productPurchasePrice) || 0) * (parseInt(stock.productQuantity) || 0);
                    const isSelected = selectedStocks.includes(stock._id);

                    return (
                      <tr key={stock._id}
                        className={`border-b border-[var(--border-main)] transition duration-150 ${isSelected ? 'bg-accent text-black' : ''}`}>
                        <td className="px-2.5 py-2.5 text-center">
                          <input type="checkbox" checked={isSelected} onChange={() => toggleStockSelection(stock._id)}
                            className="h-3.5 w-3.5 rounded cursor-pointer" />
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <div className="flex items-center">
                            <div className="shrink-0 h-7 w-7 rounded-xl bg-primary text-white flex items-center justify-center">
                              <span className="font-bold text-xs">{stock.productName?.charAt(0)?.toUpperCase() || '?'}</span>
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
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold ${getQtyBadge(stock.productQuantity)}`}>
                            {stock.productQuantity}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-center">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold ${badgeClass}`}>
                            {displayStatus}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-right text-xs font-black hidden lg:table-cell">
                          Rs. {formatCurrency(totalValue)}
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-center">
                          <button onClick={() => handleDeleteSingle(stock)}
                            className="inline-flex items-center px-2.5 py-1 bg-black text-white border border-accent rounded-xl text-xs font-bold cursor-pointer">
                            🗑️ Del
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

            {selectedStocks.length > 0 && (
              <div className="bg-accent text-black border-t-2 border-black px-4 py-2.5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                <div className="text-xs font-black">
                  <span>⚠️ {selectedStocks.length} selected</span>
                  <span className="ml-2">
                    (Value: Rs. {formatCurrency(
                      stocks.filter(s => selectedStocks.includes(s._id))
                        .reduce((sum, s) => sum + ((s.productPurchasePrice || 0) * (s.productQuantity || 0)), 0)
                    )})
                  </span>
                </div>
                <div className="flex gap-2 w-full sm:w-auto">
                  <button onClick={() => setSelectedStocks([])}
                    className="flex-1 sm:flex-none px-3 py-1.5 bg-white text-black border border-black rounded-xl text-xs font-bold cursor-pointer">
                    Clear
                  </button>
                  <button onClick={handleDeleteSelected} disabled={deleteLoading}
                    className="flex-1 sm:flex-none px-3 py-1.5 bg-black text-white border border-black rounded-xl text-xs font-black disabled:opacity-50 cursor-pointer">
                    🗑️ Delete ({selectedStocks.length})
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Delete Confirmation Modal */}
        {deleteConfirm && (
          <div className="fixed inset-0 bg-black flex items-center justify-center z-50 p-3">
            <div className="bg-surface rounded-2xl border-2 border-accent max-w-md w-full max-h-[85vh] overflow-y-auto">
              <div className="p-4">
                <div className="flex items-center justify-center w-12 h-12 mx-auto bg-accent text-black border border-black rounded-full">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                </div>

                <h3 className="mt-3 text-base font-black text-center">Confirm Deletion</h3>

                {deleteConfirm.type === 'single' ? (
                  <div className="mt-3">
                    <p className="text-xs text-center">Are you sure you want to delete this item?</p>
                    <div className="mt-3 p-3 bg-surface border border-[var(--border-main)] rounded-xl">
                      <div className="flex items-center gap-2 mb-2">
                        <div className="shrink-0 h-10 w-10 bg-primary text-white rounded-xl flex items-center justify-center">
                          <span className="font-bold text-sm">{deleteConfirm.stock.productName?.charAt(0)?.toUpperCase() || '?'}</span>
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-sm font-black truncate">{deleteConfirm.stock.productName}</h4>
                          <p className="text-xs">{deleteConfirm.stock.productCategory} • {deleteConfirm.stock.productColor}</p>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-center text-xs">
                        <div>
                          <p className="font-semibold">Price</p>
                          <p className="font-black">Rs. {formatCurrency(deleteConfirm.stock.productPurchasePrice)}</p>
                        </div>
                        <div>
                          <p className="font-semibold">Qty</p>
                          <p className="font-black">{deleteConfirm.stock.productQuantity}</p>
                        </div>
                        <div>
                          <p className="font-semibold">Value</p>
                          <p className="font-black">Rs. {formatCurrency((deleteConfirm.stock.productPurchasePrice || 0) * (deleteConfirm.stock.productQuantity || 0))}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3">
                    <p className="text-xs text-center">
                      You are about to delete <span className="font-black">{deleteConfirm.count} item(s)</span>.
                    </p>
                    <div className="mt-3 max-h-36 overflow-y-auto space-y-1.5">
                      {deleteConfirm.stocks.map((stock) => (
                        <div key={stock._id} className="flex flex-col xs:flex-row justify-between xs:items-center gap-1 p-2 bg-surface border border-[var(--border-main)] rounded-xl text-xs">
                          <span className="font-bold truncate">{stock.productName}</span>
                          <span className="shrink-0">{stock.productCategory} • Qty: {stock.productQuantity}</span>
                        </div>
                      ))}
                    </div>
                    <div className="mt-3 p-2.5 bg-accent text-black border border-black rounded-xl text-xs">
                      <div className="flex justify-between">
                        <span className="font-bold">Total Items:</span>
                        <span className="font-black">{deleteConfirm.count}</span>
                      </div>
                      <div className="flex justify-between mt-0.5">
                        <span className="font-bold">Total Value:</span>
                        <span className="font-black">Rs. {formatCurrency(deleteConfirm.stocks.reduce((sum, s) => sum + ((s.productPurchasePrice || 0) * (s.productQuantity || 0)), 0))}</span>
                      </div>
                    </div>
                  </div>
                )}

                <div className="mt-3 p-2.5 bg-accent text-black border border-black rounded-xl">
                  <p className="text-xs font-bold">⚠️ This action cannot be undone.</p>
                </div>
              </div>

              <div className="px-4 py-3 border-t border-[var(--border-main)] flex flex-col xs:flex-row justify-end gap-2">
                <button onClick={() => setDeleteConfirm(null)} disabled={deleteLoading}
                  className="w-full xs:w-auto px-3 py-1.5 bg-surface text-[var(--text-main)] border border-[var(--border-main)] rounded-xl text-xs font-bold disabled:opacity-50 order-2 xs:order-1 cursor-pointer">
                  Cancel
                </button>
                <button onClick={executeDelete} disabled={deleteLoading}
                  className="w-full xs:w-auto px-3 py-1.5 bg-black text-white border border-accent rounded-xl text-xs font-black disabled:opacity-50 order-1 xs:order-2 cursor-pointer">
                  {deleteLoading ? 'Deleting...' : 'Delete Permanently'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <style jsx='true'>{`
        @media (min-width: 480px) {
          .xs\\:flex-row { flex-direction: row; }
          .xs\\:w-auto { width: auto; }
          .xs\\:items-center { align-items: center; }
          .xs\\:order-1 { order: 1; }
          .xs\\:order-2 { order: 2; }
        }
      `}</style>
    </div>
  );
};

export default StockDelete;

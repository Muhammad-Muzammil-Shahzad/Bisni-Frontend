// InvoiceRecoveryDelete.jsx - Invoices Recovery Delete Component
// ✅ Uses localhost / centralized API configuration
// ✅ Automatically restores stock inventory quantities and reverses session sales
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../services/api';
import { formatPKR } from '../utils/formatters';

const recoveryDeleteInvoices = () => {
  const [invoices, setInvoices] = useState([]);
  const [fetchLoading, setFetchLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [selectedInvoices, setSelectedInvoices] = useState([]);
  const [deleteResult, setDeleteResult] = useState(null); // ✅ NEW: Show restoration results
  
  const [filters, setFilters] = useState({
    employeeCategory: '',
    customerName: '',
    customerMobileNumber: '',
    invoiceId: '',
    date: '',
    startDate: '',
    endDate: '',
    employeeName: ''
  });

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters(prev => ({ ...prev, [name]: value }));
  };

  const searchInvoices = async () => {
    const hasFilter = Object.values(filters).some(value => value.trim() !== '');
    if (!hasFilter) {
      setError('Please provide at least one filter criteria');
      return;
    }

    setFetchLoading(true);
    setError(null);
    setSuccess(null);
    setDeleteResult(null);

    try {
      const params = new URLSearchParams();
      Object.keys(filters).forEach(key => {
        if (filters[key]) params.append(key, filters[key]);
      });
      
      const response = await axios.get(`${API_BASE_URL}/invoice?${params.toString()}`);
      const foundInvoices = response.data.data || response.data || [];
      setInvoices(foundInvoices);
      
      if (foundInvoices.length === 0) {
        setError('No invoices found matching your criteria');
      } else {
        setSuccess(`${foundInvoices.length} invoice(s) found`);
      }
      setSelectedInvoices([]);
    } catch (error) {
      setError(error.response?.data?.message || 'Failed to search invoices.');
    } finally {
      setFetchLoading(false);
    }
  };

  const clearFilters = () => {
    setFilters({
      employeeCategory: '', customerName: '', customerMobileNumber: '',
      invoiceId: '', date: '', startDate: '', endDate: '', employeeName: ''
    });
    setInvoices([]);
    setSelectedInvoices([]);
    setError(null);
    setSuccess(null);
    setDeleteResult(null);
  };

  const toggleSelectInvoice = (invoiceId) => {
    setSelectedInvoices(prev => 
      prev.includes(invoiceId) ? prev.filter(id => id !== invoiceId) : [...prev, invoiceId]
    );
  };

  const toggleSelectAll = () => {
    if (selectedInvoices.length === invoices.length) {
      setSelectedInvoices([]);
    } else {
      setSelectedInvoices(invoices.map(inv => inv.invoiceId));
    }
  };

  const handleDeleteSelected = () => {
    if (selectedInvoices.length === 0) {
      setError('Please select at least one invoice to delete');
      return;
    }
    setDeleteConfirm('selected');
  };

  const handleDeleteByFilter = () => {
    const hasFilter = Object.values(filters).some(value => value.trim() !== '');
    if (!hasFilter) {
      setError('Please provide filter criteria to delete invoices');
      return;
    }
    setDeleteConfirm('filter');
  };

  const executeDelete = async (deleteType) => {
    setDeleteLoading(true);
    setError(null);
    setSuccess(null);
    setDeleteResult(null);

    try {
      if (deleteType === 'selected') {
        let deletedCount = 0;
        let totalStockRestored = 0;
        let totalSessionsUpdated = 0;
        
        for (const invoiceId of selectedInvoices) {
          try {
            const response = await axios.delete(`${API_BASE_URL}/invoicerecovery?invoicerecoveryId=${invoicerecoveryId}`);
            deletedCount++;
            totalStockRestored += response.data.stockRestored || 0;
            totalSessionsUpdated += response.data.sessionsUpdated || 0;
          } catch (error) {
            console.error(`Error deleting invoice ${invoicerecoveryId}:`, error);
          }
        }
        
        setDeleteResult({
          deletedCount,
          stockRestored: totalStockRestored,
          sessionsUpdated: totalSessionsUpdated
        });
        setSuccess(`Successfully deleted ${deletedCount} invoice(s). Stock restored: ${totalStockRestored} items. Sessions updated: ${totalSessionsUpdated}`);
        setInvoices(prev => prev.filter(inv => !selectedInvoices.includes(inv.invoiceId)));
        setSelectedInvoices([]);
      } else if (deleteType === 'filter') {
        const params = new URLSearchParams();
        Object.keys(filters).forEach(key => {
          if (filters[key]) params.append(key, filters[key]);
        });
        const response = await axios.delete(`${API_BASE_URL}/invoicerecovery?${params.toString()}`);
        const deletedCount = response.data.deletedCount || 0;
        const stockRestored = response.data.stockRestored || 0;
        const sessionsUpdated = response.data.sessionsUpdated || 0;
        
        setDeleteResult({ deletedCount, stockRestored, sessionsUpdated });
        setSuccess(`Successfully deleted ${deletedCount} invoice(s). Stock restored: ${stockRestored} items. Sessions updated: ${sessionsUpdated}`);
        searchInvoices();
      }
    } catch (error) {
      setError(error.response?.data?.message || 'Failed to delete invoices.');
    } finally {
      setDeleteLoading(false);
      setDeleteConfirm(null);
    }
  };

  const clearMessages = () => { setError(null); setSuccess(null); setDeleteResult(null); };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleString('en-US', {
      year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
    });
  };

  const formatCurrency = (amount) => {
    return formatPKR(amount);
  };

  const calculateTotalItems = (products) => {
    return products.reduce((sum, p) => sum + (p.productQuantity || 0), 0);
  };

  return (
    <div className="min-h-screen py-5 px-3 sm:px-4 lg:px-6 transition-colors">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-5">
          <h1 className="text-xl font-black mb-1">DELETE INVOICES (RECOVERY)</h1>
          <p className="text-xs font-semibold mt-1">⚠️ Deleting invoices will restore stock and undo employee sales records</p>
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

        {/* Restoration results */}
        {deleteResult && (
          <div className="mb-4 bg-primary text-white border-2 border-accent p-3 rounded-2xl text-xs">
            <div className="flex items-start">
              <span className="mr-2">📊</span>
              <div className="flex-1">
                <p className="text-white font-black">Deletion Summary:</p>
                <div className="grid grid-cols-3 gap-2 mt-2">
                  <div className="bg-surface rounded-xl p-2 text-center border border-[var(--border-main)]">
                    <p className="font-black text-sm">{deleteResult.deletedCount}</p>
                    <p className="text-[11px] font-semibold">Invoices Deleted</p>
                  </div>
                  <div className="bg-accent text-black rounded-xl p-2 text-center border border-black">
                    <p className="font-black text-sm text-black">{deleteResult.stockRestored}</p>
                    <p className="text-[11px] font-bold text-black">Stock Restored</p>
                  </div>
                  <div className="bg-surface rounded-xl p-2 text-center border border-[var(--border-main)]">
                    <p className="font-black text-sm">{deleteResult.sessionsUpdated}</p>
                    <p className="text-[11px] font-semibold">Sessions Updated</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Filters Section */}
        <div className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden mb-4">
          <div className="bg-primary px-4 py-2.5 border-b-2 border-accent">
            <h2 className="text-sm font-black text-white flex items-center">
              <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
              </svg>
              Filter Criteria for Deletion
            </h2>
          </div>

          <div className="p-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 mb-3">
              <div>
                <label className="block text-xs font-bold mb-1">Invoice ID</label>
                <input type="text" name="invoiceId" value={filters.invoiceId} onChange={handleFilterChange}
                  placeholder="e.g., INV-20260113-0001"
                  className="w-full px-2.5 py-1.5 rounded-xl text-xs" />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Employee Name</label>
                <input type="text" name="employeeName" value={filters.employeeName} onChange={handleFilterChange}
                  placeholder="Search by employee"
                  className="w-full px-2.5 py-1.5 rounded-xl text-xs" />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Employee Category</label>
                <input type="text" name="employeeCategory" value={filters.employeeCategory} onChange={handleFilterChange}
                  placeholder="e.g., Sales, Manager"
                  className="w-full px-2.5 py-1.5 rounded-xl text-xs" />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Customer Name</label>
                <input type="text" name="customerName" value={filters.customerName} onChange={handleFilterChange}
                  placeholder="Search by customer"
                  className="w-full px-2.5 py-1.5 rounded-xl text-xs" />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Customer Mobile</label>
                <input type="text" name="customerMobileNumber" value={filters.customerMobileNumber} onChange={handleFilterChange}
                  placeholder="Enter mobile number"
                  className="w-full px-2.5 py-1.5 rounded-xl text-xs" />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Specific Date</label>
                <input type="date" name="date" value={filters.date} onChange={handleFilterChange}
                  className="w-full px-2.5 py-1.5 rounded-xl text-xs" />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Start Date</label>
                <input type="date" name="startDate" value={filters.startDate} onChange={handleFilterChange}
                  className="w-full px-2.5 py-1.5 rounded-xl text-xs" />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">End Date</label>
                <input type="date" name="endDate" value={filters.endDate} onChange={handleFilterChange}
                  className="w-full px-2.5 py-1.5 rounded-xl text-xs" />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row justify-end space-y-2 sm:space-y-0 sm:space-x-2">
              <button onClick={clearFilters}
                className="px-3 py-1.5 bg-surface text-[var(--text-main)] border border-[var(--border-main)] rounded-xl text-xs font-bold w-full sm:w-auto cursor-pointer">
                Clear All
              </button>
              <button onClick={searchInvoices} disabled={fetchLoading}
                className="px-4 py-1.5 bg-primary text-white rounded-xl text-xs font-black disabled:opacity-50 w-full sm:w-auto cursor-pointer">
                {fetchLoading ? 'Searching...' : 'Search Invoices'}
              </button>
            </div>
          </div>
        </div>

        {/* Search Results */}
        {invoices.length > 0 && (
          <div className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden mb-4">
            <div className="bg-primary px-4 py-2.5 border-b-2 border-accent flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
              <h2 className="text-sm font-black text-white">Search Results ({invoices.length})</h2>
              <div className="flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-2 w-full sm:w-auto">
                <button onClick={toggleSelectAll}
                  className="px-3 py-1 bg-accent text-black border border-black rounded-xl text-xs font-bold w-full sm:w-auto cursor-pointer">
                  {selectedInvoices.length === invoices.length ? 'Deselect All' : 'Select All'}
                </button>
                <button onClick={handleDeleteSelected} disabled={selectedInvoices.length === 0}
                  className="px-3 py-1 bg-black text-white border border-accent rounded-xl text-xs font-black disabled:opacity-50 disabled:cursor-not-allowed w-full sm:w-auto cursor-pointer">
                  🗑️ Delete ({selectedInvoices.length})
                </button>
              </div>
            </div>

            {/* Desktop Table View */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="min-w-full border-collapse">
                <thead>
                  <tr className="bg-primary text-white">
                    <th className="px-2.5 py-2.5 text-center w-10 text-white">
                      <input type="checkbox"
                        checked={selectedInvoices.length === invoices.length && invoices.length > 0}
                        onChange={toggleSelectAll}
                        className="h-3.5 w-3.5 rounded cursor-pointer" />
                    </th>
                    <th className="px-3 py-2.5 text-left text-xs font-black uppercase text-white">Invoice ID</th>
                    <th className="px-3 py-2.5 text-left text-xs font-black uppercase hidden md:table-cell text-white">Date</th>
                    <th className="px-3 py-2.5 text-left text-xs font-black uppercase hidden lg:table-cell text-white">Customer</th>
                    <th className="px-3 py-2.5 text-left text-xs font-black uppercase hidden lg:table-cell text-white">Employee</th>
                    <th className="px-3 py-2.5 text-center text-xs font-black uppercase hidden xl:table-cell text-white">Items</th>
                    <th className="px-3 py-2.5 text-right text-xs font-black uppercase text-white">Grand Total</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((invoice) => {
                    const isSel = selectedInvoices.includes(invoice.invoiceId);
                    return (
                      <tr key={invoice._id}
                        className={`border-b border-[var(--border-main)] transition duration-150 ${isSel ? 'bg-accent text-black' : ''}`}>
                        <td className="px-2.5 py-2.5 text-center">
                          <input type="checkbox" checked={isSel}
                            onChange={() => toggleSelectInvoice(invoice.invoiceId)}
                            className="h-3.5 w-3.5 rounded cursor-pointer" />
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <div className="flex items-center">
                            <div className="shrink-0 h-7 w-7 bg-primary text-white rounded-xl flex items-center justify-center">
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                              </svg>
                            </div>
                            <span className="ml-2 text-xs font-bold">{invoice.invoiceId}</span>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-xs hidden md:table-cell">{formatDate(invoice.createdAt)}</td>
                        <td className="px-3 py-2.5 whitespace-nowrap hidden lg:table-cell">
                          <div className="text-xs font-bold">{invoice.customerName}</div>
                          <div className="text-xs">{invoice.customerMobileNumber1}</div>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap hidden lg:table-cell">
                          <div className="text-xs font-bold">{invoice.employeeName}</div>
                          <div className="text-xs">{invoice.employeeCategory}</div>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-center hidden xl:table-cell">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-primary text-white">
                            {calculateTotalItems(invoice.products)}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap text-right text-xs font-black">
                          {formatCurrency(invoice.grandTotalAmount)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View */}
            <div className="sm:hidden space-y-2 p-3">
              {invoices.map((invoice) => {
                const isSel = selectedInvoices.includes(invoice.invoiceId);
                return (
                  <div key={invoice._id}
                    className={`rounded-xl border-2 p-3 transition ${
                      isSel ? 'bg-accent text-black border-black' : 'bg-surface border-[var(--border-main)]'
                    }`}>
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <input type="checkbox" checked={isSel}
                          onChange={() => toggleSelectInvoice(invoice.invoiceId)}
                          className="h-3.5 w-3.5 rounded cursor-pointer" />
                        <div className="shrink-0 h-7 w-7 bg-primary text-white rounded-xl flex items-center justify-center">
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                          </svg>
                        </div>
                        <div>
                          <span className="text-xs font-black">{invoice.invoiceId}</span>
                          <p className="text-[10px]">{formatDate(invoice.createdAt)}</p>
                        </div>
                      </div>
                      <span className="text-xs font-black">{formatCurrency(invoice.grandTotalAmount)}</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="font-semibold">Customer:</span>
                        <span className="ml-1 font-bold">{invoice.customerName}</span>
                      </div>
                      <div>
                        <span className="font-semibold">Employee:</span>
                        <span className="ml-1">{invoice.employeeName}</span>
                      </div>
                      <div>
                        <span className="font-semibold">Items:</span>
                        <span className="ml-1 px-2 py-0.5 inline-flex text-xs font-bold rounded-full bg-primary text-white">
                          {calculateTotalItems(invoice.products)}
                        </span>
                      </div>
                      <div>
                        <span className="font-semibold">Category:</span>
                        <span className="ml-1">{invoice.employeeCategory}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="bg-accent text-black border-t-2 border-black px-4 py-2.5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
              <div className="text-xs font-bold">
                {selectedInvoices.length > 0 ? (
                  <span className="font-black">{selectedInvoices.length} selected for deletion</span>
                ) : (
                  <span>Select invoices or use filter-based deletion</span>
                )}
              </div>
              <button onClick={handleDeleteByFilter}
                className="px-3 py-1.5 bg-black text-white border border-black rounded-xl text-xs font-black w-full sm:w-auto cursor-pointer">
                🗑️ Delete All Matching Filters
              </button>
            </div>
          </div>
        )}

        {/* Empty State */}
        {!fetchLoading && invoices.length === 0 && !error && !deleteResult && (
          <div className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden">
            <div className="text-center py-12">
              <svg className="mx-auto h-12 w-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
              <h3 className="mt-3 text-base font-black">No Invoices to Display</h3>
              <p className="mt-1 text-xs">Use the filters above to search for invoices you want to delete.</p>
            </div>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        {deleteConfirm && (
          <div className="fixed inset-0 bg-black flex items-center justify-center z-50 p-3">
            <div className="bg-surface rounded-2xl border-2 border-accent max-w-md w-full max-h-[90vh] overflow-y-auto">
              <div className="p-4">
                <div className="flex items-center justify-center w-12 h-12 mx-auto bg-accent text-black border border-black rounded-full">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                </div>

                <h3 className="mt-3 text-base font-black text-center">Confirm Deletion</h3>

                {deleteConfirm === 'selected' ? (
                  <div className="mt-3">
                    <p className="text-xs text-center">
                      You are about to delete <span className="font-black">{selectedInvoices.length} selected invoice(s)</span>.
                    </p>
                    <div className="mt-3 p-2.5 bg-primary text-white rounded-xl border border-accent">
                      <p className="text-xs font-bold">✅ Stock for all deleted products will be automatically restored to inventory.</p>
                    </div>
                    <div className="mt-2 p-2.5 bg-primary text-white rounded-xl border border-accent">
                      <p className="text-xs font-bold">✅ Employee sales records and session totals will be reversed accordingly.</p>
                    </div>
                    <div className="mt-2 p-2.5 bg-accent text-black border border-black rounded-xl">
                      <p className="text-xs font-bold">⚠️ This action cannot be undone.</p>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3">
                    <p className="text-xs text-center">
                      You are about to delete <span className="font-black">all invoices matching your filter criteria</span>.
                    </p>
                    <div className="mt-3 p-2.5 bg-primary text-white rounded-xl border border-accent">
                      <p className="text-xs font-bold">✅ Stock will be restored for all deleted products.</p>
                    </div>
                    <div className="mt-2 p-2.5 bg-primary text-white rounded-xl border border-accent">
                      <p className="text-xs font-bold">✅ Employee sales records will be reversed.</p>
                    </div>
                    <div className="mt-2 p-2.5 bg-accent text-black border border-black rounded-xl">
                      <p className="text-xs font-bold">⚠️ This will delete ALL matching invoices. This action cannot be undone.</p>
                    </div>
                    <div className="mt-2 p-2.5 bg-surface border border-[var(--border-main)] rounded-xl">
                      <p className="text-xs font-black mb-1">Applied Filters:</p>
                      <div className="space-y-0.5">
                        {Object.entries(filters).map(([key, value]) =>
                          value ? (
                            <div key={key} className="flex justify-between text-xs">
                              <span className="capitalize font-semibold">{key.replace(/([A-Z])/g, ' $1')}:</span>
                              <span className="font-bold">{value}</span>
                            </div>
                          ) : null
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="px-4 py-3 border-t border-[var(--border-main)] flex flex-col sm:flex-row justify-end space-y-2 sm:space-y-0 sm:space-x-2">
                <button onClick={() => setDeleteConfirm(null)} disabled={deleteLoading}
                  className="px-3 py-1.5 bg-surface text-[var(--text-main)] border border-[var(--border-main)] rounded-xl text-xs font-bold disabled:opacity-50 w-full sm:w-auto cursor-pointer">
                  Cancel
                </button>
                <button onClick={() => executeDelete(deleteConfirm)} disabled={deleteLoading}
                  className="px-3 py-1.5 bg-black text-white border border-accent rounded-xl text-xs font-black disabled:opacity-50 w-full sm:w-auto cursor-pointer">
                  {deleteLoading ? 'Deleting & Restoring...' : 'Delete & Restore Stock'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default recoveryDeleteInvoices;
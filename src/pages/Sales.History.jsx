// SalesHistory.jsx - Product Line Sales Audit & Items Sold History
import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../services/api';
import {
  formatPakistanTime,
  getPktDateString,
  convertPktDateToUtc
} from '../utils/dateUtils';
import { exportToCSV } from '../utils/exportUtils';

const PAGE_SIZE = 10;

const EmployeeItemsSold = () => {
  const [itemsData, setItemsData] = useState([]);
  const [allFilteredItems, setAllFilteredItems] = useState([]);
  const [filteredItems, setFilteredItems] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [employeeSummary, setEmployeeSummary] = useState(null);

  const [filters, setFilters] = useState({
    itemName: '',
    category: '',
    color: '',
    date: '',
    startDate: '',
    endDate: '',
    employeeName: ''
  });

  const sentinelRef = useRef(null);
  const pageRef = useRef(0);

  useEffect(() => {
    fetchAllData();
  }, []);

  const fetchAllData = async () => {
    try {
      setLoading(true);
      setError(null);
      pageRef.current = 0;

      const invoicesResponse = await axios.get(`${API_BASE_URL}/invoice`);
      const invoices = invoicesResponse.data.data || invoicesResponse.data || [];

      const employeesResponse = await axios.get(`${API_BASE_URL}/employee`);
      const employees = employeesResponse.data.data || employeesResponse.data || [];

      setEmployees(employees);

      const processedItems = [];
      const employeeMap = {};

      invoices.forEach(invoice => {
        if (!employeeMap[invoice.employeeName]) {
          employeeMap[invoice.employeeName] = {
            employeeName: invoice.employeeName,
            employeeCategory: invoice.employeeCategory,
            totalItems: 0,
            totalRevenue: 0,
            totalOrders: 0,
            items: []
          };
        }

        employeeMap[invoice.employeeName].totalOrders += 1;
        employeeMap[invoice.employeeName].totalRevenue += invoice.grandTotalAmount || 0;

        (invoice.products || []).forEach(product => {
          const item = {
            itemName: product.productName,
            category: product.productCategory,
            color: product.productColor,
            quantity: product.productQuantity || 0,
            salePrice: product.productSalePrice,
            totalAmount: product.productTotalAmount,
            invoiceId: invoice.invoiceId,
            employeeName: invoice.employeeName,
            employeeCategory: invoice.employeeCategory,
            customerName: invoice.customerName,
            saleDate: invoice.createdAt || invoice.timestamps?.createdAt
          };

          processedItems.push(item);
          employeeMap[invoice.employeeName].items.push(item);
          employeeMap[invoice.employeeName].totalItems += (product.productQuantity || 0);
        });
      });

      setItemsData(processedItems);
      setAllFilteredItems(processedItems);

      const firstBatch = processedItems.slice(0, PAGE_SIZE);
      setFilteredItems(firstBatch);
      setHasMore(processedItems.length > PAGE_SIZE);

      const employeeKeys = Object.keys(employeeMap);
      if (employeeKeys.length > 0) {
        const firstEmployee = employeeMap[employeeKeys[0]];
        setSelectedEmployee(firstEmployee);
        setEmployeeSummary(employeeMap);
      }

      setSuccess('Data loaded successfully');
      setTimeout(() => setSuccess(null), 3000);
    } catch (error) {
      let errorMessage = 'Failed to load items data.';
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

  const loadMore = useCallback(() => {
    if (loadingMore || !hasMore) return;

    setLoadingMore(true);
    const nextPage = pageRef.current + 1;
    const startIdx = nextPage * PAGE_SIZE;
    const endIdx = startIdx + PAGE_SIZE;

    setTimeout(() => {
      const nextBatch = allFilteredItems.slice(startIdx, endIdx);
      setFilteredItems(prev => [...prev, ...nextBatch]);
      pageRef.current = nextPage;
      setHasMore(endIdx < allFilteredItems.length);
      setLoadingMore(false);
    }, 250);
  }, [loadingMore, hasMore, allFilteredItems]);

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

  const applyFilters = () => {
    let filtered = [...itemsData];

    if (filters.itemName) {
      filtered = filtered.filter(item =>
        item.itemName.toLowerCase().includes(filters.itemName.toLowerCase())
      );
    }

    if (filters.category) {
      filtered = filtered.filter(item =>
        item.category.toLowerCase().includes(filters.category.toLowerCase())
      );
    }

    if (filters.color) {
      filtered = filtered.filter(item =>
        item.color.toLowerCase().includes(filters.color.toLowerCase())
      );
    }

    if (filters.employeeName) {
      filtered = filtered.filter(item =>
        item.employeeName.toLowerCase().includes(filters.employeeName.toLowerCase())
      );
    }

    if (filters.date) {
      filtered = filtered.filter(item => {
        if (!item.saleDate) return false;
        return getPktDateString(item.saleDate) === filters.date;
      });
    }

    if (filters.startDate) {
      const startUtc = convertPktDateToUtc(filters.startDate, false);
      const startMs = new Date(startUtc).getTime();
      filtered = filtered.filter(item => {
        if (!item.saleDate) return false;
        return new Date(item.saleDate).getTime() >= startMs;
      });
    }

    if (filters.endDate) {
      const endUtc = convertPktDateToUtc(filters.endDate, true);
      const endMs = new Date(endUtc).getTime();
      filtered = filtered.filter(item => {
        if (!item.saleDate) return false;
        return new Date(item.saleDate).getTime() <= endMs;
      });
    }

    pageRef.current = 0;
    setAllFilteredItems(filtered);
    setFilteredItems(filtered.slice(0, PAGE_SIZE));
    setHasMore(filtered.length > PAGE_SIZE);

    setSuccess('Filters applied successfully');
    setTimeout(() => setSuccess(null), 3000);
  };

  const clearFilters = () => {
    setFilters({
      itemName: '',
      category: '',
      color: '',
      date: '',
      startDate: '',
      endDate: '',
      employeeName: ''
    });

    pageRef.current = 0;
    setAllFilteredItems(itemsData);
    setFilteredItems(itemsData.slice(0, PAGE_SIZE));
    setHasMore(itemsData.length > PAGE_SIZE);

    setSuccess('Filters cleared');
    setTimeout(() => setSuccess(null), 3000);
  };

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters(prev => ({ ...prev, [name]: value }));
  };

  const handleExportCSV = () => {
    if (!allFilteredItems.length) {
      setError('No items sold to export');
      return;
    }
    const columns = [
      { label: 'Invoice ID', key: 'invoiceId' },
      { label: 'Date/Time (PKT)', key: (item) => formatPakistanTime(item.saleDate) },
      { label: 'Employee Name', key: 'employeeName' },
      { label: 'Customer Name', key: 'customerName' },
      { label: 'Product Name', key: 'productName' },
      { label: 'Category', key: 'category' },
      { label: 'Color', key: 'color' },
      { label: 'Quantity', key: 'quantity' },
      { label: 'Unit Price (Rs.)', key: 'salePrice' },
      { label: 'Total Amount (Rs.)', key: 'totalAmount' }
    ];
    exportToCSV('sales_items_history.csv', columns, allFilteredItems);
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-PK', {
      maximumFractionDigits: 0
    }).format(amount || 0);
  };

  const formatNumber = (number) => {
    return new Intl.NumberFormat('en-PK').format(number || 0);
  };

  const formatDate = (dateString) => {
    return formatPakistanTime(dateString);
  };

  const clearMessages = () => {
    setError(null);
    setSuccess(null);
  };

  const totalItemsSold = allFilteredItems.reduce((sum, item) => sum + (item.quantity || 0), 0);
  const totalRevenue = allFilteredItems.reduce((sum, item) => sum + (item.totalAmount || 0), 0);
  const uniqueInvoiceCount = new Set(allFilteredItems.map(item => item.invoiceId)).size;

  const uniqueCategories = [...new Set(itemsData.map(item => item.category))];
  const uniqueColors = [...new Set(itemsData.map(item => item.color))];
  const uniqueEmployeeNames = [...new Set(itemsData.map(item => item.employeeName))];

  return (
    <div className="min-h-screen py-4 px-2 sm:px-4 lg:px-6 transition-colors">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 bg-surface p-4 rounded-2xl border border-[var(--border-main)]">
          <div>
            <h1 className="text-lg sm:text-xl font-black mb-0.5">SALES ITEMS HISTORY</h1>
            <p className="text-xs">Detailed breakdown of items sold by each employee with PKT timestamps</p>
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

        {/* Filters */}
        <div className="mb-4 bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden">
          <div className="bg-primary px-4 py-2.5 border-b-2 border-accent">
            <h2 className="text-xs sm:text-sm font-black text-white">Filters</h2>
          </div>
          <div className="p-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-2.5">
              <div>
                <label className="block text-xs font-bold mb-1">Item Name</label>
                <input type="text" name="itemName" value={filters.itemName} onChange={handleFilterChange}
                  placeholder="Search item..." className="w-full px-2 py-1.5 text-xs rounded-xl" />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Category</label>
                <select name="category" value={filters.category} onChange={handleFilterChange}
                  className="w-full px-2 py-1.5 text-xs rounded-xl">
                  <option value="">All Categories</option>
                  {uniqueCategories.map((cat, idx) => (
                    <option key={idx} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Color</label>
                <select name="color" value={filters.color} onChange={handleFilterChange}
                  className="w-full px-2 py-1.5 text-xs rounded-xl">
                  <option value="">All Colors</option>
                  {uniqueColors.map((color, idx) => (
                    <option key={idx} value={color}>{color}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Employee Name</label>
                <select name="employeeName" value={filters.employeeName} onChange={handleFilterChange}
                  className="w-full px-2 py-1.5 text-xs rounded-xl">
                  <option value="">All Employees</option>
                  {uniqueEmployeeNames.map((name, idx) => (
                    <option key={idx} value={name}>{name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Specific Date</label>
                <input type="date" name="date" value={filters.date} onChange={handleFilterChange}
                  className="w-full px-2 py-1.5 text-xs rounded-xl" />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Start Date</label>
                <input type="date" name="startDate" value={filters.startDate} onChange={handleFilterChange}
                  className="w-full px-2 py-1.5 text-xs rounded-xl" />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">End Date</label>
                <input type="date" name="endDate" value={filters.endDate} onChange={handleFilterChange}
                  className="w-full px-2 py-1.5 text-xs rounded-xl" />
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button onClick={applyFilters}
                className="px-4 py-1.5 bg-primary text-white rounded-xl text-xs font-black cursor-pointer">
                Apply Filters
              </button>
              <button onClick={clearFilters}
                className="px-4 py-1.5 bg-surface text-[var(--text-main)] border border-[var(--border-main)] rounded-xl text-xs font-bold cursor-pointer">
                Clear Filters
              </button>
            </div>
          </div>
        </div>

        {/* Total Items Sold Display (Primary component -> White text) */}
        <div className="mb-4 bg-primary text-white rounded-2xl border-2 border-accent p-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="text-center sm:text-left">
              <h3 className="text-white text-sm sm:text-base font-black mb-1">Total Items Sold</h3>
              <div className="mt-1">
                <span className="text-3xl sm:text-4xl font-black text-white">
                  {formatNumber(totalItemsSold)}
                </span>
                <span className="text-white text-sm sm:text-base ml-2 font-bold">units</span>
              </div>
            </div>
            <div className="text-center sm:text-left">
              <h3 className="text-white text-sm sm:text-base font-black mb-1">Total Revenue</h3>
              <div className="mt-1">
                <span className="text-2xl sm:text-3xl font-black text-white">
                  Rs. {formatCurrency(totalRevenue)}
                </span>
              </div>
            </div>
            <div className="text-center sm:text-left">
              <h3 className="text-white text-sm sm:text-base font-black mb-1">Unique Invoices</h3>
              <div className="mt-1">
                <span className="text-2xl sm:text-3xl font-black text-white">
                  {uniqueInvoiceCount}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Items Table */}
        <div className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden">
          <div className="bg-primary px-4 py-2.5 border-b-2 border-accent flex justify-between items-center">
            <h2 className="text-xs sm:text-sm font-black text-white">Items Sold Details</h2>
            <span className="px-2.5 py-0.5 rounded-full bg-accent text-black border border-black text-xs font-black">
              Showing {filteredItems.length} of {allFilteredItems.length}
            </span>
          </div>

          {loading && !itemsData.length ? (
            <div className="flex justify-center items-center py-12 sm:py-16">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary"></div>
            </div>
          ) : allFilteredItems.length === 0 ? (
            <div className="text-center py-10">
              <span className="text-2xl">📦</span>
              <p className="mt-2 text-sm font-bold">No items found matching your filters</p>
            </div>
          ) : (
            <>
              {/* Mobile Card View */}
              <div className="block md:hidden p-3">
                <div className="space-y-3">
                  {filteredItems.map((item, idx) => (
                    <div key={idx} className="border border-[var(--border-main)] rounded-xl p-3 bg-surface">
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <p className="text-sm font-black">{item.itemName}</p>
                          <p className="text-xs">Invoice: {item.invoiceId}</p>
                        </div>
                        <span className="text-xs font-black bg-accent text-black border border-black px-2.5 py-0.5 rounded-full">
                          {item.quantity} units
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1 text-xs">
                        <div><span className="font-semibold">Category:</span> <span>{item.category}</span></div>
                        <div><span className="font-semibold">Color:</span> <span>{item.color}</span></div>
                        <div><span className="font-semibold">Price:</span> <span className="font-bold">Rs. {formatCurrency(item.salePrice)}</span></div>
                        <div><span className="font-semibold">Total:</span> <span className="font-black">Rs. {formatCurrency(item.totalAmount)}</span></div>
                        <div className="col-span-2"><span className="font-semibold">Employee:</span> <span>{item.employeeName}</span></div>
                        <div className="col-span-2"><span className="font-semibold">Customer:</span> <span>{item.customerName}</span></div>
                        <div className="col-span-2"><span className="font-semibold">Date:</span> <span>{formatDate(item.saleDate)}</span></div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Desktop Table View */}
              <div className="overflow-x-auto hidden md:block">
                <table className="min-w-full border-collapse">
                  <thead>
                    <tr className="bg-primary text-white">
                      <th className="px-3 py-2.5 text-left text-xs font-black uppercase tracking-wider text-white">Item Name</th>
                      <th className="px-3 py-2.5 text-left text-xs font-black uppercase tracking-wider text-white">Category</th>
                      <th className="px-3 py-2.5 text-left text-xs font-black uppercase tracking-wider text-white">Color</th>
                      <th className="px-3 py-2.5 text-center text-xs font-black uppercase tracking-wider text-white">Qty</th>
                      <th className="px-3 py-2.5 text-right text-xs font-black uppercase tracking-wider text-white">Price</th>
                      <th className="px-3 py-2.5 text-right text-xs font-black uppercase tracking-wider text-white">Total</th>
                      <th className="px-3 py-2.5 text-left text-xs font-black uppercase tracking-wider text-white">Invoice ID</th>
                      <th className="px-3 py-2.5 text-left text-xs font-black uppercase tracking-wider text-white">Employee</th>
                      <th className="px-3 py-2.5 text-left text-xs font-black uppercase tracking-wider text-white">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredItems.map((item, idx) => (
                      <tr key={idx} className="border-b border-[var(--border-main)]">
                        <td className="px-3 py-2.5 text-xs font-bold">{item.itemName}</td>
                        <td className="px-3 py-2.5 text-xs">{item.category}</td>
                        <td className="px-3 py-2.5 text-xs">{item.color}</td>
                        <td className="px-3 py-2.5 text-xs text-center font-bold">{item.quantity}</td>
                        <td className="px-3 py-2.5 text-xs text-right font-bold">Rs. {formatCurrency(item.salePrice)}</td>
                        <td className="px-3 py-2.5 text-xs text-right font-black">Rs. {formatCurrency(item.totalAmount)}</td>
                        <td className="px-3 py-2.5 text-xs font-mono">{item.invoiceId}</td>
                        <td className="px-3 py-2.5 text-xs font-semibold">{item.employeeName}</td>
                        <td className="px-3 py-2.5 text-xs">{formatDate(item.saleDate)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-accent text-black border-t-2 border-black">
                      <td colSpan="3" className="px-3 py-2.5 text-xs font-black text-right text-black">TOTAL:</td>
                      <td className="px-3 py-2.5 text-xs font-black text-center text-black">{formatNumber(totalItemsSold)}</td>
                      <td className="px-3 py-2.5 text-xs font-black text-right text-black">—</td>
                      <td className="px-3 py-2.5 text-xs font-black text-right text-black">Rs. {formatCurrency(totalRevenue)}</td>
                      <td colSpan="3" className="px-3 py-2.5 text-xs font-bold text-black">
                        {uniqueInvoiceCount} unique invoice(s)
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>

              <div ref={sentinelRef} className="h-2"></div>

              {loadingMore && (
                <div className="flex justify-center items-center py-4 bg-surface border-t border-[var(--border-main)]">
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-primary mr-2"></div>
                  <span className="text-xs font-bold">Loading more...</span>
                </div>
              )}

              {!hasMore && filteredItems.length > 0 && (
                <div className="text-center py-4 bg-surface border-t border-[var(--border-main)]">
                  <span className="text-xs font-bold">✅ All {allFilteredItems.length} items loaded</span>
                </div>
              )}
            </>
          )}
        </div>

        {/* Empty State */}
        {!loading && !itemsData.length && (
          <div className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden mt-4">
            <div className="text-center py-12 sm:py-16">
              <span className="text-3xl">📦</span>
              <h3 className="mt-2 text-sm font-black">No Items Found</h3>
              <p className="mt-1 text-xs">There are no items sold yet.</p>
              <button onClick={fetchAllData}
                className="mt-3 px-4 py-1.5 bg-primary text-white rounded-xl text-xs font-bold cursor-pointer">
                🔄 Refresh
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default EmployeeItemsSold;

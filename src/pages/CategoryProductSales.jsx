/**
 * CategoryProductSales.jsx - Category-Wise Product Sales Summary
 * Uses strictly the 4 centralized theme colors from theme.js.
 */

import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../services/api';
import { formatNumber, formatPKR } from '../utils/formatters';
import { exportToCSV } from '../utils/exportUtils';
import { useToast } from '../context/ToastContext';

const CategoryProductSales = () => {
  const [invoices, setInvoices] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchEmployee, setSearchEmployee] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const { showToast } = useToast();

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);

      const [invoicesRes, employeesRes] = await Promise.all([
        axios.get(`${API_BASE_URL}/invoice`),
        axios.get(`${API_BASE_URL}/employee`)
      ]);

      const invData = invoicesRes.data.data || invoicesRes.data || [];
      const empData = employeesRes.data.data || employeesRes.data || [];

      setInvoices(invData);
      setEmployees(empData);
    } catch (err) {
      const errMsg = err.response?.data?.message || err.message || 'Failed to load sales data';
      setError(errMsg);
      showToast(errMsg, 'error');
    } finally {
      setLoading(false);
    }
  };

  const groupedData = useMemo(() => {
    const grouped = {};

    invoices.forEach(invoice => {
      const category = invoice.employeeCategory || 'Uncategorized';
      const employee = invoice.employeeName || 'Unknown';

      if (!grouped[category]) {
        grouped[category] = {};
      }

      if (!grouped[category][employee]) {
        grouped[category][employee] = {
          products: {},
          totalItems: 0,
          totalRevenue: 0
        };
      }

      (invoice.products || []).forEach(product => {
        const productName = product.productName || 'Unknown';
        const qty = product.productQuantity || 0;
        const totalAmount = product.productTotalAmount || 0;

        if (!grouped[category][employee].products[productName]) {
          grouped[category][employee].products[productName] = 0;
        }

        grouped[category][employee].products[productName] += qty;
        grouped[category][employee].totalItems += qty;
        grouped[category][employee].totalRevenue += totalAmount;
      });
    });

    return grouped;
  }, [invoices]);

  const categoriesList = useMemo(() => {
    return ['all', ...Object.keys(groupedData).sort()];
  }, [groupedData]);

  const handleExportCSV = () => {
    const exportRows = [];

    Object.entries(groupedData).forEach(([category, employeesMap]) => {
      Object.entries(employeesMap).forEach(([employeeName, data]) => {
        Object.entries(data.products).forEach(([productName, quantity]) => {
          exportRows.push({
            category,
            employeeName,
            productName,
            quantity
          });
        });
      });
    });

    const columns = [
      { label: 'Category', key: 'category' },
      { label: 'Employee Name', key: 'employeeName' },
      { label: 'Product Name', key: 'productName' },
      { label: 'Quantity Sold', key: 'quantity' }
    ];

    exportToCSV('category_product_sales_summary.csv', columns, exportRows);
    showToast('Category product sales report exported to CSV', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface p-5 rounded-2xl border border-[var(--border-main)]">
        <div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight">
            Category-Wise Product Sales
          </h1>
          <p className="text-xs sm:text-sm mt-0.5">
            Breakdown of items sold per employee grouped by business category
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchData}
            disabled={loading}
            className="px-3.5 py-2 rounded-xl bg-surface text-[var(--text-main)] border border-[var(--border-main)] hover:bg-accent hover:text-black text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
          >
            <span>↻</span>
            <span>Refresh</span>
          </button>
          <button
            onClick={handleExportCSV}
            disabled={loading || invoices.length === 0}
            className="px-3.5 py-2 rounded-xl bg-primary text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <span>↓</span>
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-surface p-4 rounded-2xl border border-[var(--border-main)] flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0 no-scrollbar">
          {categoriesList.map(cat => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors border cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-primary text-white border-primary'
                  : 'bg-surface text-[var(--text-main)] border-[var(--border-main)] hover:bg-accent hover:text-black'
              }`}
            >
              {cat === 'all' ? 'All Categories' : cat}
            </button>
          ))}
        </div>

        <div className="w-full sm:w-64">
          <input
            type="text"
            placeholder="Search employee..."
            value={searchEmployee}
            onChange={(e) => setSearchEmployee(e.target.value)}
            className="w-full px-3 py-1.5 rounded-xl text-xs"
          />
        </div>
      </div>

      {/* Loading & Error States */}
      {loading ? (
        <div className="flex flex-col items-center justify-center p-12 bg-surface rounded-2xl border border-[var(--border-main)]">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin"></div>
          <p className="mt-3 text-xs font-semibold">Aggregating category product sales...</p>
        </div>
      ) : error ? (
        <div className="p-4 rounded-2xl bg-black text-white border-2 border-accent text-xs font-semibold">
          {error}
        </div>
      ) : Object.keys(groupedData).length === 0 ? (
        <div className="p-12 text-center bg-surface rounded-2xl border border-[var(--border-main)]">
          <p className="text-sm font-semibold">No sales records available yet.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedData)
            .filter(([cat]) => selectedCategory === 'all' || selectedCategory === cat)
            .map(([category, employeesMap]) => {
              const filteredEmployees = Object.entries(employeesMap).filter(([empName]) =>
                empName.toLowerCase().includes(searchEmployee.toLowerCase())
              );

              if (filteredEmployees.length === 0) return null;

              return (
                <div key={category} className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden">
                  {/* Category Header (Primary component -> White text) */}
                  <div className="px-5 py-3.5 bg-primary text-white flex items-center justify-between border-b-2 border-accent">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-accent"></span>
                      <h2 className="text-sm font-black tracking-wide uppercase text-white">{category}</h2>
                    </div>
                    <span className="text-[11px] text-white font-semibold">
                      {filteredEmployees.length} Employee(s) Active
                    </span>
                  </div>

                  {/* Employees Grid */}
                  <div className="p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredEmployees.map(([employeeName, data]) => (
                      <div
                        key={employeeName}
                        className="p-4 rounded-xl border border-[var(--border-main)] bg-surface transition-all flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between pb-2 border-b border-[var(--border-main)] mb-3">
                            <h3 className="text-sm font-black truncate">
                              {employeeName}
                            </h3>
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-accent text-black border border-black">
                              {data.totalItems} items
                            </span>
                          </div>

                          <div className="space-y-1.5 text-xs">
                            {Object.entries(data.products).map(([prodName, qty]) => (
                              <div
                                key={prodName}
                                className="flex items-center justify-between py-1.5 px-2.5 rounded-xl bg-surface border border-[var(--border-main)]"
                              >
                                <span className="font-semibold truncate mr-2">{prodName}</span>
                                <span className="font-black">{formatNumber(qty)}</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="mt-4 pt-2.5 border-t border-[var(--border-main)] flex items-center justify-between text-xs">
                          <span className="font-semibold">Sales Volume:</span>
                          <span className="px-2 py-0.5 rounded-xl bg-primary text-white font-black">{formatPKR(data.totalRevenue)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
        </div>
      )}
    </div>
  );
};

export default CategoryProductSales;

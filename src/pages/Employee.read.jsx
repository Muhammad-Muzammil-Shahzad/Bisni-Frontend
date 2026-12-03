// EmployeeRead.jsx - Employee Roster & Active Session Sales Analysis
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../services/api';
import { exportToCSV } from '../utils/exportUtils';
import { THEME_COLORS } from '../theme';

const EmployeeRead = () => {
  const [employees, setEmployees] = useState([]);
  const [activeSession, setActiveSession] = useState(null);
  const [sessionInvoices, setSessionInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [filterType, setFilterType] = useState('all');
  const [filterDate, setFilterDate] = useState('');
  const [filterMonth, setFilterMonth] = useState('');
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');
  const [filterSessionId, setFilterSessionId] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [viewMode, setViewMode] = useState('cards');

  useEffect(() => {
    fetchEmployees();
    fetchActiveSession();
  }, []);

  useEffect(() => {
    if (activeSession) {
      fetchSessionInvoices(activeSession._id);
    }
  }, [activeSession]);

  const fetchActiveSession = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/session`);
      setActiveSession(response.data.data || null);
    } catch (error) {
      console.error('Error fetching active session:', error);
    }
  };

  const fetchSessionInvoices = async (sessionId) => {
    try {
      const response = await axios.get(`${API_BASE_URL}/invoice`, {
        params: { sessionId: sessionId }
      });
      const invoices = response.data.data || response.data || [];
      setSessionInvoices(invoices);
    } catch (error) {
      console.error('Error fetching invoices:', error);
      try {
        const response = await axios.get(`${API_BASE_URL}/invoice`);
        const allInvoices = response.data.data || response.data || [];
        const filteredInvoices = allInvoices.filter(inv => inv.sessionId === sessionId);
        setSessionInvoices(filteredInvoices);
      } catch (fallbackError) {
        console.error('Error in fallback invoice fetch:', fallbackError);
        setSessionInvoices([]);
      }
    }
  };

  const fetchEmployees = async (filters = {}) => {
    try {
      setLoading(true);
      setError(null);

      let url = `${API_BASE_URL}/employee`;
      const params = new URLSearchParams();

      if (filters.date) params.append('date', filters.date);
      if (filters.month) params.append('month', filters.month);
      if (filters.startDate) params.append('startDate', filters.startDate);
      if (filters.endDate) params.append('endDate', filters.endDate);
      if (filters.sessionId) params.append('sessionId', filters.sessionId);

      const queryString = params.toString();
      if (queryString) url += `?${queryString}`;

      const response = await axios.get(url);
      setEmployees(response.data.data || response.data || []);
      setSuccess(response.data.message || 'Employees loaded');
    } catch (error) {
      console.error('Error fetching employees:', error);
      setError('Failed to load employees.');
    } finally {
      setLoading(false);
    }
  };

  const getUniqueCategories = () => {
    const categories = employees.map(emp => emp.employeeCategory);
    return ['all', ...new Set(categories)].filter(Boolean);
  };

  const getEmployeeActiveSessionInvoices = (employeeName) => {
    return sessionInvoices.filter(inv =>
      inv.employeeName === employeeName &&
      inv.sessionId === activeSession?._id
    );
  };

  const calculateInvoiceCommission = (invoice, employeeCommission) => {
    if (!employeeCommission || employeeCommission.length === 0) return 0;
    let totalCommission = 0;
    invoice.products?.forEach(product => {
      const commission = employeeCommission.find(c => c.productName === product.productName);
      if (commission) {
        totalCommission += commission.commissionAmount * product.productQuantity;
      }
    });
    return totalCommission;
  };

  const getFilteredEmployees = () => {
    let filtered = [...employees];
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(emp =>
        emp.employeeName?.toLowerCase().includes(term) ||
        emp.employeeCategory?.toLowerCase().includes(term)
      );
    }
    if (categoryFilter !== 'all') {
      filtered = filtered.filter(emp => emp.employeeCategory === categoryFilter);
    }
    return filtered;
  };

  const filteredEmployees = getFilteredEmployees();

  const handlePrintEmployeeInvoices = (employee) => {
    const employeeInvoices = getEmployeeActiveSessionInvoices(employee.employeeName);
    const totalRevenue = employeeInvoices.reduce((sum, inv) => sum + (inv.grandTotalAmount || 0), 0);
    const totalCommission = employeeInvoices.reduce((sum, inv) =>
      sum + calculateInvoiceCommission(inv, employee.employeeCommission), 0
    );

    const formatCur = (amount) => (amount || 0).toFixed(2);
    const formatDt = (dateString) => {
      if (!dateString) return 'N/A';
      return new Date(dateString).toLocaleString('en-US', {
        year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
      });
    };

    const invoiceRows = employeeInvoices.map((inv, i) => {
      const invCommission = calculateInvoiceCommission(inv, employee.employeeCommission);
      return `
        <tr>
          <td style="text-align:center;">${i + 1}</td>
          <td>${inv.invoiceId}</td>
          <td>${inv.customerName}</td>
          <td style="text-align:right;">Rs. ${formatCur(invCommission)}</td>
          <td style="text-align:right;">Rs. ${formatCur(inv.grandTotalAmount)}</td>
        </tr>
      `;
    }).join('');

    const { primary, accent, white, black } = THEME_COLORS;

    const printContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Employee Report - ${employee.employeeName}</title>
        <style>
          * { margin: 0; padding: 0; box-sizing: border-box; }
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 25px; background: ${white}; color: ${black}; max-width: 800px; margin: 0 auto; }
          .header { text-align: center; background: ${primary}; color: ${white}; border-bottom: 4px solid ${accent}; padding: 16px; margin-bottom: 20px; border-radius: 12px; }
          .header h1 { color: ${white}; margin: 0; font-size: 22px; letter-spacing: 1px; }
          .header p { margin: 5px 0; color: ${white}; font-size: 13px; }
          .header .dates { display: flex; justify-content: space-between; font-size: 11px; color: ${white}; margin-top: 8px; }
          .section { margin-bottom: 18px; }
          .section h3 { color: ${black}; border-bottom: 2px solid ${primary}; padding-bottom: 5px; font-size: 14px; margin-bottom: 8px; text-transform: uppercase; letter-spacing: 0.5px; }
          table { width: 100%; border-collapse: collapse; margin-top: 8px; }
          th { background: ${primary}; padding: 9px 10px; text-align: left; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 2px solid ${accent}; color: ${white}; }
          td { padding: 8px 10px; border-bottom: 1px solid ${primary}; font-size: 13px; color: ${black}; }
          .totals { width: 380px; margin-left: auto; margin-top: 8px; }
          .totals td { border: none; padding: 5px 8px; font-size: 13px; }
          .totals .grand-total { font-weight: 700; font-size: 15px; border-top: 2px solid ${primary}; color: ${black}; }
          .totals .grand-total td { padding-top: 8px; }
          .footer { text-align: center; margin-top: 25px; font-size: 11px; color: ${black}; border-top: 1px solid ${primary}; padding-top: 12px; }
          @media print { body { padding: 10px; max-width: 100%; } }
          @page { size: A4; margin: 8mm; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>📋 EMPLOYEE SALES REPORT</h1>
          <p>Employee: ${employee.employeeName} | Category: ${employee.employeeCategory}</p>
          <div class="dates">
            <span>Generated: ${formatDt(new Date().toISOString())}</span>
            <span>Active Session Invoices: ${employeeInvoices.length}</span>
          </div>
        </div>

        <div class="section">
          <h3>Active Session Invoices</h3>
          <table>
            <thead>
              <tr>
                <th style="text-align:center;width:30px;">#</th>
                <th>Invoice ID</th>
                <th>Customer</th>
                <th style="text-align:right;">Commission</th>
                <th style="text-align:right;">Total Amount</th>
              </tr>
            </thead>
            <tbody>
              ${invoiceRows}
            </tbody>
          </table>
        </div>

        <div class="section">
          <table class="totals">
            <tr>
              <td>Total Commission:</td>
              <td style="text-align:right;font-weight:700;">Rs. ${formatCur(totalCommission)}</td>
            </tr>
            <tr class="grand-total">
              <td>Grand Total Revenue:</td>
              <td style="text-align:right;">Rs. ${formatCur(totalRevenue)}</td>
            </tr>
          </table>
        </div>

        <div class="footer">
          <p>Generated by Sales Management System | Active Session Only</p>
        </div>
        <script>window.onload=function(){window.print();}<\/script>
      </body>
      </html>
    `;

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      setError('Please allow popups to print the report');
      return;
    }
    printWindow.document.write(printContent);
    printWindow.document.close();
  };

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 2, maximumFractionDigits: 2
    }).format(amount || 0);
  };

  const clearMessages = () => { setError(null); setSuccess(null); };

  const handleExportCSV = () => {
    if (!filteredEmployees.length) {
      setError('No employee records available to export');
      return;
    }
    const columns = [
      { label: 'Name', key: 'employeeName' },
      { label: 'Category', key: 'employeeCategory' },
      { label: 'Mobile Number', key: 'employeeMobileNumber' },
      { label: 'Address', key: 'employeeAddress' },
      { label: 'Total Invoices', key: (emp) => emp.salesData?.totalSales || 0 },
      { label: 'Total Revenue (Rs.)', key: (emp) => emp.salesData?.totalRevenue || 0 },
      { label: 'Total Items Sold', key: (emp) => emp.salesData?.totalItemsSold || 0 }
    ];
    exportToCSV('employees_sales_summary.csv', columns, filteredEmployees);
  };

  return (
    <div className="min-h-screen py-5 px-3 sm:px-4 lg:px-6 transition-colors">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-5">
          <h1 className="text-xl font-black mb-1">EMPLOYEE REPORTS</h1>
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

        {/* Filters Section */}
        <div className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden mb-4">
          <div className="bg-primary px-4 py-2.5 border-b-2 border-accent">
            <h2 className="text-sm font-black text-white flex items-center">
              <svg className="w-4 h-4 mr-1.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
              </svg>
              Filters & Search
            </h2>
          </div>
          <div className="p-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              <div className="relative">
                <input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search by name, category..."
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-xl text-xs" />
                <svg className="absolute left-2.5 top-2 h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-2 py-1.5 rounded-xl text-xs">
                <option value="all">All Categories</option>
                {getUniqueCategories().filter(c => c !== 'all').map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
              <div className="flex space-x-1.5 sm:col-span-2 lg:col-span-1">
                <button onClick={() => setViewMode('cards')}
                  className={`flex-1 py-1.5 px-2 rounded-xl text-xs font-bold border cursor-pointer ${viewMode === 'cards' ? 'bg-primary text-white border-primary' : 'bg-surface text-[var(--text-main)] border-[var(--border-main)] hover:bg-accent hover:text-black'}`}>📋 Cards</button>
                <button onClick={() => setViewMode('table')}
                  className={`flex-1 py-1.5 px-2 rounded-xl text-xs font-bold border cursor-pointer ${viewMode === 'table' ? 'bg-primary text-white border-primary' : 'bg-surface text-[var(--text-main)] border-[var(--border-main)] hover:bg-accent hover:text-black'}`}>📊 Table</button>
                <button onClick={handleExportCSV}
                  className="px-3 py-1.5 bg-accent text-black border border-black rounded-xl text-xs font-black flex items-center justify-center gap-1 cursor-pointer">
                  <span>↓</span><span>Export CSV</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="flex justify-center items-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        )}

        {/* Empty State */}
        {!loading && employees.length === 0 && (
          <div className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden">
            <div className="text-center py-12">
              <span className="text-3xl">👥</span>
              <h3 className="mt-2 text-base font-black">No employees found</h3>
              <p className="mt-1 text-xs">There are no employees to display.</p>
            </div>
          </div>
        )}

        {/* Cards View */}
        {!loading && filteredEmployees.length > 0 && viewMode === 'cards' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredEmployees.map((employee) => {
              const employeeInvoices = getEmployeeActiveSessionInvoices(employee.employeeName);
              const totalEmployeeRevenue = employeeInvoices.reduce((sum, inv) => sum + (inv.grandTotalAmount || 0), 0);
              const totalEmployeeCommission = employeeInvoices.reduce((sum, inv) =>
                sum + calculateInvoiceCommission(inv, employee.employeeCommission), 0
              );

              return (
                <div key={employee._id} className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden transition duration-200">
                  <div className="bg-primary px-4 py-3 border-b-2 border-accent">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2.5">
                        <div className="flex-shrink-0 h-9 w-9 bg-accent text-black rounded-full flex items-center justify-center border border-black">
                          <span className="font-black text-sm">{employee.employeeName.charAt(0).toUpperCase()}</span>
                        </div>
                        <div>
                          <h3 className="text-sm font-black text-white">{employee.employeeName}</h3>
                          <span className="inline-block mt-0.5 px-2 py-0.5 bg-accent text-black text-[11px] font-bold rounded-full border border-black">{employee.employeeCategory}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button onClick={() => handlePrintEmployeeInvoices(employee)}
                          className="p-1.5 rounded-xl bg-accent text-black border border-black cursor-pointer" title="Print Report">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                          </svg>
                        </button>
                        <button onClick={() => setSelectedEmployee(selectedEmployee?._id === employee._id ? null : employee)}
                          className="p-1.5 rounded-xl bg-black text-white border border-white cursor-pointer">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={selectedEmployee?._id === employee._id ? "M5 15l7-7 7 7" : "M19 9l-7 7-7-7"} />
                          </svg>
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="p-3">
                    <div className="bg-surface border border-[var(--border-main)] rounded-xl p-2.5 mb-3">
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div>
                          <p className="text-base font-black">{employeeInvoices.length}</p>
                          <p className="text-[10px] sm:text-xs font-semibold">Active Invoices</p>
                        </div>
                        <div>
                          <p className="text-base font-black">Rs. {formatCurrency(totalEmployeeRevenue)}</p>
                          <p className="text-[10px] sm:text-xs font-semibold">Session Revenue</p>
                        </div>
                        <div>
                          <p className="text-base font-black">Rs. {formatCurrency(totalEmployeeCommission)}</p>
                          <p className="text-[10px] sm:text-xs font-semibold">Session Commission</p>
                        </div>
                      </div>
                    </div>

                    {selectedEmployee?._id === employee._id && (
                      <div className="border-t border-[var(--border-main)] pt-3 space-y-3">
                        <div>
                          <h4 className="text-xs font-black mb-2">
                            Current Session Invoices ({employeeInvoices.length})
                          </h4>
                          {employeeInvoices.length > 0 ? (
                            <div className="overflow-x-auto">
                              <table className="min-w-full border border-[var(--border-main)] rounded-xl">
                                <thead>
                                  <tr className="bg-primary text-white">
                                    <th className="px-2 py-1.5 text-left text-xs font-bold text-white">Invoice ID</th>
                                    <th className="px-2 py-1.5 text-left text-xs font-bold text-white">Customer</th>
                                    <th className="px-2 py-1.5 text-right text-xs font-bold text-white">Commission</th>
                                    <th className="px-2 py-1.5 text-right text-xs font-bold text-white">Grand Total</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {employeeInvoices.map((invoice, idx) => {
                                    const invCommission = calculateInvoiceCommission(invoice, employee.employeeCommission);
                                    return (
                                      <tr key={idx} className="border-b border-[var(--border-main)]">
                                        <td className="px-2 py-1.5 text-xs font-bold">{invoice.invoiceId}</td>
                                        <td className="px-2 py-1.5 text-xs">{invoice.customerName}</td>
                                        <td className="px-2 py-1.5 text-xs text-right font-bold">Rs. {formatCurrency(invCommission)}</td>
                                        <td className="px-2 py-1.5 text-xs text-right font-black">Rs. {formatCurrency(invoice.grandTotalAmount)}</td>
                                      </tr>
                                    );
                                  })}
                                </tbody>
                              </table>
                            </div>
                          ) : (
                            <p className="text-xs">No invoices found for this employee in active session</p>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Table View */}
        {!loading && filteredEmployees.length > 0 && viewMode === 'table' && (
          <div className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full border-collapse">
                <thead>
                  <tr className="bg-primary text-white">
                    <th className="px-3 py-2.5 text-left text-xs font-black uppercase text-white">Employee</th>
                    <th className="px-3 py-2.5 text-left text-xs font-black uppercase hidden sm:table-cell text-white">Category</th>
                    <th className="px-3 py-2.5 text-center text-xs font-black uppercase text-white">Active Invoices</th>
                    <th className="px-3 py-2.5 text-right text-xs font-black uppercase hidden md:table-cell text-white">Session Revenue</th>
                    <th className="px-3 py-2.5 text-right text-xs font-black uppercase hidden md:table-cell text-white">Session Commission</th>
                    <th className="px-3 py-2.5 text-center text-xs font-black uppercase w-28 text-white">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEmployees.map((employee) => {
                    const employeeInvoices = getEmployeeActiveSessionInvoices(employee.employeeName);
                    const totalRevenue = employeeInvoices.reduce((sum, inv) => sum + (inv.grandTotalAmount || 0), 0);
                    const totalCommission = employeeInvoices.reduce((sum, inv) =>
                      sum + calculateInvoiceCommission(inv, employee.employeeCommission), 0
                    );

                    return (
                      <React.Fragment key={employee._id}>
                        <tr className="border-b border-[var(--border-main)] transition duration-150">
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <div className="flex items-center">
                              <div className="flex-shrink-0 h-7 w-7 bg-primary text-white rounded-full flex items-center justify-center">
                                <span className="font-bold text-xs">{employee.employeeName.charAt(0).toUpperCase()}</span>
                              </div>
                              <div className="ml-2">
                                <span className="text-xs font-bold">{employee.employeeName}</span>
                                <span className="sm:hidden block text-[10px]">{employee.employeeCategory}</span>
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap hidden sm:table-cell">
                            <span className="px-2 py-0.5 inline-flex text-xs font-bold rounded-full bg-accent text-black border border-black">{employee.employeeCategory}</span>
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap text-center text-xs font-bold">{employeeInvoices.length}</td>
                          <td className="px-3 py-2.5 whitespace-nowrap text-right text-xs font-black hidden md:table-cell">Rs. {formatCurrency(totalRevenue)}</td>
                          <td className="px-3 py-2.5 whitespace-nowrap text-right text-xs font-black hidden md:table-cell">Rs. {formatCurrency(totalCommission)}</td>
                          <td className="px-3 py-2.5 whitespace-nowrap text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button onClick={() => handlePrintEmployeeInvoices(employee)}
                                className="p-1.5 rounded-xl bg-accent text-black border border-black cursor-pointer" title="Print Report">
                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                                </svg>
                              </button>
                              <button onClick={() => setSelectedEmployee(selectedEmployee?._id === employee._id ? null : employee)}
                                className="px-2 py-1 rounded-xl bg-primary text-white text-xs font-bold cursor-pointer">
                                {selectedEmployee?._id === employee._id ? 'Hide' : 'View'}
                              </button>
                            </div>
                          </td>
                        </tr>
                        {selectedEmployee?._id === employee._id && (
                          <tr>
                            <td colSpan="6" className="px-3 py-3 bg-surface">
                              <div className="grid grid-cols-1 gap-4">
                                <div>
                                  <h4 className="text-xs font-black mb-2">
                                    Current Session Invoices ({employeeInvoices.length})
                                  </h4>
                                  {employeeInvoices.length > 0 ? (
                                    <div className="overflow-x-auto">
                                      <table className="min-w-full border border-[var(--border-main)] rounded-xl">
                                        <thead>
                                          <tr className="bg-primary text-white"><th className="px-2 py-1.5 text-left text-xs font-bold text-white">Invoice ID</th><th className="px-2 py-1.5 text-left text-xs font-bold text-white">Customer</th><th className="px-2 py-1.5 text-right text-xs font-bold text-white">Commission</th><th className="px-2 py-1.5 text-right text-xs font-bold text-white">Total</th></tr>
                                        </thead>
                                        <tbody>
                                          {employeeInvoices.map((invoice, idx) => {
                                            const invCommission = calculateInvoiceCommission(invoice, employee.employeeCommission);
                                            return (
                                              <tr key={idx} className="border-b border-[var(--border-main)]">
                                                <td className="px-2 py-1.5 text-xs font-bold">{invoice.invoiceId}</td>
                                                <td className="px-2 py-1.5 text-xs">{invoice.customerName}</td>
                                                <td className="px-2 py-1.5 text-xs text-right font-bold">Rs. {formatCurrency(invCommission)}</td>
                                                <td className="px-2 py-1.5 text-xs text-right font-black">Rs. {formatCurrency(invoice.grandTotalAmount)}</td>
                                              </tr>
                                            );
                                          })}
                                        </tbody>
                                      </table>
                                    </div>
                                  ) : <p className="text-xs">No invoices found in active session</p>}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default EmployeeRead;

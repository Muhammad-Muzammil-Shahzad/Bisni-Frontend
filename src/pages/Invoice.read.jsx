// InvoiceRead.jsx — Sales Invoice History & Printing Component
// ✅ Uses localhost / centralized API configuration
// ✅ Date range presets, full-day boundary handling, and PKT timezone helpers
// ✅ B&W printable receipt, batch printing, and CSV spreadsheet export
// ✅ Filter by Invoice ID, customer, employee, delivery service, and dates
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../services/api';
import { formatPKR, formatNumber } from '../utils/formatters';
import { exportToCSV } from '../utils/exportUtils';
import { THEME_COLORS } from '../theme';
import {
  formatPakistanTime,
  formatPakistanTimeShort,
  getPktDateString,
  isSamePktDate,
  isWithinPktRange,
  getDateRangePreset
} from '../utils/dateUtils';

const PAGE_SIZE = 10;

const InvoiceRead = () => {
  const [allFilteredInvoices, setAllFilteredInvoices] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [employees, setEmployees] = useState([]);

  const [selectedIds, setSelectedIds] = useState(new Set());
  const [selectAll, setSelectAll] = useState(false);

  const [filters, setFilters] = useState({
    employeeCategory: '', customerName: '', customerMobileNumber: '', invoiceId: '',
    date: '', startDate: '', endDate: '', employeeName: '', deliveredThrough: '',
  });

  const filtersRef = useRef(filters);
  useEffect(() => { filtersRef.current = filters; }, [filters]);

  const sentinelRef = useRef(null);
  const pageRef = useRef(0);
  const didInitRef = useRef(false);

  useEffect(() => {
    if (didInitRef.current) return;
    didInitRef.current = true;
    fetchInvoices();
    fetchEmployees();
  }, []);

  const fetchEmployees = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/employee`);
      setEmployees(res.data.data || res.data || []);
    } catch (e) { console.error('Employee fetch error:', e); }
  };

  const fetchInvoices = useCallback(async (filterParams) => {
    try {
      setLoading(true); setError(null); pageRef.current = 0;
      const active = filterParams !== undefined ? filterParams : filtersRef.current;
      const params = new URLSearchParams();
      Object.keys(active).forEach(k => {
        if (active[k] && k !== 'date' && k !== 'startDate' && k !== 'endDate')
          params.append(k, active[k]);
      });
      const qs = params.toString();
      const url = qs ? `${API_BASE_URL}/invoice?${qs}` : `${API_BASE_URL}/invoice`;
      const res = await axios.get(url);
      let data = res.data.data || res.data || [];
      if (active.date) data = data.filter(i => isSamePktDate(i.createdAt, active.date));
      if (active.startDate || active.endDate)
        data = data.filter(i => isWithinPktRange(i.createdAt, active.startDate, active.endDate));

      setAllFilteredInvoices(data);
      setInvoices(data.slice(0, PAGE_SIZE));
      setHasMore(data.length > PAGE_SIZE);
      setSelectedIds(new Set()); setSelectAll(false);
      setSuccess(`${data.length} invoice(s) loaded`);
      setTimeout(() => setSuccess(null), 3000);
    } catch (e) {
      console.error(e); setError('Failed to load invoices. Please try again later.');
    } finally { setLoading(false); }
  }, []);

  const loadMore = useCallback(() => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    const nextPage = pageRef.current + 1;
    const start = nextPage * PAGE_SIZE, end = start + PAGE_SIZE;
    setTimeout(() => {
      setInvoices(prev => [...prev, ...allFilteredInvoices.slice(start, end)]);
      pageRef.current = nextPage;
      setHasMore(end < allFilteredInvoices.length);
      setLoadingMore(false);
    }, 250);
  }, [loadingMore, hasMore, allFilteredInvoices]);

  useEffect(() => {
    if (!sentinelRef.current) return;
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting && hasMore && !loadingMore && !loading) loadMore(); },
      { rootMargin: '200px' }
    );
    obs.observe(sentinelRef.current);
    return () => obs.disconnect();
  }, [loadMore, hasMore, loadingMore, loading]);

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters(p => ({ ...p, [name]: value }));
  };
  const applyFilters = () => fetchInvoices(filters);
  const clearFilters = () => {
    const empty = {
      employeeCategory: '', customerName: '', customerMobileNumber: '', invoiceId: '',
      date: '', startDate: '', endDate: '', employeeName: '', deliveredThrough: '',
    };
    setFilters(empty); fetchInvoices(empty);
  };

  const toggleSelect = useCallback((id) => {
    setSelectedIds(prev => {
      const s = new Set(prev);
      s.has(id) ? s.delete(id) : s.add(id);
      return s;
    });
  }, []);
  const handleSelectAll = useCallback(() => {
    if (selectAll) { setSelectedIds(new Set()); setSelectAll(false); }
    else { setSelectedIds(new Set(allFilteredInvoices.map(i => i._id))); setSelectAll(true); }
  }, [selectAll, allFilteredInvoices]);
  useEffect(() => {
    if (!allFilteredInvoices.length) { setSelectAll(false); return; }
    setSelectAll(allFilteredInvoices.every(i => selectedIds.has(i._id)));
  }, [selectedIds, allFilteredInvoices]);
  const clearSelection = useCallback(() => { setSelectedIds(new Set()); setSelectAll(false); }, []);
  const selectedInvoices = useMemo(
    () => allFilteredInvoices.filter(i => selectedIds.has(i._id)),
    [allFilteredInvoices, selectedIds]
  );
  const selectByEmployee = useCallback((name) => {
    const ids = allFilteredInvoices.filter(i => i.employeeName === name).map(i => i._id);
    setSelectedIds(prev => { const s = new Set(prev); ids.forEach(x => s.add(x)); return s; });
  }, [allFilteredInvoices]);
  const selectByDate = useCallback((d) => {
    const ids = allFilteredInvoices.filter(i => isSamePktDate(i.createdAt, d)).map(i => i._id);
    setSelectedIds(prev => { const s = new Set(prev); ids.forEach(x => s.add(x)); return s; });
  }, [allFilteredInvoices]);

  const findEmployee = (inv) => employees.find(emp =>
    emp.employeeName === inv.employeeName &&
    emp.employeeMobileNumber === inv.employeeMobileNumber
  );

  const handleViewInvoice = (invoice) => {
    const emp = findEmployee(invoice);
    setSelectedInvoice({ ...invoice, employeeCommission: emp?.employeeCommission || [] });
  };

  const calculateEmployeeCommission = (products, employeeCommission) => {
    if (!employeeCommission || !employeeCommission.length) return 0;
    let total = 0;
    products.forEach(p => {
      const c = employeeCommission.find(x => x.productName === p.productName);
      if (c) total += c.commissionAmount * p.productQuantity;
    });
    return total;
  };
  const calculateInvoiceCommission = (inv) =>
    calculateEmployeeCommission(inv.products, findEmployee(inv)?.employeeCommission || []);

  /* ================= B&W PRINT HTML (File 2 style) ================= */
  const buildInvoiceHTML = (inv) => {
    const commission = calculateInvoiceCommission(inv);
    const cur = (a) => (a || 0).toFixed(2);
    const dt = (d) => d ? new Date(d).toLocaleString('en-PK', {
      timeZone: 'Asia/Karachi', year: 'numeric', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: true,
    }) : 'N/A';

    const { black } = THEME_COLORS;
    const subtotal = inv.products.reduce((s, p) => s + (p.productTotalAmount || 0), 0);

    const productRows = inv.products.map((p, i) => `
      <tr>
        <td style="text-align:center;">${i + 1}</td>
        <td>${p.productName} <span style="color:${black};font-size:12px;">(${p.productCategory}, ${p.productColor})</span></td>
        <td style="text-align:center;">${p.productQuantity}</td>
        <td style="text-align:right;">Rs. ${cur(p.productSalePrice)}</td>
        <td style="text-align:right;">Rs. ${cur(p.productTotalAmount)}</td>
      </tr>`).join('');

    const commissionRow = commission > 0 ? `
      <tr>
        <td colspan="2" style="font-weight:600;color:${black};">Employee Commission</td>
        <td colspan="3" style="text-align:right;font-weight:600;color:${black};">Rs. ${cur(commission)}</td>
      </tr>` : '';

    const noteRow = inv.note ? `
      <div class="section">
        <h3 style="color:${black};border-bottom:1px solid ${black};">Note</h3>
        <p style="font-size:12px;color:${black};">${inv.note}</p>
      </div>` : '';

    return `
    <div class="invoice-page">
      <div class="header">
        <h1>INVOICE</h1>
        <p>Invoice ID: ${inv.invoiceId}</p>
        <div class="dates">
          <span>Created: ${dt(inv.createdAt)}</span>
          <span>Printed: ${dt(new Date().toISOString())}</span>
        </div>
      </div>

      <div class="section">
        <h3>Order Details</h3>
        <div class="info-grid">
          <div class="info-box">
            <p><span>Employee:</span> ${inv.employeeName}</p>
            <p><span>Category:</span> ${inv.employeeCategory}</p>
            <p><span>Mobile:</span> ${inv.employeeMobileNumber}</p>
          </div>
          <div class="info-box">
            <p><span>Customer:</span> ${inv.customerName}</p>
            <p><span>Contact:</span> ${inv.customerMobileNumber1}</p>
            <p><span>Address:</span> ${inv.customerAddress || 'N/A'}</p>
          </div>
        </div>
      </div>

      <div class="section">
        <h3>Products</h3>
        <table>
          <thead>
            <tr>
              <th style="text-align:center;width:30px;">#</th>
              <th>Product & Category & Color</th>
              <th style="text-align:center;width:40px;">Qty</th>
              <th style="text-align:right;width:80px;">Price</th>
              <th style="text-align:right;width:80px;">Total</th>
            </tr>
          </thead>
          <tbody>${productRows}</tbody>
        </table>
      </div>

      <div class="section">
        <table class="totals">
          <tr><td>Subtotal:</td><td style="text-align:right;">Rs. ${cur(subtotal)}</td></tr>
          ${inv.deliveryCharges > 0 ? `<tr><td>Delivery Charges:</td><td style="text-align:right;">Rs. ${cur(inv.deliveryCharges)}</td></tr>` : ''}
          <tr class="grand-total"><td>Grand Total:</td><td style="text-align:right;">Rs. ${cur(inv.grandTotalAmount)}</td></tr>
          ${commissionRow}
        </table>
      </div>

      ${noteRow}

      <div style="position:relative;margin-top:10px;">
        <span style="font-size:20px; font-weight:bold; font-family:Arial, sans-serif; white-space:nowrap; color:${black};">
          ${inv.deliveredThrough || 'N/A'}
        </span>
        <table style="width:100%;border-collapse:collapse;font-size:18px;font-family:Arial, sans-serif;margin-top:10px;">
          <tr>
            <td style="border:2px solid ${black}; padding:2px 3px; font-weight:bold; font-size:22px; color:${black};">To</td>
            <td style="border:2px solid ${black}; padding:2px 3px; font-weight:bold; font-size:22px; color:${black};">${inv.customerName || 'N/A'}</td>
          </tr>
          <tr>
            <td style="border:2px solid ${black}; padding:2px 3px; font-weight:bold; font-size:22px; color:${black};">Contact</td>
            <td style="border:2px solid ${black}; padding:2px 3px; font-weight:bold; font-size:22px; color:${black};">${inv.customerMobileNumber1 || 'N/A'} &nbsp;||&nbsp; ${inv.customerMobileNumber2 || 'N/A'}</td>
          </tr>
          <tr>
            <td style="border:2px solid ${black}; padding:2px 3px; font-weight:bold; font-size:22px; color:${black};">Address</td>
            <td style="border:2px solid ${black}; padding:2px 3px; font-weight:bold; font-size:22px; color:${black};">${inv.customerAddress || 'N/A'}</td>
          </tr>
        </table>
      </div>

      <table style="width:100%;border-collapse:collapse;font-size:18px;font-family:Arial, sans-serif;margin-top:10px;">
        <tr>
          <td style="border:2px solid ${black}; padding:2px 3px; font-weight:bold; font-size:22px; color:${black};">From</td>
          <td style="border:2px solid ${black}; padding:2px 3px; font-weight:bold; font-size:22px; color:${black};">${inv.employeeName || 'N/A'}</td>
        </tr>
        <tr>
          <td style="border:2px solid ${black}; padding:2px 3px; font-weight:bold; font-size:22px; color:${black};">Contact</td>
          <td style="border:2px solid ${black}; padding:2px 3px; font-weight:bold; font-size:22px; color:${black};">${inv.employeeMobileNumber || 'N/A'}</td>
        </tr>
        <tr>
          <td style="border:2px solid ${black}; padding:2px 3px; font-weight:bold; font-size:22px; color:${black};">Address</td>
          <td style="border:2px solid ${black}; padding:4px 6px; font-weight:bold; font-size:22px; color:${black};">${inv.employeeAddress || 'N/A'}</td>
        </tr>
      </table>

      <div class="footer">
        <p>Generated by Bisni Sales Management | Thank you for Your Order!</p>
      </div>
    </div>`;
  };

  /* ✅ B&W print CSS — controlled by THEME_COLORS */
  const printCSS = `
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 25px; color: ${THEME_COLORS.black}; background: ${THEME_COLORS.white}; max-width: 800px; margin: 0 auto; }
    .header { text-align: center; border-bottom: 3px solid ${THEME_COLORS.black}; padding-bottom: 15px; margin-bottom: 20px; }
    .header h1 { color: ${THEME_COLORS.black}; margin: 0; font-size: 24px; letter-spacing: 1px; }
    .header p { margin: 5px 0; color: ${THEME_COLORS.black}; font-size: 13px; }
    .header .dates { display: flex; justify-content: space-between; font-size: 11px; color: ${THEME_COLORS.black}; margin-top: 8px; }
    .section { margin-bottom: 18px; }
    .section h3 { color: ${THEME_COLORS.black}; border-bottom: 1px solid ${THEME_COLORS.black}; padding-bottom: 5px; font-size: 14px; margin-bottom: 8px; text-transform: uppercase; letter-spacing: 0.5px; }
    .section p { font-size: 12px; margin-bottom: 3px; color: ${THEME_COLORS.black}; }
    .section span { font-weight: 500; color: ${THEME_COLORS.black}; }
    .info-grid { display: flex; gap: 25px; }
    .info-box { flex: 1; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th { background: ${THEME_COLORS.white}; padding: 9px 10px; text-align: left; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; border-bottom: 2px solid ${THEME_COLORS.black}; color: ${THEME_COLORS.black}; }
    td { padding: 8px 10px; border-bottom: 1px solid ${THEME_COLORS.black}; font-size: 13px; color: ${THEME_COLORS.black}; }
    .totals { width: 380px; margin-left: auto; margin-top: 8px; }
    .totals td { border: none; padding: 5px 8px; font-size: 13px; color: ${THEME_COLORS.black}; }
    .totals .grand-total { font-weight: 700; font-size: 15px; border-top: 2px solid ${THEME_COLORS.black}; color: ${THEME_COLORS.black}; }
    .totals .grand-total td { padding-top: 8px; }
    .footer { text-align: center; margin-top: 25px; font-size: 11px; color: ${THEME_COLORS.black}; border-top: 1px solid ${THEME_COLORS.black}; padding-top: 12px; }
    .invoice-page { page-break-after: always; }
    .invoice-page:last-child { page-break-after: auto; }
    @media print { body { padding: 10px; max-width: 100%; } }
    @page { size: A4; margin: 8mm; }
  `;

  const openPrintWindow = (title, innerHtml) => {
    const html = `<!DOCTYPE html><html><head><title>${title}</title><style>${printCSS}</style></head>
      <body>${innerHtml}<script>window.onload=function(){window.print();}<\/script></body></html>`;
    const w = window.open('', '_blank');
    if (!w) { setError('Please allow popups to print'); return; }
    w.document.write(html); w.document.close();
  };

  /* ✅ No reload bug: fresh lookup from allFilteredInvoices → invoices fallback */
  const handlePrint = (invoiceId) => {
    const inv = allFilteredInvoices.find(i => i._id === invoiceId || i.invoiceId === invoiceId)
             || invoices.find(i => i._id === invoiceId || i.invoiceId === invoiceId);
    if (!inv) { setError('Invoice not found'); return; }
    openPrintWindow(`Invoice ${inv.invoiceId}`, buildInvoiceHTML(inv));
  };

  const handlePrintSelected = () => {
    if (!selectedInvoices.length) { setError('Please select at least one invoice to print'); return; }
    openPrintWindow(`Selected Invoices (${selectedInvoices.length})`,
      selectedInvoices.map(inv => buildInvoiceHTML(inv)).join(''));
  };

  const buildListReport = (list, title, info) => {
    const cur = (a) => (a || 0).toFixed(2);
    const dt = (d) => d ? new Date(d).toLocaleString('en-PK', {
      timeZone: 'Asia/Karachi', year: 'numeric', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: true,
    }) : 'N/A';
    let totComm = 0, totAmt = 0;
    const rows = list.map((inv, i) => {
      const c = calculateInvoiceCommission(inv);
      totComm += c; totAmt += (inv.grandTotalAmount || 0);
      return `<tr>
        <td style="text-align:center;">${i + 1}</td>
        <td>${inv.invoiceId}</td>
        <td>${dt(inv.createdAt)}</td>
        <td>${inv.customerName || 'N/A'}</td>
        <td>${inv.employeeName || 'N/A'}</td>
        <td>${inv.deliveredThrough || 'N/A'}</td>
        <td style="text-align:right;">Rs. ${cur(c)}</td>
        <td style="text-align:right;">Rs. ${cur(inv.grandTotalAmount || 0)}</td>
      </tr>`;
    }).join('');
    openPrintWindow(title, `
      <div class="header">
        <h1>INVOICES REPORT</h1>
        <p>${info} | Total Invoices: ${list.length}</p>
        <div class="dates">
          <span>Generated: ${dt(new Date().toISOString())}</span>
          <span>Total: ${list.length}</span>
        </div>
      </div>
      <div class="section">
        <h3>Invoice List</h3>
        <table>
          <thead><tr>
            <th style="text-align:center;width:30px;">#</th>
            <th>Invoice ID</th><th>Date</th><th>Customer</th>
            <th>Employee</th><th>D/T</th>
            <th style="text-align:right;">Commission</th>
            <th style="text-align:right;">Total Amount</th>
          </tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
      <div class="section">
        <table class="totals">
          <tr><td>Total Commission:</td><td style="text-align:right;font-weight:600;color:${THEME_COLORS.black};">Rs. ${cur(totComm)}</td></tr>
          <tr class="grand-total"><td>Grand Total Revenue:</td><td style="text-align:right;">Rs. ${cur(totAmt)}</td></tr>
        </table>
      </div>
      <div class="footer"><p>Generated by Bisni Sales Management | ${info}</p></div>`);
  };

  const handlePrintSelectedList = () => {
    if (!selectedInvoices.length) { setError('Please select at least one invoice to print'); return; }
    buildListReport(selectedInvoices, 'Selected Invoices Report', 'Selected Invoices');
  };
  const handlePrintFilteredList = () => {
    if (!allFilteredInvoices.length) { setError('No invoices to print'); return; }
    const hasFilters = Object.values(filters).some(v => v);
    buildListReport(allFilteredInvoices, 'Invoices Report',
      hasFilters ? 'Filtered Invoices' : 'All Invoices');
  };

  /**
   * Exports loaded invoices to CSV spreadsheet.
   */
  const handleExportCSV = () => {
    const dataToExport = selectedInvoices.length > 0 ? selectedInvoices : allFilteredInvoices;
    if (!dataToExport.length) {
      setError('No invoices available to export');
      return;
    }

    const columns = [
      { label: 'Invoice ID', key: 'invoiceId' },
      { label: 'Date (PKT)', key: (inv) => formatPakistanTimeShort(inv.createdAt) },
      { label: 'Customer Name', key: 'customerName' },
      { label: 'Customer Mobile', key: 'customerMobileNumber1' },
      { label: 'Customer Address', key: 'customerAddress' },
      { label: 'Employee Name', key: 'employeeName' },
      { label: 'Employee Category', key: 'employeeCategory' },
      { label: 'Delivered Through', key: 'deliveredThrough' },
      { label: 'Total Items', key: (inv) => calculateTotalItems(inv.products || []) },
      { label: 'Delivery Charges (Rs.)', key: (inv) => inv.deliveryCharges || 0 },
      { label: 'Grand Total (Rs.)', key: (inv) => inv.grandTotalAmount || 0 },
      { label: 'Note', key: (inv) => inv.note || '' }
    ];

    exportToCSV('sales_invoices.csv', columns, dataToExport);
  };

  /**
   * Applies date preset shortcuts
   */
  const applyDatePreset = (preset) => {
    const { startDate, endDate } = getDateRangePreset(preset);
    const newFilters = { ...filters, date: '', startDate, endDate };
    setFilters(newFilters);
    fetchInvoices(newFilters);
  };

  const clearMessages = () => { setError(null); setSuccess(null); };
  const formatDate = (d) => formatPakistanTimeShort(d);
  const formatCurrency = (a) => formatPKR(a).replace('Rs. ', '');
  const calculateTotalItems = (p) => p.reduce((s, x) => s + (x.productQuantity || 0), 0);

  const selectedStats = useMemo(() => {
    let totalAmount = 0, totalCommission = 0;
    selectedInvoices.forEach(inv => {
      totalAmount += (inv.grandTotalAmount || 0);
      totalCommission += calculateInvoiceCommission(inv);
    });
    return { totalAmount, totalCommission };
  }, [selectedInvoices, employees]);

  const uniqueEmployeesInList = useMemo(() => {
    const m = {};
    allFilteredInvoices.forEach(i => { if (i.employeeName) m[i.employeeName] = (m[i.employeeName] || 0) + 1; });
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  }, [allFilteredInvoices]);

  const uniqueDatesInList = useMemo(() => {
    const m = {};
    allFilteredInvoices.forEach(i => {
      if (!i.createdAt) return;
      const d = getPktDateString(i.createdAt);
      m[d] = (m[d] || 0) + 1;
    });
    return Object.entries(m).sort((a, b) => b[0].localeCompare(a[0]));
  }, [allFilteredInvoices]);

  /* ================= UI ================= */
  return (
    <div className="min-h-screen py-4 px-2 sm:px-4 lg:px-6 transition-colors">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-5">
          <h1 className="text-lg sm:text-xl font-black mb-1">INVOICES RECORDS</h1>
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

        {/* Filters */}
        <div className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden mb-4">
          <div className="bg-primary px-4 py-2.5 border-b-2 border-accent">
            <h2 className="text-xs sm:text-sm font-black text-white flex items-center">
              <svg className="w-4 h-4 mr-1.5 flex-shrink-0 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
              </svg>
              <span className="whitespace-nowrap">Search & Filter Invoices</span>
            </h2>
          </div>
          <div className="p-3">
            <div className="grid grid-cols-1 xs:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5 mb-3">
              <div><label className="block text-xs font-bold mb-1">Invoice ID</label>
                <input type="text" name="invoiceId" value={filters.invoiceId} onChange={handleFilterChange} placeholder="e.g., INV-20260113-0001"
                  className="w-full px-2.5 py-1.5 rounded-xl text-xs" /></div>
              <div><label className="block text-xs font-bold mb-1">Employee Name</label>
                <input type="text" name="employeeName" value={filters.employeeName} onChange={handleFilterChange} placeholder="Search by employee"
                  className="w-full px-2.5 py-1.5 rounded-xl text-xs" /></div>
              <div><label className="block text-xs font-bold mb-1">Employee Category</label>
                <input type="text" name="employeeCategory" value={filters.employeeCategory} onChange={handleFilterChange} placeholder="e.g., Sales, Manager"
                  className="w-full px-2.5 py-1.5 rounded-xl text-xs" /></div>
              <div><label className="block text-xs font-bold mb-1">Customer Name</label>
                <input type="text" name="customerName" value={filters.customerName} onChange={handleFilterChange} placeholder="Search by customer"
                  className="w-full px-2.5 py-1.5 rounded-xl text-xs" /></div>
              <div><label className="block text-xs font-bold mb-1">Customer Mobile</label>
                <input type="text" name="customerMobileNumber" value={filters.customerMobileNumber} onChange={handleFilterChange} placeholder="Enter mobile number"
                  className="w-full px-2.5 py-1.5 rounded-xl text-xs" /></div>
              <div><label className="block text-xs font-bold mb-1">Delivered Through</label>
                <select name="deliveredThrough" value={filters.deliveredThrough} onChange={handleFilterChange}
                  className="w-full px-2.5 py-1.5 rounded-xl text-xs">
                  <option value="">All</option><option value="By Hand">By Hand</option>
                  <option value="TCS">TCS</option><option value="M&P">M&P</option><option value="P/O">P/O</option>
                </select></div>
              <div><label className="block text-xs font-bold mb-1">Specific Date</label>
                <input type="date" name="date" value={filters.date} onChange={handleFilterChange}
                  className="w-full px-2.5 py-1.5 rounded-xl text-xs" /></div>
              <div><label className="block text-xs font-bold mb-1">Start Date</label>
                <input type="date" name="startDate" value={filters.startDate} onChange={handleFilterChange}
                  className="w-full px-2.5 py-1.5 rounded-xl text-xs" /></div>
              <div><label className="block text-xs font-bold mb-1">End Date</label>
                <input type="date" name="endDate" value={filters.endDate} onChange={handleFilterChange}
                  className="w-full px-2.5 py-1.5 rounded-xl text-xs" /></div>
            </div>
            {/* Quick Date Presets */}
            <div className="flex flex-wrap items-center gap-1.5 mb-3 pt-2 border-t border-[var(--border-main)]">
              <span className="text-[11px] font-bold mr-1">Quick Presets:</span>
              <button type="button" onClick={() => applyDatePreset('today')} className="px-2.5 py-1 rounded-xl bg-accent text-black border border-black text-[11px] font-bold cursor-pointer">Today</button>
              <button type="button" onClick={() => applyDatePreset('yesterday')} className="px-2.5 py-1 rounded-xl bg-accent text-black border border-black text-[11px] font-bold cursor-pointer">Yesterday</button>
              <button type="button" onClick={() => applyDatePreset('this_week')} className="px-2.5 py-1 rounded-xl bg-accent text-black border border-black text-[11px] font-bold cursor-pointer">This Week</button>
              <button type="button" onClick={() => applyDatePreset('this_month')} className="px-2.5 py-1 rounded-xl bg-accent text-black border border-black text-[11px] font-bold cursor-pointer">This Month</button>
            </div>
            <div className="flex flex-col xs:flex-row justify-between items-center gap-2">
              <button
                type="button"
                onClick={handleExportCSV}
                className="w-full xs:w-auto px-3.5 py-1.5 bg-accent text-black border border-black rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>↓</span>
                <span>Export CSV ({allFilteredInvoices.length})</span>
              </button>
              <div className="flex items-center gap-2 w-full xs:w-auto justify-end">
                <button onClick={clearFilters}
                  className="w-full xs:w-auto px-3 py-1.5 bg-surface text-[var(--text-main)] border border-[var(--border-main)] rounded-xl text-xs font-bold cursor-pointer">Clear Filters</button>
                <button onClick={applyFilters}
                  className="w-full xs:w-auto px-4 py-1.5 bg-primary text-white rounded-xl text-xs font-black cursor-pointer">Search Invoices</button>
              </div>
            </div>
          </div>
        </div>

        {/* Bulk Selection Panel */}
        {allFilteredInvoices.length > 0 && (
          <div className="bg-surface rounded-2xl overflow-hidden mb-4 border-2 border-[var(--border-main)]">
            <div className="bg-primary px-4 py-2.5 border-b-2 border-accent flex justify-between items-center">
              <h2 className="text-xs sm:text-sm font-black text-white flex items-center">
                <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                </svg>
                Bulk Selection
              </h2>
              {selectedIds.size > 0 && (
                <span className="text-xs bg-accent text-black border border-black px-2.5 py-0.5 rounded-full font-black">{selectedIds.size} selected</span>
              )}
            </div>
            <div className="p-3 space-y-3">
              <div className="flex flex-wrap gap-2">
                <button onClick={handleSelectAll}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${selectAll
                    ? 'bg-primary text-white border-primary'
                    : 'bg-accent text-black border-black'}`}>
                  {selectAll ? '☑ Deselect All' : `☐ Select All (${allFilteredInvoices.length})`}
                </button>
                <button onClick={clearSelection} disabled={selectedIds.size === 0}
                  className="px-3 py-1.5 bg-surface text-[var(--text-main)] border border-[var(--border-main)] rounded-xl text-xs font-bold disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer">
                  ✕ Clear Selection
                </button>
              </div>
              {uniqueEmployeesInList.length > 1 && (
                <div>
                  <label className="block text-xs font-bold mb-1">Quick Select by Employee:</label>
                  <div className="flex flex-wrap gap-1.5">
                    {uniqueEmployeesInList.slice(0, 8).map(([n, c]) => (
                      <button key={n} onClick={() => selectByEmployee(n)} title={`Select all from ${n}`}
                        className="px-2.5 py-1 bg-surface text-[var(--text-main)] border border-[var(--border-main)] hover:bg-accent hover:text-black rounded-xl text-xs font-semibold cursor-pointer">
                        {n} ({c})
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {uniqueDatesInList.length > 1 && (
                <div>
                  <label className="block text-xs font-bold mb-1">Quick Select by Date:</label>
                  <div className="flex flex-wrap gap-1.5">
                    {uniqueDatesInList.slice(0, 8).map(([d, c]) => (
                      <button key={d} onClick={() => selectByDate(d)} title={`Select all from ${d}`}
                        className="px-2.5 py-1 bg-surface text-[var(--text-main)] border border-[var(--border-main)] hover:bg-accent hover:text-black rounded-xl text-xs font-semibold cursor-pointer">
                        {d} ({c})
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {selectedIds.size > 0 && (
                <div className="bg-accent text-black border-2 border-black rounded-xl p-3 space-y-2">
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                    <div><span>Selected:</span> <span className="font-black">{selectedIds.size}</span></div>
                    <div><span>Total Amount:</span> <span className="font-black">Rs. {formatCurrency(selectedStats.totalAmount)}</span></div>
                    <div className="col-span-2 sm:col-span-1"><span>Total Commission:</span> <span className="font-black">Rs. {formatCurrency(selectedStats.totalCommission)}</span></div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-black">
                    <button onClick={handlePrintSelected}
                      className="flex-1 px-3 py-2 bg-primary text-white rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer">
                      🖨️ Print Selected Full Invoices ({selectedIds.size})
                    </button>
                    <button onClick={handlePrintSelectedList}
                      className="flex-1 px-3 py-2 bg-black text-white border border-black rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer">
                      📋 Print Selected Summary List
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Invoice List */}
        <div className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden">
          <div className="bg-primary px-4 py-2.5 border-b-2 border-accent flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
            <h2 className="text-xs sm:text-sm font-black text-white">
              Invoice List
              <span className="ml-2 text-[10px] bg-black text-white border border-accent px-2 py-0.5 rounded-full font-bold">{invoices.length} of {allFilteredInvoices.length}</span>
              {selectedIds.size > 0 && (
                <span className="ml-2 text-[10px] bg-accent text-black border border-black px-2 py-0.5 rounded-full font-black">{selectedIds.size} selected</span>
              )}
            </h2>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button onClick={handlePrintFilteredList}
                className="px-3 py-1 bg-accent text-black border border-black rounded-xl text-xs font-black w-full sm:w-auto cursor-pointer"
                title="Print all filtered invoices">🖨️ Print List</button>
              <button onClick={() => fetchInvoices(filters)}
                className="px-3 py-1 bg-black text-white border border-white rounded-xl text-xs font-bold w-full sm:w-auto cursor-pointer">🔄 Refresh</button>
            </div>
          </div>

          {loading ? (
            <div className="flex justify-center items-center py-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div></div>
          ) : allFilteredInvoices.length === 0 ? (
            <div className="text-center py-12 px-4">
              <svg className="mx-auto h-12 w-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <h3 className="mt-3 text-sm font-black">No invoices found</h3>
              <p className="mt-1 text-xs">
                {Object.values(filters).some(v => v) ? 'No invoices match your filter criteria.' : 'There are no invoices to display.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              {/* Mobile Cards */}
              <div className="block lg:hidden">
                {invoices.map(invoice => (
                  <div key={invoice._id}
                    className={`border-b border-[var(--border-main)] p-3 transition duration-150 ${selectedIds.has(invoice._id) ? 'bg-accent text-black' : ''}`}>
                    <div className="flex justify-between items-start mb-2 gap-2">
                      <div className="flex items-start gap-2 flex-1 min-w-0">
                        <input type="checkbox" checked={selectedIds.has(invoice._id)} onChange={() => toggleSelect(invoice._id)}
                          className="mt-0.5 h-4 w-4 rounded cursor-pointer flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-black truncate">{invoice.invoiceId}</div>
                          <div className="text-xs">{formatDate(invoice.createdAt)}</div>
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <div className="text-xs font-black">Rs. {formatCurrency(invoice.grandTotalAmount)}</div>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 mb-2 text-xs pl-6">
                      <div><span className="font-semibold">Customer: </span><span className="font-bold">{invoice.customerName}</span></div>
                      <div><span className="font-semibold">Employee: </span><span className="font-bold">{invoice.employeeName}</span></div>
                      {invoice.customerMobileNumber1 && (
                        <div><span className="font-semibold">Mobile: </span><span className="font-bold">{invoice.customerMobileNumber1}</span></div>
                      )}
                      <div><span className="font-semibold">Items: </span><span className="font-bold">{calculateTotalItems(invoice.products)}</span></div>
                      <div><span className="font-semibold">D/T: </span><span className="font-bold">{invoice.deliveredThrough?.substring(0, 3) ?? 'N/A'}</span></div>
                    </div>
                    <div className="flex gap-1.5">
                      <button onClick={() => handleViewInvoice(invoice)}
                        className="flex-1 px-2.5 py-1.5 bg-primary text-white rounded-xl text-xs font-bold text-center cursor-pointer">View Details</button>
                      <button onClick={() => handlePrint(invoice._id)}
                        className="px-3 py-1.5 bg-accent text-black border border-black rounded-xl text-xs font-bold cursor-pointer">🖨️ Print</button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table */}
              <table className="min-w-full border-collapse hidden lg:table">
                <thead>
                  <tr className="bg-primary text-white">
                    <th className="px-3 py-2.5 text-center text-xs font-black uppercase w-10 text-white">
                      <input type="checkbox" checked={selectAll} onChange={handleSelectAll}
                        className="h-4 w-4 rounded cursor-pointer" title="Select / Deselect all" />
                    </th>
                    <th className="px-3 py-2.5 text-left text-xs font-black uppercase text-white">Invoice ID</th>
                    <th className="px-3 py-2.5 text-left text-xs font-black uppercase text-white">Date</th>
                    <th className="px-3 py-2.5 text-left text-xs font-black uppercase hidden md:table-cell text-white">Customer</th>
                    <th className="px-3 py-2.5 text-left text-xs font-black uppercase hidden lg:table-cell text-white">Employee</th>
                    <th className="px-3 py-2.5 text-center text-xs font-black uppercase text-white">D/T</th>
                    <th className="px-3 py-2.5 text-center text-xs font-black uppercase hidden xl:table-cell text-white">Items</th>
                    <th className="px-3 py-2.5 text-right text-xs font-black uppercase text-white">Grand Total</th>
                    <th className="px-3 py-2.5 text-center text-xs font-black uppercase w-28 text-white">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map(invoice => (
                    <tr key={invoice._id}
                      className={`border-b border-[var(--border-main)] transition duration-150 ${selectedIds.has(invoice._id) ? 'bg-accent text-black' : ''}`}>
                      <td className="px-3 py-2.5 whitespace-nowrap text-center">
                        <input type="checkbox" checked={selectedIds.has(invoice._id)} onChange={() => toggleSelect(invoice._id)}
                          className="h-4 w-4 rounded cursor-pointer" />
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <div className="text-xs font-bold">{invoice.invoiceId}</div>
                        <div className="text-xs md:hidden">{formatDate(invoice.createdAt)}</div>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-xs">{formatDate(invoice.createdAt)}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap hidden md:table-cell">
                        <div className="text-xs font-bold">{invoice.customerName}</div>
                        <div className="text-xs">{invoice.customerMobileNumber1}</div>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap hidden lg:table-cell">
                        <div className="text-xs font-bold">{invoice.employeeName}</div>
                        <div className="text-xs">{invoice.employeeCategory}</div>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-center">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-accent text-black border border-black">
                          {invoice.deliveredThrough?.substring(0, 3) ?? 'N/A'}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-center hidden xl:table-cell">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-primary text-white border border-primary">
                          {calculateTotalItems(invoice.products)} items
                        </span>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-right text-xs font-black">Rs. {formatCurrency(invoice.grandTotalAmount)}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button onClick={() => handleViewInvoice(invoice)}
                            className="inline-flex items-center px-2.5 py-1 bg-primary text-white rounded-xl text-xs font-bold cursor-pointer">View</button>
                          <button onClick={() => handlePrint(invoice._id)}
                            className="inline-flex items-center px-2.5 py-1 bg-accent text-black border border-black rounded-xl text-xs font-bold cursor-pointer">🖨️</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div ref={sentinelRef} className="h-2"></div>
              {loadingMore && (
                <div className="flex justify-center items-center py-4 bg-surface border-t border-[var(--border-main)]">
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-primary mr-2"></div>
                  <span className="text-xs font-bold">Loading more...</span>
                </div>
              )}
              {!hasMore && invoices.length > 0 && (
                <div className="text-center py-4 bg-surface border-t border-[var(--border-main)]">
                  <span className="text-xs font-bold">✅ All {allFilteredInvoices.length} invoices loaded</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Details Modal */}
        {selectedInvoice && (
          <div className="fixed inset-0 bg-black flex items-center justify-center z-50 p-3">
            <div className="bg-surface rounded-2xl border-2 border-accent max-w-3xl w-full max-h-[90vh] overflow-y-auto">
              <div className="bg-primary px-4 py-3 border-b-2 border-accent flex justify-between items-center sticky top-0 z-10">
                <h3 className="text-xs sm:text-sm font-black text-white truncate mr-2">Invoice Details</h3>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button onClick={() => handlePrint(selectedInvoice._id)}
                    className="px-3 py-1 bg-accent text-black border border-black rounded-xl text-xs font-black whitespace-nowrap cursor-pointer">🖨️ Print</button>
                  <button onClick={() => setSelectedInvoice(null)} className="px-2 py-0.5 rounded-xl bg-black text-white border border-white text-xs font-bold cursor-pointer">
                    ✕
                  </button>
                </div>
              </div>
              <div className="p-4 space-y-4">
                <div className="border-b border-[var(--border-main)] pb-3">
                  <div className="flex flex-col sm:flex-row justify-between items-start gap-2">
                    <div className="min-w-0">
                      <h4 className="text-sm sm:text-base font-black truncate">{selectedInvoice.invoiceId}</h4>
                      <p className="text-xs">Created: {formatDate(selectedInvoice.createdAt)}</p>
                    </div>
                    <div className="text-left sm:text-right">
                      <p className="text-lg sm:text-xl font-black">Rs. {formatCurrency(selectedInvoice.grandTotalAmount)}</p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="bg-surface border border-[var(--border-main)] rounded-xl p-3">
                    <h5 className="text-xs font-black mb-2">Employee Details</h5>
                    <div className="space-y-1 text-xs">
                      <p><span className="font-semibold">Name:</span> <span className="font-bold break-words">{selectedInvoice.employeeName}</span></p>
                      <p><span className="font-semibold">Category:</span> <span className="font-bold break-words">{selectedInvoice.employeeCategory}</span></p>
                      <p><span className="font-semibold">Mobile:</span> <span className="font-bold break-words">{selectedInvoice.employeeMobileNumber}</span></p>
                    </div>
                  </div>
                  <div className="bg-surface border border-[var(--border-main)] rounded-xl p-3">
                    <h5 className="text-xs font-black mb-2">Customer Details</h5>
                    <div className="space-y-1 text-xs">
                      <p><span className="font-semibold">Name:</span> <span className="font-bold break-words">{selectedInvoice.customerName}</span></p>
                      <p><span className="font-semibold">Mobile:</span> <span className="font-bold break-words">{selectedInvoice.customerMobileNumber1}</span></p>
                      <p><span className="font-semibold">D/T:</span> <span className="font-bold break-words">{selectedInvoice.deliveredThrough || 'N/A'}</span></p>
                    </div>
                  </div>
                </div>

                {selectedInvoice.note && (
                  <div className="bg-accent text-black rounded-xl p-3 border-2 border-black">
                    <h5 className="text-xs font-black mb-1">Note</h5>
                    <p className="text-xs font-semibold">{selectedInvoice.note}</p>
                  </div>
                )}

                <div>
                  <h5 className="text-xs font-black mb-2">Products ({selectedInvoice.products.length})</h5>
                  <div className="overflow-x-auto">
                    <div className="block md:hidden space-y-2">
                      {selectedInvoice.products.map((p, i) => (
                        <div key={i} className="border border-[var(--border-main)] rounded-xl p-2.5 bg-surface">
                          <div className="flex justify-between items-start mb-1">
                            <span className="text-xs font-black">{p.productName}</span>
                            <span className="text-xs font-bold">#{i + 1}</span>
                          </div>
                          <div className="grid grid-cols-2 gap-1 text-xs">
                            <div><span className="font-semibold">Category:</span> {p.productCategory}</div>
                            <div><span className="font-semibold">Color:</span> {p.productColor}</div>
                            <div><span className="font-semibold">Qty:</span> {p.productQuantity}</div>
                            <div><span className="font-semibold">Unit Price:</span> Rs. {formatCurrency(p.productSalePrice)}</div>
                            <div className="font-black">Rs. {formatCurrency(p.productTotalAmount)}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                    <table className="min-w-full border border-[var(--border-main)] rounded-xl hidden md:table">
                      <thead>
                        <tr className="bg-primary text-white">
                          <th className="px-2.5 py-2 text-left text-xs font-bold text-white">#</th>
                          <th className="px-2.5 py-2 text-left text-xs font-bold text-white">Product</th>
                          <th className="px-2.5 py-2 text-left text-xs font-bold hidden md:table-cell text-white">Category</th>
                          <th className="px-2.5 py-2 text-left text-xs font-bold hidden md:table-cell text-white">Color</th>
                          <th className="px-2.5 py-2 text-center text-xs font-bold text-white">Qty</th>
                          <th className="px-2.5 py-2 text-right text-xs font-bold text-white">Unit Price</th>
                          <th className="px-2.5 py-2 text-right text-xs font-bold text-white">Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedInvoice.products.map((p, i) => (
                          <tr key={i} className="border-b border-[var(--border-main)]">
                            <td className="px-2.5 py-1.5 text-xs">{i + 1}</td>
                            <td className="px-2.5 py-1.5 text-xs font-bold">{p.productName}</td>
                            <td className="px-2.5 py-1.5 text-xs hidden md:table-cell">{p.productCategory}</td>
                            <td className="px-2.5 py-1.5 text-xs hidden md:table-cell">{p.productColor}</td>
                            <td className="px-2.5 py-1.5 text-xs text-center font-bold">{p.productQuantity}</td>
                            <td className="px-2.5 py-1.5 text-xs text-right">Rs. {formatCurrency(p.productSalePrice)}</td>
                            <td className="px-2.5 py-1.5 text-xs text-right font-black">Rs. {formatCurrency(p.productTotalAmount)}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr>
                          <td colSpan="6" className="px-2.5 py-1.5 text-xs font-bold text-right">Subtotal:</td>
                          <td className="px-2.5 py-1.5 text-xs font-black text-right">
                            Rs. {formatCurrency(selectedInvoice.products.reduce((s, p) => s + (p.productTotalAmount || 0), 0))}
                          </td>
                        </tr>
                        {selectedInvoice.deliveryCharges > 0 && (
                          <tr>
                            <td colSpan="6" className="px-2.5 py-1.5 text-xs font-bold text-right">Delivery:</td>
                            <td className="px-2.5 py-1.5 text-xs font-bold text-right">Rs. {formatCurrency(selectedInvoice.deliveryCharges)}</td>
                          </tr>
                        )}
                        <tr className="bg-accent text-black border-t-2 border-black">
                          <td colSpan="6" className="px-2.5 py-2 text-xs font-black text-right text-black">Grand Total:</td>
                          <td className="px-2.5 py-2 text-sm font-black text-right text-black">
                            Rs. {formatCurrency(selectedInvoice.grandTotalAmount)}
                          </td>
                        </tr>
                        {selectedInvoice.employeeCommission && selectedInvoice.employeeCommission.length > 0 && (
                          <tr>
                            <td colSpan="6" className="px-2.5 py-1.5 text-xs font-bold text-right">Commission:</td>
                            <td className="px-2.5 py-1.5 text-xs font-black text-right">
                              Rs. {formatCurrency(calculateEmployeeCommission(selectedInvoice.products, selectedInvoice.employeeCommission))}
                            </td>
                          </tr>
                        )}
                      </tfoot>
                    </table>
                    <div className="block md:hidden mt-3 space-y-2 text-xs">
                      <div className="flex justify-between">
                        <span className="font-bold">Subtotal:</span>
                        <span className="font-black">Rs. {formatCurrency(selectedInvoice.products.reduce((s, p) => s + (p.productTotalAmount || 0), 0))}</span>
                      </div>
                      {selectedInvoice.deliveryCharges > 0 && (
                        <div className="flex justify-between">
                          <span className="font-bold">Delivery:</span>
                          <span className="font-bold">Rs. {formatCurrency(selectedInvoice.deliveryCharges)}</span>
                        </div>
                      )}
                      <div className="flex justify-between bg-accent text-black border-2 border-black rounded-xl p-2">
                        <span className="font-black text-black">Grand Total:</span>
                        <span className="font-black text-black">Rs. {formatCurrency(selectedInvoice.grandTotalAmount)}</span>
                      </div>
                      {selectedInvoice.employeeCommission && selectedInvoice.employeeCommission.length > 0 && (
                        <div className="flex justify-between">
                          <span className="font-bold">Commission:</span>
                          <span className="font-black">
                            Rs. {formatCurrency(calculateEmployeeCommission(selectedInvoice.products, selectedInvoice.employeeCommission))}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <style jsx='true'>{`
        @media (min-width: 480px) {
          .xs\\:grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .xs\\:flex-row { flex-direction: row; }
          .xs\\:w-auto { width: auto; }
        }
      `}</style>
    </div>
  );
};

export default InvoiceRead;

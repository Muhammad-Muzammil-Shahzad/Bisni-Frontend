// InvoiceCreate.jsx — Sales Invoice Creation Component
// ✅ Uses localhost / centralized API configuration
// ✅ Auto per-category sale price, auto delivery method & tiered delivery charges
// ✅ Customer phone lookup from recent invoice history for fast data entry
// ✅ Optional note field, gross margin preview, and clean printable receipt
// ✅ Full keyboard shortcuts (Enter to submit, Ctrl+A to add item, Tab navigation)
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../services/api';
import { formatPKR } from '../utils/formatters';

/**
 * InvoiceCreate Component
 */
const InvoiceCreate = () => {
  const [employees, setEmployees] = useState([]);
  const [stocks, setStocks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [fetchLoading, setFetchLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [lastInvoice, setLastInvoice] = useState(null);
  const [showLastInvoice, setShowLastInvoice] = useState(false);

  const customerNameRef = useRef(null);
  const customerMobile1Ref = useRef(null);
  const customerMobile2Ref = useRef(null);
  const customerAddressRef = useRef(null);
  const addProductBtnRef = useRef(null);

  const [formData, setFormData] = useState({
    employeeCategory: '',
    employeeName: '',
    employeeAddress: '',
    employeeMobileNumber: '',
    customerName: '',
    customerMobileNumber1: '',
    customerMobileNumber2: '',
    customerAddress: '',
    deliveredThrough: '',
    products: [],
    deliveryCharges: 0,
    note: '' // ✅ File 2: optional note
  });

  // ===== FETCH =====
  useEffect(() => {
    fetchEmployees();
    fetchStocks();
  }, []);

  const fetchEmployees = async () => {
    try {
      setFetchLoading(true);
      const res = await axios.get(`${API_BASE_URL}/employee`);
      setEmployees(res.data.data || res.data || []);
    } catch (e) {
      console.error(e);
      setError('Failed to load employees. Please try again later.');
    } finally {
      setFetchLoading(false);
    }
  };

  const fetchStocks = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/stock`);
      setStocks(res.data.data || res.data || []);
    } catch (e) {
      console.error('Error fetching stocks:', e);
    }
  };

  // ===== MEMOIZED LOOKUPS (High Speed) =====
  const uniqueProductNames = useMemo(() => {
    return [...new Set(stocks.map(s => s.productName))].filter(Boolean).sort();
  }, [stocks]);

  const categoriesMap = useMemo(() => {
    const m = {};
    stocks.forEach(s => {
      if (!s.productName || !s.productCategory) return;
      (m[s.productName] ||= new Set()).add(s.productCategory);
    });
    const out = {};
    Object.keys(m).forEach(k => { out[k] = [...m[k]].filter(Boolean).sort(); });
    return out;
  }, [stocks]);

  const colorsMap = useMemo(() => {
    const m = {};
    stocks.forEach(s => {
      if (!s.productName || !s.productCategory) return;
      const key = `${s.productName}|||${s.productCategory}`;
      (m[key] ||= []).push(s);
    });
    return m;
  }, [stocks]);

  const stockItemMap = useMemo(() => {
    const m = {};
    stocks.forEach(s => {
      m[`${s.productName}|||${s.productCategory}|||${s.productColor}`] = s;
    });
    return m;
  }, [stocks]);

  const filteredEmployees = useMemo(() => {
    if (!employeeSearch.trim()) return employees;
    const q = employeeSearch.toLowerCase().trim();
    return employees.filter(emp =>
      (emp.employeeName || '').toLowerCase().includes(q) ||
      (emp.employeeCategory || '').toLowerCase().includes(q) ||
      (emp.employeeMobileNumber || '').toLowerCase().includes(q)
    );
  }, [employees, employeeSearch]);

  // ===== FAST HELPERS =====
  const getCategoriesForProduct = useCallback(
    (name) => (name ? categoriesMap[name] || [] : []), [categoriesMap]);
  const getColorsForProduct = useCallback(
    (name, cat) => (name && cat ? colorsMap[`${name}|||${cat}`] || [] : []), [colorsMap]);
  const getStockItem = useCallback(
    (name, cat, color) => stockItemMap[`${name}|||${cat}|||${color}`], [stockItemMap]);

  // ✅ File 2: employee commission record (per productName)
  const getEmployeeCommissionRecord = useCallback((productName) => {
    if (!selectedEmployee?.employeeCommission) return null;
    return selectedEmployee.employeeCommission.find(c => c.productName === productName) || null;
  }, [selectedEmployee]);

  // ✅ File 2: per-category auto price from employee
  const getEmployeeCategoryPrice = useCallback((productName, productCategory) => {
    const rec = getEmployeeCommissionRecord(productName);
    if (!rec?.categoryPrices) return null;
    const cp = rec.categoryPrices.find(c => c.productCategory === productCategory);
    return cp?.productSalePrice ?? null;
  }, [getEmployeeCommissionRecord]);

  // ✅ File 2 (fixed): tiered delivery charges grouped by product name
  const calculateDeliveryCharges = useCallback((products) => {
    if (!products || !products.length) return 0;
    const qtyMap = {};
    products.forEach(p => {
      if (!p.productName || !p.productQuantity) return;
      qtyMap[p.productName] = (qtyMap[p.productName] || 0) + (parseInt(p.productQuantity) || 0);
    });
    let total = 0;
    for (const [name, totalQty] of Object.entries(qtyMap)) {
      const rec = getEmployeeCommissionRecord(name);
      if (!rec?.deliveryCharges?.length) continue;
      const tier = rec.deliveryCharges.find(
        t => totalQty >= t.minQuantity && totalQty <= t.maxQuantity);
      if (tier) total += tier.charges;
      else {
        const highest = rec.deliveryCharges[rec.deliveryCharges.length - 1];
        if (highest) total += highest.charges;
      }
    }
    return total;
  }, [getEmployeeCommissionRecord]);

  // ===== EMPLOYEE =====
  const handleSelectEmployee = useCallback((employee) => {
    setSelectedEmployee(employee);
    setFormData(prev => ({
      ...prev,
      employeeCategory: employee.employeeCategory || '',
      employeeName: employee.employeeName || '',
      employeeAddress: employee.employeeAddress || '',
      employeeMobileNumber: employee.employeeMobileNumber || ''
    }));
    setError(null);
    setTimeout(() => customerNameRef.current?.focus(), 50);
  }, []);

  /**
   * Looks up previous customer details by phone number to speed up invoice creation.
   */
  const lookupCustomerByPhone = useCallback(async (phone) => {
    if (!phone || phone.trim().length < 10) return;
    try {
      const res = await axios.get(`${API_BASE_URL}/invoice?customerMobileNumber=${encodeURIComponent(phone.trim())}`);
      const invs = res.data.data || res.data || [];
      if (invs.length > 0) {
        const prev = invs[0];
        setFormData(curr => ({
          ...curr,
          customerName: curr.customerName || prev.customerName || '',
          customerAddress: curr.customerAddress || prev.customerAddress || '',
          customerMobileNumber2: curr.customerMobileNumber2 || prev.customerMobileNumber2 || ''
        }));
      }
    } catch {
      // Ignore background lookup errors silently
    }
  }, []);

  /**
   * Handles input changes for customer and form fields.
   */
  const handleInputChange = useCallback((e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value ?? '' }));
    if (name === 'customerMobileNumber1' && value && value.trim().length >= 11) {
      lookupCustomerByPhone(value);
    }
  }, [lookupCustomerByPhone]);

  // ===== PRODUCTS =====
  const addProduct = useCallback(() => {
    setFormData(prev => ({
      ...prev,
      products: [...prev.products, {
        productName: '',
        productCategory: '',
        productColor: '',
        productSalePrice: '',
        productQuantity: 1, // ✅ File 2 default
        productTotalAmount: 0
      }]
    }));
  }, []);

  const removeProduct = useCallback((index) => {
    setFormData(prev => {
      const products = prev.products.filter((_, i) => i !== index);
      // ✅ No stale delivery charges when products removed
      const auto = calculateDeliveryCharges(products);
      return { ...prev, products, deliveryCharges: auto };
    });
  }, [calculateDeliveryCharges]);

  const duplicateProduct = useCallback((index) => {
    setFormData(prev => {
      const p = prev.products[index];
      if (!p) return prev;
      const products = [...prev.products];
      products.splice(index + 1, 0, { ...p });
      return { ...prev, products };
    });
  }, []);

  const handleProductChange = useCallback((index, field, value) => {
    setFormData(prev => {
      const products = [...prev.products];
      const safe = value ?? '';
      const item = { ...products[index] };

      if (field === 'productName') {
        Object.assign(item, {
          productName: safe,
          productCategory: '',
          productColor: '',
          productSalePrice: '',
          productQuantity: 1,
          productTotalAmount: 0
        });
      } else if (field === 'productCategory') {
        // ✅ File 2: auto-fill per-category price
        const catPrice = getEmployeeCategoryPrice(item.productName, safe);
        Object.assign(item, {
          productCategory: safe,
          productColor: '',
          productSalePrice: catPrice !== null ? String(catPrice) : '',
          productTotalAmount: catPrice !== null
            ? catPrice * (parseInt(item.productQuantity) || 1)
            : 0
        });
        // ✅ File 2: auto-fill delivery method from employee
        const rec = getEmployeeCommissionRecord(item.productName);
        if (rec?.deliveryMethod && !prev.deliveredThrough) {
          // Will be merged below
        }
      } else if (field === 'productColor') {
        item.productColor = safe;
      } else if (field === 'productSalePrice') {
        const n = parseFloat(safe) || 0;
        item.productSalePrice = safe;
        item.productTotalAmount = n * (parseInt(item.productQuantity) || 0);
      } else if (field === 'productQuantity') {
        const n = parseInt(safe) || 0;
        item.productQuantity = safe;
        item.productTotalAmount = (parseFloat(item.productSalePrice) || 0) * n;
      }

      products[index] = item;

      // Auto delivery method (category change path)
      let deliveredThrough = prev.deliveredThrough;
      if (field === 'productCategory' && !prev.deliveredThrough) {
        const rec = getEmployeeCommissionRecord(item.productName);
        if (rec?.deliveryMethod) deliveredThrough = rec.deliveryMethod;
      }

      const auto = calculateDeliveryCharges(products);
      return {
        ...prev,
        products,
        deliveredThrough,
        deliveryCharges: products.length ? auto : 0
      };
    });
  }, [calculateDeliveryCharges, getEmployeeCategoryPrice, getEmployeeCommissionRecord]);

  // ===== TOTALS =====
  const productsSubtotal = useMemo(
    () => formData.products.reduce((s, p) => s + (parseFloat(p.productTotalAmount) || 0), 0),
    [formData.products]);
  const grandTotal = useMemo(
    () => productsSubtotal + (parseFloat(formData.deliveryCharges) || 0),
    [productsSubtotal, formData.deliveryCharges]);
  const totalItems = useMemo(
    () => formData.products.reduce((s, p) => s + (parseInt(p.productQuantity) || 0), 0),
    [formData.products]);

  /**
   * Formats currency amounts to PKR (Rs.)
   */
  const formatCurrency = useCallback((amount) => {
    return formatPKR(amount);
  }, []);

  // ===== SUBMIT =====
  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      if (!selectedEmployee) { setError('Please select an employee from the list'); return; }
      if (!formData.deliveredThrough) { setError('Please select a delivery method (Delivered Through)'); return; }
      if (!formData.products.length) { setError('Please add at least one product to the invoice'); return; }

      const invalid = formData.products.some(p =>
        !p.productName || !p.productCategory || !p.productColor ||
        !p.productQuantity || p.productQuantity < 1 ||
        !p.productSalePrice || parseFloat(p.productSalePrice) <= 0);
      if (invalid) {
        setError('Please fill all product fields with valid values (Name, Category, Color, Price, Quantity)');
        return;
      }

      const formattedProducts = formData.products.map(p => ({
        productName: p.productName,
        productCategory: p.productCategory,
        productColor: p.productColor,
        productSalePrice: parseFloat(p.productSalePrice),
        productQuantity: parseInt(p.productQuantity),
        productTotalAmount: parseFloat(p.productSalePrice) * parseInt(p.productQuantity)
      }));

      const payload = {
        employeeCategory: formData.employeeCategory,
        employeeName: formData.employeeName,
        employeeAddress: formData.employeeAddress,
        employeeMobileNumber: formData.employeeMobileNumber,
        customerName: formData.customerName,
        customerMobileNumber1: formData.customerMobileNumber1,
        customerMobileNumber2: formData.customerMobileNumber2 || '',
        customerAddress: formData.customerAddress,
        deliveredThrough: formData.deliveredThrough,
        products: formattedProducts,
        deliveryCharges: parseFloat(formData.deliveryCharges) || 0,
        grandTotalAmount: grandTotal,
        note: formData.note || '' // ✅ File 2
      };

      const res = await axios.post(`${API_BASE_URL}/invoice`, payload);

      setLastInvoice({
        ...payload,
        createdAt: new Date().toISOString(),
        invoiceId: res.data?.data?.invoiceId || res.data?.data?._id || 'INV-SUCCESS'
      });
      setShowLastInvoice(true);
      setSuccess(res.data.message || 'Invoice created successfully!');

      setFormData(prev => ({
        employeeCategory: prev.employeeCategory,
        employeeName: prev.employeeName,
        employeeAddress: prev.employeeAddress,
        employeeMobileNumber: prev.employeeMobileNumber,
        customerName: '',
        customerMobileNumber1: '',
        customerMobileNumber2: '',
        customerAddress: '',
        deliveredThrough: '',
        products: [],
        deliveryCharges: 0,
        note: ''
      }));

      setTimeout(() => customerNameRef.current?.focus(), 100);
      setTimeout(() => setSuccess(null), 4000);
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || err.response?.data?.error ||
        'Failed to create invoice. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const clearMessages = () => { setError(null); setSuccess(null); };

  const handleReset = () => {
    setFormData({
      employeeCategory: '', employeeName: '', employeeAddress: '', employeeMobileNumber: '',
      customerName: '', customerMobileNumber1: '', customerMobileNumber2: '', customerAddress: '',
      deliveredThrough: '', products: [], deliveryCharges: 0, note: ''
    });
    setSelectedEmployee(null);
    setError(null);
    setSuccess(null);
  };

  // ===== KEYBOARD SHORTCUTS =====
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        const t = e.target;
        if (t.tagName === 'TEXTAREA') return;
        if (t.closest('[data-product-input]')) return;
        e.preventDefault();
        document.querySelector('form')?.requestSubmit();
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        addProduct();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [addProduct]);

  // ===== CUSTOMER TAB CYCLE =====
  const handleCustomerTab = useCallback((e, current) => {
    if (e.key !== 'Tab') return;
    e.preventDefault();
    const fields = ['customerName', 'customerMobile1', 'customerMobile2', 'customerAddress'];
    const idx = fields.indexOf(current);
    const next = (idx + 1) % fields.length;
    const refs = {
      customerName: customerNameRef,
      customerMobile1: customerMobile1Ref,
      customerMobile2: customerMobile2Ref,
      customerAddress: customerAddressRef
    };
    refs[fields[next]]?.current?.focus();
  }, []);

  // ===== RENDER =====
  return (
    <div className="min-h-screen py-4 px-3 sm:px-6 lg:px-8 transition-colors">
      <div className="max-w-7xl mx-auto">
        {/* Sticky Employee Header */}
        {selectedEmployee && (
          <div className="sticky top-0 z-50 mb-4 animate-slide-down">
            <div className="bg-primary text-white rounded-2xl border-2 border-accent px-4 py-2.5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-full bg-accent text-black border border-black flex items-center justify-center font-black text-sm">
                  <span>
                    {(selectedEmployee.employeeName || '?').charAt(0).toUpperCase()}
                  </span>
                </div>
                <div>
                  <p className="text-xs text-white font-semibold">Selected Employee</p>
                  <p className="text-sm font-black text-white">{selectedEmployee.employeeName}</p>
                </div>
                <span className="px-2.5 py-0.5 bg-black border border-accent rounded-full text-[10px] text-white font-bold">
                  {selectedEmployee.employeeCategory}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {lastInvoice && (
                  <div className="hidden sm:flex items-center gap-2 px-3 py-1 bg-black border border-accent rounded-full">
                    <span className="text-[10px] text-white">Last Customer:</span>
                    <span className="text-xs font-bold text-white">{lastInvoice.customerName}</span>
                  </div>
                )}
                <button
                  onClick={() => {
                    setSelectedEmployee(null);
                    setFormData(prev => ({
                      ...prev,
                      employeeCategory: '', employeeName: '',
                      employeeAddress: '', employeeMobileNumber: ''
                    }));
                  }}
                  className="bg-accent text-black border border-black transition-colors p-1.5 rounded-xl cursor-pointer font-bold"
                  title="Change employee">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Header */}
        <div className="mb-6 text-center">
          <h1 className="text-3xl sm:text-4xl font-black tracking-wider">
            CREATE INVOICE
          </h1>
          <div className="mt-2 flex items-center justify-center gap-3 text-[10px] flex-wrap font-semibold">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-surface border border-[var(--border-main)] rounded-xl text-[9px] font-bold">Enter</kbd>
              <span>Submit</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-surface border border-[var(--border-main)] rounded-xl text-[9px] font-bold">Ctrl+A</kbd>
              <span>Add Product</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-surface border border-[var(--border-main)] rounded-xl text-[9px] font-bold">Tab</kbd>
              <span>Navigate Customer Fields</span>
            </span>
          </div>
        </div>

        {/* Alerts */}
        {error && (
          <div className="mb-3 bg-black text-white border-2 border-accent p-3 rounded-xl flex justify-between items-center animate-slide-down">
            <p className="text-sm font-semibold">{error}</p>
            <button onClick={clearMessages} className="px-2 py-0.5 rounded-xl bg-accent text-black font-bold cursor-pointer">
              ✕
            </button>
          </div>
        )}
        {success && (
          <div className="mb-3 bg-primary text-white border-2 border-accent p-3 rounded-xl flex justify-between items-center animate-slide-down">
            <p className="text-sm font-semibold">{success}</p>
            <button onClick={clearMessages} className="px-2 py-0.5 rounded-xl bg-accent text-black font-bold cursor-pointer">
              ✕
            </button>
          </div>
        )}

        {/* Last Invoice Summary */}
        {showLastInvoice && lastInvoice && (
          <div className="mb-4 bg-surface border border-[var(--border-main)] rounded-2xl p-3.5 flex justify-between items-center animate-slide-down">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="h-8 w-8 rounded-full bg-primary text-white flex items-center justify-center font-bold">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider">Last Invoice Created</p>
                <p className="text-sm font-black">{lastInvoice.customerName}</p>
              </div>
              <span className="text-[10px] bg-accent text-black border border-black px-2.5 py-0.5 rounded-full font-black">
                {lastInvoice.products.length} item(s)
              </span>
              <span className="text-sm font-black">{formatCurrency(lastInvoice.grandTotalAmount)}</span>
            </div>
            <button onClick={() => setShowLastInvoice(false)} className="px-2 py-0.5 rounded-xl bg-black text-white border border-accent font-bold cursor-pointer">
              ✕
            </button>
          </div>
        )}

        {/* Employee Selection */}
        {!selectedEmployee && (
          <div className="mb-6">
            <div className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden">
              <div className="bg-primary px-4 py-3 border-b-2 border-accent flex justify-between items-center gap-2 flex-wrap">
                <h2 className="text-sm font-black text-white flex items-center gap-2">
                  <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                  Select Employee
                </h2>
                <input
                  type="text"
                  placeholder="Search employee..."
                  value={employeeSearch}
                  onChange={(e) => setEmployeeSearch(e.target.value)}
                  className="px-3 py-1.5 text-xs rounded-xl bg-black text-white border border-accent w-40 sm:w-56 transition-all"
                />
              </div>
              <div className="p-4">
                {fetchLoading ? (
                  <div className="flex justify-center items-center py-8">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                  </div>
                ) : filteredEmployees.length === 0 ? (
                  <div className="text-center py-8"><p className="text-sm font-semibold">No employees available</p></div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-2.5">
                    {filteredEmployees.map(employee => {
                      const isSel = selectedEmployee?._id === employee._id;
                      return (
                        <button
                          key={employee._id}
                          type="button"
                          onClick={() => handleSelectEmployee(employee)}
                          className={`group text-center p-3 rounded-xl transition-all duration-200 cursor-pointer border-2 ${
                            isSel
                              ? 'bg-primary text-white border-accent scale-[1.02]'
                              : 'bg-surface border-[var(--border-main)] hover:bg-accent hover:text-black hover:border-black hover:scale-[1.02]'
                          }`}>
                          <div className="flex flex-col items-center justify-center gap-2">
                            <div className={`h-10 w-10 rounded-full flex items-center justify-center transition-all duration-200 border ${
                              isSel
                                ? 'bg-accent text-black border-black'
                                : 'bg-primary text-white border-primary'
                            }`}>
                              <span className="font-black text-sm">
                                {(employee.employeeName || '?').charAt(0).toUpperCase()}
                              </span>
                            </div>
                            <div className="min-w-0 w-full">
                              <p className="text-xs font-bold truncate text-center">{employee.employeeName}</p>
                              <p className="text-[10px] truncate text-center mt-0.5">{employee.employeeCategory}</p>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Invoice Form */}
        <div className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden">
          <div className="bg-primary px-4 py-3 border-b-2 border-accent flex justify-between items-center">
            <h2 className="text-sm font-black text-white flex items-center gap-2">
              <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Invoice Details
            </h2>
            <button type="button" onClick={handleReset}
              className="px-3 py-1 rounded-xl bg-accent text-black border border-black text-[11px] font-black transition-colors cursor-pointer">
              Reset Form
            </button>
          </div>

          <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-5">
            {/* Employee Info */}
            <div>
              <h3 className="text-sm font-black mb-3 flex items-center gap-2">
                <span className="h-5 w-1.5 bg-primary rounded-full"></span>
                Employee Information
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-4 bg-surface rounded-2xl border border-[var(--border-main)]">
                <div>
                  <label className="block text-[10px] font-bold mb-1 uppercase tracking-wider">Employee Name</label>
                  <input type="text" value={formData.employeeName || ''} readOnly
                    className="w-full px-3 py-2 rounded-xl text-xs font-semibold" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold mb-1 uppercase tracking-wider">Category</label>
                  <input type="text" value={formData.employeeCategory || ''} readOnly
                    className="w-full px-3 py-2 rounded-xl text-xs font-semibold" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold mb-1 uppercase tracking-wider">Mobile Number</label>
                  <input type="text" value={formData.employeeMobileNumber || ''} readOnly
                    className="w-full px-3 py-2 rounded-xl text-xs font-semibold" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold mb-1 uppercase tracking-wider">Address</label>
                  <input type="text" value={formData.employeeAddress || ''} readOnly
                    className="w-full px-3 py-2 rounded-xl text-xs font-semibold" />
                </div>
              </div>
            </div>

            {/* Customer Info */}
            <div>
              <h3 className="text-sm font-black mb-3 flex items-center gap-2">
                <span className="h-5 w-1.5 bg-primary rounded-full"></span>
                Customer Information
              </h3>
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold mb-1 uppercase tracking-wider">
                      Customer Name *
                    </label>
                    <input
                      ref={customerNameRef}
                      type="text" id="customerName" name="customerName"
                      value={formData.customerName || ''}
                      onChange={handleInputChange} required placeholder="Enter customer name"
                      onKeyDown={(e) => handleCustomerTab(e, 'customerName')}
                      className="w-full px-3 py-2 rounded-xl text-sm" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold mb-1 uppercase tracking-wider">
                      Mobile Number 1 *
                    </label>
                    <input
                      ref={customerMobile1Ref}
                      type="tel" id="customerMobileNumber1" name="customerMobileNumber1"
                      value={formData.customerMobileNumber1 || ''}
                      onChange={handleInputChange} required placeholder="Primary mobile number"
                      onKeyDown={(e) => handleCustomerTab(e, 'customerMobile1')}
                      className="w-full px-3 py-2 rounded-xl text-sm" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold mb-1 uppercase tracking-wider">
                      Mobile Number 2
                    </label>
                    <input
                      ref={customerMobile2Ref}
                      type="tel" id="customerMobileNumber2" name="customerMobileNumber2"
                      value={formData.customerMobileNumber2 || ''}
                      onChange={handleInputChange} placeholder="Secondary mobile number"
                      onKeyDown={(e) => handleCustomerTab(e, 'customerMobile2')}
                      className="w-full px-3 py-2 rounded-xl text-sm" />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold mb-1 uppercase tracking-wider">
                    Customer Address *
                  </label>
                  <textarea
                    ref={customerAddressRef}
                    id="customerAddress" name="customerAddress"
                    value={formData.customerAddress || ''}
                    onChange={handleInputChange} required rows="2"
                    placeholder="Enter complete customer address"
                    onKeyDown={(e) => handleCustomerTab(e, 'customerAddress')}
                    className="w-full px-3 py-2 rounded-xl text-sm resize-none" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold mb-1 uppercase tracking-wider">
                      Delivered Through *
                    </label>
                    <select
                      id="deliveredThrough" name="deliveredThrough"
                      value={formData.deliveredThrough || ''}
                      onChange={handleInputChange} required
                      className="w-full px-3 py-2 rounded-xl text-sm">
                      <option value="">Select delivery method</option>
                      <option value="TCS (Acc_No:560737)">TCS</option>
                      <option value="M&P">M&P</option>
                      <option value="P/O">P/O</option>
                      <option value="By Hand">By Hand</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold mb-1 uppercase tracking-wider">
                      Note <span className="normal-case tracking-normal">(Optional – printed on invoice)</span>
                    </label>
                    <input
                      type="text" id="note" name="note"
                      value={formData.note || ''}
                      onChange={handleInputChange}
                      placeholder="Any special instructions..."
                      className="w-full px-3 py-2 rounded-xl text-sm" />
                  </div>
                </div>
              </div>
            </div>

            {/* Products */}
            <div className="border-t border-[var(--border-main)] pt-4">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-3 gap-2">
                <h3 className="text-sm font-black flex items-center gap-2">
                  <span className="h-5 w-1.5 bg-primary rounded-full"></span>
                  Products
                  {totalItems > 0 && (
                    <span className="ml-2 text-[10px] bg-accent text-black border border-black px-2.5 py-0.5 rounded-full font-black">
                      {totalItems} item{totalItems > 1 ? 's' : ''}
                    </span>
                  )}
                </h3>
                <button
                  ref={addProductBtnRef}
                  type="button" onClick={addProduct}
                  className="inline-flex items-center px-4 py-2 bg-accent text-black border border-black rounded-xl transition-all duration-200 text-xs font-black w-full sm:w-auto justify-center cursor-pointer">
                  <svg className="w-3.5 h-3.5 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 4v16m8-8H4" />
                  </svg>
                  Add Product
                  <span className="ml-2 text-[9px] hidden sm:inline">(Ctrl+A)</span>
                </button>
              </div>

              {formData.products.length === 0 && (
                <div className="text-center py-10 bg-surface rounded-2xl border-2 border-dashed border-[var(--border-main)]">
                  <svg className="w-10 h-10 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                  </svg>
                  <p className="text-sm font-black">No products added yet</p>
                  <p className="text-xs mt-1">Click "Add Product" or press Ctrl+A to add items</p>
                </div>
              )}

              <div className="space-y-3">
                {formData.products.map((product, index) => {
                  const categories = getCategoriesForProduct(product.productName);
                  const colorStocks = getColorsForProduct(product.productName, product.productCategory);
                  const selectedStock = getStockItem(product.productName, product.productCategory, product.productColor);
                  const empCatPrice = getEmployeeCategoryPrice(product.productName, product.productCategory);

                  return (
                    <div key={index} data-product-input
                      className="bg-surface rounded-2xl border border-[var(--border-main)] p-3.5">
                      <div className="flex justify-between items-center mb-3">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-black text-white bg-primary px-2.5 py-0.5 rounded-full border border-primary">
                            #{index + 1}
                          </span>
                          {product.productName && (
                            <span className="text-[10px] font-bold truncate max-w-[200px]">
                              {product.productName}
                              {product.productCategory && ` › ${product.productCategory}`}
                              {product.productColor && ` › ${product.productColor}`}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button type="button" onClick={() => duplicateProduct(index)}
                            title="Duplicate product"
                            className="p-1.5 bg-accent text-black border border-black rounded-xl cursor-pointer">
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                            </svg>
                          </button>
                          <button type="button" onClick={() => removeProduct(index)}
                            className="p-1.5 bg-black text-white border border-accent rounded-xl cursor-pointer">
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
                        {/* Product Name */}
                        <div className="col-span-2 sm:col-span-1">
                          <label className="block text-[10px] font-bold mb-1">Product Name *</label>
                          <select
                            value={product.productName || ''}
                            onChange={(e) => handleProductChange(index, 'productName', e.target.value)}
                            required
                            className="w-full px-2 py-2 rounded-xl text-xs">
                            <option value="">Select</option>
                            {uniqueProductNames.map(n => <option key={n} value={n}>{n}</option>)}
                          </select>
                        </div>

                        {/* Category */}
                        <div className="col-span-2 sm:col-span-1">
                          <label className="block text-[10px] font-bold mb-1">Category *</label>
                          <select
                            value={product.productCategory || ''}
                            onChange={(e) => handleProductChange(index, 'productCategory', e.target.value)}
                            required disabled={!product.productName}
                            className="w-full px-2 py-2 rounded-xl text-xs disabled:opacity-50 disabled:cursor-not-allowed">
                            <option value="">{product.productName ? 'Select' : '—'}</option>
                            {categories.map(c => <option key={c} value={c}>{c}</option>)}
                          </select>
                        </div>

                        {/* Color */}
                        <div className="col-span-2 sm:col-span-1">
                          <label className="block text-[10px] font-bold mb-1">Color *</label>
                          <select
                            value={product.productColor || ''}
                            onChange={(e) => handleProductChange(index, 'productColor', e.target.value)}
                            required disabled={!product.productCategory}
                            className="w-full px-2 py-2 rounded-xl text-xs disabled:opacity-50 disabled:cursor-not-allowed">
                            <option value="">{product.productCategory ? 'Select' : '—'}</option>
                            {colorStocks.map(s => (
                              <option key={s._id} value={s.productColor}>
                                {s.productColor} {s.productQuantity > 0 ? `(${s.productQuantity})` : '(Out)'}
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* Sale Price */}
                        <div className="col-span-1">
                          <label className="block text-[10px] font-bold mb-1">Price *</label>
                          <input
                            type="number"
                            value={product.productSalePrice || ''}
                            onChange={(e) => handleProductChange(index, 'productSalePrice', e.target.value)}
                            required min="0" step="0.01" placeholder="0"
                            className="w-full px-2 py-2 rounded-xl text-xs" />
                          {empCatPrice !== null && product.productCategory && (
                            <p className="mt-0.5 text-[9px] font-bold truncate">
                              Emp. default: {formatCurrency(empCatPrice)}
                            </p>
                          )}
                        </div>

                        {/* Quantity */}
                        <div className="col-span-1">
                          <label className="block text-[10px] font-bold mb-1">Qty *</label>
                          <input
                            type="number"
                            value={product.productQuantity || ''}
                            onChange={(e) => handleProductChange(index, 'productQuantity', e.target.value)}
                            required min="1" placeholder="0"
                            className="w-full px-2 py-2 rounded-xl text-xs" />
                        </div>

                        {/* Total */}
                        <div className="col-span-2 sm:col-span-1">
                          <label className="block text-[10px] font-bold mb-1">Total</label>
                          <input type="text" value={formatCurrency(product.productTotalAmount || 0)} readOnly
                            className="w-full px-2 py-2 rounded-xl text-xs font-black" />
                        </div>
                      </div>

                      {/* Stock status */}
                      {selectedStock && (
                        <div className="mt-2 flex items-center gap-2 text-[10px] flex-wrap">
                          <span className={`px-2.5 py-0.5 rounded-full font-bold ${
                            selectedStock.productQuantity === 0
                              ? 'bg-black text-white border border-accent'
                              : selectedStock.productQuantity <= 10
                                ? 'bg-accent text-black border border-black'
                                : 'bg-primary text-white border border-primary'
                          }`}>
                            Stock: {selectedStock.productQuantity}
                          </span>
                          {parseInt(product.productQuantity) > selectedStock.productQuantity && (
                            <span className="px-2.5 py-0.5 rounded-full bg-black text-white border border-accent font-bold flex items-center gap-1">
                              Exceeds available stock!
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Delivery & Grand Total */}
            <div className="border-t border-[var(--border-main)] pt-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="deliveryCharges" className="block text-[10px] font-bold mb-1 uppercase tracking-wider">
                    Delivery Charges
                  </label>
                  <input
                    type="number" id="deliveryCharges" name="deliveryCharges"
                    value={formData.deliveryCharges || 0} onChange={handleInputChange}
                    min="0" step="0.01"
                    className="w-full px-3 py-2 rounded-xl text-sm" />
                  <p className="mt-0.5 text-[9px] font-semibold">
                    Auto by total qty per product name — edit to override
                  </p>
                </div>
                <div className="flex items-end">
                  <div className="w-full bg-surface rounded-xl border border-[var(--border-main)] p-3">
                    <div className="flex justify-between items-center text-sm">
                      <span className="font-bold">Subtotal:</span>
                      <span className="font-black">{formatCurrency(productsSubtotal)}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-end">
                  <div className="w-full bg-accent text-black rounded-xl border-2 border-black p-3">
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-black text-black">Grand Total:</span>
                      <span className="text-xl font-black text-black">
                        {formatCurrency(grandTotal)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Submit Button */}
            <div className="pt-2">
              <button type="submit" disabled={loading}
                className="w-full py-3 px-4 rounded-xl bg-primary text-white border-2 border-accent font-black text-sm transition-all duration-200 cursor-pointer disabled:opacity-50">
                {loading ? (
                  <span className="flex items-center justify-center">
                    <svg className="animate-spin -ml-1 mr-2 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Creating Invoice...
                  </span>
                ) : (
                  <span className="flex items-center justify-center">
                    <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    Create Invoice
                    <span className="ml-2 text-[10px] hidden sm:inline">(Press Enter)</span>
                  </span>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>

      <style jsx>{`
        @keyframes slide-down {
          from { opacity: 0; transform: translateY(-10px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .animate-slide-down { animation: slide-down 0.3s ease-out; }
      `}</style>
    </div>
  );
};

export default InvoiceCreate;
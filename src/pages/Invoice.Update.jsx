// InvoiceUpdate.jsx - Invoice Search & Modification Component
// ✅ Uses localhost / centralized API configuration
// ✅ Fixed sale price vs purchase price assignment bug
// ✅ Supports optional invoice note field and live grand total recalculation
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../services/api';
import { formatPKR, formatNumber } from '../utils/formatters';

const InvoiceUpdate = () => {
  const [invoices, setInvoices] = useState([]);
  const [stocks, setStocks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [updateLoading, setUpdateLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  
  const [searchType, setSearchType] = useState('invoiceId');
  const [searchValue, setSearchValue] = useState('');
  
  const [formData, setFormData] = useState({
    customerName: '',
    customerMobileNumber1: '',
    customerMobileNumber2: '',
    customerAddress: '',
    deliveredThrough: '',
    employeeCategory: '',
    employeeName: '',
    employeeAddress: '',
    employeeMobileNumber: '',
    products: [],
    deliveryCharges: 0,
    grandTotalAmount: 0,
    note: ''
  });

  useEffect(() => {
    fetchStocks();
  }, []);

  const fetchStocks = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/stock`);
      setStocks(response.data.data || response.data || []);
    } catch (error) {
      console.error('Error fetching stocks:', error);
    }
  };

  // Get unique product names
  const getUniqueProductNames = () => {
    const names = stocks.map(stock => stock.productName);
    return [...new Set(names)].filter(Boolean);
  };

  // Get categories for a product name
  const getCategoriesForProduct = (productName) => {
    if (!productName) return [];
    const categories = stocks
      .filter(stock => stock.productName === productName)
      .map(stock => stock.productCategory);
    return [...new Set(categories)].filter(Boolean);
  };

  // Get colors for product name + category
  const getColorsForProduct = (productName, productCategory) => {
    if (!productName || !productCategory) return [];
    return stocks.filter(stock => 
      stock.productName === productName && 
      stock.productCategory === productCategory
    );
  };

  // Get stock item
  const getStockItem = (productName, productCategory, productColor) => {
    return stocks.find(stock => 
      stock.productName === productName && 
      stock.productCategory === productCategory && 
      stock.productColor === productColor
    );
  };

  const handleSearchInvoice = async () => {
    if (!searchValue.trim()) {
      setError('Please enter a search value');
      return;
    }

    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const params = new URLSearchParams();
      
      switch (searchType) {
        case 'invoiceId': params.append('invoiceId', searchValue); break;
        case 'customerName': params.append('customerName', searchValue); break;
        case 'customerMobileNumber': params.append('customerMobileNumber', searchValue); break;
        default: break;
      }
      
      const response = await axios.get(`${API_BASE_URL}/invoice?${params.toString()}`);
      const foundInvoices = response.data.data || response.data || [];
      
      if (foundInvoices.length === 0) {
        setError('No invoice found with the provided search criteria');
        setInvoices([]);
        return;
      }
      
      setInvoices(foundInvoices);
      setSuccess(`${foundInvoices.length} invoice(s) found`);
      
    } catch (error) {
      console.error('Error searching invoice:', error);
      setError(error.response?.data?.message || 'Failed to search invoice.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectInvoice = (invoice) => {
    setSelectedInvoice(invoice);
    setFormData({
      customerName: invoice.customerName || '',
      customerMobileNumber1: invoice.customerMobileNumber1 || '',
      customerMobileNumber2: invoice.customerMobileNumber2 || '',
      customerAddress: invoice.customerAddress || '',
      deliveredThrough: invoice.deliveredThrough || '',
      employeeCategory: invoice.employeeCategory || '',
      employeeName: invoice.employeeName || '',
      employeeAddress: invoice.employeeAddress || '',
      employeeMobileNumber: invoice.employeeMobileNumber || '',
      products: invoice.products ? invoice.products.map(p => ({
        productName: p.productName || '',
        productCategory: p.productCategory || '',
        productColor: p.productColor || '',
        productSalePrice: p.productSalePrice?.toString() || '',
        productQuantity: p.productQuantity || 1,
        productTotalAmount: p.productTotalAmount || 0
      })) : [],
      deliveryCharges: invoice.deliveryCharges || 0,
      grandTotalAmount: invoice.grandTotalAmount || 0,
      note: invoice.note || ''
    });
    setError(null);
    setSuccess(null);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value || '' }));
  };

  const addProduct = () => {
    setFormData(prev => ({
      ...prev,
      products: [...prev.products, {
        productName: '', productCategory: '', productColor: '',
        productSalePrice: '', productQuantity: 1, productTotalAmount: 0
      }]
    }));
  };

  const removeProduct = (index) => {
    setFormData(prev => ({
      ...prev,
      products: prev.products.filter((_, i) => i !== index)
    }));
  };

  const handleProductChange = (index, field, value) => {
    const updatedProducts = [...formData.products];
    const safeValue = value ?? '';
    
    if (field === 'productName') {
      updatedProducts[index] = {
        ...updatedProducts[index],
        productName: safeValue || '',
        productCategory: '',
        productColor: '',
        productSalePrice: '',
        productQuantity: 1,
        productTotalAmount: 0
      };
    } else if (field === 'productCategory') {
      updatedProducts[index] = {
        ...updatedProducts[index],
        productCategory: safeValue || '',
        productColor: '',
        productSalePrice: '',
        productQuantity: 1,
        productTotalAmount: 0
      };
    } else if (field === 'productColor') {
      const currentPrice = updatedProducts[index].productSalePrice || '';
      updatedProducts[index] = {
        ...updatedProducts[index],
        productColor: safeValue || '',
        productSalePrice: currentPrice,
        productTotalAmount: (parseFloat(currentPrice) || 0) * (parseInt(updatedProducts[index].productQuantity) || 1)
      };
    } else if (field === 'productSalePrice') {
      const numValue = parseFloat(safeValue) || 0;
      updatedProducts[index] = {
        ...updatedProducts[index],
        productSalePrice: safeValue,
        productTotalAmount: numValue * (parseInt(updatedProducts[index].productQuantity) || 0)
      };
    } else if (field === 'productQuantity') {
      const numValue = parseInt(safeValue) || 0;
      updatedProducts[index] = {
        ...updatedProducts[index],
        productQuantity: safeValue,
        productTotalAmount: (parseFloat(updatedProducts[index].productSalePrice) || 0) * numValue
      };
    }
    
    setFormData(prev => ({ ...prev, products: updatedProducts }));
  };

  const calculateGrandTotal = () => {
    const productsTotal = formData.products.reduce(
      (sum, p) => sum + (parseFloat(p.productTotalAmount) || 0), 0
    );
    return productsTotal + (parseFloat(formData.deliveryCharges) || 0);
  };

  const handleUpdateInvoice = async (e) => {
    e.preventDefault();
    
    if (!selectedInvoice) {
      setError('Please select an invoice to update');
      return;
    }

    if (formData.products.length > 0) {
      const hasInvalid = formData.products.some(
        p => !p.productName || !p.productCategory || !p.productColor || 
             !p.productQuantity || p.productQuantity < 1 || 
             !p.productSalePrice || parseFloat(p.productSalePrice) <= 0
      );
      if (hasInvalid) {
        setError('Please fill all product fields (Name, Category, Color, Price, Qty)');
        return;
      }
    }

    setUpdateLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const updateData = {
        customerName: formData.customerName,
        customerMobileNumber1: formData.customerMobileNumber1,
        customerMobileNumber2: formData.customerMobileNumber2,
        customerAddress: formData.customerAddress,
        deliveredThrough: formData.deliveredThrough || '',
        employeeCategory: formData.employeeCategory,
        employeeName: formData.employeeName,
        employeeAddress: formData.employeeAddress,
        employeeMobileNumber: formData.employeeMobileNumber,
        products: formData.products.map(p => ({
          productName: p.productName,
          productCategory: p.productCategory,
          productColor: p.productColor,
          productSalePrice: parseFloat(p.productSalePrice),
          productQuantity: parseInt(p.productQuantity),
          productTotalAmount: parseFloat(p.productSalePrice) * parseInt(p.productQuantity)
        })),
        deliveryCharges: parseFloat(formData.deliveryCharges) || 0,
        grandTotalAmount: calculateGrandTotal(),
        note: formData.note || ''
      };

      const params = new URLSearchParams();
      params.append('invoiceId', selectedInvoice.invoiceId);
      
      const response = await axios.put(`${API_BASE_URL}/invoice?${params.toString()}`, updateData);
      
      setSuccess('Invoice updated successfully!');
      setSelectedInvoice(response.data.data);
      setInvoices(prev => prev.map(inv => 
        inv.invoiceId === selectedInvoice.invoiceId ? response.data.data : inv
      ));
      
    } catch (error) {
      console.error('Error updating invoice:', error);
      setError(error.response?.data?.message || 'Failed to update invoice.');
    } finally {
      setUpdateLoading(false);
    }
  };

  const handleCancelUpdate = () => {
    setSelectedInvoice(null);
    setFormData({
      customerName: '', customerMobileNumber1: '', customerMobileNumber2: '',
      customerAddress: '', deliveredThrough: '', employeeCategory: '',
      employeeName: '', employeeAddress: '', employeeMobileNumber: '',
      products: [], deliveryCharges: 0, grandTotalAmount: 0, note: ''
    });
    setError(null);
    setSuccess(null);
  };

  const clearMessages = () => { setError(null); setSuccess(null); };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleString('en-PK', {
      timeZone: 'Asia/Karachi',
      year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
    });
  };

  const formatCurrency = (amount) => {
    return formatPKR(amount);
  };

  return (
    <div className="min-h-screen py-4 px-2 sm:px-4 lg:px-6 transition-colors">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-5">
          <h1 className="text-lg sm:text-xl font-black mb-1">UPDATE INVOICE</h1>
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

        {/* Search Section */}
        <div className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden mb-4">
          <div className="bg-primary px-4 py-2.5 border-b-2 border-accent">
            <h2 className="text-xs sm:text-sm font-black text-white flex items-center">
              <svg className="w-4 h-4 mr-1.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <span className="whitespace-nowrap">Search Invoice</span>
            </h2>
          </div>

          <div className="p-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div>
                <label className="block text-xs font-bold mb-1">Search By</label>
                <select value={searchType} onChange={(e) => setSearchType(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-xl text-xs">
                  <option value="invoiceId">Invoice ID</option>
                  <option value="customerName">Customer Name</option>
                  <option value="customerMobileNumber">Customer Mobile</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1">Search Value</label>
                <input type="text" value={searchValue} onChange={(e) => setSearchValue(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearchInvoice()}
                  placeholder={searchType === 'invoiceId' ? 'e.g., INV-20260113-0001' : searchType === 'customerName' ? 'Enter customer name' : 'Enter mobile number'}
                  className="w-full px-2.5 py-1.5 rounded-xl text-xs" />
              </div>

              <div className="flex items-end">
                <button onClick={handleSearchInvoice} disabled={loading}
                  className="w-full px-3 py-1.5 bg-primary text-white rounded-xl text-xs font-black disabled:opacity-50 cursor-pointer">
                  {loading ? 'Searching...' : 'Search'}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Search Results */}
        {invoices.length > 0 && !selectedInvoice && (
          <div className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden mb-4">
            <div className="bg-primary px-4 py-2.5 border-b-2 border-accent">
              <h2 className="text-xs sm:text-sm font-black text-white">Search Results ({invoices.length})</h2>
            </div>

            {/* Mobile Card View */}
            <div className="block lg:hidden">
              {invoices.map((invoice) => (
                <div key={invoice._id} className="border-b border-[var(--border-main)] p-3 transition duration-150">
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-black truncate">{invoice.invoiceId}</div>
                      <div className="text-xs">{formatDate(invoice.createdAt)}</div>
                    </div>
                    <div className="text-right shrink-0 ml-2">
                      <div className="text-xs font-black">{formatCurrency(invoice.grandTotalAmount)}</div>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1 text-xs mb-2">
                    <div><span className="font-semibold">Customer:</span> <span className="font-bold">{invoice.customerName}</span></div>
                    <div><span className="font-semibold">Mobile:</span> <span className="font-bold">{invoice.customerMobileNumber1}</span></div>
                  </div>
                  <button onClick={() => handleSelectInvoice(invoice)}
                    className="w-full px-3 py-1.5 bg-accent text-black border border-black rounded-xl text-xs font-bold text-center cursor-pointer">
                    Edit Invoice
                  </button>
                </div>
              ))}
            </div>

            {/* Desktop Table View */}
            <div className="overflow-x-auto hidden lg:block">
              <table className="min-w-full border-collapse">
                <thead>
                  <tr className="bg-primary text-white">
                    <th className="px-3 py-2.5 text-left text-xs font-black uppercase text-white">Invoice ID</th>
                    <th className="px-3 py-2.5 text-left text-xs font-black uppercase hidden md:table-cell text-white">Date</th>
                    <th className="px-3 py-2.5 text-left text-xs font-black uppercase hidden lg:table-cell text-white">Customer</th>
                    <th className="px-3 py-2.5 text-right text-xs font-black uppercase text-white">Total</th>
                    <th className="px-3 py-2.5 text-center text-xs font-black uppercase w-20 text-white">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((invoice) => (
                    <tr key={invoice._id} className="border-b border-[var(--border-main)]">
                      <td className="px-3 py-2.5 whitespace-nowrap text-xs font-bold">{invoice.invoiceId}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-xs hidden md:table-cell">{formatDate(invoice.createdAt)}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap hidden lg:table-cell">
                        <div className="text-xs font-bold">{invoice.customerName}</div>
                        <div className="text-xs">{invoice.customerMobileNumber1}</div>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-right text-xs font-black">{formatCurrency(invoice.grandTotalAmount)}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-center">
                        <button onClick={() => handleSelectInvoice(invoice)}
                          className="inline-flex items-center px-3 py-1 bg-accent text-black border border-black rounded-xl text-xs font-bold cursor-pointer">
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Update Form */}
        {selectedInvoice && (
          <div className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden">
            <div className="bg-primary px-4 py-2.5 border-b-2 border-accent flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
              <div className="min-w-0">
                <h2 className="text-xs sm:text-sm font-black text-white">Update Invoice</h2>
                <p className="text-white text-xs truncate">Editing: {selectedInvoice.invoiceId}</p>
              </div>
              <button onClick={handleCancelUpdate}
                className="px-3 py-1 bg-accent text-black border border-black rounded-xl text-xs font-bold w-full sm:w-auto cursor-pointer">
                Cancel
              </button>
            </div>

            <form onSubmit={handleUpdateInvoice} className="p-4 space-y-4">
              {/* Employee Information */}
              <div>
                <h3 className="text-xs sm:text-sm font-black mb-2 flex items-center">
                  <svg className="w-4 h-4 mr-1.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                  <span>Employee Information</span>
                </h3>
                <div className="grid grid-cols-1 xs:grid-cols-2 md:grid-cols-4 gap-2.5 p-3 bg-surface border border-[var(--border-main)] rounded-xl">
                  <div>
                    <label className="block text-xs font-bold mb-1">Name *</label>
                    <input type="text" name="employeeName" value={formData.employeeName || ''} onChange={handleInputChange} required
                      className="w-full px-2 py-1.5 rounded-xl text-xs" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Category *</label>
                    <input type="text" name="employeeCategory" value={formData.employeeCategory || ''} onChange={handleInputChange} required
                      className="w-full px-2 py-1.5 rounded-xl text-xs" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Mobile *</label>
                    <input type="text" name="employeeMobileNumber" value={formData.employeeMobileNumber || ''} onChange={handleInputChange} required
                      className="w-full px-2 py-1.5 rounded-xl text-xs" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Address *</label>
                    <input type="text" name="employeeAddress" value={formData.employeeAddress || ''} onChange={handleInputChange} required
                      className="w-full px-2 py-1.5 rounded-xl text-xs" />
                  </div>
                </div>
              </div>

              {/* Customer Information */}
              <div>
                <h3 className="text-xs sm:text-sm font-black mb-2 flex items-center">
                  <svg className="w-4 h-4 mr-1.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                  <span>Customer Information</span>
                </h3>
                <div className="grid grid-cols-1 xs:grid-cols-2 md:grid-cols-4 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold mb-1">Name *</label>
                    <input type="text" name="customerName" value={formData.customerName || ''} onChange={handleInputChange} required
                      className="w-full px-2.5 py-1.5 rounded-xl text-xs" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Mobile 1 *</label>
                    <input type="text" name="customerMobileNumber1" value={formData.customerMobileNumber1 || ''} onChange={handleInputChange} required
                      className="w-full px-2.5 py-1.5 rounded-xl text-xs" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Mobile 2</label>
                    <input type="text" name="customerMobileNumber2" value={formData.customerMobileNumber2 || ''} onChange={handleInputChange}
                      className="w-full px-2.5 py-1.5 rounded-xl text-xs" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Address *</label>
                    <input type="text" name="customerAddress" value={formData.customerAddress || ''} onChange={handleInputChange} required
                      className="w-full px-2.5 py-1.5 rounded-xl text-xs" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Delivered Through</label>
                    <select name="deliveredThrough" value={formData.deliveredThrough || ''} onChange={handleInputChange}
                      className="w-full px-2.5 py-1.5 rounded-xl text-xs">
                      <option value="">Select delivery method</option>
                      <option value="By Hand">By Hand</option>
                      <option value="TCS (Acc_No:560737)">TCS</option>
                      <option value="M&P">M&P</option>
                      <option value="P/O">P/O</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Products Section */}
              <div className="border-t border-[var(--border-main)] pt-3">
                <div className="flex flex-col xs:flex-row justify-between items-start xs:items-center gap-2 mb-2">
                  <h3 className="text-xs sm:text-sm font-black flex items-center">
                    <svg className="w-4 h-4 mr-1.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                    </svg>
                    <span>Products</span>
                  </h3>
                  <button type="button" onClick={addProduct}
                    className="w-full xs:w-auto inline-flex items-center justify-center px-3 py-1.5 bg-accent text-black border border-black rounded-xl text-xs font-black cursor-pointer">
                    + Add Product
                  </button>
                </div>

                {formData.products.length === 0 ? (
                  <div className="text-center py-6 bg-surface rounded-xl border-2 border-dashed border-[var(--border-main)]">
                    <p className="text-xs font-semibold">No products. Click "Add Product" to add items.</p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {formData.products.map((product, index) => {
                      const categories = getCategoriesForProduct(product.productName);
                      const colorStocks = getColorsForProduct(product.productName, product.productCategory);
                      const selectedStock = getStockItem(product.productName, product.productCategory, product.productColor);

                      return (
                        <div key={index} className="bg-surface rounded-xl p-3 border border-[var(--border-main)]">
                          <div className="flex justify-between items-center mb-2">
                            <span className="px-2 py-0.5 rounded-full bg-primary text-white text-xs font-bold">Product #{index + 1}</span>
                            <button type="button" onClick={() => removeProduct(index)} className="px-2 py-0.5 rounded-xl bg-black text-white border border-accent text-xs font-bold cursor-pointer">
                              ✕
                            </button>
                          </div>

                          <div className="grid grid-cols-1 xs:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2">
                            <div>
                              <label className="block text-xs font-bold mb-0.5">Name *</label>
                              <select value={product.productName || ''}
                                onChange={(e) => handleProductChange(index, 'productName', e.target.value)} required
                                className="w-full px-2 py-1.5 rounded-xl text-xs">
                                <option value="">Select</option>
                                {getUniqueProductNames().map((name) => (
                                  <option key={name} value={name}>{name}</option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label className="block text-xs font-bold mb-0.5">Category *</label>
                              <select value={product.productCategory || ''}
                                onChange={(e) => handleProductChange(index, 'productCategory', e.target.value)} required
                                disabled={!product.productName}
                                className="w-full px-2 py-1.5 rounded-xl text-xs disabled:opacity-50">
                                <option value="">{product.productName ? 'Select' : 'First select name'}</option>
                                {categories.map((cat) => (
                                  <option key={cat} value={cat}>{cat}</option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label className="block text-xs font-bold mb-0.5">Color *</label>
                              <select value={product.productColor || ''}
                                onChange={(e) => handleProductChange(index, 'productColor', e.target.value)} required
                                disabled={!product.productCategory}
                                className="w-full px-2 py-1.5 rounded-xl text-xs disabled:opacity-50">
                                <option value="">{product.productCategory ? 'Select' : 'First select category'}</option>
                                {colorStocks.map((stock) => (
                                  <option key={stock._id} value={stock.productColor}>
                                    {stock.productColor} ({stock.productQuantity})
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <label className="block text-xs font-bold mb-0.5">Price *</label>
                              <input type="number" value={product.productSalePrice || ''}
                                onChange={(e) => handleProductChange(index, 'productSalePrice', e.target.value)}
                                required min="0" step="0.01"
                                className="w-full px-2 py-1.5 rounded-xl text-xs" />
                            </div>

                            <div>
                              <label className="block text-xs font-bold mb-0.5">Qty *</label>
                              <input type="number" value={product.productQuantity || 1}
                                onChange={(e) => handleProductChange(index, 'productQuantity', e.target.value)}
                                required min="1"
                                className="w-full px-2 py-1.5 rounded-xl text-xs" />
                            </div>

                            <div>
                              <label className="block text-xs font-bold mb-0.5">Total</label>
                              <input type="text" value={formatCurrency(product.productTotalAmount || 0)} readOnly
                                className="w-full px-2 py-1.5 rounded-xl text-xs font-black" />
                            </div>
                          </div>

                          {selectedStock && (
                            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                              <span className="font-semibold">Stock:</span>
                              <span className="font-bold">{selectedStock.productQuantity} available</span>
                              <span className="font-semibold">Cost:</span>
                              <span className="font-bold">{formatCurrency(selectedStock.productPurchasePrice)}</span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Delivery Charges and Grand Total */}
              <div className="border-t border-[var(--border-main)] pt-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold mb-1">Delivery Charges</label>
                    <input type="number" name="deliveryCharges" value={formData.deliveryCharges || 0}
                      onChange={handleInputChange} min="0" step="0.01"
                      className="w-full px-2.5 py-1.5 rounded-xl text-xs" />
                  </div>
                  <div className="flex items-end">
                    <div className="w-full bg-accent text-black rounded-xl p-3 border-2 border-black">
                      <div className="flex flex-col xs:flex-row justify-between items-start xs:items-center gap-1">
                        <span className="text-xs font-black text-black">Grand Total:</span>
                        <span className="text-base sm:text-lg font-black text-black">{formatCurrency(calculateGrandTotal())}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex flex-col xs:flex-row gap-2 sm:gap-3">
                <button type="button" onClick={handleCancelUpdate} disabled={updateLoading}
                  className="w-full xs:flex-1 py-2 px-3 bg-surface text-[var(--text-main)] border border-[var(--border-main)] rounded-xl text-xs font-bold disabled:opacity-50 order-2 xs:order-1 cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={updateLoading}
                  className="w-full xs:flex-1 py-2 px-3 rounded-xl bg-primary text-white text-xs font-black transition duration-200 order-1 xs:order-2 cursor-pointer disabled:opacity-50">
                  {updateLoading ? 'Updating...' : 'Update Invoice'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      <style jsx='true'>{`
        @media (min-width: 480px) {
          .xs\\:grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .xs\\:flex-row { flex-direction: row; }
          .xs\\:w-auto { width: auto; }
          .xs\\:flex-1 { flex: 1 1 0%; }
          .xs\\:order-1 { order: 1;
          }
          .xs\\:order-2 {
            order: 2;
          }
          .xs\\:items-center {
            align-items: center;
          }
        }
        .text-2xs {
          font-size: 0.65rem;
        }
      `}</style>
    </div>
  );
};

export default InvoiceUpdate;
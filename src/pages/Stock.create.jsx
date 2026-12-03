// StockCreate.jsx - Stock & Inventory Addition Component
import React, { useState } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../services/api';
import { getStockBadgeClass } from '../utils/formatters';

const StockCreate = () => {
  const [creationMode, setCreationMode] = useState('single');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  const [singleFormData, setSingleFormData] = useState({
    productName: '',
    productCategory: '',
    productColor: '',
    productPurchasePrice: '',
    productQuantity: ''
  });

  const [bulkStocks, setBulkStocks] = useState([
    { productName: '', productCategory: '', productColor: '', productPurchasePrice: '', productQuantity: '' }
  ]);

  const [csvText, setCsvText] = useState('');
  const [showCsvImport, setShowCsvImport] = useState(false);

  const handleSingleInputChange = (e) => {
    const { name, value } = e.target;
    setSingleFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleBulkInputChange = (index, e) => {
    const { name, value } = e.target;
    const updatedStocks = [...bulkStocks];
    updatedStocks[index] = { ...updatedStocks[index], [name]: value };
    setBulkStocks(updatedStocks);
  };

  const addBulkRow = () => {
    setBulkStocks(prev => [
      ...prev,
      { productName: '', productCategory: '', productColor: '', productPurchasePrice: '', productQuantity: '' }
    ]);
  };

  const removeBulkRow = (index) => {
    if (bulkStocks.length > 1) {
      setBulkStocks(prev => prev.filter((_, i) => i !== index));
    }
  };

  const handleCsvImport = () => {
    if (!csvText.trim()) { setError('Please paste CSV data'); return; }

    try {
      const lines = csvText.trim().split('\n');
      if (lines.length < 2) { setError('CSV must have a header row and at least one data row'); return; }

      const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
      const headerMap = {
        'productname': 'productName', 'name': 'productName',
        'productcategory': 'productCategory', 'category': 'productCategory',
        'productcolor': 'productColor', 'color': 'productColor',
        'productpurchaseprice': 'productPurchasePrice', 'purchaseprice': 'productPurchasePrice', 'price': 'productPurchasePrice',
        'productquantity': 'productQuantity', 'quantity': 'productQuantity', 'qty': 'productQuantity'
      };

      const importedStocks = [];
      for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(',').map(v => v.trim());
        if (values.length !== headers.length) { setError(`Row ${i + 1} has incorrect number of columns`); return; }

        const stock = { productName: '', productCategory: '', productColor: '', productPurchasePrice: '', productQuantity: '' };
        headers.forEach((header, index) => {
          const key = headerMap[header];
          if (key) stock[key] = values[index] || '';
        });
        importedStocks.push(stock);
      }

      setBulkStocks(importedStocks);
      setShowCsvImport(false);
      setCsvText('');
      setSuccess(`Imported ${importedStocks.length} items from CSV`);
    } catch (error) {
      setError('Failed to parse CSV data.');
    }
  };

  const formatStockData = (data) => ({
    productName: data.productName.trim(),
    productCategory: data.productCategory.trim(),
    productColor: data.productColor.trim(),
    productPurchasePrice: parseFloat(data.productPurchasePrice),
    productQuantity: parseInt(data.productQuantity)
  });

  const handleSingleSubmit = async (e) => {
    e.preventDefault();
    if (!singleFormData.productName || !singleFormData.productCategory ||
        !singleFormData.productColor || !singleFormData.productPurchasePrice ||
        parseFloat(singleFormData.productPurchasePrice) <= 0 ||
        !singleFormData.productQuantity || parseInt(singleFormData.productQuantity) < 0) {
      setError('Please fill all required fields with valid values');
      return;
    }

    setLoading(true); setError(null); setSuccess(null);

    try {
      const response = await axios.post(`${API_BASE_URL}/stock`, formatStockData(singleFormData));
      setSuccess(response.data.message || 'Stock created successfully!');
      setSingleFormData({ productName: '', productCategory: '', productColor: '', productPurchasePrice: '', productQuantity: '' });
    } catch (error) {
      setError(error.response?.data?.message || 'Failed to create stock.');
    } finally {
      setLoading(false);
    }
  };

  const handleBulkSubmit = async (e) => {
    e.preventDefault();
    const hasInvalid = bulkStocks.some(
      s => !s.productName || !s.productCategory || !s.productColor ||
           !s.productPurchasePrice || parseFloat(s.productPurchasePrice) <= 0 ||
           !s.productQuantity || parseInt(s.productQuantity) < 0
    );
    if (hasInvalid) { setError('Please fill all fields with valid values for each item'); return; }

    setLoading(true); setError(null); setSuccess(null);

    try {
      const data = bulkStocks.map(s => formatStockData(s));
      const response = await axios.post(`${API_BASE_URL}/stock`, data);
      setSuccess(response.data.message || `${bulkStocks.length} items created!`);
      setBulkStocks([{ productName: '', productCategory: '', productColor: '', productPurchasePrice: '', productQuantity: '' }]);
    } catch (error) {
      setError(error.response?.data?.message || 'Failed to create stocks.');
    } finally {
      setLoading(false);
    }
  };

  const clearMessages = () => { setError(null); setSuccess(null); };

  const getStockStatus = (quantity) => {
    const qty = parseInt(quantity) || 0;
    const text = qty === 0 ? 'Out of Stock' : qty <= 10 ? 'Low Stock' : 'In Stock';
    return { text, color: getStockBadgeClass(text) };
  };

  return (
    <div className="min-h-screen py-4 px-2 sm:px-4 lg:px-6 transition-colors">
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-5">
          <h1 className="text-lg sm:text-xl font-black mb-1">ADD NEW STOCK</h1>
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

        {/* Creation Mode Toggle */}
        <div className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden mb-4">
          <div className="bg-primary px-4 py-2.5 border-b-2 border-accent">
            <div className="flex flex-col xs:flex-row xs:space-x-3 space-y-2 xs:space-y-0">
              <button onClick={() => setCreationMode('single')}
                className={`w-full xs:w-auto px-4 py-1.5 rounded-xl text-xs font-black border cursor-pointer transition ${
                  creationMode === 'single' ? 'bg-accent text-black border-black' : 'bg-black text-white border-white'
                }`}>
                📦 Single
              </button>
              <button onClick={() => setCreationMode('bulk')}
                className={`w-full xs:w-auto px-4 py-1.5 rounded-xl text-xs font-black border cursor-pointer transition ${
                  creationMode === 'bulk' ? 'bg-accent text-black border-black' : 'bg-black text-white border-white'
                }`}>
                📦📦 Bulk
              </button>
            </div>
          </div>
        </div>

        {/* Single Stock Form */}
        {creationMode === 'single' && (
          <div className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden">
            <div className="bg-primary px-4 py-2.5 border-b-2 border-accent">
              <h2 className="text-xs sm:text-sm font-black text-white">Add Single Stock Item</h2>
            </div>

            <form onSubmit={handleSingleSubmit} className="p-4 space-y-3">
              <div className="grid grid-cols-1 xs:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Product Name *</label>
                  <input type="text" name="productName" value={singleFormData.productName} onChange={handleSingleInputChange}
                    required placeholder="Product name"
                    className="w-full px-2.5 py-1.5 rounded-xl text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Category *</label>
                  <input type="text" name="productCategory" value={singleFormData.productCategory} onChange={handleSingleInputChange}
                    required placeholder="e.g., Electronics"
                    className="w-full px-2.5 py-1.5 rounded-xl text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Color *</label>
                  <input type="text" name="productColor" value={singleFormData.productColor} onChange={handleSingleInputChange}
                    required placeholder="e.g., Red, Blue"
                    className="w-full px-2.5 py-1.5 rounded-xl text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Purchase Price (Rs.) *</label>
                  <input type="number" name="productPurchasePrice" value={singleFormData.productPurchasePrice} onChange={handleSingleInputChange}
                    required min="0" step="0.01" placeholder="0.00"
                    className="w-full px-2.5 py-1.5 rounded-xl text-xs" />
                </div>
                <div className="xs:col-span-2">
                  <label className="block text-xs font-bold mb-1">Quantity *</label>
                  <input type="number" name="productQuantity" value={singleFormData.productQuantity} onChange={handleSingleInputChange}
                    required min="0" placeholder="0"
                    className="w-full px-2.5 py-1.5 rounded-xl text-xs" />
                  {singleFormData.productQuantity !== '' && (
                    <span className={`inline-block mt-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold ${getStockStatus(singleFormData.productQuantity).color}`}>
                      {getStockStatus(singleFormData.productQuantity).text}
                    </span>
                  )}
                </div>
              </div>

              <button type="submit" disabled={loading}
                className="w-full py-2.5 px-4 rounded-xl bg-primary text-white text-sm font-black transition cursor-pointer disabled:opacity-50">
                {loading ? 'Creating...' : 'Add Stock Item'}
              </button>
            </form>
          </div>
        )}

        {/* Bulk Stock Form */}
        {creationMode === 'bulk' && (
          <div className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden">
            <div className="bg-primary px-4 py-2.5 border-b-2 border-accent flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
              <h2 className="text-xs sm:text-sm font-black text-white">Bulk Stock ({bulkStocks.length} items)</h2>
              <div className="flex gap-2 w-full sm:w-auto">
                <button type="button" onClick={() => setShowCsvImport(true)}
                  className="flex-1 sm:flex-none px-3 py-1 bg-accent text-black border border-black rounded-xl text-xs font-black cursor-pointer">
                  📄 CSV
                </button>
                <button type="button" onClick={addBulkRow}
                  className="flex-1 sm:flex-none px-3 py-1 bg-black text-white border border-accent rounded-xl text-xs font-black cursor-pointer">
                  + Row
                </button>
              </div>
            </div>

            {showCsvImport && (
              <div className="p-3 bg-surface border-b border-[var(--border-main)]">
                <div className="flex justify-between items-center mb-2">
                  <h3 className="text-xs font-black">Import CSV</h3>
                  <button onClick={() => { setShowCsvImport(false); setCsvText(''); }} className="px-2 py-0.5 rounded-xl bg-black text-white border border-accent text-xs font-bold cursor-pointer">✕</button>
                </div>
                <div className="mb-2 p-2.5 bg-accent text-black border border-black rounded-xl text-xs overflow-x-auto">
                  <code className="font-bold text-xs break-all">productName,productCategory,productColor,productPurchasePrice,productQuantity</code>
                </div>
                <textarea value={csvText} onChange={(e) => setCsvText(e.target.value)} rows="5"
                  placeholder="Paste CSV data..."
                  className="w-full px-2.5 py-1.5 rounded-xl text-xs font-mono" />
                <div className="flex flex-col xs:flex-row justify-end gap-2 mt-2">
                  <button onClick={() => { setShowCsvImport(false); setCsvText(''); }}
                    className="w-full xs:w-auto px-3 py-1.5 bg-surface text-[var(--text-main)] border border-[var(--border-main)] rounded-xl text-xs font-bold cursor-pointer">
                    Cancel
                  </button>
                  <button onClick={handleCsvImport}
                    className="w-full xs:w-auto px-3 py-1.5 bg-primary text-white rounded-xl text-xs font-bold cursor-pointer">
                    Import
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={handleBulkSubmit} className="p-4">
              <div className="space-y-3">
                {bulkStocks.map((stock, index) => (
                  <div key={index} className="bg-surface rounded-xl p-3 border border-[var(--border-main)]">
                    <div className="flex justify-between items-center mb-2">
                      <span className="px-2 py-0.5 rounded-full bg-primary text-white text-xs font-bold">#{index + 1}</span>
                      {bulkStocks.length > 1 && (
                        <button type="button" onClick={() => removeBulkRow(index)} className="px-2 py-0.5 rounded-xl bg-black text-white border border-accent text-xs font-bold cursor-pointer">
                          ✕
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 xs:grid-cols-2 md:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-xs font-bold mb-0.5">Name *</label>
                        <input type="text" name="productName" value={stock.productName || ''} onChange={(e) => handleBulkInputChange(index, e)}
                          required placeholder="Name" className="w-full px-2 py-1.5 rounded-xl text-xs" />
                      </div>
                      <div>
                        <label className="block text-xs font-bold mb-0.5">Category *</label>
                        <input type="text" name="productCategory" value={stock.productCategory || ''} onChange={(e) => handleBulkInputChange(index, e)}
                          required placeholder="Category" className="w-full px-2 py-1.5 rounded-xl text-xs" />
                      </div>
                      <div>
                        <label className="block text-xs font-bold mb-0.5">Color *</label>
                        <input type="text" name="productColor" value={stock.productColor || ''} onChange={(e) => handleBulkInputChange(index, e)}
                          required placeholder="Color" className="w-full px-2 py-1.5 rounded-xl text-xs" />
                      </div>
                      <div>
                        <label className="block text-xs font-bold mb-0.5">Price (Rs.) *</label>
                        <input type="number" name="productPurchasePrice" value={stock.productPurchasePrice || ''} onChange={(e) => handleBulkInputChange(index, e)}
                          required min="0" step="0.01" placeholder="0.00" className="w-full px-2 py-1.5 rounded-xl text-xs" />
                      </div>
                      <div>
                        <label className="block text-xs font-bold mb-0.5">Qty *</label>
                        <input type="number" name="productQuantity" value={stock.productQuantity || ''} onChange={(e) => handleBulkInputChange(index, e)}
                          required min="0" placeholder="0" className="w-full px-2 py-1.5 rounded-xl text-xs" />
                        {stock.productQuantity !== '' && (
                          <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-xs font-bold ${getStockStatus(stock.productQuantity).color}`}>
                            {getStockStatus(stock.productQuantity).text}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-3 text-center">
                <button type="button" onClick={addBulkRow}
                  className="inline-flex items-center px-3 py-1.5 border-2 border-dashed border-[var(--border-main)] rounded-xl text-xs font-bold cursor-pointer">
                  + Add Another Item
                </button>
              </div>

              <div className="mt-4 pt-3 border-t border-[var(--border-main)]">
                <button type="submit" disabled={loading}
                  className="w-full py-2.5 px-4 rounded-xl bg-primary text-white text-sm font-black transition cursor-pointer disabled:opacity-50">
                  {loading ? `Creating ${bulkStocks.length} items...` : `Add ${bulkStocks.length} Item${bulkStocks.length > 1 ? 's' : ''}`}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      <style jsx='true'>{`
        @media (min-width: 480px) {
          .xs\\:grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .xs\\:col-span-2 { grid-column: span 2 / span 2; }
          .xs\\:flex-row { flex-direction: row; }
          .xs\\:w-auto { width: auto; }
          .xs\\:space-y-0 > * + * { margin-top: 0; }
          .xs\\:space-x-3 > * + * { margin-left: 0.75rem; }
          .xs\\:flex-none { flex: none; }
        }
      `}</style>
    </div>
  );
};

export default StockCreate;

// EmployeeUpdate.jsx - Employee Modification Component
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../services/api';

const EmployeeUpdate = () => {
  const [employees, setEmployees] = useState([]);
  const [stocks, setStocks] = useState([]);
  const [fetchLoading, setFetchLoading] = useState(true);
  const [updateLoading, setUpdateLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [formData, setFormData] = useState({
    employeeCategory: '',
    employeeName: '',
    employeeAddress: '',
    employeeMobileNumber: '',
    employeeCommission: []
  });

  useEffect(() => {
    fetchEmployees();
    fetchStocks();
  }, []);

  const fetchEmployees = async () => {
    try {
      setFetchLoading(true);
      const response = await axios.get(`${API_BASE_URL}/employee`);
      setEmployees(response.data.data || response.data || []);
    } catch (error) {
      console.error('Error fetching employees:', error);
      setError('Failed to load employees.');
    } finally {
      setFetchLoading(false);
    }
  };

  const fetchStocks = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/stock`);
      setStocks(response.data.data || response.data || []);
    } catch (error) {
      console.error('Error fetching stocks:', error);
    }
  };

  const getUniqueProductNames = () => {
    const names = stocks.map(stock => stock.productName);
    return [...new Set(names)].filter(Boolean).sort();
  };

  const getCategoriesForProduct = (productName) => {
    if (!productName) return [];
    return [...new Set(stocks.filter(s => s.productName === productName).map(s => s.productCategory))].filter(Boolean).sort();
  };

  const getSelectedProductNames = () => {
    return formData.employeeCommission
      .filter(comm => comm.productName)
      .map(comm => comm.productName);
  };

  const getAvailableProductNames = () => {
    const selected = getSelectedProductNames();
    return getUniqueProductNames().filter(name => !selected.includes(name));
  };

  const handleSelectEmployee = (employee) => {
    setSelectedEmployee(employee);
    setFormData({
      employeeCategory: employee.employeeCategory || '',
      employeeName: employee.employeeName || '',
      employeeAddress: employee.employeeAddress || '',
      employeeMobileNumber: employee.employeeMobileNumber || '',
      employeeCommission: employee.employeeCommission ? employee.employeeCommission.map(comm => ({
        productId: comm.productId || '',
        productName: comm.productName || '',
        commissionAmount: comm.commissionAmount || '',
        categoryPrices: comm.categoryPrices && comm.categoryPrices.length > 0
          ? comm.categoryPrices.map(cp => ({
              productCategory: cp.productCategory || '',
              productSalePrice: cp.productSalePrice ?? ''
            }))
          : getCategoriesForProduct(comm.productName).map(cat => ({
              productCategory: cat,
              productSalePrice: comm.productSalePrice ?? ''
            })),
        deliveryMethod: comm.deliveryMethod || '',
        deliveryCharges: comm.deliveryCharges && comm.deliveryCharges.length > 0
          ? comm.deliveryCharges.map(t => ({
              minQuantity: t.minQuantity || 1,
              maxQuantity: t.maxQuantity || 1,
              charges: t.charges ?? ''
            }))
          : [{ minQuantity: 1, maxQuantity: 1, charges: '' }]
      })) : []
    });
    setError(null);
    setSuccess(null);
    setTimeout(() => {
      document.getElementById('updateForm')?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const addCommission = () => {
    const available = getAvailableProductNames();
    if (available.length === 0) {
      setError('All products have been assigned a commission rate.');
      return;
    }
    setFormData(prev => ({
      ...prev,
      employeeCommission: [
        ...prev.employeeCommission,
        {
          productId: '', productName: '', commissionAmount: '',
          categoryPrices: [],
          deliveryMethod: '',
          deliveryCharges: [{ minQuantity: 1, maxQuantity: 1, charges: '' }]
        }
      ]
    }));
  };

  const removeCommission = (index) => {
    setFormData(prev => ({
      ...prev,
      employeeCommission: prev.employeeCommission.filter((_, i) => i !== index)
    }));
  };

  const handleCommissionChange = (index, field, value) => {
    const updatedCommissions = [...formData.employeeCommission];
    if (field === 'productName') {
      const selectedStock = stocks.find(stock => stock.productName === value);
      const cats = getCategoriesForProduct(value);
      updatedCommissions[index] = {
        ...updatedCommissions[index],
        productName: value,
        productId: selectedStock ? selectedStock._id : '',
        categoryPrices: cats.map(cat => ({ productCategory: cat, productSalePrice: '' }))
      };
    } else {
      updatedCommissions[index] = { ...updatedCommissions[index], [field]: value };
    }
    setFormData(prev => ({ ...prev, employeeCommission: updatedCommissions }));
  };

  const handleCategoryPriceChange = (commissionIndex, catIndex, value) => {
    const updatedCommissions = [...formData.employeeCommission];
    updatedCommissions[commissionIndex].categoryPrices[catIndex] = {
      ...updatedCommissions[commissionIndex].categoryPrices[catIndex],
      productSalePrice: value
    };
    setFormData(prev => ({ ...prev, employeeCommission: updatedCommissions }));
  };

  const addDeliveryTier = (commissionIndex) => {
    const updatedCommissions = [...formData.employeeCommission];
    const tiers = updatedCommissions[commissionIndex].deliveryCharges || [];
    const lastTier = tiers[tiers.length - 1];
    const nextMin = lastTier ? (parseInt(lastTier.maxQuantity) || 0) + 1 : 1;
    updatedCommissions[commissionIndex].deliveryCharges = [
      ...tiers,
      { minQuantity: nextMin, maxQuantity: nextMin, charges: '' }
    ];
    setFormData(prev => ({ ...prev, employeeCommission: updatedCommissions }));
  };

  const removeDeliveryTier = (commissionIndex, tierIndex) => {
    const updatedCommissions = [...formData.employeeCommission];
    updatedCommissions[commissionIndex].deliveryCharges = updatedCommissions[commissionIndex]
      .deliveryCharges.filter((_, i) => i !== tierIndex);
    setFormData(prev => ({ ...prev, employeeCommission: updatedCommissions }));
  };

  const handleDeliveryTierChange = (commissionIndex, tierIndex, field, value) => {
    const updatedCommissions = [...formData.employeeCommission];
    updatedCommissions[commissionIndex].deliveryCharges[tierIndex] = {
      ...updatedCommissions[commissionIndex].deliveryCharges[tierIndex],
      [field]: value
    };
    setFormData(prev => ({ ...prev, employeeCommission: updatedCommissions }));
  };

  const hasChanges = () => {
    if (!selectedEmployee) return false;
    return true;
  };

  const handleUpdateEmployee = async (e) => {
    e.preventDefault();
    if (!selectedEmployee) { setError('Please select an employee'); return; }

    const validCommissions = formData.employeeCommission.filter(
      comm => comm.productName && comm.commissionAmount && parseFloat(comm.commissionAmount) > 0
    );

    for (const comm of validCommissions) {
      if (!comm.categoryPrices || comm.categoryPrices.length === 0) {
        setError(`Please add category prices for "${comm.productName}"`);
        return;
      }
      for (const cp of comm.categoryPrices) {
        if (cp.productSalePrice === '' || cp.productSalePrice === null || parseFloat(cp.productSalePrice) < 0) {
          setError(`Please enter valid price for "${comm.productName} - ${cp.productCategory}"`);
          return;
        }
      }
    }

    setUpdateLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const updateData = {
        employeeCategory: formData.employeeCategory,
        employeeName: formData.employeeName,
        employeeAddress: formData.employeeAddress,
        employeeMobileNumber: formData.employeeMobileNumber,
        employeeCommission: validCommissions.map(comm => ({
          productId: comm.productId,
          productName: comm.productName,
          commissionAmount: parseFloat(comm.commissionAmount),
          categoryPrices: comm.categoryPrices.map(cp => ({
            productCategory: cp.productCategory,
            productSalePrice: parseFloat(cp.productSalePrice) || 0
          })),
          deliveryMethod: comm.deliveryMethod || '',
          deliveryCharges: (comm.deliveryCharges || [])
            .filter(t => t.charges !== '' && t.charges !== null)
            .map(t => ({
              minQuantity: parseInt(t.minQuantity),
              maxQuantity: parseInt(t.maxQuantity),
              charges: parseFloat(t.charges)
            }))
        }))
      };

      const response = await axios.put(`${API_BASE_URL}/employee/${selectedEmployee._id}`, updateData);
      setSuccess(response.data.message || 'Employee updated successfully!');
      setEmployees(prev => prev.map(emp => emp._id === selectedEmployee._id ? response.data.data : emp));
      setSelectedEmployee(response.data.data);
    } catch (error) {
      setError(error.response?.data?.message || 'Failed to update employee.');
    } finally {
      setUpdateLoading(false);
    }
  };

  const handleCancelUpdate = () => {
    setSelectedEmployee(null);
    setFormData({ employeeCategory: '', employeeName: '', employeeAddress: '', employeeMobileNumber: '', employeeCommission: [] });
    setError(null); setSuccess(null);
  };

  const clearMessages = () => { setError(null); setSuccess(null); };

  return (
    <div className="min-h-screen py-5 px-3 sm:px-4 lg:px-6 transition-colors">
      <div className="max-w-3xl mx-auto">
        <div className="text-center mb-5">
          <h1 className="text-xl font-black mb-1">UPDATE EMPLOYEE</h1>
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

        {/* Employee Selection */}
        <div className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden mb-4">
          <div className="bg-primary px-4 py-2.5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b-2 border-accent">
            <h2 className="text-sm font-black text-white">Select Employee</h2>
            <button onClick={fetchEmployees} className="px-3 py-1.5 bg-accent text-black border border-black rounded-xl text-xs font-bold cursor-pointer w-full sm:w-auto transition">🔄 Refresh</button>
          </div>
          <div className="p-3">
            {fetchLoading ? (
              <div className="flex justify-center py-6"><div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div></div>
            ) : employees.length === 0 ? (
              <div className="text-center py-6"><span className="text-2xl">👥</span><p className="mt-1 text-xs font-semibold">No employees available</p></div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-48 overflow-y-auto">
                {employees.map((employee) => {
                  const isSel = selectedEmployee?._id === employee._id;
                  return (
                    <button key={employee._id} onClick={() => handleSelectEmployee(employee)}
                      className={`flex items-center space-x-2 px-3 py-2 rounded-xl text-left transition duration-150 border-2 cursor-pointer ${
                        isSel ? 'bg-primary text-white border-accent' : 'bg-surface text-[var(--text-main)] border-[var(--border-main)] hover:bg-accent hover:text-black'
                      }`}>
                      <div className={`shrink-0 h-7 w-7 rounded-full flex items-center justify-center ${
                        isSel ? 'bg-accent text-black' : 'bg-primary text-white'
                      }`}>
                        <span className="font-bold text-xs">{employee.employeeName.charAt(0).toUpperCase()}</span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold truncate">{employee.employeeName}</p>
                        <p className="text-xs truncate">{employee.employeeCategory}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Update Form */}
        <div id="updateForm">
          {!selectedEmployee ? (
            <div className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden">
              <div className="text-center py-12"><span className="text-3xl">✏️</span><h3 className="mt-2 text-sm font-black">No Employee Selected</h3><p className="mt-1 text-xs">Select an employee above to update.</p></div>
            </div>
          ) : (
            <div className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden">
              <div className="bg-primary px-4 py-3 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b-2 border-accent">
                <div>
                  <h2 className="text-sm font-black text-white">Update Employee</h2>
                  <p className="text-white text-xs">Editing: {selectedEmployee.employeeName}</p>
                </div>
                <button onClick={handleCancelUpdate} className="px-3 py-1 bg-accent text-black border border-black rounded-xl text-xs font-bold w-full sm:w-auto cursor-pointer">Cancel</button>
              </div>

              <form onSubmit={handleUpdateEmployee} className="p-4 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold mb-1">Category *</label>
                    <input type="text" name="employeeCategory" value={formData.employeeCategory} onChange={handleInputChange} required
                      className="w-full px-2.5 py-1.5 rounded-xl text-xs" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Name *</label>
                    <input type="text" name="employeeName" value={formData.employeeName} onChange={handleInputChange} required
                      className="w-full px-2.5 py-1.5 rounded-xl text-xs" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Mobile *</label>
                    <input type="tel" name="employeeMobileNumber" value={formData.employeeMobileNumber} onChange={handleInputChange} required
                      className="w-full px-2.5 py-1.5 rounded-xl text-xs" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Address *</label>
                    <input type="text" name="employeeAddress" value={formData.employeeAddress} onChange={handleInputChange} required
                      className="w-full px-2.5 py-1.5 rounded-xl text-xs" />
                  </div>
                </div>

                {/* Commission Section */}
                <div className="border-t border-[var(--border-main)] pt-3">
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-2 gap-2">
                    <div>
                      <h3 className="text-xs font-black">Commission, Category Prices & Delivery</h3>
                      <p className="text-xs">{getAvailableProductNames().length} products available</p>
                    </div>
                    <button type="button" onClick={addCommission} disabled={getAvailableProductNames().length === 0}
                      className="inline-flex items-center px-3 py-1.5 bg-accent text-black border border-black rounded-xl disabled:opacity-50 disabled:cursor-not-allowed text-xs font-black w-full sm:w-auto justify-center cursor-pointer">
                      + Add Product
                    </button>
                  </div>

                  {formData.employeeCommission.length === 0 ? (
                    <div className="text-center py-6 bg-surface rounded-xl border-2 border-dashed border-[var(--border-main)]">
                      <p className="text-xs font-semibold">No commission rates added</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {formData.employeeCommission.map((commission, index) => {
                        const availableForThis = getUniqueProductNames().filter(
                          name => !getSelectedProductNames().includes(name) || name === commission.productName
                        );
                        return (
                          <div key={index} className="bg-surface rounded-xl p-3 border border-[var(--border-main)]">
                            <div className="flex justify-between items-center mb-2">
                              <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-primary text-white text-xs font-bold">{index + 1}</span>
                              <button type="button" onClick={() => removeCommission(index)} className="px-2 py-0.5 rounded-xl bg-black text-white border border-accent text-xs font-bold cursor-pointer">
                                ✕
                              </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label className="block text-xs font-bold mb-0.5">Product *</label>
                                <select value={commission.productName} onChange={(e) => handleCommissionChange(index, 'productName', e.target.value)} required
                                  className="w-full px-2 py-1.5 rounded-xl text-xs">
                                  <option value="">Select product</option>
                                  {availableForThis.map((name) => (<option key={name} value={name}>{name}</option>))}
                                </select>
                              </div>
                              <div>
                                <label className="block text-xs font-bold mb-0.5">Commission/Unit *</label>
                                <input type="number" value={commission.commissionAmount} onChange={(e) => handleCommissionChange(index, 'commissionAmount', e.target.value)} required min="0" step="0.01"
                                  className="w-full px-2 py-1.5 rounded-xl text-xs" />
                              </div>

                              <div className="sm:col-span-2">
                                <label className="block text-xs font-bold mb-0.5">
                                  Sale Price per Category *
                                </label>
                                {commission.categoryPrices && commission.categoryPrices.length > 0 ? (
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    {commission.categoryPrices.map((cp, catIdx) => (
                                      <div key={catIdx} className="flex items-center gap-2 bg-surface border border-[var(--border-main)] rounded-xl px-2.5 py-1.5">
                                        <span className="text-xs font-bold flex-1 truncate">{cp.productCategory}</span>
                                        <input type="number" value={cp.productSalePrice}
                                          onChange={(e) => handleCategoryPriceChange(index, catIdx, e.target.value)}
                                          required min="0" step="0.01" placeholder="0.00"
                                          className="w-24 px-1.5 py-1 rounded-xl text-xs" />
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  <p className="text-xs italic">Select a product to load its categories</p>
                                )}
                              </div>

                              <div>
                                <label className="block text-xs font-bold mb-0.5">Delivery Method *</label>
                                <select value={commission.deliveryMethod} onChange={(e) => handleCommissionChange(index, 'deliveryMethod', e.target.value)} required
                                  className="w-full px-2 py-1.5 rounded-xl text-xs">
                                  <option value="">Select method</option>
                                  <option value="TCS (Acc_No:560737)">TCS</option>
                                  <option value="M&P">M&P</option>
                                  <option value="P/O">P/O</option>
                                  <option value="By Hand">By Hand</option>
                                </select>
                              </div>
                            </div>

                            <div className="mt-3 border-t border-[var(--border-main)] pt-2">
                              <div className="flex justify-between items-center mb-1.5">
                                <label className="text-xs font-bold">Delivery Charges by Quantity</label>
                                <button type="button" onClick={() => addDeliveryTier(index)} className="px-2.5 py-1 rounded-xl bg-accent text-black border border-black text-xs font-bold cursor-pointer">+ Add Tier</button>
                              </div>
                              {commission.deliveryCharges && commission.deliveryCharges.length > 0 ? (
                                <div className="space-y-1.5">
                                  {commission.deliveryCharges.map((tier, tierIdx) => (
                                    <div key={tierIdx} className="flex items-center gap-1.5">
                                      <input type="number" value={tier.minQuantity} onChange={(e) => handleDeliveryTierChange(index, tierIdx, 'minQuantity', e.target.value)} min="1" placeholder="Min" className="w-16 px-1.5 py-1 rounded-xl text-xs" />
                                      <span className="text-xs font-bold">to</span>
                                      <input type="number" value={tier.maxQuantity} onChange={(e) => handleDeliveryTierChange(index, tierIdx, 'maxQuantity', e.target.value)} min="1" placeholder="Max" className="w-16 px-1.5 py-1 rounded-xl text-xs" />
                                      <span className="text-xs font-bold">qty →</span>
                                      <input type="number" value={tier.charges} onChange={(e) => handleDeliveryTierChange(index, tierIdx, 'charges', e.target.value)} min="0" step="0.01" placeholder="Charges" className="flex-1 px-1.5 py-1 rounded-xl text-xs" />
                                      <span className="text-xs font-bold">Rs.</span>
                                      {commission.deliveryCharges.length > 1 && (
                                        <button type="button" onClick={() => removeDeliveryTier(index, tierIdx)} className="px-1.5 py-0.5 rounded-xl bg-black text-white border border-accent text-xs font-bold cursor-pointer">
                                          ✕
                                        </button>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              ) : (<p className="text-xs italic">No delivery charges configured</p>)}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row space-y-2 sm:space-y-0 sm:space-x-3 pt-1">
                  <button type="button" onClick={handleCancelUpdate} disabled={updateLoading}
                    className="py-2 px-3 bg-surface text-[var(--text-main)] border border-[var(--border-main)] rounded-xl text-xs font-bold disabled:opacity-50 w-full sm:flex-1 cursor-pointer">Cancel</button>
                  <button type="submit" disabled={updateLoading || !hasChanges()}
                    className="py-2 px-3 rounded-xl bg-primary text-white text-xs font-black transition w-full sm:flex-1 cursor-pointer disabled:opacity-50">{updateLoading ? 'Updating...' : 'Update Employee'}</button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default EmployeeUpdate;

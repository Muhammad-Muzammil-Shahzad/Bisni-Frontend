// EmployeeDelete.jsx - Employee Removal Component
import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../services/api';

const EmployeeDelete = () => {
  const [employees, setEmployees] = useState([]);
  const [fetchLoading, setFetchLoading] = useState(true);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [selectedEmployees, setSelectedEmployees] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  useEffect(() => {
    fetchEmployees();
  }, []);

  const fetchEmployees = useCallback(async () => {
    try {
      setFetchLoading(true);
      setError(null);

      const response = await axios.get(`${API_BASE_URL}/employee`, { timeout: 10000 });
      const employeeData = response.data.data || response.data || [];
      setEmployees(employeeData);
      setSuccess(`Loaded ${employeeData.length} employee(s)`);
    } catch (error) {
      console.error('Error fetching employees:', error);
      let errorMessage = 'Failed to load employees.';
      if (error.response) {
        errorMessage = error.response.data?.message || `Server error (${error.response.status})`;
      } else if (error.request) {
        errorMessage = 'Cannot connect to server. Please check if backend is running.';
      } else {
        errorMessage = `Error: ${error.message}`;
      }
      setError(errorMessage);
    } finally {
      setFetchLoading(false);
    }
  }, []);

  const getUniqueCategories = () => {
    const categories = employees.map(emp => emp.employeeCategory);
    return ['all', ...new Set(categories)].filter(Boolean);
  };

  const getFilteredEmployees = () => {
    let filtered = [...employees];

    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(emp =>
        emp.employeeName?.toLowerCase().includes(term) ||
        emp.employeeCategory?.toLowerCase().includes(term) ||
        emp.employeeMobileNumber?.includes(term)
      );
    }

    if (categoryFilter !== 'all') {
      filtered = filtered.filter(emp => emp.employeeCategory === categoryFilter);
    }

    return filtered;
  };

  const filteredEmployees = getFilteredEmployees();

  const toggleEmployeeSelection = (employeeId) => {
    setSelectedEmployees(prev =>
      prev.includes(employeeId) ? prev.filter(id => id !== employeeId) : [...prev, employeeId]
    );
  };

  const handleDeleteClick = (employee) => {
    setSelectedEmployee(employee);
    setDeleteConfirm({ type: 'single', employee });
  };

  const handleBulkDeleteClick = () => {
    if (selectedEmployees.length === 0) {
      setError('Please select at least one employee to delete');
      return;
    }
    const selected = employees.filter(emp => selectedEmployees.includes(emp._id));
    setDeleteConfirm({ type: 'bulk', employees: selected, count: selected.length });
  };

  const executeDelete = async () => {
    if (!deleteConfirm) return;

    setDeleteLoading(true);
    setError(null);
    setSuccess(null);

    try {
      if (deleteConfirm.type === 'single') {
        const employeeId = deleteConfirm.employee._id;
        await axios.delete(`${API_BASE_URL}/employee/${employeeId}`, { timeout: 10000 });

        setSuccess(`"${deleteConfirm.employee.employeeName}" deleted successfully!`);
        setEmployees(prev => prev.filter(emp => emp._id !== employeeId));
        setSelectedEmployees(prev => prev.filter(id => id !== employeeId));

      } else if (deleteConfirm.type === 'bulk') {
        let deletedCount = 0;
        let failedCount = 0;
        const failedItems = [];

        for (const employee of deleteConfirm.employees) {
          try {
            await axios.delete(`${API_BASE_URL}/employee/${employee._id}`, { timeout: 10000 });
            deletedCount++;
          } catch (error) {
            failedCount++;
            failedItems.push(employee.employeeName);
          }
        }

        const deletedIds = deleteConfirm.employees.map(e => e._id);
        setEmployees(prev => prev.filter(emp => !deletedIds.includes(emp._id)));
        setSelectedEmployees([]);

        if (failedCount === 0) {
          setSuccess(`Successfully deleted ${deletedCount} employee(s)!`);
        } else {
          setSuccess(`Deleted ${deletedCount} employee(s). Failed: ${failedCount} (${failedItems.join(', ')})`);
        }
      }
    } catch (error) {
      let errorMessage = 'Failed to delete employee(s).';
      if (error.response) {
        if (error.response.status === 404) {
          errorMessage = 'Employee not found. They may have been already deleted.';
        } else {
          errorMessage = error.response.data?.message || `Server error (${error.response.status})`;
        }
      } else if (error.request) {
        errorMessage = 'Cannot connect to server. Please check if backend is running.';
      } else {
        errorMessage = `Error: ${error.message}`;
      }
      setError(errorMessage);
    } finally {
      setDeleteLoading(false);
      setDeleteConfirm(null);
      setSelectedEmployee(null);
    }
  };

  const clearMessages = () => { setError(null); setSuccess(null); };

  return (
    <div className="min-h-screen py-5 px-3 sm:px-4 lg:px-6 transition-colors">
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-5">
          <h1 className="text-xl font-black mb-1">DELETE EMPLOYEE</h1>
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

        {/* Search and Filters */}
        <div className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden mb-4">
          <div className="bg-primary px-4 py-2.5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b-2 border-accent">
            <h2 className="text-sm font-black text-white">
              Employee List ({filteredEmployees.length})
            </h2>
            <div className="flex items-center space-x-2 w-full sm:w-auto">
              {selectedEmployees.length > 0 && (
                <button onClick={handleBulkDeleteClick}
                  className="px-3 py-1.5 bg-accent text-black border border-black rounded-xl text-xs font-black w-full sm:w-auto cursor-pointer">
                  🗑️ Delete ({selectedEmployees.length})
                </button>
              )}
            </div>
          </div>

          <div className="p-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="relative">
                <input type="text" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search by name, category, mobile..."
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-xl text-xs" />
                <svg className="absolute left-2.5 top-2 h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-2 py-1.5 rounded-xl text-xs">
                <option value="all">All Categories</option>
                {getUniqueCategories().filter(c => c !== 'all').map(category => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Loading State */}
        {fetchLoading && (
          <div className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden">
            <div className="flex justify-center items-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          </div>
        )}

        {/* Empty State */}
        {!fetchLoading && employees.length === 0 && (
          <div className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden">
            <div className="text-center py-12">
              <span className="text-3xl">👥</span>
              <h3 className="mt-2 text-sm font-black">No Employees Found</h3>
              <p className="mt-1 text-xs">There are no employees to display.</p>
            </div>
          </div>
        )}

        {/* Employee Table */}
        {!fetchLoading && employees.length > 0 && (
          <>
            <div className="hidden sm:block bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="min-w-full border-collapse">
                  <thead>
                    <tr className="bg-primary text-white">
                      <th className="px-2.5 py-2.5 text-center w-10 text-white">
                        <input type="checkbox"
                          checked={selectedEmployees.length === filteredEmployees.length && filteredEmployees.length > 0}
                          onChange={() => {
                            if (selectedEmployees.length === filteredEmployees.length) {
                              setSelectedEmployees([]);
                            } else {
                              setSelectedEmployees(filteredEmployees.map(e => e._id));
                            }
                          }}
                          className="h-3.5 w-3.5 rounded cursor-pointer" />
                      </th>
                      <th className="px-3 py-2.5 text-left text-xs font-black uppercase text-white">Employee</th>
                      <th className="px-3 py-2.5 text-left text-xs font-black uppercase text-white">Category</th>
                      <th className="px-3 py-2.5 text-left text-xs font-black uppercase hidden md:table-cell text-white">Mobile</th>
                      <th className="px-3 py-2.5 text-right text-xs font-black uppercase w-20 text-white">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredEmployees.map((employee) => {
                      const isSelected = selectedEmployees.includes(employee._id);

                      return (
                        <tr key={employee._id}
                          className={`border-b border-[var(--border-main)] transition duration-150 ${isSelected ? 'bg-accent text-black' : ''}`}>
                          <td className="px-2.5 py-2.5 text-center">
                            <input type="checkbox" checked={isSelected}
                              onChange={() => toggleEmployeeSelection(employee._id)}
                              className="h-3.5 w-3.5 rounded cursor-pointer" />
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <div className="flex items-center">
                              <div className={`shrink-0 h-7 w-7 rounded-full flex items-center justify-center ${
                                isSelected ? 'bg-black text-white' : 'bg-primary text-white'
                              }`}>
                                <span className="font-bold text-xs">
                                  {employee.employeeName?.charAt(0)?.toUpperCase() || '?'}
                                </span>
                              </div>
                              <span className="ml-2 text-xs font-bold">{employee.employeeName}</span>
                            </div>
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap">
                            <span className="px-2 py-0.5 inline-flex text-xs font-bold rounded-full bg-accent text-black border border-black">
                              {employee.employeeCategory || 'N/A'}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap text-xs hidden md:table-cell">
                            {employee.employeeMobileNumber || 'N/A'}
                          </td>
                          <td className="px-3 py-2.5 whitespace-nowrap text-right">
                            <button onClick={() => handleDeleteClick(employee)}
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

              {filteredEmployees.length === 0 && (
                <div className="text-center py-8">
                  <span className="text-xl">🔍</span>
                  <p className="mt-1 text-xs font-semibold">No employees match your filters</p>
                  <button onClick={() => { setSearchTerm(''); setCategoryFilter('all'); }}
                    className="mt-2 px-3 py-1 rounded-xl bg-accent text-black border border-black text-xs font-bold cursor-pointer">Clear filters</button>
                </div>
              )}
            </div>

            {/* Mobile Card View */}
            <div className="sm:hidden space-y-3">
              {filteredEmployees.map((employee) => {
                const isSelected = selectedEmployees.includes(employee._id);

                return (
                  <div key={employee._id}
                    className={`rounded-2xl overflow-hidden border-2 transition ${
                      isSelected ? 'bg-accent text-black border-black' : 'bg-surface border-[var(--border-main)]'
                    }`}>
                    <div className="p-3">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <input type="checkbox" checked={isSelected}
                            onChange={() => toggleEmployeeSelection(employee._id)}
                            className="h-3.5 w-3.5 rounded cursor-pointer" />
                          <div className="shrink-0 h-7 w-7 rounded-full bg-primary text-white flex items-center justify-center">
                            <span className="font-bold text-xs">
                              {employee.employeeName?.charAt(0)?.toUpperCase() || '?'}
                            </span>
                          </div>
                          <span className="text-xs font-bold">{employee.employeeName}</span>
                        </div>
                        <button onClick={() => handleDeleteClick(employee)}
                          className="inline-flex items-center px-2.5 py-1 bg-black text-white border border-accent rounded-xl text-xs font-bold cursor-pointer">
                          🗑️ Del
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <span className="font-semibold">Category:</span>
                          <span className="ml-1 px-2 py-0.5 inline-flex text-xs font-bold rounded-full bg-accent text-black border border-black">
                            {employee.employeeCategory || 'N/A'}
                          </span>
                        </div>
                        <div>
                          <span className="font-semibold">Mobile:</span>
                          <span className="ml-1">{employee.employeeMobileNumber || 'N/A'}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              {filteredEmployees.length === 0 && (
                <div className="bg-surface rounded-2xl border border-[var(--border-main)] p-8 text-center">
                  <span className="text-xl">🔍</span>
                  <p className="mt-1 text-xs">No employees match your filters</p>
                  <button onClick={() => { setSearchTerm(''); setCategoryFilter('all'); }}
                    className="mt-2 px-3 py-1 rounded-xl bg-accent text-black border border-black text-xs font-bold cursor-pointer">Clear filters</button>
                </div>
              )}
            </div>

            {selectedEmployees.length > 0 && (
              <div className="bg-accent text-black border-2 border-black px-4 py-2.5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mt-3 rounded-2xl">
                <span className="text-xs font-black">
                  ⚠️ {selectedEmployees.length} selected for deletion
                </span>
                <div className="flex space-x-2 w-full sm:w-auto">
                  <button onClick={() => setSelectedEmployees([])}
                    className="px-3 py-1.5 bg-white text-black border border-black rounded-xl text-xs font-bold flex-1 sm:flex-none cursor-pointer">
                    Clear
                  </button>
                  <button onClick={handleBulkDeleteClick}
                    className="px-3 py-1.5 bg-black text-white border border-black rounded-xl text-xs font-bold flex-1 sm:flex-none cursor-pointer">
                    🗑️ Delete
                  </button>
                </div>
              </div>
            )}
          </>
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
                    <p className="text-xs text-center">Are you sure you want to delete this employee?</p>
                    {deleteConfirm.employee && (
                      <div className="mt-3 p-3 bg-surface border border-[var(--border-main)] rounded-xl">
                        <div className="flex items-center space-x-2.5">
                          <div className="shrink-0 h-10 w-10 bg-primary text-white rounded-full flex items-center justify-center">
                            <span className="font-bold text-sm">
                              {deleteConfirm.employee.employeeName?.charAt(0)?.toUpperCase() || '?'}
                            </span>
                          </div>
                          <div>
                            <h4 className="text-sm font-black">{deleteConfirm.employee.employeeName}</h4>
                            <p className="text-xs">
                              {deleteConfirm.employee.employeeCategory} • {deleteConfirm.employee.employeeMobileNumber}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="mt-3">
                    <p className="text-xs text-center">
                      You are about to delete <span className="font-black">{deleteConfirm.count} employee(s)</span>.
                    </p>
                    <div className="mt-3 max-h-36 overflow-y-auto space-y-1.5">
                      {deleteConfirm.employees.map((emp) => (
                        <div key={emp._id} className="flex justify-between items-center p-2 bg-surface border border-[var(--border-main)] rounded-xl text-xs">
                          <span className="font-bold">{emp.employeeName}</span>
                          <span>{emp.employeeCategory}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-3 p-2.5 bg-accent text-black border border-black rounded-xl">
                  <p className="text-xs font-bold">⚠️ This action cannot be undone. All employee data will be permanently removed.</p>
                </div>
              </div>

              <div className="px-4 py-3 border-t border-[var(--border-main)] flex flex-col sm:flex-row justify-end space-y-2 sm:space-y-0 sm:space-x-2">
                <button onClick={() => { setDeleteConfirm(null); setSelectedEmployee(null); }}
                  disabled={deleteLoading}
                  className="px-3 py-1.5 bg-surface text-[var(--text-main)] border border-[var(--border-main)] rounded-xl text-xs font-bold disabled:opacity-50 w-full sm:w-auto cursor-pointer">
                  Cancel
                </button>
                <button onClick={executeDelete} disabled={deleteLoading}
                  className="px-3 py-1.5 bg-black text-white border border-accent rounded-xl text-xs font-black disabled:opacity-50 w-full sm:w-auto cursor-pointer">
                  {deleteLoading ? 'Deleting...' : 'Delete Permanently'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default EmployeeDelete;

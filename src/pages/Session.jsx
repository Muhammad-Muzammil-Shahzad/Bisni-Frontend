// SessionManagement.jsx - Sales Session Lifecycle & Analytics Component
// ✅ Uses localhost / centralized API configuration
// ✅ Real-time active session timer, sales breakdown, session history, and CSV export
import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { API_BASE_URL } from '../services/api';
import { formatPKR, formatNumber } from '../utils/formatters';
import {
  formatPakistanTime,
  formatPakistanTimeShort,
  convertPktDateToUtc
} from '../utils/dateUtils';
import { exportToCSV } from '../utils/exportUtils';
import { THEME_COLORS } from '../theme';

const DEBUG = false;

const createDebugger = (componentName) => {
  return {
    log: () => {},
    error: (message, error) => {
      console.error(`[${componentName}][ERROR] ${message}`, {
        message: error?.message,
        response: error?.response?.data,
        status: error?.response?.status,
        stack: error?.stack
      });
    },
    groupStart: () => {},
    groupEnd: () => {},
  };
};

const debug = createDebugger('SessionMgmt');

const apiService = {
  fetchEmployees: async () => {
    debug.log('FETCH', 'Fetching employees...');
    const response = await axios.get(`${API_BASE_URL}/employee`, { timeout: 10000 });
    debug.log('SUCCESS', `Loaded ${response.data?.data?.length || 0} employees`);
    return response.data.data || [];
  },

  fetchAllInvoices: async () => {
    debug.log('FETCH', 'Fetching all invoices...');
    const response = await axios.get(`${API_BASE_URL}/invoice`, { timeout: 10000 });
    debug.log('SUCCESS', `Loaded ${response.data?.data?.length || 0} invoices`);
    return response.data.data || [];
  },

  fetchActiveSession: async () => {
    debug.log('FETCH', 'Fetching active session via /session...');
    try {
      const response = await axios.get(`${API_BASE_URL}/session`, { timeout: 10000 });
      const session = response.data.data || null;
      if (session) {
        debug.log('SUCCESS', `Active session found: ${session.sessionIdentifier || session._id}`, {
          status: session.sessionStatus,
          salesCount: session.salesDetails?.length || 0
        });
      } else {
        debug.log('INFO', 'No active session found (null data)');
      }
      return session;
    } catch (error) {
      if (error.response?.status === 404) {
        debug.log('INFO', 'No active session (404 response)');
        return null;
      }
      throw error;
    }
  },

  fetchAllSessions: async (page = 1, limit = 10, filterParams = {}) => {
    debug.log('FETCH', `Fetching sessions page ${page}`, filterParams);
    const params = new URLSearchParams();
    params.append('page', page);
    params.append('limit', limit);
    if (filterParams.status) params.append('status', filterParams.status);
    if (filterParams.startDate) params.append('startDate', filterParams.startDate);
    if (filterParams.endDate) params.append('endDate', filterParams.endDate);

    const response = await axios.get(`${API_BASE_URL}/sessions?${params.toString()}`, { timeout: 10000 });
    debug.log('SUCCESS', `Loaded ${response.data?.data?.length || 0} sessions`);
    return {
      sessions: response.data.data || [],
      pagination: response.data.pagination || null
    };
  },

  fetchSessionDetails: async (sessionId) => {
    debug.log('FETCH', `Fetching session details: ${sessionId}`);
    const response = await axios.get(`${API_BASE_URL}/session/details/${sessionId}`, { timeout: 10000 });
    debug.log('SUCCESS', 'Session details loaded');
    return response.data.data;
  },

  startSession: async () => {
    debug.log('ACTION', 'Starting new session...');
    const response = await axios.post(`${API_BASE_URL}/session/start`, {}, { timeout: 10000 });
    debug.log('SUCCESS', 'Session started', response.data.data);
    return response.data.data;
  },

  endSession: async () => {
    debug.log('ACTION', 'Ending current session...');
    const response = await axios.post(`${API_BASE_URL}/session/end`, {}, { timeout: 10000 });
    debug.log('SUCCESS', 'Session ended', response.data.data?.duration);
    return response.data.data;
  },

  deleteSession: async (sessionId) => {
    debug.log('ACTION', `Deleting session: ${sessionId}`);
    const response = await axios.delete(`${API_BASE_URL}/session/${sessionId}`, { timeout: 10000 });
    debug.log('SUCCESS', 'Session deleted');
    return response.data;
  },
};

const SessionManagement = () => {
  // ---------- STATE ----------
  const [activeSession, setActiveSession] = useState(null);
  const [allSessions, setAllSessions] = useState([]);
  const [allInvoices, setAllInvoices] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [selectedSession, setSelectedSession] = useState(null);
  const [sessionDetails, setSessionDetails] = useState(null);
  const [selectedSessionInvoices, setSelectedSessionInvoices] = useState([]);
  const [loading, setLoading] = useState(false);
  const [fetchLoading, setFetchLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [endConfirm, setEndConfirm] = useState(false);
  const [timer, setTimer] = useState(null);
  const [activeTab, setActiveTab] = useState('active');
  const [showDebug, setShowDebug] = useState(false);

  const [pagination, setPagination] = useState({
    currentPage: 1, totalPages: 1, totalSessions: 0, limit: 10
  });
  const [filters, setFilters] = useState({ status: '', startDate: '', endDate: '' });

  // ---------- ERROR HANDLER ----------
  const handleError = useCallback((error, fallbackMessage = 'An error occurred') => {
    let message = fallbackMessage;

    if (error.response) {
      const { status, data } = error.response;
      debug.error(`Server error (${status})`, error);

      switch (status) {
        case 400: message = data?.message || 'Invalid request. Please check your input.'; break;
        case 404: message = data?.message || 'Resource not found.'; break;
        case 500: message = 'Server error. Please try again later.'; break;
        default: message = data?.message || `Error (${status})`;
      }
    } else if (error.request) {
      debug.error('Network error - no response', error);
      message = 'Cannot connect to server. Please check if backend is running on port 5000.';
    } else {
      debug.error('Request setup error', error);
      message = error.message || fallbackMessage;
    }

    setError(message);
    return message;
  }, []);

  // ---------- DATA FETCHING ----------
  const loadInitialData = useCallback(async () => {
    debug.groupStart('Initial Data Load');
    setFetchLoading(true);
    setError(null);

    try {
      const [employeesData, invoicesData, sessionData, sessionsResult] = await Promise.all([
        apiService.fetchEmployees(),
        apiService.fetchAllInvoices(),
        apiService.fetchActiveSession(),
        apiService.fetchAllSessions(1, pagination.limit, filters),
      ]);

      setEmployees(employeesData);
      setAllInvoices(invoicesData);

      if (sessionData && sessionData.sessionStatus === 'Active') {
        debug.log('STATE', 'Setting active session', { id: sessionData._id, status: sessionData.sessionStatus });
        setActiveSession(sessionData);
      } else {
        debug.log('STATE', 'No active session - clearing state');
        setActiveSession(null);
      }

      setAllSessions(sessionsResult.sessions);
      if (sessionsResult.pagination) setPagination(sessionsResult.pagination);

      debug.log('SUCCESS', 'All initial data loaded successfully');
    } catch (error) {
      handleError(error, 'Failed to load initial data');
    } finally {
      setFetchLoading(false);
      debug.groupEnd();
    }
  }, [pagination.limit, filters, handleError]);

  useEffect(() => {
    loadInitialData();
  }, []);

  // ---------- TIMER ----------
  useEffect(() => {
    if (!activeSession || activeSession.sessionStatus !== 'Active') {
      debug.log('TIMER', 'No active session for timer');
      return;
    }

    debug.log('TIMER', 'Starting session timer');
    const interval = setInterval(() => {
      if (activeSession?.sessionStartDateTime) {
        const duration = new Date() - new Date(activeSession.sessionStartDateTime);
        setTimer({
          days: Math.floor(duration / 86400000),
          hours: Math.floor((duration % 86400000) / 3600000),
          minutes: Math.floor((duration % 3600000) / 60000),
          seconds: Math.floor((duration % 60000) / 1000)
        });
      }
    }, 1000);

    return () => {
      debug.log('TIMER', 'Clearing session timer');
      clearInterval(interval);
    };
  }, [activeSession]);

  // ---------- COMPUTED VALUES ----------
  const getActiveSessionInvoices = useCallback(() => {
    if (!activeSession?._id) {
      debug.log('FILTER', 'No active session ID, returning empty');
      return [];
    }
    const filtered = allInvoices.filter(inv => {
      const match = inv.sessionId === activeSession._id;
      return match;
    });
    debug.log('FILTER', `Active session invoices: ${filtered.length}/${allInvoices.length}`, {
      activeSessionId: activeSession._id,
      firstFewInvoiceSessionIds: allInvoices.slice(0, 5).map(inv => inv.sessionId)
    });
    return filtered;
  }, [activeSession, allInvoices]);

  const getInvoicesForSession = useCallback((session) => {
    if (!session?._id) return [];
    const filtered = allInvoices.filter(inv => inv.sessionId === session._id);
    debug.log('FILTER', `Session ${session.sessionIdentifier || session._id} invoices: ${filtered.length}`);
    return filtered;
  }, [allInvoices]);

  const sessionHasInvoices = useCallback((session) => {
    if (!session?._id) return false;
    return getInvoicesForSession(session).length > 0;
  }, [getInvoicesForSession]);

  const calculateInvoiceCommission = useCallback((invoice) => {
    if (!invoice) return 0;
    const emp = employees.find(e => e.employeeName === invoice.employeeName);
    if (!emp?.employeeCommission?.length) return 0;

    return invoice.products?.reduce((total, p) => {
      const comm = emp.employeeCommission.find(c => c.productName === p.productName);
      return total + (comm ? comm.commissionAmount * (p.productQuantity || 0) : 0);
    }, 0) || 0;
  }, [employees]);

  const computeStats = useCallback((invoices) => {
    if (!invoices?.length) return { totalSales: 0, totalItemsSold: 0, totalCommission: 0, employeeCount: 0 };

    const totalSales = invoices.reduce((sum, inv) => sum + (inv.grandTotalAmount || 0), 0);

    const totalItemsSold = invoices.reduce((sum, inv) =>
      sum + (inv.products || []).reduce((s, p) => s + (p.productQuantity || 0), 0), 0);

    let totalCommission = 0;
    const uniqueEmployees = new Set();

    invoices.forEach(inv => {
      uniqueEmployees.add(inv.employeeName);
      totalCommission += calculateInvoiceCommission(inv);
    });

    return { totalSales, totalItemsSold, totalCommission, employeeCount: uniqueEmployees.size };
  }, [calculateInvoiceCommission]);

  const activeSessionInvoices = getActiveSessionInvoices();
  const activeStats = computeStats(activeSessionInvoices);
  const selectedStats = computeStats(selectedSessionInvoices);

  // ---------- ACTIONS ----------
  const refreshData = useCallback(async () => {
    debug.log('ACTION', 'Refreshing data...');
    try {
      const [sessionData, invoicesData] = await Promise.all([
        apiService.fetchActiveSession(),
        apiService.fetchAllInvoices(),
      ]);

      if (sessionData && sessionData.sessionStatus === 'Active') {
        setActiveSession(sessionData);
      } else {
        setActiveSession(null);
      }

      setAllInvoices(invoicesData);
      setSuccess('Data refreshed');
    } catch (error) {
      handleError(error, 'Failed to refresh data');
    }
  }, [handleError]);

  const handleStartSession = async () => {
    setLoading(true); setError(null); setSuccess(null);
    try {
      const session = await apiService.startSession();
      setActiveSession(session);
      setSuccess(`Session ${session.sessionIdentifier || 'started'} successfully!`);

      const result = await apiService.fetchAllSessions(pagination.currentPage, pagination.limit, filters);
      setAllSessions(result.sessions);
      if (result.pagination) setPagination(result.pagination);
    } catch (error) {
      handleError(error, 'Failed to start session');
    } finally { setLoading(false); }
  };

  const handleEndSession = async () => {
    setLoading(true); setError(null); setSuccess(null);
    try {
      const result = await apiService.endSession();
      const dur = result?.duration;
      setSuccess(`Session ended! Duration: ${dur?.hours || 0}h ${dur?.minutes || 0}m`);

      setActiveSession(null);
      setTimer(null);
      setEndConfirm(false);

      const [sessionList, invoices] = await Promise.all([
        apiService.fetchAllSessions(pagination.currentPage, pagination.limit, filters),
        apiService.fetchAllInvoices(),
      ]);
      setAllSessions(sessionList.sessions);
      if (sessionList.pagination) setPagination(sessionList.pagination);
      setAllInvoices(invoices);
    } catch (error) {
      handleError(error, 'Failed to end session');
    } finally { setLoading(false); }
  };

  const handleViewSession = async (sessionId) => {
    setLoading(true); setError(null);
    try {
      const details = await apiService.fetchSessionDetails(sessionId);
      setSessionDetails(details);
      setSelectedSession(details);

      const session = allSessions.find(s => s._id === sessionId);
      const invoices = session ? getInvoicesForSession(session) : [];
      setSelectedSessionInvoices(invoices);

      debug.log('INFO', `Viewing session ${sessionId}: ${invoices.length} invoices found`);
    } catch (error) {
      handleError(error, 'Failed to load session details');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteSession = async (sessionId) => {
    setLoading(true); setError(null); setSuccess(null);
    try {
      await apiService.deleteSession(sessionId);
      setSuccess('Session deleted successfully!');
      setAllSessions(prev => prev.filter(s => s._id !== sessionId));
      setDeleteConfirm(null); setSessionDetails(null);
      setSelectedSession(null); setSelectedSessionInvoices([]);

      const result = await apiService.fetchAllSessions(pagination.currentPage, pagination.limit, filters);
      setAllSessions(result.sessions);
      if (result.pagination) setPagination(result.pagination);
    } catch (error) {
      handleError(error, 'Failed to delete session');
    } finally { setLoading(false); }
  };

  // ✅ FIXED: Convert PKT dates to UTC before sending to backend
  const handleFetchSessions = async (page = 1, filterParams = filters) => {
    setFetchLoading(true); setError(null);
    try {
      const processedFilters = { ...filterParams };

      // Convert date filters from PKT to UTC
      if (filterParams.startDate) {
        processedFilters.startDate = convertPktDateToUtc(filterParams.startDate, false);
      }
      if (filterParams.endDate) {
        processedFilters.endDate = convertPktDateToUtc(filterParams.endDate, true);
      }

      const result = await apiService.fetchAllSessions(page, pagination.limit, processedFilters);
      setAllSessions(result.sessions);
      if (result.pagination) setPagination(result.pagination);
    } catch (error) {
      handleError(error, 'Failed to load sessions');
    } finally { setFetchLoading(false); }
  };

  // ---------- RENDER HELPERS ----------
  /**
   * Formats currency amounts with commas
   */
  const formatCurrency = (amount) =>
    new Intl.NumberFormat('en-PK', { maximumFractionDigits: 0 }).format(amount || 0);

  /**
   * Exports sessions history list to CSV.
   */
  const handleExportSessionsCSV = () => {
    if (!sessions.length) {
      setError('No session records available to export');
      return;
    }
    const columns = [
      { label: 'Session Identifier', key: (s) => s.sessionIdentifier || s._id },
      { label: 'Status', key: 'sessionStatus' },
      { label: 'Start Time (PKT)', key: (s) => formatPakistanTimeShort(s.sessionStartDateTime) },
      { label: 'End Time (PKT)', key: (s) => s.sessionEndDateTime ? formatPakistanTimeShort(s.sessionEndDateTime) : 'Active' },
      { label: 'Duration', key: (s) => getSessionDuration(s) },
      { label: 'Total Revenue (Rs.)', key: 'totalSales' },
      { label: 'Total Items Sold', key: 'totalItemsSold' },
      { label: 'Total Commission (Rs.)', key: 'totalCommission' }
    ];
    exportToCSV('sessions_history.csv', columns, sessions);
  };

  // ✅ FIXED: Use Pakistan Standard Time
  const formatDate = (dateString) => {
    return formatPakistanTimeShort(dateString);
  };

  const formatTimerValue = (value) => value < 10 ? `0${value}` : value;

  const getSessionDuration = (session) => {
    if (session?.duration) {
      const { days, hours, minutes } = session.duration;
      if (days > 0) return `${days}d ${hours}h ${minutes}m`;
      if (hours > 0) return `${hours}h ${minutes}m`;
      return `${minutes}m`;
    }
    if (session?.sessionEndDateTime && session?.sessionStartDateTime) {
      const duration = new Date(session.sessionEndDateTime) - new Date(session.sessionStartDateTime);
      const hours = Math.floor(duration / 3600000);
      const minutes = Math.floor((duration % 3600000) / 60000);
      if (hours > 0) return `${hours}h ${minutes}m`;
      return `${minutes}m`;
    }
    return 'Active';
  };

  const clearMessages = () => { setError(null); setSuccess(null); };

  const handlePrintInvoices = (invoices, stats, title) => {
    if (!invoices?.length) { setError('No invoices to print'); return; }
    const fc = (a) => (a || 0).toFixed(2);
    // ✅ FIXED: Use Pakistan Standard Time in print
    const fd = (ds) => {
      if (!ds) return 'N/A';
      return new Date(ds).toLocaleString('en-PK', {
        timeZone: 'Asia/Karachi',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
    };

    const rows = invoices.map((inv, i) => {
      const comm = calculateInvoiceCommission(inv);
      return `<tr><td style="text-align:center;">${i+1}</td><td>${inv.invoiceId}</td><td>${inv.customerName}</td><td>${inv.customerMobileNumber1}</td><td>${inv.employeeName}</td><td style="text-align:right;">Rs. ${fc(inv.grandTotalAmount)}</td><td style="text-align:right;">Rs. ${fc(comm)}</td></tr>`;
    }).join('');

    const es = {};
    invoices.forEach(inv => {
      if (!es[inv.employeeName]) es[inv.employeeName] = { total: 0, commission: 0 };
      es[inv.employeeName].total += inv.grandTotalAmount || 0;
      es[inv.employeeName].commission += calculateInvoiceCommission(inv);
    });
    const eRows = Object.entries(es).map(([n, d]) => `<tr><td>${n}</td><td style="text-align:right;">Rs. ${fc(d.total)}</td><td style="text-align:right;">Rs. ${fc(d.commission)}</td></tr>`).join('');

    const { primary, accent, white, black } = THEME_COLORS;
    const html = `<!DOCTYPE html><html><head><title>${title}</title><style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:'Segoe UI',sans-serif;padding:20px;background:${white};color:${black};max-width:900px;margin:0 auto}.header{text-align:center;background:${primary};color:${white};border-bottom:4px solid ${accent};padding:14px;margin-bottom:18px;border-radius:12px}.header h1{color:${white};font-size:22px}.header p{margin:4px 0;color:${white};font-size:12px}.section{margin-bottom:16px}.section h3{color:${black};border-bottom:2px solid ${primary};padding-bottom:4px;font-size:13px;margin-bottom:6px;text-transform:uppercase}table{width:100%;border-collapse:collapse;margin-top:6px}th{background:${primary};padding:7px 8px;text-align:left;font-size:10px;font-weight:700;text-transform:uppercase;border-bottom:2px solid ${accent};color:${white}}td{padding:6px 8px;border-bottom:1px solid ${primary};font-size:12px;color:${black}}.grand-total{font-weight:700;font-size:14px;border-top:2px solid ${primary};color:${black}}.footer{text-align:center;margin-top:20px;font-size:10px;color:${black};border-top:1px solid ${primary};padding-top:10px}@media print{body{padding:8px;max-width:100%}}@page{size:A4;margin:8mm}</style></head><body><div class="header"><h1>${title}</h1><p>Invoices: ${invoices.length} | ${fd(new Date().toISOString())}</p></div><div class="section"><h3>All Invoices</h3><table><thead><tr><th style="text-align:center;width:25px">#</th><th>Invoice ID</th><th>Customer</th><th>Mobile</th><th>Employee</th><th style="text-align:right">Total</th><th style="text-align:right">Commission</th></tr></thead><tbody>${rows}</tbody><tfoot><tr class="grand-total"><td colspan="5" style="text-align:right">Totals:</td><td style="text-align:right">Rs. ${fc(stats.totalSales)}</td><td style="text-align:right">Rs. ${fc(stats.totalCommission)}</td></tr></tfoot></table></div><div class="section"><h3>Employee Summary</h3><table><thead><tr><th>Employee</th><th style="text-align:right">Total</th><th style="text-align:right">Commission</th></tr></thead><tbody>${eRows}</tbody></table></div><div class="footer"><p>Sales Management System</p></div><script>window.onload=function(){window.print()}</script></body></html>`;

    const pw = window.open('', '_blank');
    if (!pw) { setError('Please allow popups'); return; }
    pw.document.write(html); pw.document.close();
  };

  // ==================== RENDER ====================
  return (
    <div className="min-h-screen py-4 px-2 sm:px-4 lg:px-6 transition-colors">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-5">
          <h1 className="text-lg sm:text-xl font-black mb-1">SESSION MANAGEMENT</h1>
        </div>

        {/* Debug Panel */}
        {showDebug && (
          <div className="mb-4 bg-black text-white rounded-2xl border-2 border-accent overflow-hidden font-mono text-xs">
            <div className="bg-primary px-4 py-2 flex justify-between items-center border-b border-accent">
              <h3 className="text-white font-bold text-xs">Debug Info</h3>
              <button onClick={() => setShowDebug(false)} className="px-2 py-0.5 rounded-xl bg-accent text-black font-bold cursor-pointer">✕</button>
            </div>
            <div className="p-3 max-h-40 overflow-y-auto space-y-1">
              <p className="text-white break-all">Active Session: {activeSession ? `${activeSession.sessionIdentifier || activeSession._id?.slice(-8)} (${activeSession.sessionStatus})` : '❌ None'}</p>
              <p className="text-white">All Invoices in DB: {allInvoices.length}</p>
              <p className="text-white">Active Session Invoices: {activeSessionInvoices.length}</p>
              <p className="text-white">Employees: {employees.length}</p>
              <p className="text-white">All Sessions: {allSessions.length}</p>
              <p className="text-white">Active Tab: {activeTab}</p>
              <p className="text-white">Open browser console (F12) for detailed logs</p>
            </div>
          </div>
        )}

        {/* Messages */}
        {error && (
          <div className="mb-3 bg-black text-white border-2 border-accent p-3 rounded-xl text-xs">
            <div className="flex items-center justify-between gap-2"><span>❌ {error}</span><button onClick={clearMessages} className="px-2 py-0.5 rounded-xl bg-accent text-black font-bold cursor-pointer">✕</button></div>
          </div>
        )}
        {success && (
          <div className="mb-3 bg-primary text-white border-2 border-accent p-3 rounded-xl text-xs">
            <div className="flex items-center justify-between gap-2"><span>✅ {success}</span><button onClick={clearMessages} className="px-2 py-0.5 rounded-xl bg-accent text-black font-bold cursor-pointer">✕</button></div>
          </div>
        )}

        {/* Tabs */}
        <div className="mb-4 flex gap-2">
          {['active', 'history'].map(tab => (
            <button key={tab} onClick={() => { setActiveTab(tab); if (tab === 'history') handleFetchSessions(); }}
              className={`py-2 px-4 rounded-xl border font-bold text-xs transition text-center cursor-pointer ${
                activeTab === tab ? 'bg-primary text-white border-primary' : 'bg-surface text-[var(--text-main)] border-[var(--border-main)] hover:bg-accent hover:text-black'
              }`}>
              {tab === 'active' ? '⏱️ Active Session' : '📋 Session History'}
            </button>
          ))}
        </div>

        {/* Active Session Tab */}
        {activeTab === 'active' && (
          <div className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden">
            <div className="bg-primary px-4 py-3 border-b-2 border-accent flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
              <h2 className="text-xs sm:text-sm font-black text-white flex items-center">
                Active Session Control
                {activeSession && <span className="ml-2 text-white text-xs font-mono">({activeSession.sessionIdentifier || activeSession._id?.slice(-8)})</span>}
              </h2>
              <div className="flex items-center gap-2 w-full sm:w-auto">
                {!activeSession ? (
                  <button onClick={handleStartSession} disabled={loading} className="w-full sm:w-auto px-4 py-2 bg-accent text-black border border-black rounded-xl text-xs font-black transition-all cursor-pointer disabled:opacity-50">
                    {loading ? 'Starting...' : '▶ Start Session'}
                  </button>
                ) : (
                  <button onClick={() => setEndConfirm(true)} disabled={loading} className="w-full sm:w-auto px-4 py-2 bg-black text-white border border-accent rounded-xl text-xs font-black transition-all cursor-pointer disabled:opacity-50">
                    ⏹ End Session
                  </button>
                )}
                <button onClick={refreshData} className="px-3 py-2 bg-accent text-black border border-black rounded-xl text-xs font-bold shrink-0 cursor-pointer">🔄</button>
              </div>
            </div>

            <div className="p-4">
              {activeSession ? (
                <div>
                  <div className="grid grid-cols-1 xs:grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                    <div className="bg-surface rounded-xl p-3 border border-[var(--border-main)] text-center">
                      <p className="text-xs font-bold">Session Timer</p>
                      {timer ? (
                        <p className="text-lg sm:text-xl font-black font-mono truncate">
                          {timer.days > 0 && `${formatTimerValue(timer.days)}:`}
                          {formatTimerValue(timer.hours)}:{formatTimerValue(timer.minutes)}:{formatTimerValue(timer.seconds)}
                        </p>
                      ) : (
                        <p className="text-lg sm:text-xl font-bold font-mono">--:--:--</p>
                      )}
                      <p className="text-[11px] mt-1 break-all">Started: {formatDate(activeSession.sessionStartDateTime)}</p>
                    </div>
                    <div className="bg-surface rounded-xl p-3 border border-[var(--border-main)] text-center">
                      <p className="text-xs font-bold">Status</p>
                      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-black bg-primary text-white border border-primary mt-1">
                        <span className="w-2 h-2 bg-accent rounded-full mr-1.5 animate-pulse"></span>Active
                      </span>
                    </div>
                    <div className="bg-surface rounded-xl p-3 border border-[var(--border-main)] text-center">
                      <p className="text-xs font-bold">Total Sales</p>
                      <p className="text-base sm:text-lg font-black">Rs. {formatCurrency(activeStats.totalSales)}</p>
                      <p className="text-[11px]">{activeStats.totalItemsSold} items sold</p>
                    </div>
                    <div className="bg-surface rounded-xl p-3 border border-[var(--border-main)] text-center">
                      <p className="text-xs font-bold">Total Commission</p>
                      <p className="text-base sm:text-lg font-black">Rs. {formatCurrency(activeStats.totalCommission)}</p>
                      <p className="text-[11px]">{activeStats.employeeCount} employees</p>
                    </div>
                  </div>

                  <div>
                    <div className="flex flex-col xs:flex-row justify-between items-start xs:items-center gap-2 mb-2">
                      <h3 className="text-xs font-black">Active Session Invoices ({activeSessionInvoices.length})</h3>
                      <button onClick={() => handlePrintInvoices(activeSessionInvoices, activeStats, 'ACTIVE SESSION INVOICES')}
                        className="w-full xs:w-auto px-3 py-1.5 bg-accent text-black border border-black rounded-xl text-xs font-black cursor-pointer">
                        🖨️ Print
                      </button>
                    </div>

                    <div className="block md:hidden max-h-64 overflow-y-auto space-y-2">
                      {activeSessionInvoices.length === 0 ? (
                        <div className="text-center py-4 text-xs">No invoices created in this session yet</div>
                      ) : (
                        activeSessionInvoices.map((inv, idx) => (
                          <div key={idx} className="border border-[var(--border-main)] rounded-xl p-2.5 bg-surface">
                            <div className="flex justify-between items-start mb-1">
                              <span className="text-xs font-bold">{inv.invoiceId}</span>
                              <span className="text-xs font-black">Rs. {formatCurrency(inv.grandTotalAmount)}</span>
                            </div>
                            <div className="grid grid-cols-2 gap-1 text-xs">
                              <div><span className="font-semibold">Customer:</span> {inv.customerName}</div>
                              <div><span className="font-semibold">Mobile:</span> {inv.customerMobileNumber1}</div>
                              <div><span className="font-semibold">Employee:</span> {inv.employeeName}</div>
                              <div><span className="font-semibold">Commission:</span> <span className="font-bold">Rs. {formatCurrency(calculateInvoiceCommission(inv))}</span></div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="overflow-x-auto max-h-64 overflow-y-auto hidden md:block">
                      <table className="min-w-full border-collapse text-xs">
                        <thead className="sticky top-0">
                          <tr className="bg-primary text-white">
                            <th className="px-2.5 py-2 text-left text-white">Invoice ID</th>
                            <th className="px-2.5 py-2 text-left text-white">Customer</th>
                            <th className="px-2.5 py-2 text-left hidden md:table-cell text-white">Mobile</th>
                            <th className="px-2.5 py-2 text-left text-white">Employee</th>
                            <th className="px-2.5 py-2 text-right text-white">Total</th>
                            <th className="px-2.5 py-2 text-right text-white">Commission</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeSessionInvoices.length === 0 ? (
                            <tr><td colSpan="6" className="px-2 py-4 text-center">No invoices created in this session yet</td></tr>
                          ) : (
                            activeSessionInvoices.map((inv, idx) => (
                              <tr key={idx} className="border-b border-[var(--border-main)]">
                                <td className="px-2.5 py-2 font-bold">{inv.invoiceId}</td>
                                <td className="px-2.5 py-2">{inv.customerName}</td>
                                <td className="px-2.5 py-2 hidden md:table-cell">{inv.customerMobileNumber1}</td>
                                <td className="px-2.5 py-2">{inv.employeeName}</td>
                                <td className="px-2.5 py-2 text-right font-black">Rs. {formatCurrency(inv.grandTotalAmount)}</td>
                                <td className="px-2.5 py-2 text-right font-bold">Rs. {formatCurrency(calculateInvoiceCommission(inv))}</td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center py-8">
                  <span className="text-2xl">⏱️</span>
                  <h3 className="mt-2 text-sm font-black">No Active Session</h3>
                  <p className="mt-1 text-xs">Start a new session to begin tracking sales.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* History Tab */}
        {activeTab === 'history' && (
          <div>
            <div className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden mb-4">
              <div className="bg-primary px-4 py-2.5 border-b-2 border-accent">
                <h2 className="text-xs sm:text-sm font-black text-white">Filters</h2>
              </div>
              <div className="p-3">
                <div className="grid grid-cols-1 xs:grid-cols-2 md:grid-cols-4 gap-2.5">
                  <select name="status" value={filters.status} onChange={e => setFilters(p => ({...p, status: e.target.value}))}
                    className="px-2 py-1.5 rounded-xl text-xs w-full">
                    <option value="">All Status</option><option value="Active">Active</option><option value="Completed">Completed</option>
                  </select>
                  <input type="date" name="startDate" value={filters.startDate} onChange={e => setFilters(p => ({...p, startDate: e.target.value}))}
                    className="px-2 py-1.5 rounded-xl text-xs w-full" />
                  <input type="date" name="endDate" value={filters.endDate} onChange={e => setFilters(p => ({...p, endDate: e.target.value}))}
                    className="px-2 py-1.5 rounded-xl text-xs w-full" />
                  <div className="flex gap-2">
                    <button onClick={() => handleFetchSessions(1, filters)}
                      className="flex-1 px-3 py-1.5 bg-primary text-white rounded-xl text-xs font-bold cursor-pointer">
                      Apply
                    </button>
                    <button onClick={() => { setFilters({status:'',startDate:'',endDate:''}); handleFetchSessions(1, {}); }}
                      className="flex-1 px-3 py-1.5 bg-surface text-[var(--text-main)] border border-[var(--border-main)] rounded-xl text-xs font-bold cursor-pointer">
                      Clear
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-surface rounded-2xl border border-[var(--border-main)] overflow-hidden">
              <div className="block lg:hidden">
                {allSessions.map(session => {
                  const sessionInvoices = getInvoicesForSession(session);
                  const hasInv = sessionInvoices.length > 0;
                  return (
                    <div key={session._id} className="border-b border-[var(--border-main)] p-3 transition duration-150">
                      <div className="flex justify-between items-start mb-2">
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-black truncate">
                            {session.sessionIdentifier || formatDate(session.sessionStartDateTime)}
                          </div>
                          <div className="text-xs">{formatDate(session.sessionStartDateTime)}</div>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-bold shrink-0 ml-2 ${
                          session.sessionStatus === 'Active' ? 'bg-accent text-black border border-black' : 'bg-primary text-white border border-primary'
                        }`}>
                          {session.sessionStatus}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1 text-xs mb-2">
                        <div><span className="font-semibold">Duration:</span> {getSessionDuration(session)}</div>
                        <div><span className="font-semibold">Sales:</span> <span className="font-black">Rs. {formatCurrency(session.totalSales)}</span></div>
                        <div><span className="font-semibold">Items:</span> {session.totalItemsSold || 0}</div>
                        <div><span className="font-semibold">Commission:</span> <span className="font-bold">Rs. {formatCurrency(session.totalCommission)}</span></div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => hasInv ? handleViewSession(session._id) : null}
                          disabled={!hasInv}
                          className={`flex-1 px-2.5 py-1.5 rounded-xl text-xs font-bold text-center cursor-pointer ${
                            hasInv ? 'bg-primary text-white' : 'bg-surface border border-[var(--border-main)] opacity-50 cursor-not-allowed'
                          }`}>
                          {hasInv ? `View (${sessionInvoices.length})` : 'No Invoices'}
                        </button>
                        <button onClick={() => setDeleteConfirm(session._id)}
                          className="px-3 py-1.5 bg-black text-white border border-accent rounded-xl text-xs font-bold cursor-pointer">
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="overflow-x-auto hidden lg:block">
                <table className="min-w-full border-collapse">
                  <thead>
                    <tr className="bg-primary text-white">
                      <th className="px-3 py-2.5 text-left text-xs font-black text-white">Session</th>
                      <th className="px-3 py-2.5 text-left text-xs font-black hidden md:table-cell text-white">Duration</th>
                      <th className="px-3 py-2.5 text-right text-xs font-black text-white">Sales</th>
                      <th className="px-3 py-2.5 text-center text-xs font-black text-white">Items</th>
                      <th className="px-3 py-2.5 text-right text-xs font-black hidden lg:table-cell text-white">Commission</th>
                      <th className="px-3 py-2.5 text-center text-xs font-black text-white">Status</th>
                      <th className="px-3 py-2.5 text-center text-xs font-black w-28 text-white">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allSessions.map(session => {
                      const sessionInvoices = getInvoicesForSession(session);
                      const hasInv = sessionInvoices.length > 0;
                      return (
                        <tr key={session._id} className="border-b border-[var(--border-main)]">
                          <td className="px-3 py-2.5">
                            <div className="text-xs font-bold">{session.sessionIdentifier || formatDate(session.sessionStartDateTime)}</div>
                            <div className="text-xs">{formatDate(session.sessionStartDateTime)}</div>
                          </td>
                          <td className="px-3 py-2.5 text-xs hidden md:table-cell">{getSessionDuration(session)}</td>
                          <td className="px-3 py-2.5 text-right text-xs font-black">Rs. {formatCurrency(session.totalSales)}</td>
                          <td className="px-3 py-2.5 text-center text-xs font-bold">{session.totalItemsSold || 0}</td>
                          <td className="px-3 py-2.5 text-right text-xs font-bold hidden lg:table-cell">Rs. {formatCurrency(session.totalCommission)}</td>
                          <td className="px-3 py-2.5 text-center">
                            <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                              session.sessionStatus === 'Active' ? 'bg-accent text-black border border-black' : 'bg-primary text-white border border-primary'
                            }`}>
                              {session.sessionStatus}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <div className="flex justify-center gap-1.5">
                              <button
                                onClick={() => hasInv ? handleViewSession(session._id) : null}
                                disabled={!hasInv}
                                className={`p-1.5 rounded-xl border cursor-pointer ${hasInv ? 'bg-primary text-white border-primary' : 'bg-surface border-[var(--border-main)] opacity-40 cursor-not-allowed'}`}
                                title={hasInv ? `View ${sessionInvoices.length} invoice(s)` : 'No invoices available'}>
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0zM2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                              </button>
                              <button onClick={() => setDeleteConfirm(session._id)} className="p-1.5 rounded-xl bg-black text-white border border-accent cursor-pointer" title="Delete session">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {pagination.totalPages > 1 && (
                <div className="bg-surface px-3 py-2.5 flex flex-col xs:flex-row items-center justify-between border-t border-[var(--border-main)] text-xs gap-2">
                  <span className="text-center xs:text-left font-bold">
                    {((pagination.currentPage-1)*pagination.limit)+1}-{Math.min(pagination.currentPage*pagination.limit, pagination.totalSessions)} of {pagination.totalSessions}
                  </span>
                  <div className="flex flex-wrap gap-1 justify-center">
                    <button onClick={() => handleFetchSessions(pagination.currentPage-1)} disabled={pagination.currentPage===1}
                      className="px-2.5 py-1 bg-surface border border-[var(--border-main)] rounded-xl disabled:opacity-50 text-xs font-bold cursor-pointer">Prev</button>
                    {[...Array(pagination.totalPages)].map((_,i) => (
                      <button key={i} onClick={() => handleFetchSessions(i+1)}
                        className={`px-2.5 py-1 border rounded-xl text-xs font-bold cursor-pointer ${pagination.currentPage===i+1?'bg-primary text-white border-primary':'bg-surface border-[var(--border-main)]'}`}>
                        {i+1}
                      </button>
                    ))}
                    <button onClick={() => handleFetchSessions(pagination.currentPage+1)} disabled={pagination.currentPage===pagination.totalPages}
                      className="px-2.5 py-1 bg-surface border border-[var(--border-main)] rounded-xl disabled:opacity-50 text-xs font-bold cursor-pointer">Next</button>
                  </div>
                </div>
              )}
              {!fetchLoading && allSessions.length === 0 && (
                <div className="text-center py-10">
                  <span className="text-xl">📋</span>
                  <h3 className="mt-2 text-sm font-black">No Sessions Found</h3>
                  <p className="mt-1 text-xs">Completed sessions will appear here.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Modals */}
        {(sessionDetails || endConfirm || deleteConfirm) && (
          <div className="fixed inset-0 bg-black flex items-center justify-center z-50 p-3">
            <div className="bg-surface rounded-2xl border-2 border-accent max-w-4xl w-full max-h-[90vh] overflow-y-auto">
              {sessionDetails && (
                <>
                  <div className="bg-primary px-4 py-3 border-b-2 border-accent flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 sticky top-0">
                    <h3 className="text-xs sm:text-sm font-black text-white truncate">
                      Session Details {sessionDetails.basicInfo?.sessionIdentifier && `(${sessionDetails.basicInfo.sessionIdentifier})`}
                    </h3>
                    <div className="flex gap-2 shrink-0">
                      <button onClick={() => handlePrintInvoices(selectedSessionInvoices, selectedStats, 'SESSION INVOICES REPORT')}
                        className="px-3 py-1 bg-accent text-black border border-black rounded-xl text-xs font-bold cursor-pointer">🖨️</button>
                      <button onClick={() => { setSessionDetails(null); setSelectedSession(null); setSelectedSessionInvoices([]); }}
                        className="px-2.5 py-1 bg-black text-white border border-white rounded-xl text-xs font-bold cursor-pointer">✕</button>
                    </div>
                  </div>
                  <div className="p-4 space-y-4">
                    <div className="grid grid-cols-1 xs:grid-cols-2 md:grid-cols-4 gap-2.5">
                      {['Start','End'].map((l,i) => (
                        <div key={l} className="bg-surface border border-[var(--border-main)] rounded-xl p-2.5">
                          <p className="text-xs font-bold">{l}</p>
                          <p className="text-xs font-semibold break-all">{formatDate(sessionDetails.basicInfo?.[i?'endDateTime':'startDateTime'])}</p>
                        </div>
                      ))}
                      <div className="bg-surface border border-[var(--border-main)] rounded-xl p-2.5">
                        <p className="text-xs font-bold">Duration</p>
                        <p className="text-xs font-semibold">{sessionDetails.basicInfo?.duration?.hours}h {sessionDetails.basicInfo?.duration?.minutes}m</p>
                      </div>
                      <div className="bg-surface border border-[var(--border-main)] rounded-xl p-2.5">
                        <p className="text-xs font-bold">Status</p>
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-bold mt-0.5 ${
                          sessionDetails.basicInfo?.status==='Active'?'bg-accent text-black border border-black':'bg-primary text-white border border-primary'
                        }`}>
                          {sessionDetails.basicInfo?.status}
                        </span>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 text-center">
                      {['Total Sales','Items Sold','Commission','Employees'].map((l,i) => (
                        <div key={l} className="bg-surface border border-[var(--border-main)] rounded-xl p-2.5">
                          <p className="text-xs font-bold">{l}</p>
                          <p className="text-sm font-black">
                            {i===0||i===2?'Rs. ':''}
                            {i===0?formatCurrency(selectedStats.totalSales):i===1?selectedStats.totalItemsSold:i===2?formatCurrency(selectedStats.totalCommission):selectedStats.employeeCount}
                          </p>
                        </div>
                      ))}
                    </div>
                    <div>
                      <h4 className="text-xs font-black mb-2">Session Invoices ({selectedSessionInvoices.length})</h4>

                      <div className="block md:hidden max-h-64 overflow-y-auto space-y-2">
                        {selectedSessionInvoices.length === 0 ? (
                          <div className="text-center py-4 text-xs">No invoices found for this session</div>
                        ) : (
                          selectedSessionInvoices.map((inv, idx) => (
                            <div key={idx} className="border border-[var(--border-main)] rounded-xl p-2.5 bg-surface">
                              <div className="flex justify-between items-start mb-1">
                                <span className="text-xs font-bold">{inv.invoiceId}</span>
                                <span className="text-xs font-black">Rs. {formatCurrency(inv.grandTotalAmount)}</span>
                              </div>
                              <div className="grid grid-cols-2 gap-1 text-xs">
                                <div><span className="font-semibold">Customer:</span> {inv.customerName}</div>
                                <div><span className="font-semibold">Mobile:</span> {inv.customerMobileNumber1}</div>
                                <div><span className="font-semibold">Employee:</span> {inv.employeeName}</div>
                                <div><span className="font-semibold">Commission:</span> <span className="font-bold">Rs. {formatCurrency(calculateInvoiceCommission(inv))}</span></div>
                              </div>
                            </div>
                          ))
                        )}
                      </div>

                      <div className="overflow-x-auto max-h-64 overflow-y-auto hidden md:block">
                        <table className="min-w-full border-collapse text-xs">
                          <thead className="sticky top-0">
                            <tr className="bg-primary text-white">
                              <th className="px-2 py-2 text-left text-white">Invoice ID</th>
                              <th className="px-2 py-2 text-left text-white">Customer</th>
                              <th className="px-2 py-2 text-left hidden md:table-cell text-white">Mobile</th>
                              <th className="px-2 py-2 text-left text-white">Employee</th>
                              <th className="px-2 py-2 text-right text-white">Total</th>
                              <th className="px-2 py-2 text-right text-white">Commission</th>
                            </tr>
                          </thead>
                          <tbody>
                            {selectedSessionInvoices.length === 0 ? (
                              <tr><td colSpan="6" className="px-2 py-4 text-center">No invoices found for this session</td></tr>
                            ) : (
                              selectedSessionInvoices.map((inv, idx) => (
                                <tr key={idx} className="border-b border-[var(--border-main)]">
                                  <td className="px-2 py-1.5 font-bold">{inv.invoiceId}</td>
                                  <td className="px-2 py-1.5">{inv.customerName}</td>
                                  <td className="px-2 py-1.5 hidden md:table-cell">{inv.customerMobileNumber1}</td>
                                  <td className="px-2 py-1.5">{inv.employeeName}</td>
                                  <td className="px-2 py-1.5 text-right font-black">Rs. {formatCurrency(inv.grandTotalAmount)}</td>
                                  <td className="px-2 py-1.5 text-right font-bold">Rs. {formatCurrency(calculateInvoiceCommission(inv))}</td>
                                </tr>
                              ))
                            )}
                          </tbody>
                          {selectedSessionInvoices.length > 0 && (
                            <tfoot>
                              <tr className="bg-accent text-black border-t-2 border-black">
                                <td colSpan="4" className="px-2 py-2 text-right font-black text-black">Totals:</td>
                                <td className="px-2 py-2 text-right font-black text-black">Rs. {formatCurrency(selectedStats.totalSales)}</td>
                                <td className="px-2 py-2 text-right font-black text-black">Rs. {formatCurrency(selectedStats.totalCommission)}</td>
                              </tr>
                            </tfoot>
                          )}
                        </table>
                      </div>
                    </div>
                  </div>
                </>
              )}
              {endConfirm && (
                <div className="max-w-sm w-full mx-auto">
                  <div className="p-4 text-center">
                    <div className="w-12 h-12 mx-auto bg-accent text-black border border-black rounded-full flex items-center justify-center">
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z" />
                      </svg>
                    </div>
                    <h3 className="mt-3 text-base font-black">End Session?</h3>
                    <p className="mt-2 text-xs font-semibold">
                      {activeSessionInvoices.length} invoices, Rs. {formatCurrency(activeStats.totalSales)}
                    </p>
                  </div>
                  <div className="px-4 py-3 border-t border-[var(--border-main)] flex flex-col xs:flex-row justify-end gap-2">
                    <button onClick={() => setEndConfirm(false)} className="w-full xs:w-auto px-3 py-1.5 bg-surface border border-[var(--border-main)] rounded-xl text-xs font-bold cursor-pointer">Cancel</button>
                    <button onClick={handleEndSession} className="w-full xs:w-auto px-3 py-1.5 bg-black text-white border border-accent rounded-xl text-xs font-black cursor-pointer">
                      {loading?'Ending...':'End Session'}
                    </button>
                  </div>
                </div>
              )}
              {deleteConfirm && (
                <div className="max-w-sm w-full mx-auto">
                  <div className="p-4 text-center">
                    <div className="w-12 h-12 mx-auto bg-accent text-black border border-black rounded-full flex items-center justify-center">
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z" />
                      </svg>
                    </div>
                    <h3 className="mt-3 text-base font-black">Delete Session?</h3>
                    <p className="mt-2 text-xs">Cannot be undone.</p>
                  </div>
                  <div className="px-4 py-3 border-t border-[var(--border-main)] flex flex-col xs:flex-row justify-end gap-2">
                    <button onClick={() => setDeleteConfirm(null)} className="w-full xs:w-auto px-3 py-1.5 bg-surface border border-[var(--border-main)] rounded-xl text-xs font-bold cursor-pointer">Cancel</button>
                    <button onClick={() => handleDeleteSession(deleteConfirm)} className="w-full xs:w-auto px-3 py-1.5 bg-black text-white border border-accent rounded-xl text-xs font-black cursor-pointer">
                      {loading?'Deleting...':'Delete'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Loading Overlay */}
        {fetchLoading && (
          <div className="fixed inset-0 bg-black flex items-center justify-center z-40">
            <div className="bg-surface border-2 border-accent rounded-2xl p-4 flex items-center gap-3">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
              <span className="text-sm font-bold">Loading...</span>
            </div>
          </div>
        )}
      </div>

      {/* Custom CSS for extra small screens */}
      <style jsx='true'>{`
        @media (min-width: 480px) {
          .xs\\:grid-cols-2 {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
          .xs\\:flex-row {
            flex-direction: row;
          }
          .xs\\:w-auto {
            width: auto;
          }
          .xs\\:items-center {
            align-items: center;
          }
          .xs\\:space-x-6 > * + * {
            margin-left: 1.5rem;
          }
          .xs\\:text-left {
            text-align: left;
          }
        }
        .text-2xs {
          font-size: 0.65rem;
        }
      `}</style>
    </div>
  );
};

export default SessionManagement;
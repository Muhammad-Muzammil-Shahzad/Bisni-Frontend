/**
 * dateUtils.js - Centralized Pakistan Standard Time (PKT / UTC+5) Date Utilities
 * Handles timezone conversion, date formatting, and filter boundary calculations.
 */

/**
 * Formats a date string into readable Pakistan Standard Time (UTC+5) with seconds.
 * 
 * @param {string|Date} dateString - Input date
 * @returns {string} Formatted string e.g. "Nov 4, 2026, 11:08:25 PM"
 */
export const formatPakistanTime = (dateString) => {
  if (!dateString) return 'N/A';
  return new Date(dateString).toLocaleString('en-PK', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
};

/**
 * Formats a date string into readable Pakistan Standard Time without seconds.
 * 
 * @param {string|Date} dateString - Input date
 * @returns {string} Formatted string e.g. "Nov 4, 2026, 11:08 PM"
 */
export const formatPakistanTimeShort = (dateString) => {
  if (!dateString) return 'N/A';
  return new Date(dateString).toLocaleString('en-PK', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

/**
 * Formats a date string into PKT Date only.
 * 
 * @param {string|Date} dateString - Input date
 * @returns {string} Formatted date e.g. "Nov 4, 2026"
 */
export const formatPakistanDateOnly = (dateString) => {
  if (!dateString) return 'N/A';
  return new Date(dateString).toLocaleDateString('en-PK', {
    timeZone: 'Asia/Karachi',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

/**
 * Formats a date string into PKT Time only.
 * 
 * @param {string|Date} dateString - Input date
 * @returns {string} Formatted time e.g. "11:08:25 PM"
 */
export const formatPakistanTimeOnly = (dateString) => {
  if (!dateString) return 'N/A';
  return new Date(dateString).toLocaleTimeString('en-PK', {
    timeZone: 'Asia/Karachi',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
};

/**
 * Converts a UTC date timestamp into a PKT date string (YYYY-MM-DD).
 * 
 * @param {string|Date} dateString - UTC timestamp
 * @returns {string} PKT YYYY-MM-DD
 */
export const getPktDateString = (dateString) => {
  if (!dateString) return '';
  const d = new Date(dateString);
  const pktOffset = 5 * 60 * 60 * 1000;
  const pktDate = new Date(d.getTime() + pktOffset);
  return pktDate.toISOString().split('T')[0];
};

/**
 * Converts a PKT input date (YYYY-MM-DD) into an ISO UTC string boundary.
 * 
 * @param {string} dateString - YYYY-MM-DD string
 * @param {boolean} isEndDate - Whether to set time to end of PKT day (23:59:59.999)
 * @returns {string} UTC ISO string
 */
export const convertPktDateToUtc = (dateString, isEndDate = false) => {
  if (!dateString) return '';
  const [year, month, day] = dateString.split('-').map(Number);

  if (isEndDate) {
    // 23:59:59.999 PKT = 18:59:59.999 UTC
    const utcDate = new Date(Date.UTC(year, month - 1, day, 18, 59, 59, 999));
    return utcDate.toISOString();
  } else {
    // 00:00:00.000 PKT = previous day 19:00:00.000 UTC
    const utcDate = new Date(Date.UTC(year, month - 1, day - 1, 19, 0, 0, 0));
    return utcDate.toISOString();
  }
};

/**
 * Checks if a given UTC date matches a PKT date (YYYY-MM-DD).
 * 
 * @param {string|Date} utcDate - UTC date
 * @param {string} pktDate - PKT date string
 * @returns {boolean} True if matching
 */
export const isSamePktDate = (utcDate, pktDate) => {
  return !!utcDate && !!pktDate && getPktDateString(utcDate) === pktDate;
};

/**
 * Checks if a UTC date falls within a PKT start and end date range.
 * 
 * @param {string|Date} utcDate - UTC timestamp
 * @param {string} startPkt - PKT start YYYY-MM-DD
 * @param {string} endPkt - PKT end YYYY-MM-DD
 * @returns {boolean} True if within range
 */
export const isWithinPktRange = (utcDate, startPkt, endPkt) => {
  if (!utcDate) return false;
  const d = new Date(utcDate).getTime();
  if (startPkt) {
    const [sy, sm, sd] = startPkt.split('-').map(Number);
    if (d < Date.UTC(sy, sm - 1, sd - 1, 19, 0, 0, 0)) return false;
  }
  if (endPkt) {
    const [ey, em, ed] = endPkt.split('-').map(Number);
    if (d > Date.UTC(ey, em - 1, ed, 18, 59, 59, 999)) return false;
  }
  return true;
};

/**
 * Returns date range presets in PKT (YYYY-MM-DD).
 * 
 * @param {string} preset - 'today' | 'yesterday' | 'this_week' | 'this_month'
 * @returns {{ startDate: string, endDate: string }} Date boundaries
 */
export const getDateRangePreset = (preset) => {
  const now = new Date();
  const pktTodayStr = getPktDateString(now);
  const [year, month, day] = pktTodayStr.split('-').map(Number);

  switch (preset) {
    case 'today':
      return { startDate: pktTodayStr, endDate: pktTodayStr };
    case 'yesterday': {
      const yDate = new Date(Date.UTC(year, month - 1, day - 1));
      const yStr = yDate.toISOString().split('T')[0];
      return { startDate: yStr, endDate: yStr };
    }
    case 'this_week': {
      const todayDate = new Date(Date.UTC(year, month - 1, day));
      const dayOfWeek = todayDate.getUTCDay() || 7; // Monday as 1
      const startWeek = new Date(todayDate);
      startWeek.setUTCDate(todayDate.getUTCDate() - dayOfWeek + 1);
      return {
        startDate: startWeek.toISOString().split('T')[0],
        endDate: pktTodayStr
      };
    }
    case 'this_month': {
      const startMonthStr = `${year}-${String(month).padStart(2, '0')}-01`;
      return { startDate: startMonthStr, endDate: pktTodayStr };
    }
    default:
      return { startDate: '', endDate: '' };
  }
};

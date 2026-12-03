/**
 * formatters.js - Centralized Value Formatting Utilities
 * Provides consistent formatting for currency (PKR), numbers, stock statuses,
 * and time intervals across all views using strictly the 4 theme colors.
 */

export const formatPKR = (amount) => {
  const num = Number(amount) || 0;
  return `Rs. ${new Intl.NumberFormat('en-PK', {
    maximumFractionDigits: 0
  }).format(num)}`;
};

export const formatNumber = (num) => {
  return new Intl.NumberFormat('en-PK').format(Number(num) || 0);
};

/**
 * Returns Tailwind CSS styling classes for stock status badges strictly using the 4-color theme.
 * Primary bg -> White text | Accent bg -> Black text | Black bg -> White text
 */
export const getStockBadgeClass = (status) => {
  switch (status) {
    case 'In Stock':
      return 'bg-primary text-white border border-primary';
    case 'Low Stock':
      return 'bg-accent text-black border border-black';
    case 'Out of Stock':
      return 'bg-black text-white border border-accent';
    default:
      return 'bg-white text-black border border-black';
  }
};

export const calculateStockStatus = (quantity) => {
  const qty = Number(quantity) || 0;
  if (qty <= 0) return 'Out of Stock';
  if (qty <= 10) return 'Low Stock';
  return 'In Stock';
};

export const formatDurationMs = (ms) => {
  if (!ms || ms < 0) return '0m';
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / (3600 * 24));
  const hours = Math.floor((totalSeconds % (3600 * 24)) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const parts = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  if (seconds > 0 || parts.length === 0) parts.push(`${seconds}s`);

  return parts.join(' ');
};

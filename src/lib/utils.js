import { clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs) {
  return twMerge(clsx(inputs))
}

export function createPageUrl(pageName) {
  // Convert camelCase/PascalCase to kebab-case
  // Handle special cases for acronyms like SMS, API, etc.
  return `/${pageName
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2')  // Handle acronyms like SMSLogs -> SMS-Logs
    .replace(/([a-z])([A-Z])/g, '$1-$2')        // Handle normal camelCase
    .toLowerCase()
    .replace(/^-/, '')}`
}

export function formatCurrency(amount) {
  return new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency: 'KES',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(amount || 0).replace('KES', 'Ksh')
}

export function formatDate(date) {
  if (!date) return 'N/A'
  return new Date(date).toLocaleDateString()
}

export function formatDateTime(date) {
  if (!date) return 'N/A'
  return new Date(date).toLocaleString()
}

export function generateId() {
  return Math.random().toString(36).substr(2, 9)
}

export function generatePassword(length = 12) {
  const charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*"
  let password = ""
  for (let i = 0; i < length; i++) {
    password += charset.charAt(Math.floor(Math.random() * charset.length))
  }
  return password
}

// Real API Client for ISP Athilink Management System
import { generateId } from '../lib/utils'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3002/api'

class APIClient {
  constructor() {
    this.token = localStorage.getItem('auth_token')
  }

  async request(endpoint, options = {}) {
    const url = `${API_BASE_URL}${endpoint}`
    
    const config = {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    }

    if (this.token) {
      config.headers.Authorization = `Bearer ${this.token}`
    }

    if (config.body && typeof config.body === 'object') {
      config.body = JSON.stringify(config.body)
    }

    try {
      const response = await fetch(url, config)
      
      if (!response.ok) {
        if (response.status === 401) {
          this.logout()
          throw new Error('Authentication required')
        }
        
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.error || `HTTP ${response.status}`)
      }

      const contentType = response.headers.get('content-type')
      if (contentType && contentType.includes('application/json')) {
        return await response.json()
      }
      
      return await response.text()
    } catch (error) {
      console.error('API request failed:', error)
      throw error
    }
  }

  // Authentication methods
  async login(username, password) {
    const response = await this.request('/auth/login', {
      method: 'POST',
      body: { username, password }
    })
    
    this.token = response.token
    localStorage.setItem('auth_token', this.token)
    return response.user
  }

  async logout() {
    try {
      await this.request('/auth/logout', { method: 'POST' })
    } catch (error) {
      // Ignore logout errors
    }
    
    this.token = null
    localStorage.removeItem('auth_token')
    window.location.href = '/'
  }

  async me() {
    return await this.request('/auth/me')
  }

  async changePassword(currentPassword, newPassword) {
    return await this.request('/auth/change-password', {
      method: 'POST',
      body: { currentPassword, newPassword }
    })
  }

  // Generic CRUD operations
  createEntityMethods(entityName, endpoint) {
    const self = this;
    return {
      async list(params = {}) {
        const queryString = new URLSearchParams(params).toString()
        const url = queryString ? `${endpoint}?${queryString}` : endpoint
        return await self.request(url)
      },

      async get(id) {
        return await self.request(`${endpoint}/${id}`)
      },

      async create(data) {
        return await self.request(endpoint, {
          method: 'POST',
          body: data
        })
      },

      async update(id, data) {
        return await self.request(`${endpoint}/${id}`, {
          method: 'PUT',
          body: data
        })
      },

      async delete(id) {
        return await self.request(`${endpoint}/${id}`, {
          method: 'DELETE'
        })
      },

      async filter(conditions) {
        const params = new URLSearchParams(conditions).toString()
        return await self.request(`${endpoint}?${params}`)
      }
    }
  }
}

const apiClient = new APIClient()

// Create entity methods for required entities only
const entities = {
  
  AuditLog: {
    ...apiClient.createEntityMethods('AuditLog', '/audit-logs'),
    async getByEntity(entityType, entityId) {
      return await apiClient.request(`/audit-logs/entity/${entityType}/${entityId}`)
    },
    async getByUser(email, params = {}) {
      const queryString = new URLSearchParams(params).toString()
      const url = queryString ? `/audit-logs/user/${email}?${queryString}` : `/audit-logs/user/${email}`
      return await apiClient.request(url)
    },
    async cleanup(olderThanDays) {
      return await apiClient.request('/audit-logs/cleanup', {
        method: 'DELETE',
        body: { older_than_days: olderThanDays }
      })
    },
    async exportCSV(params = {}) {
      const queryString = new URLSearchParams(params).toString()
      const url = queryString ? `/audit-logs/export/csv?${queryString}` : '/audit-logs/export/csv'
      return await apiClient.request(url)
    },
    async getStats() {
      return await apiClient.request('/audit-logs/stats/overview')
    }
  },
  
  
  Admin: {
    ...apiClient.createEntityMethods('Admin', '/admin'),
    async resetPassword(id, newPassword) {
      return await apiClient.request(`/admin/${id}/reset-password`, {
        method: 'POST',
        body: { new_password: newPassword }
      })
    },
    async deactivate(id) {
      return await apiClient.request(`/admin/${id}/deactivate`, { method: 'POST' })
    },
    async activate(id) {
      return await apiClient.request(`/admin/${id}/activate`, { method: 'POST' })
    },
    async getStats() {
      return await apiClient.request('/admin/stats/overview')
    }
  },
  
  AutomationConfig: {
    ...apiClient.createEntityMethods('AutomationConfig', '/automation'),
    async toggle(id) {
      return await apiClient.request(`/automation/${id}/toggle`, { method: 'PATCH' })
    },
    async test(id) {
      return await apiClient.request(`/automation/${id}/test`, { method: 'POST' })
    },
    async run(id) {
      return await apiClient.request(`/automation/${id}/run`, { method: 'POST' })
    },
    async getStats() {
      return await apiClient.request('/automation/stats/overview')
    }
  },
  
  // Lead entity with full CRUD operations and lead management
  Lead: {
    async list(params = {}) {
      const queryString = new URLSearchParams(params).toString()
      return await apiClient.request(`/leads${queryString ? `?${queryString}` : ''}`)
    },
    
    async getStats() {
      return await apiClient.request('/leads/stats/overview')
    },
    
    async get(id) {
      return await apiClient.request(`/leads/${id}`)
    },
    
    async create(leadData) {
      return await apiClient.request('/leads', {
        method: 'POST',
        body: leadData
      })
    },
    
    async update(id, leadData) {
      return await apiClient.request(`/leads/${id}`, {
        method: 'PUT',
        body: leadData
      })
    },
    
    async delete(id) {
      return await apiClient.request(`/leads/${id}`, {
        method: 'DELETE'
      })
    },
    
    async bulkDelete(leadIds) {
      return await apiClient.request('/leads/bulk-delete', {
        method: 'POST',
        body: { lead_ids: leadIds }
      })
    }
  },
  
  // Active Users entity with specialized methods
  ActiveUsers: {
    async getSessions(params = {}) {
      const queryString = new URLSearchParams(params).toString()
      return await apiClient.request(`/active-users/sessions${queryString ? `?${queryString}` : ''}`)
    },
    
    async getStats() {
      return await apiClient.request('/active-users/stats')
    },
    
    async disconnect(sessionId) {
      return await apiClient.request(`/active-users/disconnect/${sessionId}`, {
        method: 'POST'
      })
    },
    
    async bulkDisconnect(sessionIds) {
      return await apiClient.request('/active-users/disconnect/bulk', {
        method: 'POST',
        body: { sessionIds }
      })
    },
    
    async getSessionDetails(sessionId) {
      return await apiClient.request(`/active-users/session/${sessionId}`)
    },
    
    // Real-time monitoring using Server-Sent Events
    createMonitorStream() {
      const eventSource = new EventSource(`${API_BASE_URL}/active-users/monitor`, {
        headers: {
          'Authorization': `Bearer ${apiClient.token}`
        }
      })
      
      return eventSource
    }
  },
  
  // User entity with full CRUD operations and bulk actions
  User: {
    async list(params = {}) {
      const queryString = new URLSearchParams(params).toString()
      return await apiClient.request(`/users${queryString ? `?${queryString}` : ''}`)
    },
    
    async getStats() {
      return await apiClient.request('/users/stats')
    },
    
    async get(id) {
      return await apiClient.request(`/users/${id}`)
    },
    
    async create(userData) {
      return await apiClient.request('/users', {
        method: 'POST',
        body: userData
      })
    },
    
    async update(id, userData) {
      return await apiClient.request(`/users/${id}`, {
        method: 'PUT',
        body: userData
      })
    },
    
    async delete(id) {
      return await apiClient.request(`/users/${id}`, {
        method: 'DELETE'
      })
    },
    
    async bulkDelete(userIds) {
      return await apiClient.request('/users/bulk-delete', {
        method: 'POST',
        body: { user_ids: userIds }
      })
    },
    
    async sendBulkSMS(userIds, message, templateId = null) {
      return await apiClient.request('/users/bulk-sms', {
        method: 'POST',
        body: { 
          user_ids: userIds, 
          message, 
          template_id: templateId 
        }
      })
    },
    
    async bulkChangePackage(userIds, packageId, expiryDate = null) {
      return await apiClient.request('/users/bulk-change-package', {
        method: 'POST',
        body: { 
          user_ids: userIds, 
          package_id: packageId,
          expiry_date: expiryDate
        }
      })
    },
    
    async export(userIds = null, format = 'csv') {
      return await apiClient.request('/users/export', {
        method: 'POST',
        body: { 
          user_ids: userIds,
          format 
        }
      })
    },
    
    async importFromExcel(file) {
      const formData = new FormData()
      formData.append('file', file)
      
      return await apiClient.request('/users/import/excel', {
        method: 'POST',
        body: formData,
        headers: {
          // Remove Content-Type to let browser set it with boundary
        }
      })
    }
  },
  
  // Ticket entity with full CRUD operations and ticket management
  Ticket: {
    async list(params = {}) {
      const queryString = new URLSearchParams(params).toString()
      return await apiClient.request(`/tickets${queryString ? `?${queryString}` : ''}`)
    },
    
    async getStats() {
      return await apiClient.request('/tickets/stats')
    },
    
    async get(id) {
      return await apiClient.request(`/tickets/${id}`)
    },
    
    async create(ticketData) {
      return await apiClient.request('/tickets', {
        method: 'POST',
        body: ticketData
      })
    },
    
    async update(id, ticketData) {
      return await apiClient.request(`/tickets/${id}`, {
        method: 'PUT',
        body: ticketData
      })
    },
    
    async delete(id) {
      return await apiClient.request(`/tickets/${id}`, {
        method: 'DELETE'
      })
    },
    
    async bulkDelete(ticketIds) {
      return await apiClient.request('/tickets/bulk-delete', {
        method: 'POST',
        body: { ticket_ids: ticketIds }
      })
    },
    
    async export(ticketIds = null, format = 'csv') {
      return await apiClient.request('/tickets/export', {
        method: 'POST',
        body: { 
          ticket_ids: ticketIds,
          format 
        }
      })
    },
    
    async addComment(ticketId, content, isInternal = false) {
      return await apiClient.request(`/tickets/${ticketId}/comments`, {
        method: 'POST',
        body: { 
          content,
          is_internal: isInternal
        }
      })
    },
    
    async getComments(ticketId) {
      return await apiClient.request(`/tickets/${ticketId}/comments`)
    }
  },
  
  // Package entity with full CRUD operations and package management
  Package: {
    async list(params = {}) {
      const queryString = new URLSearchParams(params).toString()
      return await apiClient.request(`/packages${queryString ? `?${queryString}` : ''}`)
    },
    
    async getStats() {
      return await apiClient.request('/packages/stats')
    },
    
    async get(id) {
      return await apiClient.request(`/packages/${id}`)
    },
    
    async create(packageData) {
      return await apiClient.request('/packages', {
        method: 'POST',
        body: packageData
      })
    },
    
    async update(id, packageData) {
      return await apiClient.request(`/packages/${id}`, {
        method: 'PUT',
        body: packageData
      })
    },
    
    async delete(id) {
      return await apiClient.request(`/packages/${id}`, {
        method: 'DELETE'
      })
    },
    
    async bulkDelete(packageIds) {
      return await apiClient.request('/packages/bulk-delete', {
        method: 'POST',
        body: { package_ids: packageIds }
      })
    },
    
    async export(packageIds = null, format = 'csv') {
      return await apiClient.request('/packages/export', {
        method: 'POST',
        body: { 
          package_ids: packageIds,
          format 
        }
      })
    },
    
    async getTemplates() {
      return await apiClient.request('/packages/templates/list')
    },
    
    async createFromTemplate(templateId, customizations = {}) {
      return await apiClient.request(`/packages/templates/${templateId}`, {
        method: 'POST',
        body: customizations
      })
    }
  },
  
  // Payment entity with full CRUD operations and payment management
  Payment: {
    async list(params = {}) {
      const queryString = new URLSearchParams(params).toString()
      return await apiClient.request(`/payments${queryString ? `?${queryString}` : ''}`)
    },
    
    async getStats() {
      return await apiClient.request('/payments/stats')
    },
    
    async get(id) {
      return await apiClient.request(`/payments/${id}`)
    },
    
    async create(paymentData) {
      return await apiClient.request('/payments', {
        method: 'POST',
        body: paymentData
      })
    },
    
    async update(id, paymentData) {
      return await apiClient.request(`/payments/${id}`, {
        method: 'PUT',
        body: paymentData
      })
    },
    
    async delete(id) {
      return await apiClient.request(`/payments/${id}`, {
        method: 'DELETE'
      })
    },
    
    async bulkDelete(paymentIds) {
      return await apiClient.request('/payments/bulk-delete', {
        method: 'POST',
        body: { payment_ids: paymentIds }
      })
    },
    
    async export(paymentIds = null, format = 'csv') {
      return await apiClient.request('/payments/export', {
        method: 'POST',
        body: { 
          payment_ids: paymentIds,
          format 
        }
      })
    },
    
    async updateCheckStatus(id, checked) {
      return await apiClient.request(`/payments/${id}/check`, {
        method: 'PATCH',
        body: { checked }
      })
    }
  },
  
  // Voucher entity with full CRUD operations and voucher management
  Voucher: {
    async list(params = {}) {
      const queryString = new URLSearchParams(params).toString()
      return await apiClient.request(`/vouchers${queryString ? `?${queryString}` : ''}`)
    },
    
    async getStats() {
      return await apiClient.request('/vouchers/stats/overview')
    },
    
    async get(id) {
      return await apiClient.request(`/vouchers/${id}`)
    },
    
    async create(voucherData) {
      return await apiClient.request('/vouchers', {
        method: 'POST',
        body: voucherData
      })
    },
    
    async update(id, voucherData) {
      return await apiClient.request(`/vouchers/${id}`, {
        method: 'PUT',
        body: voucherData
      })
    },
    
    async delete(id) {
      return await apiClient.request(`/vouchers/${id}`, {
        method: 'DELETE'
      })
    },
    
    async bulkDelete(voucherIds) {
      return await apiClient.request('/vouchers/bulk-delete', {
        method: 'POST',
        body: { voucher_ids: voucherIds }
      })
    },
    
    async export(voucherIds = null, format = 'csv') {
      return await apiClient.request('/vouchers/export', {
        method: 'POST',
        body: { 
          voucher_ids: voucherIds,
          format 
        }
      })
    },
    
    async print(voucherIds) {
      return await apiClient.request('/vouchers/print', {
        method: 'POST',
        body: { voucher_ids: voucherIds }
      })
    },
    
    async redeem(code, customerId) {
      return await apiClient.request('/vouchers/redeem', {
        method: 'POST',
        body: { 
          code,
          customer_id: customerId
        }
      })
    }
  },
  
  // SMS entity with full CRUD operations and SMS management
  SMS: {
    async list(params = {}) {
      const queryString = new URLSearchParams(params).toString()
      return await apiClient.request(`/sms${queryString ? `?${queryString}` : ''}`)
    },
    
    async getStats() {
      return await apiClient.request('/sms/stats/overview')
    },
    
    async get(id) {
      return await apiClient.request(`/sms/${id}`)
    },
    
    async send(smsData) {
      return await apiClient.request('/sms', {
        method: 'POST',
        body: smsData
      })
    },
    
    async bulkSend(bulkData) {
      return await apiClient.request('/sms/bulk-send', {
        method: 'POST',
        body: bulkData
      })
    },
    
    async update(id, smsData) {
      return await apiClient.request(`/sms/${id}`, {
        method: 'PUT',
        body: smsData
      })
    },
    
    async delete(id) {
      return await apiClient.request(`/sms/${id}`, {
        method: 'DELETE'
      })
    },
    
    async export(smsIds = null, format = 'csv') {
      return await apiClient.request('/sms/export', {
        method: 'POST',
        body: { 
          sms_ids: smsIds,
          format 
        }
      })
    },
    
    async retry(id) {
      return await apiClient.request(`/sms/${id}/retry`, {
        method: 'POST'
      })
    }
  },
  
  // Email entity with full CRUD operations and email management
  Email: {
    async list(params = {}) {
      const queryString = new URLSearchParams(params).toString()
      return await apiClient.request(`/emails${queryString ? `?${queryString}` : ''}`)
    },
    
    async getStats() {
      return await apiClient.request('/emails/stats/overview')
    },
    
    async get(id) {
      return await apiClient.request(`/emails/${id}`)
    },
    
    async send(emailData) {
      return await apiClient.request('/emails', {
        method: 'POST',
        body: emailData
      })
    },
    
    async update(id, emailData) {
      return await apiClient.request(`/emails/${id}`, {
        method: 'PUT',
        body: emailData
      })
    },
    
    async delete(id) {
      return await apiClient.request(`/emails/${id}`, {
        method: 'DELETE'
      })
    },
    
    async bulkDelete(emailIds) {
      return await apiClient.request('/emails/bulk-delete', {
        method: 'POST',
        body: { 
          email_ids: emailIds
        }
      })
    },
    
    async bulkResend(emailIds) {
      return await apiClient.request('/emails/bulk-resend', {
        method: 'POST',
        body: { 
          email_ids: emailIds
        }
      })
    },
    
    async trackOpen(id) {
      return await apiClient.request(`/emails/track/open/${id}`)
    },
    
    async trackClick(id, url) {
      return await apiClient.request(`/emails/track/click/${id}?url=${encodeURIComponent(url)}`)
    }
  },
  
  // MikroTik entity with full CRUD operations and router management
  MikroTik: {
    async list(params = {}) {
      const queryString = new URLSearchParams(params).toString()
      return await apiClient.request(`/mikrotik${queryString ? `?${queryString}` : ''}`)
    },
    
    async getStats() {
      return await apiClient.request('/mikrotik/stats/overview')
    },
    
    async get(id) {
      return await apiClient.request(`/mikrotik/${id}`)
    },
    
    async create(routerData) {
      return await apiClient.request('/mikrotik', {
        method: 'POST',
        body: routerData
      })
    },
    
    async update(id, routerData) {
      return await apiClient.request(`/mikrotik/${id}`, {
        method: 'PUT',
        body: routerData
      })
    },
    
    async delete(id) {
      return await apiClient.request(`/mikrotik/${id}`, {
        method: 'DELETE'
      })
    },
    
    async testConnection(connectionData) {
      return await apiClient.request('/mikrotik/test-connection', {
        method: 'POST',
        body: connectionData
      })
    },
    
    async action(id, action) {
      return await apiClient.request(`/mikrotik/${id}/action`, {
        method: 'POST',
        body: { action }
      })
    },
    
    async bulkAction(routerIds, action) {
      return await apiClient.request('/mikrotik/bulk-action', {
        method: 'POST',
        body: { 
          router_ids: routerIds,
          action
        }
      })
    },
    
    async getSystemInfo(id) {
      return await apiClient.request(`/mikrotik/system-info/${id}`)
    },
    
    async getActiveSessions(id) {
      return await apiClient.request(`/mikrotik/active-sessions/${id}`)
    },
    
    async importUsers(importData) {
      return await apiClient.request('/mikrotik/import-users', {
        method: 'POST',
        body: importData
      })
    },
    
    async reboot(id) {
      return await this.action(id, 'reboot')
    },
    
    async backup(id) {
      return await this.action(id, 'backup')
    },
    
    async provision(id) {
      return await this.action(id, 'provision')
    },
    
    async regenerateWinbox(id) {
      return await this.action(id, 'regenerate_winbox')
    },
    
    async syncHotspot(id) {
      return await this.action(id, 'sync_hotspot')
    },
    
    async syncTime(id) {
      return await this.action(id, 'sync_time')
    }
  },
  
  // Equipment entity with full CRUD operations and equipment management
  Equipment: {
    async list(params = {}) {
      const queryString = new URLSearchParams(params).toString()
      return await apiClient.request(`/equipment${queryString ? `?${queryString}` : ''}`)
    },
    
    async getStats() {
      return await apiClient.request('/equipment/stats/overview')
    },
    
    async get(id) {
      return await apiClient.request(`/equipment/${id}`)
    },
    
    async create(equipmentData) {
      return await apiClient.request('/equipment', {
        method: 'POST',
        body: equipmentData
      })
    },
    
    async update(id, equipmentData) {
      return await apiClient.request(`/equipment/${id}`, {
        method: 'PUT',
        body: equipmentData
      })
    },
    
    async delete(id) {
      return await apiClient.request(`/equipment/${id}`, {
        method: 'DELETE'
      })
    },
    
    async bulkDelete(equipmentIds) {
      return await apiClient.request('/equipment/bulk-delete', {
        method: 'POST',
        body: { 
          equipment_ids: equipmentIds
        }
      })
    },
    
    async assign(id, userId, assignmentData = {}) {
      return await apiClient.request(`/equipment/${id}/assign`, {
        method: 'POST',
        body: { 
          user_id: userId,
          ...assignmentData
        }
      })
    },
    
    async unassign(id, notes = '') {
      return await apiClient.request(`/equipment/${id}/unassign`, {
        method: 'POST',
        body: { notes }
      })
    },
    
    async getByUser(userId) {
      return await apiClient.request(`/equipment/user/${userId}`)
    },
    
    async getCategories() {
      return await apiClient.request('/equipment/categories')
    },
    
    async createCategory(categoryData) {
      return await apiClient.request('/equipment/categories', {
        method: 'POST',
        body: categoryData
      })
    },
    
    async updateCategory(id, categoryData) {
      return await apiClient.request(`/equipment/categories/${id}`, {
        method: 'PUT',
        body: categoryData
      })
    },
    
    async deleteCategory(id) {
      return await apiClient.request(`/equipment/categories/${id}`, {
        method: 'DELETE'
      })
    },
    
    async getMaintenance(equipmentId) {
      return await apiClient.request(`/equipment/${equipmentId}/maintenance`)
    },
    
    async createMaintenance(equipmentId, maintenanceData) {
      return await apiClient.request(`/equipment/${equipmentId}/maintenance`, {
        method: 'POST',
        body: maintenanceData
      })
    },
    
    async updateMaintenance(equipmentId, maintenanceId, maintenanceData) {
      return await apiClient.request(`/equipment/${equipmentId}/maintenance/${maintenanceId}`, {
        method: 'PUT',
        body: maintenanceData
      })
    },
    
    async getRentals(equipmentId) {
      return await apiClient.request(`/equipment/${equipmentId}/rentals`)
    },
    
    async createRental(equipmentId, rentalData) {
      return await apiClient.request(`/equipment/${equipmentId}/rentals`, {
        method: 'POST',
        body: rentalData
      })
    },
    
    async returnRental(rentalId, returnData) {
      return await apiClient.request(`/equipment/rentals/${rentalId}/return`, {
        method: 'POST',
        body: returnData
      })
    },
    
    async getHistory(equipmentId) {
      return await apiClient.request(`/equipment/${equipmentId}/history`)
    },
    
    async uploadAttachment(equipmentId, file, attachmentData = {}) {
      const formData = new FormData()
      formData.append('file', file)
      
      Object.keys(attachmentData).forEach(key => {
        formData.append(key, attachmentData[key])
      })
      
      return await apiClient.request(`/equipment/${equipmentId}/attachments`, {
        method: 'POST',
        body: formData,
        headers: {
          // Don't set Content-Type, let browser set it for FormData
        }
      })
    },
    
    async getAttachments(equipmentId) {
      return await apiClient.request(`/equipment/${equipmentId}/attachments`)
    },
    
    async deleteAttachment(equipmentId, attachmentId) {
      return await apiClient.request(`/equipment/${equipmentId}/attachments/${attachmentId}`, {
        method: 'DELETE'
      })
    }
  }
}

// MikroTik integration methods
const mikrotik = {
  async testConnection(routerConfig) {
    return await apiClient.request('/mikrotik/test-connection', {
      method: 'POST',
      body: routerConfig
    })
  },
  
  async importUsers(importConfig) {
    return await apiClient.request('/mikrotik/import-users', {
      method: 'POST',
      body: importConfig
    })
  },
  
  async getSystemInfo(routerId) {
    return await apiClient.request(`/mikrotik/system-info/${routerId}`)
  },
  
  async getActiveSessions(routerId) {
    return await apiClient.request(`/mikrotik/active-sessions/${routerId}`)
  }
}

// Core integrations (for compatibility with existing code)
const integrations = {
  Core: {
    async InvokeLLM(params) {
      // This would be used for AI-powered features if needed
      console.log('LLM invocation:', params)
      return { users: [] }
    }
  }
}

// Export the API client
export const realApi = {
  auth: {
    login: apiClient.login.bind(apiClient),
    logout: apiClient.logout.bind(apiClient),
    me: apiClient.me.bind(apiClient),
    changePassword: apiClient.changePassword.bind(apiClient),
    redirectToLogin: () => window.location.href = '/'
  },
  entities,
  integrations,
  mikrotik
}

// Export utils for external use
export { createPageUrl } from '../lib/utils'

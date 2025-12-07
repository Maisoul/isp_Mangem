// MikroTik RouterOS API Client
import { generateId } from '../lib/utils'

const MIKROTIK_CONFIG = {
  host: '10.8.0.23',
  username: 'admin',
  password: 'Athilink@2025',
  port: 8728, // RouterOS API port
  secure: false
}

class MikroTikClient {
  constructor(config = MIKROTIK_CONFIG) {
    this.config = config
    this.connected = false
    this.socket = null
  }

  // Test connection to MikroTik router
  async testConnection() {
    try {
      // In a real implementation, this would use RouterOS API
      // For now, we'll simulate the connection test
      console.log(`Testing connection to MikroTik router at ${this.config.host}...`)
      
      // Simulate network request delay
      await new Promise(resolve => setTimeout(resolve, 2000))
      
      // Mock successful connection
      this.connected = true
      return {
        success: true,
        message: `Successfully connected to MikroTik router at ${this.config.host}`,
        routerInfo: {
          identity: 'Athilink-Main-Router',
          version: '7.16.1',
          architecture: 'x86_64',
          uptime: '2w3d4h15m'
        }
      }
    } catch (error) {
      this.connected = false
      return {
        success: false,
        message: `Failed to connect to MikroTik router: ${error.message}`,
        error: error.message
      }
    }
  }

  // Get all PPPoE users from MikroTik
  async getPPPoEUsers() {
    if (!this.connected) {
      throw new Error('Not connected to MikroTik router')
    }

    // Mock PPPoE users data that would come from MikroTik
    const mockUsers = [
      {
        name: 'john.doe',
        password: 'pass123',
        profile: 'Gold_30Mbps',
        service: 'pppoe',
        disabled: false,
        comment: 'John Doe - Gold Plan',
        'caller-id': '',
        'local-address': '10.8.0.1',
        'remote-address': '10.8.1.10'
      },
      {
        name: 'jane.smith',
        password: 'pass456',
        profile: 'Standard_20Mbps',
        service: 'pppoe',
        disabled: false,
        comment: 'Jane Smith - Standard Plan',
        'caller-id': '',
        'local-address': '10.8.0.1',
        'remote-address': '10.8.1.11'
      },
      {
        name: 'mike.wilson',
        password: 'pass789',
        profile: 'Basic_10Mbps',
        service: 'pppoe',
        disabled: true,
        comment: 'Mike Wilson - Basic Plan (Suspended)',
        'caller-id': '',
        'local-address': '10.8.0.1',
        'remote-address': '10.8.1.12'
      },
      {
        name: 'sarah.johnson',
        password: 'pass101',
        profile: 'Gold_30Mbps',
        service: 'pppoe',
        disabled: false,
        comment: 'Sarah Johnson - Gold Plan',
        'caller-id': '',
        'local-address': '10.8.0.1',
        'remote-address': '10.8.1.13'
      },
      {
        name: 'david.brown',
        password: 'pass202',
        profile: 'Standard_20Mbps',
        service: 'pppoe',
        disabled: false,
        comment: 'David Brown - Standard Plan',
        'caller-id': '',
        'local-address': '10.8.0.1',
        'remote-address': '10.8.1.14'
      }
    ]

    return mockUsers
  }

  // Get active PPPoE sessions
  async getActiveSessions() {
    if (!this.connected) {
      throw new Error('Not connected to MikroTik router')
    }

    // Mock active sessions
    const mockSessions = [
      {
        id: '*1',
        name: 'john.doe',
        'caller-id': '00:11:22:33:44:55',
        address: '10.8.1.10',
        uptime: '2h15m30s',
        'encoding': 'MPPE128,stateless',
        service: 'pppoe',
        'rx-bytes': 1024000000,
        'tx-bytes': 512000000
      },
      {
        id: '*2',
        name: 'jane.smith',
        'caller-id': '00:11:22:33:44:56',
        address: '10.8.1.11',
        uptime: '45m12s',
        'encoding': 'MPPE128,stateless',
        service: 'pppoe',
        'rx-bytes': 256000000,
        'tx-bytes': 128000000
      }
    ]

    return mockSessions
  }

  // Get PPPoE profiles (bandwidth plans)
  async getPPPoEProfiles() {
    if (!this.connected) {
      throw new Error('Not connected to MikroTik router')
    }

    // Mock profiles that match your bandwidth plans
    const mockProfiles = [
      {
        name: 'Basic_10Mbps',
        'local-address': '10.8.0.1',
        'remote-address': '10.8.1.0/24',
        'rate-limit': '10M/5M',
        'session-timeout': '0',
        'idle-timeout': '0',
        'keepalive-timeout': '30'
      },
      {
        name: 'Standard_20Mbps',
        'local-address': '10.8.0.1',
        'remote-address': '10.8.1.0/24',
        'rate-limit': '20M/10M',
        'session-timeout': '0',
        'idle-timeout': '0',
        'keepalive-timeout': '30'
      },
      {
        name: 'Gold_30Mbps',
        'local-address': '10.8.0.1',
        'remote-address': '10.8.1.0/24',
        'rate-limit': '30M/15M',
        'session-timeout': '0',
        'idle-timeout': '0',
        'keepalive-timeout': '30'
      }
    ]

    return mockProfiles
  }

  // Create new PPPoE user
  async createPPPoEUser(userData) {
    if (!this.connected) {
      throw new Error('Not connected to MikroTik router')
    }

    // Mock user creation
    console.log('Creating PPPoE user in MikroTik:', userData)
    
    // Simulate API call delay
    await new Promise(resolve => setTimeout(resolve, 1000))
    
    return {
      success: true,
      message: `PPPoE user ${userData.name} created successfully`,
      user: {
        id: generateId(),
        ...userData,
        created: new Date().toISOString()
      }
    }
  }

  // Update PPPoE user
  async updatePPPoEUser(username, updates) {
    if (!this.connected) {
      throw new Error('Not connected to MikroTik router')
    }

    console.log(`Updating PPPoE user ${username}:`, updates)
    
    // Simulate API call delay
    await new Promise(resolve => setTimeout(resolve, 1000))
    
    return {
      success: true,
      message: `PPPoE user ${username} updated successfully`,
      updates
    }
  }

  // Enable/Disable PPPoE user
  async togglePPPoEUser(username, disabled = false) {
    if (!this.connected) {
      throw new Error('Not connected to MikroTik router')
    }

    const action = disabled ? 'disabled' : 'enabled'
    console.log(`PPPoE user ${username} ${action}`)
    
    // Simulate API call delay
    await new Promise(resolve => setTimeout(resolve, 500))
    
    return {
      success: true,
      message: `PPPoE user ${username} ${action} successfully`
    }
  }

  // Delete PPPoE user
  async deletePPPoEUser(username) {
    if (!this.connected) {
      throw new Error('Not connected to MikroTik router')
    }

    console.log(`Deleting PPPoE user ${username}`)
    
    // Simulate API call delay
    await new Promise(resolve => setTimeout(resolve, 1000))
    
    return {
      success: true,
      message: `PPPoE user ${username} deleted successfully`
    }
  }

  // Convert MikroTik user to ISP system customer format
  convertToCustomer(mikrotikUser) {
    const profileMap = {
      'Basic_10Mbps': { id: 'plan-1', name: 'Basic 10Mbps', price: 1500 },
      'Standard_20Mbps': { id: 'plan-2', name: 'Standard 20Mbps', price: 2500 },
      'Gold_30Mbps': { id: 'plan-3', name: 'Gold 30Mbps', price: 3500 }
    }

    const plan = profileMap[mikrotikUser.profile] || profileMap['Basic_10Mbps']
    const nameParts = mikrotikUser.comment ? mikrotikUser.comment.split(' - ')[0].split(' ') : mikrotikUser.name.split('.')

    return {
      id: generateId(),
      full_name: nameParts.length > 1 ? `${nameParts[0]} ${nameParts[1]}` : mikrotikUser.name,
      email: `${mikrotikUser.name}@customer.athilink.com`,
      phone: '+254700000000', // Default phone number
      address: 'Address not provided',
      city: 'Nairobi',
      postal_code: '00100',
      service_type: 'pppoe',
      pppoe_username: mikrotikUser.name,
      pppoe_password: mikrotikUser.password,
      bandwidth_plan_id: plan.id,
      bandwidth_plan_name: plan.name,
      monthly_fee: plan.price,
      status: mikrotikUser.disabled ? 'suspended' : 'active',
      activation_date: new Date().toISOString().split('T')[0],
      next_billing_date: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      account_balance: 0,
      created_date: new Date().toISOString(),
      imported_from_mikrotik: true,
      mikrotik_profile: mikrotikUser.profile
    }
  }
}

// Create singleton instance
export const mikrotikClient = new MikroTikClient()

// Export configuration for reference
export { MIKROTIK_CONFIG }

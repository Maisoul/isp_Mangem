import React, { useState } from "react";
import { realApi } from "../src/api/apiClient";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "../src/components/ui/badge";
import { Button } from "../src/components/ui/button";
import { Input } from "../src/components/ui/input";
import { 
  Users, 
  Search, 
  Plus, 
  Edit, 
  Trash2, 
  UserCheck, 
  UserX,
  Wifi,
  Router,
  Pause,
  WifiOff,
  Upload,
  Download,
  MessageSquare,
  ShoppingBag,
  MoreHorizontal,
  Filter,
  Columns3,
  ChevronDown
} from "lucide-react";
import { format } from "date-fns";

export default function UsersPage({ apiClient = realApi }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState('All');
  const [selectedRecords, setSelectedRecords] = useState([]);
  const [showFilters, setShowFilters] = useState(false);
  const [showColumnManager, setShowColumnManager] = useState(false);
  const [filters, setFilters] = useState({
    active: false,
    withExpiry: false,
    withoutExpiry: false,
    expired: false,
    offline: false
  });
  const [visibleColumns, setVisibleColumns] = useState({
    username: true,
    phone: true,
    package: true,
    expiry: true,
    status: true,
    lastOnline: true
  });

  const { data: customers = [], isLoading, refetch } = useQuery({
    queryKey: ['users', activeTab, searchTerm, filters],
    queryFn: async () => {
      const params = {};
      
      // Add tab filtering
      if (activeTab === 'Hotspot') params.connection_type = 'hotspot';
      if (activeTab === 'PPPoE') params.connection_type = 'pppoe';
      if (activeTab === 'Paused') params.status = 'suspended';
      if (activeTab === 'Offline') params.last_online = 'offline';
      
      // Add search term
      if (searchTerm) params.search = searchTerm;
      
      // Add filters
      if (filters.active) params.active_subscription = true;
      if (filters.withExpiry) params.has_expiry = true;
      if (filters.withoutExpiry) params.has_expiry = false;
      if (filters.expired) params.expired = true;
      if (filters.offline) params.offline = true;
      
      const response = await apiClient.entities.User.list(params);
      return response.data || response; // Handle both paginated and direct responses
    },
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  // Get user statistics
  const { data: userStats = {} } = useQuery({
    queryKey: ['user-stats'],
    queryFn: () => apiClient.entities.User.getStats(),
    refetchInterval: 60000,
  });

  // Process users data
  const users = customers.map(user => ({
    ...user,
    username: user.username || user.full_name || 'Unknown',
    connection_type: user.connection_type || 'hotspot',
    package_name: user.bandwidth_plan_name || user.package?.name || 'No Package',
    expiry_date: user.expiry_date || user.expiryAt?.value,
    is_paused: user.status === 'suspended',
    last_online: user.last_online || user.last_seen
  }));

  // Tab counts from stats or calculated
  const tabCounts = {
    all: userStats.total_users || users.length,
    hotspot: userStats.hotspot_users || users.filter(u => u.connection_type === 'hotspot').length,
    pppoe: userStats.pppoe_users || users.filter(u => u.connection_type === 'pppoe').length,
    paused: userStats.paused_users || users.filter(u => u.is_paused).length,
    offline: userStats.offline_users || users.filter(u => !u.last_online || isOffline(u.last_online)).length
  };

  // Helper function to check if user is offline
  const isOffline = (lastOnline) => {
    if (!lastOnline) return true;
    const lastOnlineDate = new Date(lastOnline);
    const now = new Date();
    const diffMinutes = (now - lastOnlineDate) / (1000 * 60);
    return diffMinutes > 30; // Consider offline if no activity in 30 minutes
  };

  const statusColors = {
    active: 'bg-green-100 text-green-800 border-green-200',
    suspended: 'bg-red-100 text-red-800 border-red-200',
    pending_activation: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    disconnected: 'bg-gray-100 text-gray-800 border-gray-200',
  };

  // Selection handlers
  const handleSelectAll = () => {
    if (selectedRecords.length === users.length) {
      setSelectedRecords([]);
    } else {
      setSelectedRecords(users.map(user => user.id));
    }
  };

  const handleSelectRecord = (id) => {
    setSelectedRecords(prev => 
      prev.includes(id) 
        ? prev.filter(recordId => recordId !== id)
        : [...prev, id]
    );
  };

  // Bulk action handlers
  const handleBulkSMS = async () => {
    if (selectedRecords.length === 0) return;
    
    try {
      await apiClient.entities.User.sendBulkSMS(selectedRecords);
      console.log(`SMS sent to ${selectedRecords.length} users`);
    } catch (error) {
      console.error('Failed to send SMS:', error);
    }
  };

  const handleBulkChangePackage = async () => {
    if (selectedRecords.length === 0) return;
    
    // This would open a modal to select new package
    console.log('Change package for:', selectedRecords);
  };

  const handleBulkExport = async () => {
    if (selectedRecords.length === 0) return;
    
    try {
      const data = await apiClient.entities.User.export(selectedRecords);
      // Handle file download
      console.log('Export data:', data);
    } catch (error) {
      console.error('Failed to export users:', error);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedRecords.length === 0) return;
    
    if (window.confirm(`Are you sure you want to delete ${selectedRecords.length} users?`)) {
      try {
        await apiClient.entities.User.bulkDelete(selectedRecords);
        setSelectedRecords([]);
        refetch();
      } catch (error) {
        console.error('Failed to delete users:', error);
      }
    }
  };

  const handleImportExcel = () => {
    // This would open import modal
    console.log('Import from Excel');
  };

  const handleImportMikroTik = () => {
    // This would open MikroTik import modal
    console.log('Import from MikroTik');
  };

  const handleCreateUser = () => {
    // Navigate to create user page
    window.location.href = '/users/create';
  };

  const handleEditUser = (userId) => {
    // Navigate to edit user page
    window.location.href = `/users/${userId}/edit`;
  };

  const handleDeleteUser = async (userId) => {
    if (window.confirm('Are you sure you want to delete this user?')) {
      try {
        await apiClient.entities.User.delete(userId);
        refetch();
      } catch (error) {
        console.error('Failed to delete user:', error);
      }
    }
  };

  const applyFilters = () => {
    refetch();
    setShowFilters(false);
  };

  const resetFilters = () => {
    setFilters({
      active: false,
      withExpiry: false,
      withoutExpiry: false,
      expired: false,
      offline: false
    });
    refetch();
  };

  if (isLoading) {
    return (
      <div className="fi-page fi-resource-list-records-page fi-resource-users">
        <div className="fi-page-header-main-ctn">
          <header className="fi-header">
            <div>
              <h1 className="fi-header-heading">Users</h1>
              <p className="fi-header-subheading">All users including hotspot and PPPoE users</p>
            </div>
          </header>
        </div>
        <div className="fi-page-main">
          <div className="fi-page-content">
            <div className="animate-pulse space-y-4">
              <div className="h-12 bg-gray-200 rounded"></div>
              <div className="h-64 bg-gray-200 rounded"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fi-page fi-resource-list-records-page fi-resource-users">
      {/* Header */}
      <div className="fi-page-header-main-ctn">
        <header className="fi-header">
          <div>
            <h1 className="fi-header-heading">Users</h1>
            <p className="fi-header-subheading">All users including hotspot and PPPoE users</p>
          </div>
          <div className="fi-header-actions-ctn">
            <div className="fi-ac fi-align-start">
              {/* Import Dropdown */}
              <div className="fi-dropdown">
                <Button
                  variant="outline"
                  className="fi-btn fi-outlined fi-size-md fi-ac-btn-group"
                >
                  <Upload className="w-4 h-4 mr-2" />
                  Import Users
                  <ChevronDown className="w-4 h-4 ml-2" />
                </Button>
              </div>
              
              {/* Create User Button */}
              <Button
                onClick={handleCreateUser}
                className="fi-btn fi-size-md fi-ac-btn-action fi-color-primary"
              >
                <Plus className="w-4 h-4 mr-2" />
                Create User
              </Button>
            </div>
          </div>
        </header>
      </div>

      {/* Main Content */}
      <div className="fi-page-main">
        <div className="fi-page-content">
          <div className="fi-sc fi-sc-has-gap fi-grid" style={{"--cols-default": "repeat(1, minmax(0, 1fr))"}}>
            
            {/* Tabs */}
            <div className="fi-grid-col" style={{"--col-span-default": "span 1 / span 1"}}>
              <div className="fi-sc-component">
                <div className="fi-sc-tabs">
                  <nav className="fi-tabs" role="tablist">
                    <button
                      type="button"
                      className={`fi-tabs-item ${activeTab === 'All' ? 'fi-active' : ''}`}
                      aria-selected={activeTab === 'All'}
                      role="tab"
                      onClick={() => setActiveTab('All')}
                    >
                      <Users className="w-5 h-5" />
                      <span className="fi-tabs-item-label">All</span>
                      <Badge className="fi-color fi-color-primary fi-text-color-700 dark:fi-text-color-300 fi-badge fi-size-sm">
                        {tabCounts.all}
                      </Badge>
                    </button>
                    
                    <button
                      type="button"
                      className={`fi-tabs-item ${activeTab === 'Hotspot' ? 'fi-active' : ''}`}
                      role="tab"
                      onClick={() => setActiveTab('Hotspot')}
                    >
                      <Wifi className="w-5 h-5" />
                      <span className="fi-tabs-item-label">Hotspot</span>
                      <Badge className="fi-color fi-color-primary fi-text-color-700 dark:fi-text-color-300 fi-badge fi-size-sm">
                        {tabCounts.hotspot}
                      </Badge>
                    </button>
                    
                    <button
                      type="button"
                      className={`fi-tabs-item ${activeTab === 'PPPoE' ? 'fi-active' : ''}`}
                      role="tab"
                      onClick={() => setActiveTab('PPPoE')}
                    >
                      <Router className="w-5 h-5" />
                      <span className="fi-tabs-item-label">PPPoE</span>
                      <Badge className="fi-color fi-color-primary fi-text-color-700 dark:fi-text-color-300 fi-badge fi-size-sm">
                        {tabCounts.pppoe}
                      </Badge>
                    </button>
                    
                    <button
                      type="button"
                      className={`fi-tabs-item ${activeTab === 'Paused' ? 'fi-active' : ''}`}
                      role="tab"
                      onClick={() => setActiveTab('Paused')}
                    >
                      <Pause className="w-5 h-5" />
                      <span className="fi-tabs-item-label">Paused</span>
                      <Badge className="fi-color fi-color-primary fi-text-color-700 dark:fi-text-color-300 fi-badge fi-size-sm">
                        {tabCounts.paused}
                      </Badge>
                    </button>
                    
                    <button
                      type="button"
                      className={`fi-tabs-item ${activeTab === 'Offline' ? 'fi-active' : ''}`}
                      role="tab"
                      onClick={() => setActiveTab('Offline')}
                    >
                      <WifiOff className="w-5 h-5" />
                      <span className="fi-tabs-item-label">Offline</span>
                      <Badge className="fi-color fi-color-primary fi-text-color-700 dark:fi-text-color-300 fi-badge fi-size-sm">
                        {tabCounts.offline}
                      </Badge>
                    </button>
                  </nav>
                </div>
              </div>
            </div>

            {/* Table Component */}
            <div className="fi-grid-col" style={{"--col-span-default": "span 1 / span 1"}}>
              <div className="fi-sc-component">
                <div className="fi-ta">
                  <div className="fi-ta-ctn fi-ta-ctn-with-footer fi-ta-ctn-with-header">
                    <div className="fi-ta-main">
                      
                      {/* Table Header Toolbar */}
                      <div className="fi-ta-header-ctn">
                        <div className="fi-ta-header-toolbar">
                          <div className="fi-ta-actions fi-align-start fi-wrapped">
                            
                            {/* Bulk Actions Dropdown */}
                            {selectedRecords.length > 0 && (
                              <div className="fi-dropdown">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="fi-btn fi-size-md fi-ac-btn-group"
                                >
                                  <MoreHorizontal className="w-4 h-4 mr-2" />
                                  Bulk actions
                                </Button>
                              </div>
                            )}
                            
                            {/* Search Field */}
                            <div className="fi-ta-search-field">
                              <div className="fi-input-wrp">
                                <div className="fi-input-wrp-prefix fi-input-wrp-prefix-has-content fi-inline">
                                  <Search className="w-5 h-5 text-gray-400" />
                                </div>
                                <div className="fi-input-wrp-content-ctn">
                                  <Input
                                    className="fi-input fi-input-has-inline-prefix"
                                    placeholder="Search"
                                    type="search"
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                  />
                                </div>
                              </div>
                            </div>
                            
                            {/* Filter Button */}
                            <div className="fi-dropdown fi-ta-filters-dropdown">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setShowFilters(!showFilters)}
                                className="fi-icon-btn fi-size-md fi-ac-icon-btn-action"
                                title="Filter"
                              >
                                <Filter className="w-4 h-4" />
                                <div className="fi-icon-btn-badge-ctn">
                                  <span className="fi-badge fi-size-xs">
                                    {Object.values(filters).filter(Boolean).length}
                                  </span>
                                </div>
                              </Button>
                            </div>
                            
                            {/* Column Manager */}
                            <div className="fi-dropdown fi-ta-col-manager-dropdown">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setShowColumnManager(!showColumnManager)}
                                className="fi-icon-btn fi-size-md fi-ac-icon-btn-action"
                                title="Column manager"
                              >
                                <Columns3 className="w-4 h-4" />
                              </Button>
                            </div>
                          </div>
                        </div>
                        
                        {/* Selection Indicator */}
                        {selectedRecords.length > 0 && (
                          <div className="fi-ta-selection-indicator">
                            <div>
                              <span>
                                {selectedRecords.length} record{selectedRecords.length > 1 ? 's' : ''} selected
                              </span>
                            </div>
                            <div>
                              <Button
                                variant="link"
                                size="sm"
                                onClick={() => setSelectedRecords([])}
                                className="fi-color fi-color-danger fi-text-color-600"
                              >
                                Deselect all
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                      
                      {/* Table Content */}
                      <div className="fi-ta-content-ctn fi-fixed-positioning-context">
                        {users.length === 0 ? (
                          <div className="fi-ta-empty-state">
                            <div className="fi-ta-empty-state-content">
                              <div className="fi-ta-empty-state-icon-bg">
                                <UserX className="w-12 h-12 text-gray-400" />
                              </div>
                              <h2 className="fi-ta-empty-state-heading">
                                No users found
                              </h2>
                              <p className="fi-ta-empty-state-description">
                                Add a new user by clicking the button above
                              </p>
                            </div>
                          </div>
                        ) : (
                          <table className="fi-ta-table">
                            <thead>
                              <tr>
                                <th className="fi-ta-header-cell">
                                  <input
                                    type="checkbox"
                                    className="fi-checkbox-input"
                                    checked={selectedRecords.length === users.length}
                                    onChange={handleSelectAll}
                                  />
                                </th>
                                {visibleColumns.username && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-name">
                                    <span className="fi-ta-header-cell-sort-btn">
                                      Username
                                      <ChevronDown className="w-4 h-4 ml-1" />
                                    </span>
                                  </th>
                                )}
                                {visibleColumns.phone && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-phone">
                                    <span className="fi-ta-header-cell-sort-btn">
                                      Phone
                                      <ChevronDown className="w-4 h-4 ml-1" />
                                    </span>
                                  </th>
                                )}
                                {visibleColumns.package && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-package">
                                    <span className="fi-ta-header-cell-sort-btn">
                                      Package
                                      <ChevronDown className="w-4 h-4 ml-1" />
                                    </span>
                                  </th>
                                )}
                                {visibleColumns.expiry && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-expiry">
                                    Expiry
                                  </th>
                                )}
                                {visibleColumns.status && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-status">
                                    Status
                                  </th>
                                )}
                                {visibleColumns.lastOnline && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-last-online">
                                    Last Online
                                  </th>
                                )}
                                <th className="fi-ta-header-cell">Actions</th>
                              </tr>
                            </thead>
                            <tbody>
                              {users.map((user) => (
                                <tr key={user.id} className="fi-ta-row">
                                  <td className="fi-ta-cell">
                                    <input
                                      type="checkbox"
                                      className="fi-checkbox-input"
                                      checked={selectedRecords.includes(user.id)}
                                      onChange={() => handleSelectRecord(user.id)}
                                    />
                                  </td>
                                  {visibleColumns.username && (
                                    <td className="fi-ta-cell fi-ta-cell-name">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          {user.username}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  {visibleColumns.phone && (
                                    <td className="fi-ta-cell fi-ta-cell-phone">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          {user.phone || 'N/A'}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  {visibleColumns.package && (
                                    <td className="fi-ta-cell fi-ta-cell-package">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          {user.package_name}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  {visibleColumns.expiry && (
                                    <td className="fi-ta-cell fi-ta-cell-expiry">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          {user.expiry_date ? format(new Date(user.expiry_date), 'MMM d, yyyy') : 'No Expiry'}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  {visibleColumns.status && (
                                    <td className="fi-ta-cell fi-ta-cell-status">
                                      <Badge className={user.is_paused ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'}>
                                        {user.is_paused ? 'Paused' : 'Active'}
                                      </Badge>
                                    </td>
                                  )}
                                  {visibleColumns.lastOnline && (
                                    <td className="fi-ta-cell fi-ta-cell-last-online">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          {user.last_online ? format(new Date(user.last_online), 'MMM d, HH:mm') : 'Never'}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  <td className="fi-ta-cell">
                                    <div className="fi-ta-actions">
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => handleEditUser(user.id)}
                                        className="fi-icon-btn fi-size-sm"
                                        title="Edit user"
                                      >
                                        <Edit className="w-4 h-4" />
                                      </Button>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => handleDeleteUser(user.id)}
                                        className="fi-icon-btn fi-size-sm text-red-600"
                                        title="Delete user"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </Button>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

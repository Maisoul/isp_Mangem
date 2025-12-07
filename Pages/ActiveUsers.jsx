import React, { useState } from "react";
import { realApi } from "../src/api/apiClient";
import { useQuery } from "@tanstack/react-query";
import { Badge } from "../src/components/ui/badge";
import { Button } from "../src/components/ui/button";
import { Input } from "../src/components/ui/input";
import { 
  UserCheck, 
  Activity, 
  Clock, 
  Wifi, 
  Search, 
  MoreHorizontal,
  Unplug,
  RefreshCw,
  Users,
  Router,
  Columns3,
  ChevronDown
} from "lucide-react";
import { format } from "date-fns";

export default function ActiveUsers({ apiClient = realApi }) {
  const [activeTab, setActiveTab] = useState('0'); // 0: All, 1: Hotspot, 2: PPPoE
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedRecords, setSelectedRecords] = useState([]);
  const [showColumnManager, setShowColumnManager] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState({
    username: true,
    account_number: false,
    phone: false,
    ip_mac: true,
    router: true,
    session_start: true,
    session_end: true
  });

  // Fetch active sessions with real-time updates
  const { data: sessions = [], isLoading, refetch } = useQuery({
    queryKey: ['active-sessions', activeTab, searchTerm],
    queryFn: async () => {
      const params = {};
      
      // Add connection type filter
      if (activeTab === '1') params.connection_type = 'hotspot';
      if (activeTab === '2') params.connection_type = 'pppoe';
      
      // Add search term
      if (searchTerm) params.search = searchTerm;
      
      return apiClient.entities.ActiveUsers.getSessions(params);
    },
    refetchInterval: 60000, // Refresh every 60 seconds
  });

  // Fetch session statistics
  const { data: stats = {} } = useQuery({
    queryKey: ['active-users-stats'],
    queryFn: () => apiClient.entities.ActiveUsers.getStats(),
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  // Fetch customers for user details (fallback)
  const { data: customers = [] } = useQuery({
    queryKey: ['customers'],
    queryFn: () => apiClient.entities.Customer.list(),
  });

  // Fetch routers/NAS devices (fallback)
  const { data: routers = [] } = useQuery({
    queryKey: ['routers'],
    queryFn: () => apiClient.entities.Router.list(),
  });

  // Process active users data (sessions already come processed from API)
  const activeUsers = sessions.map(session => ({
    ...session,
    // Ensure consistent field names
    username: session.username || 'Unknown',
    customer_name: session.customer_name || 'Unknown',
    account_number: session.account_number || 'N/A',
    phone: session.phone || 'N/A',
    framedipaddress: session.framed_ip_address || session.ip_address || 'N/A',
    router_name: session.router_name || session.router_display_name || 'Unknown',
    acctstarttime: session.session_start || session.start_time,
    session_end: session.session_end || session.end_time,
    connection_type: session.connection_type || 'hotspot'
  }));

  // Filter users based on search term (client-side filtering for immediate response)
  const filteredUsers = activeUsers.filter(user => 
    user.username?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.customer_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.account_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.framedipaddress?.includes(searchTerm)
  );

  // Tab counts from stats or calculated from sessions
  const tabCounts = {
    all: stats.total_active || activeUsers.length,
    hotspot: stats.hotspot_count || activeUsers.filter(u => u.connection_type === 'hotspot').length,
    pppoe: stats.pppoe_count || activeUsers.filter(u => u.connection_type === 'pppoe').length
  };

  const handleSelectAll = () => {
    if (selectedRecords.length === filteredUsers.length) {
      setSelectedRecords([]);
    } else {
      setSelectedRecords(filteredUsers.map(user => user.id));
    }
  };

  const handleSelectRecord = (id) => {
    setSelectedRecords(prev => 
      prev.includes(id) 
        ? prev.filter(recordId => recordId !== id)
        : [...prev, id]
    );
  };

  const handleBulkDisconnect = async (sessionIds = selectedRecords) => {
    if (sessionIds.length === 0) return;
    
    try {
      if (sessionIds.length === 1) {
        // Single disconnect
        await apiClient.entities.ActiveUsers.disconnect(sessionIds[0]);
      } else {
        // Bulk disconnect
        await apiClient.entities.ActiveUsers.bulkDisconnect(sessionIds);
      }
      
      setSelectedRecords([]);
      refetch();
      
      // Show success message
      console.log(`Successfully disconnected ${sessionIds.length} user${sessionIds.length > 1 ? 's' : ''}`);
    } catch (error) {
      console.error('Failed to disconnect users:', error);
      // Show error message to user
      alert(`Failed to disconnect users: ${error.message}`);
    }
  };

  const formatDuration = (startTime) => {
    if (!startTime) return 'N/A';
    const start = new Date(startTime);
    const now = new Date();
    const diffMs = now - start;
    const hours = Math.floor(diffMs / (1000 * 60 * 60));
    const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    return `${hours}h ${minutes}m`;
  };

  if (isLoading) {
    return (
      <div className="fi-page fi-resource-list-records-page fi-resource-active-users">
        <div className="fi-page-header-main-ctn">
          <header className="fi-header">
            <div>
              <h1 className="fi-header-heading">Active Users</h1>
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
    <div className="fi-page fi-resource-list-records-page fi-resource-active-users">
      {/* Header */}
      <div className="fi-page-header-main-ctn">
        <header className="fi-header">
          <div>
            <h1 className="fi-header-heading">Active Users</h1>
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
                      className={`fi-tabs-item ${activeTab === '0' ? 'fi-active' : ''}`}
                      aria-selected={activeTab === '0'}
                      role="tab"
                      onClick={() => setActiveTab('0')}
                    >
                      <Users className="w-5 h-5" />
                      <span className="fi-tabs-item-label">All</span>
                      <Badge className="fi-color fi-color-primary fi-text-color-700 dark:fi-text-color-300 fi-badge fi-size-sm">
                        {tabCounts.all}
                      </Badge>
                    </button>
                    
                    <button
                      type="button"
                      className={`fi-tabs-item ${activeTab === '1' ? 'fi-active' : ''}`}
                      role="tab"
                      onClick={() => setActiveTab('1')}
                    >
                      <Wifi className="w-5 h-5" />
                      <span className="fi-tabs-item-label">Hotspot</span>
                      <Badge className="fi-color fi-color-primary fi-text-color-700 dark:fi-text-color-300 fi-badge fi-size-sm">
                        {tabCounts.hotspot}
                      </Badge>
                    </button>
                    
                    <button
                      type="button"
                      className={`fi-tabs-item ${activeTab === '2' ? 'fi-active' : ''}`}
                      role="tab"
                      onClick={() => setActiveTab('2')}
                    >
                      <Router className="w-5 h-5" />
                      <span className="fi-tabs-item-label">PPPoE</span>
                      <Badge className="fi-color fi-color-primary fi-text-color-700 dark:fi-text-color-300 fi-badge fi-size-sm">
                        {tabCounts.pppoe}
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
                                  onClick={handleBulkDisconnect}
                                  className="fi-btn fi-size-md fi-ac-btn-group"
                                >
                                  <Unplug className="w-4 h-4 mr-2" />
                                  Disconnect ({selectedRecords.length})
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
                        {filteredUsers.length === 0 ? (
                          <div className="fi-ta-empty-state">
                            <div className="fi-ta-empty-state-content">
                              <div className="fi-ta-empty-state-icon-bg">
                                <Activity className="w-12 h-12 text-gray-400" />
                              </div>
                              <h2 className="fi-ta-empty-state-heading">
                                No Active Users
                              </h2>
                              <p className="fi-ta-empty-state-description">
                                There are no active users at the moment.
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
                                    checked={selectedRecords.length === filteredUsers.length}
                                    onChange={handleSelectAll}
                                  />
                                </th>
                                {visibleColumns.username && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-username">
                                    <span className="fi-ta-header-cell-sort-btn">
                                      Username
                                      <ChevronDown className="w-4 h-4 ml-1" />
                                    </span>
                                  </th>
                                )}
                                {visibleColumns.account_number && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-account-number md:fi-visible">
                                    Account Number
                                  </th>
                                )}
                                {visibleColumns.phone && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-phone">
                                    Phone
                                  </th>
                                )}
                                {visibleColumns.ip_mac && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-framedipaddress md:fi-visible">
                                    IP/MAC
                                  </th>
                                )}
                                {visibleColumns.router && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-router">
                                    Router
                                  </th>
                                )}
                                {visibleColumns.session_start && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-acctstarttime md:fi-visible">
                                    Session Start
                                  </th>
                                )}
                                {visibleColumns.session_end && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-session-end">
                                    Session End
                                  </th>
                                )}
                                <th className="fi-ta-header-cell">Actions</th>
                              </tr>
                            </thead>
                            <tbody>
                              {filteredUsers.map((user) => (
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
                                    <td className="fi-ta-cell fi-ta-cell-username">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          {user.username}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  {visibleColumns.account_number && (
                                    <td className="fi-ta-cell fi-ta-cell-account-number md:fi-visible">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          {user.account_number}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  {visibleColumns.phone && (
                                    <td className="fi-ta-cell fi-ta-cell-phone">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          {user.phone}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  {visibleColumns.ip_mac && (
                                    <td className="fi-ta-cell fi-ta-cell-framedipaddress md:fi-visible">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label font-mono text-sm">
                                          {user.framedipaddress}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  {visibleColumns.router && (
                                    <td className="fi-ta-cell fi-ta-cell-router">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          {user.router_name}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  {visibleColumns.session_start && (
                                    <td className="fi-ta-cell fi-ta-cell-acctstarttime md:fi-visible">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          {user.acctstarttime ? format(new Date(user.acctstarttime), 'MMM d, HH:mm') : 'N/A'}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  {visibleColumns.session_end && (
                                    <td className="fi-ta-cell fi-ta-cell-session-end">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          {formatDuration(user.acctstarttime)}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  <td className="fi-ta-cell">
                                    <div className="fi-ta-actions">
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => handleBulkDisconnect([user.id])}
                                        className="fi-icon-btn fi-size-sm"
                                        title="Disconnect user"
                                      >
                                        <Unplug className="w-4 h-4" />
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

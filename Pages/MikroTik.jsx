import React, { useState } from "react";
import { realApi } from "../src/api/apiClient";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Badge } from "../src/components/ui/badge";
import { Button } from "../src/components/ui/button";
import { Input } from "../src/components/ui/input";
import { 
  Router, 
  Plus, 
  Search, 
  Wifi, 
  Activity, 
  Settings, 
  RefreshCw, 
  Power, 
  Edit,
  MoreHorizontal,
  Filter,
  Columns3,
  ChevronDown,
  Eye,
  Download,
  Trash2,
  HelpCircle,
  Zap
} from "lucide-react";
import { format } from "date-fns";

export default function MikroTik({ apiClient = realApi }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedRecords, setSelectedRecords] = useState([]);
  const [activeTab, setActiveTab] = useState("all");
  const [statusFilter, setStatusFilter] = useState(null);
  const [visibleColumns, setVisibleColumns] = useState({
    board_name: true,
    provisioning_status: true,
    cpu_load: true,
    memory: true,
    status: true,
    remote_winbox: true
  });
  
  const queryClient = useQueryClient();

  const { data: routerData = [], isLoading, refetch } = useQuery({
    queryKey: ['mikrotik-routers', searchTerm, activeTab, statusFilter],
    queryFn: async () => {
      const params = {};
      
      // Add search term
      if (searchTerm) params.search = searchTerm;
      
      // Add status filter based on active tab
      if (activeTab !== 'all') params.status = activeTab;
      
      // Add additional status filter
      if (statusFilter) params.filter_status = statusFilter;
      
      const response = await apiClient.entities.MikroTik.list(params);
      return response.data || response;
    },
    refetchInterval: 10000, // Refresh every 10 seconds like the original
  });

  // Process router data
  const routers = routerData.map(router => ({
    ...router,
    board_name: router.board_name || router.name || 'MikroTik Router',
    provisioning_status: router.provisioning_status || 'Command Pending',
    cpu_load: router.cpu_load || router.cpu_usage || 0,
    memory: router.memory || router.memory_usage || 0,
    zabbix_status: router.zabbix_status || router.status || 'offline',
    remote_winbox_port: router.new_remote_winbox_port || router.remote_winbox_port || '-',
    status_display: router.zabbix_status || router.status || 'offline'
  }));

  // Calculate status counts
  const statusCounts = {
    all: routers.length,
    online: routers.filter(r => r.zabbix_status === 'online').length,
    offline: routers.filter(r => r.zabbix_status === 'offline').length
  };

  // Selection handlers
  const handleSelectAll = () => {
    if (selectedRecords.length === routers.length) {
      setSelectedRecords([]);
    } else {
      setSelectedRecords(routers.map(router => router.id));
    }
  };

  const handleSelectRecord = (id) => {
    setSelectedRecords(prev => 
      prev.includes(id) 
        ? prev.filter(recordId => recordId !== id)
        : [...prev, id]
    );
  };

  // Action handlers
  const handleCreateRouter = () => {
    window.location.href = '/mikrotik/create';
  };

  const handleViewRouter = (id) => {
    window.location.href = `/mikrotik/${id}/view`;
  };

  const handleRouterAction = async (routerId, action) => {
    try {
      await apiClient.entities.MikroTik.action(routerId, action);
      refetch();
    } catch (error) {
      console.error(`Failed to ${action} router:`, error);
    }
  };

  const handleBulkAction = async (action) => {
    if (selectedRecords.length === 0) return;
    
    try {
      await apiClient.entities.MikroTik.bulkAction(selectedRecords, action);
      setSelectedRecords([]);
      refetch();
    } catch (error) {
      console.error(`Failed to perform bulk ${action}:`, error);
    }
  };

  if (isLoading) {
    return (
      <div className="fi-page fi-resource-list-records-page fi-resource-nas">
        <div className="fi-page-header-main-ctn">
          <header className="fi-header">
            <div>
              <h1 className="fi-header-heading">MikroTik Routers</h1>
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
    <div className="fi-page fi-resource-list-records-page fi-resource-nas">
      {/* Header */}
      <div className="fi-page-header-main-ctn">
        <header className="fi-header">
          <div>
            <h1 className="fi-header-heading">MikroTik Routers</h1>
            <p className="fi-header-subheading">
              Manage your MikroTik routers on this page
            </p>
          </div>
          <div className="fi-header-actions-ctn">
            <div className="fi-ac fi-align-start">
              <Button
                variant="outline"
                className="fi-color fi-color-info fi-text-color-600 dark:fi-text-color-300 fi-btn fi-outlined fi-size-md fi-ac-btn-action"
                onClick={() => window.open('https://youtu.be/JY61-fPKJAc?si=pOGlbUfoaMAZd8ZH', '_blank')}
              >
                <HelpCircle className="w-5 h-5 mr-2" />
                Tutorial
              </Button>
              <Button
                onClick={handleCreateRouter}
                className="fi-color fi-color-primary fi-bg-color-400 hover:fi-bg-color-300 dark:fi-bg-color-600 dark:hover:fi-bg-color-700 fi-text-color-950 hover:fi-text-color-800 dark:fi-text-color-0 dark:hover:fi-text-color-0 fi-btn fi-size-md fi-ac-btn-action"
              >
                <Router className="w-5 h-5 mr-2" />
                Link a MikroTik
              </Button>
            </div>
          </div>
        </header>
      </div>

      {/* Main Content */}
      <div className="fi-page-main">
        <div className="fi-page-content">
          <div className="fi-sc fi-sc-has-gap fi-grid" style={{"--cols-default": "repeat(1, minmax(0, 1fr))"}}>
            
            {/* Tabs Component */}
            <div className="fi-grid-col" style={{"--col-span-default": "span 1 / span 1"}}>
              <div className="fi-sc-component">
                <div className="fi-sc-tabs">
                  <nav className="fi-tabs" role="tablist">
                    <button
                      type="button"
                      className={`fi-tabs-item ${activeTab === 'all' ? 'fi-active' : ''}`}
                      onClick={() => setActiveTab('all')}
                    >
                      <Router className="w-5 h-5 mr-2" />
                      <span className="fi-tabs-item-label">All</span>
                      <span className="fi-color fi-color-primary fi-text-color-700 dark:fi-text-color-300 fi-badge fi-size-sm">
                        <span className="fi-badge-label-ctn">
                          <span className="fi-badge-label">{statusCounts.all}</span>
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      className={`fi-tabs-item ${activeTab === 'online' ? 'fi-active' : ''}`}
                      onClick={() => setActiveTab('online')}
                    >
                      <Wifi className="w-5 h-5 mr-2" />
                      <span className="fi-tabs-item-label">Online</span>
                      <span className="fi-color fi-color-success fi-text-color-700 dark:fi-text-color-300 fi-badge fi-size-sm">
                        <span className="fi-badge-label-ctn">
                          <span className="fi-badge-label">{statusCounts.online}</span>
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      className={`fi-tabs-item ${activeTab === 'offline' ? 'fi-active' : ''}`}
                      onClick={() => setActiveTab('offline')}
                    >
                      <Zap className="w-5 h-5 mr-2" />
                      <span className="fi-tabs-item-label">Offline</span>
                      <span className="fi-color fi-color-danger fi-text-color-700 dark:fi-text-color-200 fi-badge fi-size-sm">
                        <span className="fi-badge-label-ctn">
                          <span className="fi-badge-label">{statusCounts.offline}</span>
                        </span>
                      </span>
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
                            {/* No bulk actions in original */}
                          </div>
                          <div>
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
                          </div>
                        </div>
                      </div>
                      
                      {/* Table Content */}
                      <div className="fi-ta-content-ctn fi-fixed-positioning-context">
                        {routers.length === 0 ? (
                          <div className="fi-ta-empty-state">
                            <div className="fi-ta-empty-state-content">
                              <div className="fi-ta-empty-state-icon-bg">
                                <Router className="w-16 h-16 text-gray-300" />
                              </div>
                              <h2 className="fi-ta-empty-state-heading">No MikroTik routers yet</h2>
                              <p className="fi-ta-empty-state-description">
                                Once you link MikroTik routers, they will appear here.
                              </p>
                              <div className="fi-ta-actions fi-align-center fi-wrapped">
                                <Button
                                  onClick={handleCreateRouter}
                                  className="fi-color fi-color-primary fi-bg-color-400 hover:fi-bg-color-300 dark:fi-bg-color-600 dark:hover:fi-bg-color-700 fi-text-color-950 hover:fi-text-color-800 dark:fi-text-color-0 dark:hover:fi-text-color-0 fi-btn fi-size-md fi-ac-btn-action"
                                >
                                  <Plus className="w-4 h-4 mr-2" />
                                  Link a MikroTik
                                </Button>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <table className="fi-ta-table">
                            <thead>
                              <tr>
                                {visibleColumns.board_name && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-board-name">
                                    Board Name
                                  </th>
                                )}
                                {visibleColumns.provisioning_status && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-provisioning-status">
                                    Provisioning
                                  </th>
                                )}
                                {visibleColumns.cpu_load && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-cpu-load">
                                    CPU
                                  </th>
                                )}
                                {visibleColumns.memory && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-memory">
                                    Memory
                                  </th>
                                )}
                                {visibleColumns.status && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-status">
                                    Status
                                  </th>
                                )}
                                {visibleColumns.remote_winbox && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-remote-winbox">
                                    Remote Winbox
                                  </th>
                                )}
                                <th className="fi-ta-actions-header-cell fi-ta-empty-header-cell"></th>
                              </tr>
                            </thead>
                            <tbody>
                              {routers.map((router) => (
                                <tr key={router.id} className="fi-ta-row fi-clickable">
                                  {visibleColumns.board_name && (
                                    <td className="fi-ta-cell fi-ta-cell-board-name">
                                      <button
                                        onClick={() => handleViewRouter(router.id)}
                                        className="fi-ta-col"
                                      >
                                        <div className="fi-size-sm fi-ta-text-item fi-wrapped fi-ta-text">
                                          <span>{router.board_name}</span>
                                        </div>
                                      </button>
                                    </td>
                                  )}
                                  {visibleColumns.provisioning_status && (
                                    <td className="fi-ta-cell fi-ta-cell-provisioning-status">
                                      <button
                                        onClick={() => handleRouterAction(router.id, 'provision')}
                                        className="fi-ta-col"
                                      >
                                        <div className="fi-ta-text-item fi-ta-text-has-badges fi-ta-text">
                                          <span className="fi-color fi-color-primary fi-text-color-700 dark:fi-text-color-300 fi-badge fi-size-sm">
                                            {router.provisioning_status}
                                          </span>
                                        </div>
                                      </button>
                                    </td>
                                  )}
                                  {visibleColumns.cpu_load && (
                                    <td className="fi-ta-cell fi-ta-cell-cpu-load">
                                      <button
                                        onClick={() => handleViewRouter(router.id)}
                                        className="fi-ta-col"
                                      >
                                        <div className="fi-ta-text-item fi-ta-text-has-badges fi-ta-text">
                                          <span className="fi-color fi-color-success fi-text-color-700 dark:fi-text-color-300 fi-badge fi-size-sm">
                                            {router.cpu_load}%
                                          </span>
                                        </div>
                                      </button>
                                    </td>
                                  )}
                                  {visibleColumns.memory && (
                                    <td className="fi-ta-cell fi-ta-cell-memory">
                                      <button
                                        onClick={() => handleViewRouter(router.id)}
                                        className="fi-ta-col"
                                      >
                                        <div className="fi-ta-text-item fi-ta-text-has-badges fi-ta-text">
                                          <span className="fi-color fi-color-primary fi-text-color-700 dark:fi-text-color-300 fi-badge fi-size-sm">
                                            {router.memory} MB
                                          </span>
                                        </div>
                                      </button>
                                    </td>
                                  )}
                                  {visibleColumns.status && (
                                    <td className="fi-ta-cell fi-ta-cell-status">
                                      <button
                                        onClick={() => handleViewRouter(router.id)}
                                        className="fi-ta-col"
                                      >
                                        <div className="fi-ta-text-item fi-ta-text-has-badges fi-ta-text">
                                          <span className={`fi-badge fi-size-sm ${
                                            router.status_display === 'online' ? 'fi-color-success' : 'fi-color-danger'
                                          } fi-text-color-700 dark:fi-text-color-300`}>
                                            {router.status_display === 'online' ? 'Online' : 'Offline'}
                                          </span>
                                        </div>
                                      </button>
                                    </td>
                                  )}
                                  {visibleColumns.remote_winbox && (
                                    <td className="fi-ta-cell fi-ta-cell-remote-winbox">
                                      <button
                                        onClick={() => navigator.clipboard.writeText(router.remote_winbox_port)}
                                        className="fi-ta-col fi-ta-col-has-column-url"
                                      >
                                        <div className="fi-color fi-color-danger fi-text-color-600 dark:fi-text-color-400 fi-size-sm fi-ta-text-item fi-ta-text">
                                          <span className="fi-copyable">
                                            <Wifi className="w-4 h-4 mr-1 inline" />
                                            {router.remote_winbox_port}
                                          </span>
                                        </div>
                                      </button>
                                    </td>
                                  )}
                                  <td className="fi-ta-cell">
                                    <div className="fi-ta-actions">
                                      <div className="fi-dropdown">
                                        <Button
                                          variant="ghost"
                                          size="sm"
                                          className="fi-color fi-color-primary fi-text-color-600 hover:fi-text-color-700 dark:fi-text-color-500 dark:hover:fi-text-color-400 fi-icon-btn fi-size-md fi-ac-icon-btn-group"
                                        >
                                          <MoreHorizontal className="w-4 h-4" />
                                        </Button>
                                        {/* Dropdown content would go here */}
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        )}
                      </div>
                      
                      {/* Pagination */}
                      <nav className="fi-pagination" role="navigation">
                        <span className="fi-pagination-overview">
                          Showing {routers.length} result{routers.length !== 1 ? 's' : ''}
                        </span>
                      </nav>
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

import React, { useState } from "react";
import { realApi } from "../src/api/apiClient";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Badge } from "../src/components/ui/badge";
import { Button } from "../src/components/ui/button";
import { Input } from "../src/components/ui/input";
import { 
  Package, 
  Plus, 
  Search, 
  MoreHorizontal,
  Upload,
  Trash2,
  Filter,
  Columns3,
  ChevronDown,
  Wifi,
  Router,
  Zap,
  Star,
  Gift
} from "lucide-react";
import { format } from "date-fns";

export default function Packages({ apiClient = realApi }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState('all');
  const [selectedRecords, setSelectedRecords] = useState([]);
  const [showFilters, setShowFilters] = useState(false);
  const [showColumnManager, setShowColumnManager] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState({
    name: true,
    price: true,
    speed: true,
    time: true,
    type: true,
    devices: true,
    enabled: true
  });
  
  const queryClient = useQueryClient();

  const { data: packagesData = [], isLoading, refetch } = useQuery({
    queryKey: ['packages', activeTab, searchTerm],
    queryFn: async () => {
      const params = {};
      
      // Add tab filtering
      if (activeTab === 'hotspot') {
        params.type = 'hotspot';
      } else if (activeTab === 'pppoe') {
        params.type = 'pppoe';
      } else if (activeTab === 'bundles') {
        params.type = 'data_plan';
      } else if (activeTab === 'trial') {
        params.is_trial = true;
      }
      
      // Add search term
      if (searchTerm) params.search = searchTerm;
      
      const response = await apiClient.entities.Package.list(params);
      return response.data || response;
    },
    refetchInterval: 60000, // Refresh every minute
  });

  // Get package statistics
  const { data: packageStats = {} } = useQuery({
    queryKey: ['package-stats'],
    queryFn: () => apiClient.entities.Package.getStats(),
    refetchInterval: 60000,
  });

  // Process packages data
  const packages = packagesData.map(pkg => ({
    ...pkg,
    package_name: pkg.name || pkg.plan_name,
    speed_display: formatSpeed(pkg.download_speed || pkg.speed),
    time_display: pkg.time_limit || pkg.duration || 'Unlimited',
    type_display: pkg.type?.charAt(0).toUpperCase() + pkg.type?.slice(1) || 'Standard',
    devices_display: pkg.device_limit || pkg.max_devices || 'Unlimited',
    enabled_display: pkg.is_active ? 'Yes' : 'No'
  }));

  // Tab counts from stats or calculated
  const tabCounts = {
    all: packageStats.total_packages || packages.length,
    hotspot: packageStats.hotspot_packages || packages.filter(p => p.type === 'hotspot').length,
    pppoe: packageStats.pppoe_packages || packages.filter(p => p.type === 'pppoe').length,
    bundles: packageStats.data_plan_packages || packages.filter(p => p.type === 'data_plan').length,
    trial: packageStats.trial_packages || packages.filter(p => p.is_trial).length
  };

  // Selection handlers
  const handleSelectAll = () => {
    if (selectedRecords.length === packages.length) {
      setSelectedRecords([]);
    } else {
      setSelectedRecords(packages.map(pkg => pkg.id));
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
  const handleCreatePackage = () => {
    setShowCreateModal(true);
  };

  const handleEditPackage = (packageId) => {
    // Navigate to edit package page or open modal
    window.location.href = `/packages/${packageId}/edit`;
  };

  const handleBulkExport = async () => {
    if (selectedRecords.length === 0) return;
    
    try {
      const data = await apiClient.entities.Package.export(selectedRecords);
      console.log('Export data:', data);
    } catch (error) {
      console.error('Failed to export packages:', error);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedRecords.length === 0) return;
    
    if (window.confirm(`Are you sure you want to delete ${selectedRecords.length} packages?`)) {
      try {
        await apiClient.entities.Package.bulkDelete(selectedRecords);
        setSelectedRecords([]);
        refetch();
      } catch (error) {
        console.error('Failed to delete packages:', error);
      }
    }
  };

  const formatSpeed = (speed) => {
    if (!speed) return 'N/A';
    if (speed >= 1000) {
      return `${speed / 1000}Gbps`;
    }
    return `${speed}Mbps`;
  };

  if (isLoading) {
    return (
      <div className="fi-page fi-resource-list-records-page fi-resource-packages">
        <div className="fi-page-header-main-ctn">
          <header className="fi-header">
            <div>
              <h1 className="fi-header-heading">Packages</h1>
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
    <div className="fi-page fi-resource-list-records-page fi-resource-packages">
      {/* Header */}
      <div className="fi-page-header-main-ctn">
        <header className="fi-header">
          <div>
            <h1 className="fi-header-heading">Packages</h1>
            <p className="fi-header-subheading">
              Manage internet packages for your clients - create pricing plans, set speeds, configure schedules and assign to MikroTik devices
            </p>
          </div>
          <div className="fi-header-actions-ctn">
            <div className="fi-ac fi-align-start">
              <Button
                className="fi-color fi-color-info fi-bg-color-600 hover:fi-bg-color-500 dark:fi-bg-color-600 dark:hover:fi-bg-color-500 fi-text-color-0 hover:fi-text-color-0 dark:fi-text-color-0 dark:hover:fi-text-color-0 fi-btn fi-size-md fi-ac-btn-action"
                onClick={() => console.log('Quick Templates')}
              >
                <Star className="w-4 h-4 mr-2" />
                Quick Templates
              </Button>
              <Button
                className="fi-btn fi-size-md fi-ac-btn-action"
                onClick={() => console.log('Package Guide')}
              >
                <Package className="w-4 h-4 mr-2" />
                Package Guide
              </Button>
              <Button
                onClick={handleCreatePackage}
                className="fi-color fi-color-primary fi-bg-color-400 hover:fi-bg-color-300 dark:fi-bg-color-600 dark:hover:fi-bg-color-700 fi-text-color-950 hover:fi-text-color-800 dark:fi-text-color-0 dark:hover:fi-text-color-0 fi-btn fi-size-md fi-ac-btn-action"
              >
                <Package className="w-4 h-4 mr-2" />
                Create Package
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
                      className={`fi-tabs-item ${activeTab === 'all' ? 'fi-active' : ''}`}
                      aria-selected={activeTab === 'all'}
                      role="tab"
                      onClick={() => setActiveTab('all')}
                    >
                      <Package className="w-5 h-5" />
                      <span className="fi-tabs-item-label">All</span>
                      <span className="fi-color fi-color-primary fi-text-color-700 dark:fi-text-color-300 fi-badge fi-size-sm">
                        <span className="fi-badge-label-ctn">
                          <span className="fi-badge-label">{tabCounts.all}</span>
                        </span>
                      </span>
                    </button>
                    
                    <button
                      type="button"
                      className={`fi-tabs-item ${activeTab === 'hotspot' ? 'fi-active' : ''}`}
                      role="tab"
                      onClick={() => setActiveTab('hotspot')}
                    >
                      <Wifi className="w-5 h-5" />
                      <span className="fi-tabs-item-label">Hotspot</span>
                      <span className="fi-color fi-color-primary fi-text-color-700 dark:fi-text-color-300 fi-badge fi-size-sm">
                        <span className="fi-badge-label-ctn">
                          <span className="fi-badge-label">{tabCounts.hotspot}</span>
                        </span>
                      </span>
                    </button>
                    
                    <button
                      type="button"
                      className={`fi-tabs-item ${activeTab === 'pppoe' ? 'fi-active' : ''}`}
                      role="tab"
                      onClick={() => setActiveTab('pppoe')}
                    >
                      <Router className="w-5 h-5" />
                      <span className="fi-tabs-item-label">PPPOE</span>
                      <span className="fi-color fi-color-primary fi-text-color-700 dark:fi-text-color-300 fi-badge fi-size-sm">
                        <span className="fi-badge-label-ctn">
                          <span className="fi-badge-label">{tabCounts.pppoe}</span>
                        </span>
                      </span>
                    </button>
                    
                    <button
                      type="button"
                      className={`fi-tabs-item ${activeTab === 'bundles' ? 'fi-active' : ''}`}
                      role="tab"
                      onClick={() => setActiveTab('bundles')}
                    >
                      <Zap className="w-5 h-5" />
                      <span className="fi-tabs-item-label">Data Plans (Beta)</span>
                      <span className="fi-color fi-color-primary fi-text-color-700 dark:fi-text-color-300 fi-badge fi-size-sm">
                        <span className="fi-badge-label-ctn">
                          <span className="fi-badge-label">{tabCounts.bundles}</span>
                        </span>
                      </span>
                    </button>
                    
                    <button
                      type="button"
                      className={`fi-tabs-item ${activeTab === 'trial' ? 'fi-active' : ''}`}
                      role="tab"
                      onClick={() => setActiveTab('trial')}
                    >
                      <Gift className="w-5 h-5" />
                      <span className="fi-tabs-item-label">Free Trial</span>
                      <span className="fi-color fi-color-primary fi-text-color-700 dark:fi-text-color-300 fi-badge fi-size-sm">
                        <span className="fi-badge-label-ctn">
                          <span className="fi-badge-label">{tabCounts.trial}</span>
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
                        {packages.length === 0 ? (
                          <div className="minimal-empty-state">
                            <Package className="empty-icon" />
                            <h3 className="empty-title">No packages yet</h3>
                            <p className="empty-description">Create your first package to start offering internet services to your clients.</p>
                            <div className="empty-actions">
                              <Button className="empty-btn btn-primary" onClick={handleCreatePackage}>
                                <Plus className="w-4 h-4 mr-2" />
                                Create Package
                              </Button>
                              <Button className="empty-btn btn-ghost" onClick={() => console.log('Use Template')}>
                                <Star className="w-4 h-4 mr-2" />
                                Use Template
                              </Button>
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
                                    checked={selectedRecords.length === packages.length}
                                    onChange={handleSelectAll}
                                  />
                                </th>
                                {visibleColumns.name && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-name">
                                    <span className="fi-ta-header-cell-sort-btn">
                                      Name
                                      <ChevronDown className="w-4 h-4 ml-1" />
                                    </span>
                                  </th>
                                )}
                                {visibleColumns.price && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-price">
                                    <span className="fi-ta-header-cell-sort-btn">
                                      Price
                                      <ChevronDown className="w-4 h-4 ml-1" />
                                    </span>
                                  </th>
                                )}
                                {visibleColumns.speed && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-speed">
                                    <span className="fi-ta-header-cell-sort-btn">
                                      Speed
                                      <ChevronDown className="w-4 h-4 ml-1" />
                                    </span>
                                  </th>
                                )}
                                {visibleColumns.time && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-time">
                                    <span className="fi-ta-header-cell-sort-btn">
                                      Time
                                      <ChevronDown className="w-4 h-4 ml-1" />
                                    </span>
                                  </th>
                                )}
                                {visibleColumns.type && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-type">
                                    <span className="fi-ta-header-cell-sort-btn">
                                      Type
                                      <ChevronDown className="w-4 h-4 ml-1" />
                                    </span>
                                  </th>
                                )}
                                {visibleColumns.devices && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-devices">
                                    <span className="fi-ta-header-cell-sort-btn">
                                      Devices
                                      <ChevronDown className="w-4 h-4 ml-1" />
                                    </span>
                                  </th>
                                )}
                                {visibleColumns.enabled && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-enabled">
                                    Enabled
                                  </th>
                                )}
                              </tr>
                            </thead>
                            <tbody>
                              {packages.map((pkg) => (
                                <tr key={pkg.id} className="fi-ta-row">
                                  <td className="fi-ta-cell">
                                    <input
                                      type="checkbox"
                                      className="fi-checkbox-input"
                                      checked={selectedRecords.includes(pkg.id)}
                                      onChange={() => handleSelectRecord(pkg.id)}
                                    />
                                  </td>
                                  {visibleColumns.name && (
                                    <td className="fi-ta-cell fi-ta-cell-name">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          {pkg.package_name}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  {visibleColumns.price && (
                                    <td className="fi-ta-cell fi-ta-cell-price">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          Ksh {pkg.price?.toLocaleString() || '0'}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  {visibleColumns.speed && (
                                    <td className="fi-ta-cell fi-ta-cell-speed">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          {pkg.speed_display}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  {visibleColumns.time && (
                                    <td className="fi-ta-cell fi-ta-cell-time">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          {pkg.time_display}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  {visibleColumns.type && (
                                    <td className="fi-ta-cell fi-ta-cell-type">
                                      <Badge className="bg-blue-100 text-blue-800">
                                        {pkg.type_display}
                                      </Badge>
                                    </td>
                                  )}
                                  {visibleColumns.devices && (
                                    <td className="fi-ta-cell fi-ta-cell-devices">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          {pkg.devices_display}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  {visibleColumns.enabled && (
                                    <td className="fi-ta-cell fi-ta-cell-enabled">
                                      <Badge className={pkg.is_active ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}>
                                        {pkg.enabled_display}
                                      </Badge>
                                    </td>
                                  )}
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

      {/* CSS Styles */}
      <style jsx>{`
        .minimal-empty-state {
          text-align: center;
          padding: 4rem 2rem;
          max-width: 500px;
          margin: 0 auto;
        }
        .empty-icon {
          width: 2.5rem;
          height: 2.5rem;
          margin: 0 auto 1.5rem;
          color: #9ca3af;
        }
        .empty-title {
          font-size: 1rem;
          font-weight: 600;
          color: #111827;
          margin: 0 0 0.75rem 0;
        }
        .empty-description {
          color: #6b7280;
          margin: 0 0 2rem 0;
          line-height: 1.5;
        }
        .empty-actions {
          display: flex;
          gap: 0.75rem;
          justify-content: center;
          flex-wrap: wrap;
        }
        .empty-btn {
          padding: 0.625rem 1.25rem;
          border-radius: 6px;
          font-size: 0.875rem;
          font-weight: 500;
          text-decoration: none;
          transition: all 0.15s ease;
          display: flex;
          align-items: center;
          gap: 0.375rem;
          cursor: pointer;
          border: none;
        }
        .btn-primary {
          background: #fa8200;
          color: white;
        }
        .btn-primary:hover {
          background: rgba(250, 130, 0, 0.9);
        }
        .btn-ghost {
          background: transparent;
          color: #6b7280;
          border: 1px solid #e5e7eb;
        }
        .btn-ghost:hover {
          background: #f9fafb;
          color: #374151;
        }
      `}</style>
    </div>
  );
}

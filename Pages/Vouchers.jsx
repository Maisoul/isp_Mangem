import React, { useState } from "react";
import { realApi } from "../src/api/apiClient";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Badge } from "../src/components/ui/badge";
import { Button } from "../src/components/ui/button";
import { Input } from "../src/components/ui/input";
import { 
  Receipt, 
  Plus, 
  Search, 
  Copy, 
  Eye, 
  Trash2, 
  Calendar, 
  DollarSign,
  MoreHorizontal,
  Filter,
  Columns3,
  ChevronDown,
  CheckCircle2,
  XCircle,
  Printer,
  Download,
  Package
} from "lucide-react";
import { format } from "date-fns";

export default function Vouchers({ apiClient = realApi }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState('Unused');
  const [selectedRecords, setSelectedRecords] = useState([]);
  const [showFilters, setShowFilters] = useState(false);
  const [showColumnManager, setShowColumnManager] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState({
    code: true,
    package: true,
    is_used: true,
    used_by: true,
    used_at: true,
    created_at: true
  });
  
  const queryClient = useQueryClient();

  const { data: vouchersData = [], isLoading, refetch } = useQuery({
    queryKey: ['vouchers', activeTab, searchTerm],
    queryFn: async () => {
      const params = {};
      
      // Add tab filtering
      if (activeTab === 'Unused') {
        params.is_used = false;
      } else if (activeTab === 'Used') {
        params.is_used = true;
      }
      
      // Add search term
      if (searchTerm) params.search = searchTerm;
      
      const response = await apiClient.entities.Voucher.list(params);
      return response.data || response;
    },
    refetchInterval: 60000, // Refresh every minute
  });

  // Process vouchers data
  const vouchers = vouchersData.map(voucher => ({
    ...voucher,
    package_name: voucher.package?.name || 'N/A',
    used_by_name: voucher.user?.name || voucher.used_by || 'N/A',
    is_used_display: voucher.is_used ? 'Yes' : 'No',
    used_at_display: voucher.used_at ? format(new Date(voucher.used_at), "MMM d, yyyy HH:mm") : 'N/A',
    created_at_display: voucher.created_at ? format(new Date(voucher.created_at), "MMM d, yyyy HH:mm") : 'N/A'
  }));

  // Tab counts
  const tabCounts = {
    unused: vouchersData.filter(v => !v.is_used).length,
    used: vouchersData.filter(v => v.is_used).length
  };

  // Selection handlers
  const handleSelectAll = () => {
    if (selectedRecords.length === vouchers.length) {
      setSelectedRecords([]);
    } else {
      setSelectedRecords(vouchers.map(voucher => voucher.id));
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
  const handleCreateVoucher = () => {
    window.location.href = '/vouchers/create';
  };

  const handleBulkPrint = async () => {
    if (selectedRecords.length === 0) return;
    
    try {
      const data = await apiClient.entities.Voucher.print(selectedRecords);
      console.log('Print data:', data);
    } catch (error) {
      console.error('Failed to print vouchers:', error);
    }
  };

  const handleBulkExport = async () => {
    if (selectedRecords.length === 0) return;
    
    try {
      const data = await apiClient.entities.Voucher.export(selectedRecords);
      console.log('Export data:', data);
    } catch (error) {
      console.error('Failed to export vouchers:', error);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedRecords.length === 0) return;
    
    try {
      await apiClient.entities.Voucher.bulkDelete(selectedRecords);
      setSelectedRecords([]);
      refetch();
    } catch (error) {
      console.error('Failed to delete vouchers:', error);
    }
  };

  if (isLoading) {
    return (
      <div className="fi-page fi-resource-list-records-page fi-resource-vouchers">
        <div className="fi-page-header-main-ctn">
          <header className="fi-header">
            <div>
              <h1 className="fi-header-heading">Vouchers</h1>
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
    <div className="fi-page fi-resource-list-records-page fi-resource-vouchers">
      {/* Header */}
      <div className="fi-page-header-main-ctn">
        <header className="fi-header">
          <div>
            <h1 className="fi-header-heading">Vouchers</h1>
            <p className="fi-header-subheading">
              Manage prepaid voucher codes that customers can purchase and redeem for internet access. Each voucher provides access based on its assigned package.
            </p>
          </div>
          <div className="fi-header-actions-ctn">
            <div className="fi-ac fi-align-start">
              <Button
                onClick={handleCreateVoucher}
                className="fi-color fi-color-primary fi-bg-color-400 hover:fi-bg-color-300 dark:fi-bg-color-600 dark:hover:fi-bg-color-700 fi-text-color-950 hover:fi-text-color-800 dark:fi-text-color-0 dark:hover:fi-text-color-0 fi-btn fi-size-md fi-ac-btn-action"
              >
                <Receipt className="w-5 h-5 mr-2" />
                Create Voucher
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
                      className={`fi-tabs-item ${activeTab === 'Unused' ? 'fi-active' : ''}`}
                      aria-selected={activeTab === 'Unused'}
                      role="tab"
                      onClick={() => setActiveTab('Unused')}
                    >
                      <Receipt className="w-5 h-5" />
                      <span className="fi-tabs-item-label">Unused</span>
                      <span className="fi-color fi-color-primary fi-text-color-700 dark:fi-text-color-300 fi-badge fi-size-sm">
                        <span className="fi-badge-label-ctn">
                          <span className="fi-badge-label">
                            {tabCounts.unused}
                          </span>
                        </span>
                      </span>
                    </button>
                    
                    <button
                      type="button"
                      className={`fi-tabs-item ${activeTab === 'Used' ? 'fi-active' : ''}`}
                      role="tab"
                      onClick={() => setActiveTab('Used')}
                    >
                      <CheckCircle2 className="w-5 h-5" />
                      <span className="fi-tabs-item-label">Used</span>
                      <span className="fi-color fi-color-primary fi-text-color-700 dark:fi-text-color-300 fi-badge fi-size-sm">
                        <span className="fi-badge-label-ctn">
                          <span className="fi-badge-label">
                            {tabCounts.used}
                          </span>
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
                                  onClick={handleBulkPrint}
                                >
                                  <Printer className="w-4 h-4 mr-2" />
                                  Print Vouchers
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="fi-btn fi-size-md fi-ac-btn-group ml-2"
                                  onClick={handleBulkExport}
                                >
                                  <Download className="w-4 h-4 mr-2" />
                                  Export Selected
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="fi-btn fi-size-md fi-ac-btn-group ml-2 text-red-600"
                                  onClick={handleBulkDelete}
                                >
                                  <Trash2 className="w-4 h-4 mr-2" />
                                  Delete selected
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
                        {vouchers.length === 0 ? (
                          <div className="fi-ta-empty-state">
                            <div className="fi-ta-empty-state-content">
                              <div className="fi-ta-empty-state-icon-bg">
                                <XCircle className="w-16 h-16 text-gray-300" />
                              </div>
                              <h2 className="fi-ta-empty-state-heading">No Vouchers</h2>
                              <p className="fi-ta-empty-state-description">
                                Vouchers will appear here once created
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
                                    checked={selectedRecords.length === vouchers.length}
                                    onChange={handleSelectAll}
                                  />
                                </th>
                                {visibleColumns.code && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-code">
                                    Voucher Code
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
                                {visibleColumns.is_used && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-used">
                                    <span className="fi-ta-header-cell-sort-btn">
                                      Used
                                      <ChevronDown className="w-4 h-4 ml-1" />
                                    </span>
                                  </th>
                                )}
                                {visibleColumns.used_by && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-used-by">
                                    Used By
                                  </th>
                                )}
                                {visibleColumns.used_at && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-used-at">
                                    <span className="fi-ta-header-cell-sort-btn">
                                      Used At
                                      <ChevronDown className="w-4 h-4 ml-1" />
                                    </span>
                                  </th>
                                )}
                                {visibleColumns.created_at && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-created-at">
                                    <span className="fi-ta-header-cell-sort-btn">
                                      Generated At
                                      <ChevronDown className="w-4 h-4 ml-1" />
                                    </span>
                                  </th>
                                )}
                              </tr>
                            </thead>
                            <tbody>
                              {vouchers.map((voucher) => (
                                <tr key={voucher.id} className="fi-ta-row">
                                  <td className="fi-ta-cell">
                                    <input
                                      type="checkbox"
                                      className="fi-checkbox-input"
                                      checked={selectedRecords.includes(voucher.id)}
                                      onChange={() => handleSelectRecord(voucher.id)}
                                    />
                                  </td>
                                  {visibleColumns.code && (
                                    <td className="fi-ta-cell fi-ta-cell-code">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label font-mono">
                                          {voucher.code || 'N/A'}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  {visibleColumns.package && (
                                    <td className="fi-ta-cell fi-ta-cell-package">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          {voucher.package_name}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  {visibleColumns.is_used && (
                                    <td className="fi-ta-cell fi-ta-cell-used">
                                      <Badge className={voucher.is_used ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}>
                                        {voucher.is_used_display}
                                      </Badge>
                                    </td>
                                  )}
                                  {visibleColumns.used_by && (
                                    <td className="fi-ta-cell fi-ta-cell-used-by">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          {voucher.used_by_name}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  {visibleColumns.used_at && (
                                    <td className="fi-ta-cell fi-ta-cell-used-at">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          {voucher.used_at_display}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  {visibleColumns.created_at && (
                                    <td className="fi-ta-cell fi-ta-cell-created-at">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          {voucher.created_at_display}
                                        </div>
                                      </div>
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
    </div>
  );
}

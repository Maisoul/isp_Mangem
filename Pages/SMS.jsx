import React, { useState } from "react";
import { realApi } from "../src/api/apiClient";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Badge } from "../src/components/ui/badge";
import { Button } from "../src/components/ui/button";
import { Input } from "../src/components/ui/input";
import { 
  MessageSquare, 
  Send, 
  Search, 
  Calendar, 
  Phone, 
  User, 
  CheckCircle, 
  XCircle, 
  Clock,
  MoreHorizontal,
  Filter,
  Columns3,
  ChevronDown,
  Eye,
  Download,
  Plus,
  CreditCard
} from "lucide-react";
import { format } from "date-fns";

export default function SMS({ apiClient = realApi }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedRecords, setSelectedRecords] = useState([]);
  const [showFilters, setShowFilters] = useState(false);
  const [showColumnManager, setShowColumnManager] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState({
    user: true,
    phone: true,
    message: true,
    delivered: true,
    cost: true,
    created_at: true
  });
  
  const queryClient = useQueryClient();

  const { data: smsData = [], isLoading, refetch } = useQuery({
    queryKey: ['sms', searchTerm],
    queryFn: async () => {
      const params = {};
      
      // Add search term
      if (searchTerm) params.search = searchTerm;
      
      const response = await apiClient.entities.SMS.list(params);
      return response.data || response;
    },
    refetchInterval: 60000, // Refresh every minute
  });

  // Process SMS data
  const smsMessages = smsData.map(sms => ({
    ...sms,
    user_name: sms.user?.name || sms.customer_name || 'N/A',
    delivered_display: sms.delivered ? 'Yes' : 'No',
    cost_display: sms.cost ? `KSH ${sms.cost.toFixed(2)}` : 'N/A',
    created_at_display: sms.created_at ? format(new Date(sms.created_at), "dd.MM.yyyy HH:mm") : 'N/A'
  }));

  // Selection handlers
  const handleSelectAll = () => {
    if (selectedRecords.length === smsMessages.length) {
      setSelectedRecords([]);
    } else {
      setSelectedRecords(smsMessages.map(sms => sms.id));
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
  const handleCreateSMS = () => {
    window.location.href = '/sms/create';
  };

  const handleTopUpSMS = () => {
    // Handle SMS top up functionality
    console.log('Top up SMS clicked');
  };

  const handleBulkExport = async () => {
    if (selectedRecords.length === 0) return;
    
    try {
      const data = await apiClient.entities.SMS.export(selectedRecords);
      console.log('Export data:', data);
    } catch (error) {
      console.error('Failed to export SMS:', error);
    }
  };

  const handleViewSMS = (id) => {
    console.log('View SMS:', id);
  };

  if (isLoading) {
    return (
      <div className="fi-page fi-resource-list-records-page fi-resource-sms">
        <div className="fi-page-header-main-ctn">
          <header className="fi-header">
            <div>
              <h1 className="fi-header-heading">Sms</h1>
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
    <div className="fi-page fi-resource-list-records-page fi-resource-sms">
      {/* Header */}
      <div className="fi-page-header-main-ctn">
        <header className="fi-header">
          <div>
            <h1 className="fi-header-heading">Sms</h1>
          </div>
          <div className="fi-header-actions-ctn">
            <div className="fi-ac fi-align-start">
              <Button
                onClick={handleTopUpSMS}
                className="fi-color fi-color-secondary fi-text-color-700 dark:fi-text-color-400 fi-btn fi-outlined fi-size-md fi-ac-btn-action"
              >
                <CreditCard className="w-5 h-5 mr-2" />
                Top Up SMS
              </Button>
              <Button
                onClick={handleCreateSMS}
                className="fi-color fi-color-primary fi-bg-color-400 hover:fi-bg-color-300 dark:fi-bg-color-600 dark:hover:fi-bg-color-700 fi-text-color-950 hover:fi-text-color-800 dark:fi-text-color-0 dark:hover:fi-text-color-0 fi-btn fi-size-md fi-ac-btn-action"
              >
                <MessageSquare className="w-5 h-5 mr-2" />
                Send sms
              </Button>
            </div>
          </div>
        </header>
      </div>

      {/* Main Content */}
      <div className="fi-page-main">
        <div className="fi-page-content">
          <div className="fi-sc fi-sc-has-gap fi-grid" style={{"--cols-default": "repeat(1, minmax(0, 1fr))"}}>
            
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
                                  onClick={handleBulkExport}
                                >
                                  <Download className="w-4 h-4 mr-2" />
                                  Export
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
                        {smsMessages.length === 0 ? (
                          <div className="fi-ta-empty-state">
                            <div className="fi-ta-empty-state-content">
                              <div className="fi-ta-empty-state-icon-bg">
                                <MessageSquare className="w-16 h-16 text-gray-300" />
                              </div>
                              <h2 className="fi-ta-empty-state-heading">No SMS Messages</h2>
                              <p className="fi-ta-empty-state-description">
                                SMS messages will appear here once sent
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
                                    checked={selectedRecords.length === smsMessages.length}
                                    onChange={handleSelectAll}
                                  />
                                </th>
                                {visibleColumns.user && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-user">
                                    <span className="fi-ta-header-cell-sort-btn">
                                      User
                                      <ChevronDown className="w-4 h-4 ml-1" />
                                    </span>
                                  </th>
                                )}
                                {visibleColumns.phone && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-phone">
                                    Phone
                                  </th>
                                )}
                                {visibleColumns.message && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-message">
                                    Message
                                  </th>
                                )}
                                {visibleColumns.delivered && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-delivered">
                                    <span className="fi-ta-header-cell-sort-btn">
                                      Delivered
                                      <ChevronDown className="w-4 h-4 ml-1" />
                                    </span>
                                  </th>
                                )}
                                {visibleColumns.cost && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-cost">
                                    <span className="fi-ta-header-cell-sort-btn">
                                      Cost
                                      <ChevronDown className="w-4 h-4 ml-1" />
                                    </span>
                                  </th>
                                )}
                                {visibleColumns.created_at && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-created-at">
                                    <span className="fi-ta-header-cell-sort-btn">
                                      Sent
                                      <ChevronDown className="w-4 h-4 ml-1" />
                                    </span>
                                  </th>
                                )}
                                <th className="fi-ta-actions-header-cell fi-ta-empty-header-cell"></th>
                              </tr>
                            </thead>
                            <tbody>
                              {smsMessages.map((sms) => (
                                <tr key={sms.id} className="fi-ta-row">
                                  <td className="fi-ta-cell">
                                    <input
                                      type="checkbox"
                                      className="fi-checkbox-input"
                                      checked={selectedRecords.includes(sms.id)}
                                      onChange={() => handleSelectRecord(sms.id)}
                                    />
                                  </td>
                                  {visibleColumns.user && (
                                    <td className="fi-ta-cell fi-ta-cell-user">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          {sms.user_name}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  {visibleColumns.phone && (
                                    <td className="fi-ta-cell fi-ta-cell-phone">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          {sms.phone || 'N/A'}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  {visibleColumns.message && (
                                    <td className="fi-ta-cell fi-ta-cell-message">
                                      <div className="fi-ta-text-item fi-wrapped">
                                        <div className="fi-ta-text-item-label">
                                          {sms.message || 'N/A'}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  {visibleColumns.delivered && (
                                    <td className="fi-ta-cell fi-ta-cell-delivered">
                                      <div className="fi-ta-icon">
                                        {sms.delivered ? (
                                          <CheckCircle className="w-5 h-5 text-green-600" />
                                        ) : (
                                          <XCircle className="w-5 h-5 text-red-600" />
                                        )}
                                      </div>
                                    </td>
                                  )}
                                  {visibleColumns.cost && (
                                    <td className="fi-ta-cell fi-ta-cell-cost">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          {sms.cost_display}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  {visibleColumns.created_at && (
                                    <td className="fi-ta-cell fi-ta-cell-created-at">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          {sms.created_at_display}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  <td className="fi-ta-cell">
                                    <div className="fi-ta-actions">
                                      <Button
                                        variant="link"
                                        size="sm"
                                        onClick={() => handleViewSMS(sms.id)}
                                        className="fi-link fi-size-sm fi-ac-link-action"
                                      >
                                        <Eye className="w-4 h-4 mr-1" />
                                        View
                                      </Button>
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
                          Showing {smsMessages.length} result{smsMessages.length !== 1 ? 's' : ''}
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

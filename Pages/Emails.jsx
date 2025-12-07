import React, { useState } from "react";
import { realApi } from "../src/api/apiClient";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Badge } from "../src/components/ui/badge";
import { Button } from "../src/components/ui/button";
import { Input } from "../src/components/ui/input";
import { 
  Mail, 
  Send, 
  Search, 
  Calendar, 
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
  Trash2,
  RefreshCw
} from "lucide-react";
import { format } from "date-fns";

export default function Emails({ apiClient = realApi }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedRecords, setSelectedRecords] = useState([]);
  const [statusFilter, setStatusFilter] = useState(null);
  const [visibleColumns, setVisibleColumns] = useState({
    subject: true,
    email: true,
    message: true,
    status: true,
    created_at: true
  });
  
  const queryClient = useQueryClient();

  const { data: emailData = [], isLoading, refetch } = useQuery({
    queryKey: ['emails', searchTerm, statusFilter],
    queryFn: async () => {
      const params = {};
      
      // Add search term
      if (searchTerm) params.search = searchTerm;
      
      // Add status filter
      if (statusFilter) params.status = statusFilter;
      
      const response = await apiClient.entities.Email.list(params);
      return response.data || response;
    },
    refetchInterval: 60000, // Refresh every minute
  });

  // Process email data
  const emails = emailData.map(email => ({
    ...email,
    status_display: email.status || 'pending',
    created_at_display: email.created_at ? format(new Date(email.created_at), "dd.MM.yyyy HH:mm") : 'N/A'
  }));

  // Selection handlers
  const handleSelectAll = () => {
    if (selectedRecords.length === emails.length) {
      setSelectedRecords([]);
    } else {
      setSelectedRecords(emails.map(email => email.id));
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
  const handleCreateEmail = () => {
    window.location.href = '/emails/create';
  };

  const handleBulkDelete = async () => {
    if (selectedRecords.length === 0) return;
    
    try {
      await apiClient.entities.Email.bulkDelete(selectedRecords);
      setSelectedRecords([]);
      refetch();
    } catch (error) {
      console.error('Failed to delete emails:', error);
    }
  };

  const handleBulkResend = async () => {
    if (selectedRecords.length === 0) return;
    
    try {
      await apiClient.entities.Email.bulkResend(selectedRecords);
      refetch();
    } catch (error) {
      console.error('Failed to resend emails:', error);
    }
  };

  const handleViewEmail = (id) => {
    console.log('View email:', id);
  };

  if (isLoading) {
    return (
      <div className="fi-page fi-resource-list-records-page fi-resource-emails">
        <div className="fi-page-header-main-ctn">
          <header className="fi-header">
            <div>
              <h1 className="fi-header-heading">Emails</h1>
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
    <div className="fi-page fi-resource-list-records-page fi-resource-emails">
      {/* Header */}
      <div className="fi-page-header-main-ctn">
        <header className="fi-header">
          <div>
            <h1 className="fi-header-heading">Emails</h1>
          </div>
          <div className="fi-header-actions-ctn">
            <div className="fi-ac fi-align-start">
              <Button
                onClick={handleCreateEmail}
                className="fi-color fi-color-primary fi-bg-color-400 hover:fi-bg-color-300 dark:fi-bg-color-600 dark:hover:fi-bg-color-700 fi-text-color-950 hover:fi-text-color-800 dark:fi-text-color-0 dark:hover:fi-text-color-0 fi-btn fi-size-md fi-ac-btn-action"
              >
                <Mail className="w-5 h-5 mr-2" />
                Send Email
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
                                <div className="flex gap-2">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={handleBulkDelete}
                                    className="fi-color fi-color-danger fi-text-color-600 hover:fi-text-color-700 dark:fi-text-color-400 dark:hover:fi-text-color-400"
                                  >
                                    <Trash2 className="w-4 h-4 mr-2" />
                                    Delete selected
                                  </Button>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={handleBulkResend}
                                    className="fi-color fi-color-warning fi-text-color-700 hover:fi-text-color-700 dark:fi-text-color-400 dark:hover:fi-text-color-400"
                                  >
                                    <RefreshCw className="w-4 h-4 mr-2" />
                                    Resend Failed Emails
                                  </Button>
                                </div>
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

                            {/* Status Filter */}
                            <div className="fi-dropdown fi-ta-filters-dropdown">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setStatusFilter(statusFilter === 'pending' ? null : 'pending')}
                                className="fi-icon-btn fi-size-md fi-ac-icon-btn-action"
                              >
                                <Filter className="w-4 h-4 mr-2" />
                                Filter
                                {statusFilter && <span className="ml-1 bg-blue-500 text-white rounded-full px-2 py-1 text-xs">1</span>}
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
                        {emails.length === 0 ? (
                          <div className="fi-ta-empty-state">
                            <div className="fi-ta-empty-state-content">
                              <div className="fi-ta-empty-state-icon-bg">
                                <Mail className="w-16 h-16 text-gray-300" />
                              </div>
                              <h2 className="fi-ta-empty-state-heading">No emails yet</h2>
                              <p className="fi-ta-empty-state-description">
                                Once you send emails, they will appear here.
                              </p>
                              <div className="fi-ta-actions fi-align-center fi-wrapped">
                                <Button
                                  onClick={handleCreateEmail}
                                  className="fi-color fi-color-primary fi-bg-color-400 hover:fi-bg-color-300 dark:fi-bg-color-600 dark:hover:fi-bg-color-700 fi-text-color-950 hover:fi-text-color-800 dark:fi-text-color-0 dark:hover:fi-text-color-0 fi-btn fi-size-md fi-ac-btn-action"
                                >
                                  <Plus className="w-4 h-4 mr-2" />
                                  Send Email
                                </Button>
                              </div>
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
                                    checked={selectedRecords.length === emails.length}
                                    onChange={handleSelectAll}
                                  />
                                </th>
                                {visibleColumns.subject && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-subject">
                                    Subject
                                  </th>
                                )}
                                {visibleColumns.email && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-email">
                                    Email
                                  </th>
                                )}
                                {visibleColumns.message && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-message">
                                    Message
                                  </th>
                                )}
                                {visibleColumns.status && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-status">
                                    Status
                                  </th>
                                )}
                                {visibleColumns.created_at && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-created-at">
                                    <span className="fi-ta-header-cell-sort-btn">
                                      Sent At
                                      <ChevronDown className="w-4 h-4 ml-1" />
                                    </span>
                                  </th>
                                )}
                                <th className="fi-ta-actions-header-cell fi-ta-empty-header-cell"></th>
                              </tr>
                            </thead>
                            <tbody>
                              {emails.map((email) => (
                                <tr key={email.id} className="fi-ta-row">
                                  <td className="fi-ta-cell">
                                    <input
                                      type="checkbox"
                                      className="fi-checkbox-input"
                                      checked={selectedRecords.includes(email.id)}
                                      onChange={() => handleSelectRecord(email.id)}
                                    />
                                  </td>
                                  {visibleColumns.subject && (
                                    <td className="fi-ta-cell fi-ta-cell-subject">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          {email.subject || 'N/A'}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  {visibleColumns.email && (
                                    <td className="fi-ta-cell fi-ta-cell-email">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          {email.email || email.to || 'N/A'}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  {visibleColumns.message && (
                                    <td className="fi-ta-cell fi-ta-cell-message">
                                      <div className="fi-ta-text-item fi-wrapped">
                                        <div className="fi-ta-text-item-label">
                                          {email.message || email.body || 'N/A'}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  {visibleColumns.status && (
                                    <td className="fi-ta-cell fi-ta-cell-status">
                                      <div className="fi-ta-badge">
                                        <span className={`fi-badge fi-size-xs ${
                                          email.status === 'sent' ? 'fi-color-info' :
                                          email.status === 'delivered' ? 'fi-color-success' :
                                          email.status === 'failed' ? 'fi-color-danger' :
                                          'fi-color-warning'
                                        }`}>
                                          {email.status_display}
                                        </span>
                                      </div>
                                    </td>
                                  )}
                                  {visibleColumns.created_at && (
                                    <td className="fi-ta-cell fi-ta-cell-created-at">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          {email.created_at_display}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  <td className="fi-ta-cell">
                                    <div className="fi-ta-actions">
                                      <Button
                                        variant="link"
                                        size="sm"
                                        onClick={() => handleViewEmail(email.id)}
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
                          Showing {emails.length} result{emails.length !== 1 ? 's' : ''}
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

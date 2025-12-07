import React, { useState } from "react";
import { realApi } from "../src/api/apiClient";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "../src/components/ui/button";
import { Badge } from "../src/components/ui/badge";
import { Input } from "../src/components/ui/input";
import { 
  Plus, 
  Search, 
  Ticket, 
  CheckCircle2, 
  MoreHorizontal,
  Upload,
  Trash2,
  Filter,
  Columns3,
  ChevronDown
} from "lucide-react";
import { format } from "date-fns";

export default function Tickets({ apiClient = realApi }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState('open');
  const [selectedRecords, setSelectedRecords] = useState([]);
  const [showFilters, setShowFilters] = useState(false);
  const [showColumnManager, setShowColumnManager] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState({
    client: true,
    ticketNumber: true,
    status: true,
    priority: true,
    createdAt: true
  });
  
  const queryClient = useQueryClient();

  const { data: ticketsData = [], isLoading, refetch } = useQuery({
    queryKey: ['tickets', activeTab, searchTerm],
    queryFn: async () => {
      const params = {};
      
      // Add tab filtering
      if (activeTab === 'open') {
        params.status = 'open,in_progress,waiting_customer';
      } else if (activeTab === 'closed') {
        params.status = 'resolved,closed';
      }
      
      // Add search term
      if (searchTerm) params.search = searchTerm;
      
      const response = await apiClient.entities.Ticket.list(params);
      return response.data || response;
    },
    refetchInterval: 60000, // Refresh every minute
  });

  // Get ticket statistics
  const { data: ticketStats = {} } = useQuery({
    queryKey: ['ticket-stats'],
    queryFn: () => apiClient.entities.Ticket.getStats(),
    refetchInterval: 60000,
  });

  const { data: customers = [] } = useQuery({
    queryKey: ['customers'],
    queryFn: () => apiClient.entities.Customer.list(),
  });

  // Process tickets data
  const tickets = ticketsData.map(ticket => ({
    ...ticket,
    ticket_name: ticket.ticket_number || `#${ticket.id.toString().slice(-6)}`,
    client_name: ticket.customer_name || customers.find(c => c.id === ticket.customer_id)?.full_name || 'Unknown',
    priority_label: ticket.priority?.charAt(0).toUpperCase() + ticket.priority?.slice(1) || 'Medium',
    status_label: ticket.status?.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase()) || 'Open'
  }));

  // Tab counts from stats or calculated
  const tabCounts = {
    open: ticketStats.open_tickets || tickets.filter(t => ['open', 'in_progress', 'waiting_customer'].includes(t.status)).length,
    closed: ticketStats.closed_tickets || tickets.filter(t => ['resolved', 'closed'].includes(t.status)).length
  };

  // Selection handlers
  const handleSelectAll = () => {
    if (selectedRecords.length === tickets.length) {
      setSelectedRecords([]);
    } else {
      setSelectedRecords(tickets.map(ticket => ticket.id));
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
  const handleCreateTicket = () => {
    setShowCreateModal(true);
  };

  const handleEditTicket = (ticketId) => {
    // Navigate to edit ticket page or open modal
    window.location.href = `/tickets/${ticketId}/edit`;
  };

  const handleBulkExport = async () => {
    if (selectedRecords.length === 0) return;
    
    try {
      const data = await apiClient.entities.Ticket.export(selectedRecords);
      console.log('Export data:', data);
    } catch (error) {
      console.error('Failed to export tickets:', error);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedRecords.length === 0) return;
    
    if (window.confirm(`Are you sure you want to delete ${selectedRecords.length} tickets?`)) {
      try {
        await apiClient.entities.Ticket.bulkDelete(selectedRecords);
        setSelectedRecords([]);
        refetch();
      } catch (error) {
        console.error('Failed to delete tickets:', error);
      }
    }
  };

  const priorityColors = {
    low: 'bg-blue-100 text-blue-800',
    medium: 'bg-yellow-100 text-yellow-800',
    high: 'bg-orange-100 text-orange-800',
    critical: 'bg-red-100 text-red-800',
  };

  const statusColors = {
    open: 'bg-red-100 text-red-800',
    in_progress: 'bg-yellow-100 text-yellow-800',
    waiting_customer: 'bg-blue-100 text-blue-800',
    resolved: 'bg-green-100 text-green-800',
    closed: 'bg-gray-100 text-gray-800',
  };

  if (isLoading) {
    return (
      <div className="fi-page fi-resource-list-records-page fi-resource-tickets">
        <div className="fi-page-header-main-ctn">
          <header className="fi-header">
            <div>
              <h1 className="fi-header-heading">Tickets</h1>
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
    <div className="fi-page fi-resource-list-records-page fi-resource-tickets">
      {/* Header */}
      <div className="fi-page-header-main-ctn">
        <header className="fi-header">
          <div>
            <h1 className="fi-header-heading">Tickets</h1>
          </div>
          <div className="fi-header-actions-ctn">
            <div className="fi-ac fi-align-start">
              <Button
                onClick={handleCreateTicket}
                className="fi-btn fi-size-md fi-ac-btn-action fi-color-primary"
              >
                <Ticket className="w-4 h-4 mr-2" />
                Raise ticket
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
                      className={`fi-tabs-item ${activeTab === 'open' ? 'fi-active' : ''}`}
                      aria-selected={activeTab === 'open'}
                      role="tab"
                      onClick={() => setActiveTab('open')}
                    >
                      <Ticket className="w-5 h-5" />
                      <span className="fi-tabs-item-label">
                        Open Tickets
                      </span>
                    </button>
                    
                    <button
                      type="button"
                      className={`fi-tabs-item ${activeTab === 'closed' ? 'fi-active' : ''}`}
                      role="tab"
                      onClick={() => setActiveTab('closed')}
                    >
                      <CheckCircle2 className="w-5 h-5" />
                      <span className="fi-tabs-item-label">
                        Closed Tickets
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
                        {tickets.length === 0 ? (
                          <div className="fi-ta-empty-state">
                            <div className="fi-ta-empty-state-content">
                              <div className="fi-ta-empty-state-icon-bg">
                                <Ticket className="w-12 h-12 text-gray-400" />
                              </div>
                              <h2 className="fi-ta-empty-state-heading">
                                No tickets have been raised yet.
                              </h2>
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
                                    checked={selectedRecords.length === tickets.length}
                                    onChange={handleSelectAll}
                                  />
                                </th>
                                {visibleColumns.client && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-user-name">
                                    <span className="fi-ta-header-cell-sort-btn">
                                      Client
                                      <ChevronDown className="w-4 h-4 ml-1" />
                                    </span>
                                  </th>
                                )}
                                {visibleColumns.ticketNumber && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-ticket-name">
                                    <span className="fi-ta-header-cell-sort-btn">
                                      Ticket #
                                      <ChevronDown className="w-4 h-4 ml-1" />
                                    </span>
                                  </th>
                                )}
                                {visibleColumns.status && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-status">
                                    <span className="fi-ta-header-cell-sort-btn">
                                      Status
                                      <ChevronDown className="w-4 h-4 ml-1" />
                                    </span>
                                  </th>
                                )}
                                {visibleColumns.priority && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-priority">
                                    <span className="fi-ta-header-cell-sort-btn">
                                      Priority
                                      <ChevronDown className="w-4 h-4 ml-1" />
                                    </span>
                                  </th>
                                )}
                                {visibleColumns.createdAt && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-created-at">
                                    Created at
                                  </th>
                                )}
                              </tr>
                            </thead>
                            <tbody>
                              {tickets.map((ticket) => (
                                <tr key={ticket.id} className="fi-ta-row">
                                  <td className="fi-ta-cell">
                                    <input
                                      type="checkbox"
                                      className="fi-checkbox-input"
                                      checked={selectedRecords.includes(ticket.id)}
                                      onChange={() => handleSelectRecord(ticket.id)}
                                    />
                                  </td>
                                  {visibleColumns.client && (
                                    <td className="fi-ta-cell fi-ta-cell-user-name">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          {ticket.client_name}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  {visibleColumns.ticketNumber && (
                                    <td className="fi-ta-cell fi-ta-cell-ticket-name">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          {ticket.ticket_name}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  {visibleColumns.status && (
                                    <td className="fi-ta-cell fi-ta-cell-status">
                                      <Badge className={statusColors[ticket.status]}>
                                        {ticket.status_label}
                                      </Badge>
                                    </td>
                                  )}
                                  {visibleColumns.priority && (
                                    <td className="fi-ta-cell fi-ta-cell-priority">
                                      <Badge className={priorityColors[ticket.priority]}>
                                        {ticket.priority_label}
                                      </Badge>
                                    </td>
                                  )}
                                  {visibleColumns.createdAt && (
                                    <td className="fi-ta-cell fi-ta-cell-created-at">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          {ticket.created_at ? format(new Date(ticket.created_at), 'MMM d, yyyy') : 'N/A'}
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
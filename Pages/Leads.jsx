import React, { useState } from "react";
import { realApi } from "../src/api/apiClient";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Badge } from "../src/components/ui/badge";
import { Button } from "../src/components/ui/button";
import { Input } from "../src/components/ui/input";
import { 
  TrendingDown, 
  Search, 
  Plus, 
  Phone, 
  Mail, 
  Calendar, 
  User,
  MoreHorizontal,
  UserPlus,
  MessageSquare,
  Download,
  Trash2,
  Eye
} from "lucide-react";
import { format } from "date-fns";

export default function Leads({ apiClient = realApi }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedRecords, setSelectedRecords] = useState([]);
  
  const queryClient = useQueryClient();

  // Fetch leads data from API
  const { data: leadsData = [], isLoading, refetch } = useQuery({
    queryKey: ['leads', searchTerm],
    queryFn: async () => {
      const params = {};
      if (searchTerm) params.search = searchTerm;
      
      const response = await apiClient.entities.Lead.list(params);
      return response.data || response;
    },
  });

  // Process leads data
  const leads = leadsData.map(lead => ({
    ...lead,
    name: lead.name || 'Unknown Lead',
    email: lead.email || '',
    phone: lead.phone || '',
    address: lead.address || lead.location || ''
  }));

  // Mutations for CRUD operations
  const createLeadMutation = useMutation({
    mutationFn: (leadData) => apiClient.entities.Lead.create(leadData),
    onSuccess: () => {
      queryClient.invalidateQueries(['leads']);
    }
  });

  const deleteLeadMutation = useMutation({
    mutationFn: (leadId) => apiClient.entities.Lead.delete(leadId),
    onSuccess: () => {
      queryClient.invalidateQueries(['leads']);
    }
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: (leadIds) => apiClient.entities.Lead.bulkDelete(leadIds),
    onSuccess: () => {
      queryClient.invalidateQueries(['leads']);
      setSelectedRecords([]);
    }
  });

  // Handle record selection
  const handleSelectRecord = (leadId) => {
    setSelectedRecords(prev => 
      prev.includes(leadId) 
        ? prev.filter(id => id !== leadId)
        : [...prev, leadId]
    );
  };

  const handleSelectAll = () => {
    if (selectedRecords.length === leads.length) {
      setSelectedRecords([]);
    } else {
      setSelectedRecords(leads.map(lead => lead.id));
    }
  };

  const handleBulkDelete = () => {
    if (selectedRecords.length > 0) {
      bulkDeleteMutation.mutate(selectedRecords);
    }
  };

  const handleCreateLead = () => {
    // This would open a modal or navigate to create form
    console.log('Create new lead');
  };

  if (isLoading) {
    return (
      <div className="fi-page fi-resource-list-records-page fi-resource-leads">
        <div className="fi-page-header-main-ctn">
          <header className="fi-header">
            <div>
              <h1 className="fi-header-heading">Leads</h1>
              <p className="fi-header-subheading">Loading...</p>
            </div>
          </header>
        </div>
      </div>
    );
  }

  return (
    <div className="fi-page fi-resource-list-records-page fi-resource-leads">
      <div className="fi-page-header-main-ctn">
        <header className="fi-header">
          <div>
            <h1 className="fi-header-heading">Leads</h1>
            <p className="fi-header-subheading">
              Do you have potential clients who might be interested in your products or services?
            </p>
          </div>
          <div className="fi-header-actions-ctn">
            <div className="fi-ac fi-align-start">
              <button 
                className="fi-color fi-color-primary fi-bg-color-400 hover:fi-bg-color-300 dark:fi-bg-color-600 dark:hover:fi-bg-color-700 fi-text-color-950 hover:fi-text-color-800 dark:fi-text-color-0 dark:hover:fi-text-color-0 fi-btn fi-size-md fi-ac-btn-action" 
                type="button"
                onClick={handleCreateLead}
              >
                <UserPlus className="w-5 h-5 mr-2" />
                Create a new lead
              </button>
            </div>
          </div>
        </header>
      </div>

      <div className="fi-page-main">
        <div className="fi-page-content">
          <div className="fi-sc fi-sc-has-gap fi-grid" style={{"--cols-default": "repeat(1, minmax(0, 1fr))"}}>
            <div className="fi-grid-col" style={{"--col-span-default": "span 1 / span 1"}}>
              <div className="fi-sc-component">
                <div className="fi-ta">
                  <div className="fi-ta-ctn fi-ta-ctn-with-footer fi-ta-ctn-with-header">
                    <div className="fi-ta-main">
                      
                      {/* Header Toolbar */}
                      <div className="fi-ta-header-ctn">
                        <div className="fi-ta-header-toolbar">
                          
                          {/* Bulk Actions */}
                          <div className="fi-ta-actions fi-align-start fi-wrapped">
                            {selectedRecords.length > 0 && (
                              <div className="fi-dropdown">
                                <div className="fi-dropdown-trigger">
                                  <button className="fi-btn fi-size-md fi-labeled-from-sm fi-ac-btn-group" type="button">
                                    <MoreHorizontal className="w-5 h-5 mr-2" />
                                    Bulk actions
                                  </button>
                                </div>
                                <div className="fi-dropdown-panel">
                                  <div className="fi-dropdown-list">
                                    <button 
                                      className="fi-dropdown-list-item fi-ac-grouped-action"
                                      onClick={() => console.log('Send SMS to selected leads')}
                                    >
                                      <MessageSquare className="w-4 h-4 mr-2" />
                                      <span className="fi-dropdown-list-item-label">Send SMS</span>
                                    </button>
                                    <button 
                                      className="fi-dropdown-list-item fi-ac-grouped-action"
                                      onClick={() => console.log('Export selected leads')}
                                    >
                                      <Download className="w-4 h-4 mr-2" />
                                      <span className="fi-dropdown-list-item-label">Export leads</span>
                                    </button>
                                  </div>
                                  <div className="fi-dropdown-list">
                                    <button 
                                      className="fi-color fi-color-danger fi-text-color-600 hover:fi-text-color-700 dark:fi-text-color-400 dark:hover:fi-text-color-400 fi-dropdown-list-item fi-ac-grouped-action"
                                      onClick={handleBulkDelete}
                                    >
                                      <Trash2 className="w-4 h-4 mr-2" />
                                      <span className="fi-dropdown-list-item-label">Delete selected</span>
                                    </button>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Search Field */}
                          <div>
                            <div className="fi-ta-search-field">
                              <label className="fi-sr-only">Search</label>
                              <div className="fi-input-wrp">
                                <div className="fi-input-wrp-prefix fi-input-wrp-prefix-has-content fi-inline">
                                  <Search className="w-5 h-5" />
                                </div>
                                <div className="fi-input-wrp-content-ctn">
                                  <input
                                    className="fi-input fi-input-has-inline-prefix"
                                    autoComplete="off"
                                    maxLength="1000"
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

                      {/* Selection Indicator */}
                      {selectedRecords.length > 0 && (
                        <div className="fi-ta-selection-indicator">
                          <div>
                            <span>
                              {selectedRecords.length === 1 
                                ? '1 record selected' 
                                : `${selectedRecords.length} records selected`
                              }
                            </span>
                          </div>
                          <div>
                            <div className="fi-ta-selection-indicator-actions-ctn">
                              <button
                                className="fi-color fi-color-primary fi-text-color-700 dark:fi-text-color-400 fi-link fi-size-md"
                                type="button"
                                onClick={handleSelectAll}
                              >
                                {selectedRecords.length === leads.length ? 'Deselect all' : `Select all ${leads.length}`}
                              </button>
                              <button
                                className="fi-color fi-color-danger fi-text-color-600 dark:fi-text-color-300 fi-link fi-size-md"
                                type="button"
                                onClick={() => setSelectedRecords([])}
                              >
                                Deselect all
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Table Content */}
                      <div className="fi-ta-content-ctn fi-fixed-positioning-context">
                        {leads.length === 0 ? (
                          <div className="fi-ta-empty-state">
                            <div className="fi-ta-empty-state-content">
                              <div className="fi-ta-empty-state-icon-bg">
                                <TrendingDown className="w-12 h-12" />
                              </div>
                              <h2 className="fi-ta-empty-state-heading">No leads</h2>
                            </div>
                          </div>
                        ) : (
                          <table className="fi-ta-table">
                            <thead>
                              <tr>
                                <th className="fi-ta-header-cell">
                                  <input
                                    type="checkbox"
                                    checked={selectedRecords.length === leads.length && leads.length > 0}
                                    onChange={handleSelectAll}
                                    className="fi-checkbox-input"
                                  />
                                </th>
                                <th className="fi-ta-header-cell fi-ta-header-cell-name">
                                  <span className="fi-ta-header-cell-sort-btn">
                                    Name
                                  </span>
                                </th>
                                <th className="fi-ta-header-cell fi-ta-header-cell-email">
                                  <span className="fi-ta-header-cell-sort-btn">
                                    Email
                                  </span>
                                </th>
                                <th className="fi-ta-header-cell fi-ta-header-cell-phone">
                                  <span className="fi-ta-header-cell-sort-btn">
                                    Phone
                                  </span>
                                </th>
                                <th className="fi-ta-header-cell fi-ta-header-cell-address">
                                  <span className="fi-ta-header-cell-sort-btn">
                                    Address
                                  </span>
                                </th>
                                <th className="fi-ta-header-cell">Actions</th>
                              </tr>
                            </thead>
                            <tbody>
                              {leads.map((lead) => (
                                <tr key={lead.id} className="fi-ta-row">
                                  <td className="fi-ta-cell">
                                    <input
                                      type="checkbox"
                                      checked={selectedRecords.includes(lead.id)}
                                      onChange={() => handleSelectRecord(lead.id)}
                                      className="fi-checkbox-input"
                                    />
                                  </td>
                                  <td className="fi-ta-cell fi-ta-cell-name">
                                    <div className="fi-ta-text-item">
                                      <div className="fi-ta-text-item-label">
                                        {lead.name}
                                      </div>
                                    </div>
                                  </td>
                                  <td className="fi-ta-cell fi-ta-cell-email">
                                    <div className="fi-ta-text-item">
                                      <div className="fi-ta-text-item-label">
                                        {lead.email}
                                      </div>
                                    </div>
                                  </td>
                                  <td className="fi-ta-cell fi-ta-cell-phone">
                                    <div className="fi-ta-text-item">
                                      <div className="fi-ta-text-item-label">
                                        {lead.phone}
                                      </div>
                                    </div>
                                  </td>
                                  <td className="fi-ta-cell fi-ta-cell-address">
                                    <div className="fi-ta-text-item">
                                      <div className="fi-ta-text-item-label">
                                        {lead.address}
                                      </div>
                                    </div>
                                  </td>
                                  <td className="fi-ta-cell">
                                    <div className="fi-ta-actions">
                                      <button
                                        className="fi-icon-btn fi-size-sm fi-ac-btn-action"
                                        title="View"
                                        onClick={() => console.log('View lead', lead.id)}
                                      >
                                        <Eye className="w-4 h-4" />
                                      </button>
                                      <button
                                        className="fi-icon-btn fi-size-sm fi-ac-btn-action"
                                        title="Call"
                                        onClick={() => console.log('Call lead', lead.phone)}
                                      >
                                        <Phone className="w-4 h-4" />
                                      </button>
                                      <button
                                        className="fi-icon-btn fi-size-sm fi-ac-btn-action"
                                        title="Email"
                                        onClick={() => console.log('Email lead', lead.email)}
                                      >
                                        <Mail className="w-4 h-4" />
                                      </button>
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

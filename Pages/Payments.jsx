
import React, { useState } from "react";
import { realApi } from "../src/api/apiClient";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Badge } from "../src/components/ui/badge";
import { Button } from "../src/components/ui/button";
import { Input } from "../src/components/ui/input";
import { 
  DollarSign, 
  CreditCard, 
  Plus, 
  Search, 
  MoreHorizontal,
  Upload,
  Trash2,
  Filter,
  Columns3,
  ChevronDown,
  CheckCircle2,
  XCircle,
  Eye,
  EyeOff,
  HelpCircle
} from "lucide-react";
import { format } from "date-fns";

export default function Payments({ apiClient = realApi }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState('Checked');
  const [selectedRecords, setSelectedRecords] = useState([]);
  const [showFilters, setShowFilters] = useState(false);
  const [showColumnManager, setShowColumnManager] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [amountHidden, setAmountHidden] = useState(
    localStorage.getItem('amount-hidden') === 'true'
  );
  const [visibleColumns, setVisibleColumns] = useState({
    user: true,
    phone: true,
    receipt_number: true,
    amount: true,
    checked: true,
    paid_at: true
  });
  
  const queryClient = useQueryClient();

  const { data: paymentsData = [], isLoading, refetch } = useQuery({
    queryKey: ['payments', activeTab, searchTerm],
    queryFn: async () => {
      const params = {};
      
      // Add tab filtering
      if (activeTab === 'Checked') {
        params.checked = true;
      } else if (activeTab === 'Unchecked') {
        params.checked = false;
      }
      
      // Add search term
      if (searchTerm) params.search = searchTerm;
      
      const response = await apiClient.entities.Payment.list(params);
      return response.data || response;
    },
    refetchInterval: 60000, // Refresh every minute
  });

  // Get payment statistics
  const { data: paymentStats = {} } = useQuery({
    queryKey: ['payment-stats'],
    queryFn: () => apiClient.entities.Payment.getStats(),
    refetchInterval: 5000, // Refresh every 5 seconds like in the HTML
  });

  // Process payments data
  const payments = paymentsData.map(payment => ({
    ...payment,
    user_name: payment.customer_name || payment.user_name,
    phone: payment.customer_phone || payment.phone,
    receipt_number: payment.receipt_number || payment.transaction_id,
    amount_display: payment.amount ? `Ksh ${payment.amount.toLocaleString()}` : 'Ksh 0.00',
    checked_display: payment.checked ? 'Yes' : 'No',
    paid_at_display: payment.created_at ? format(new Date(payment.created_at), "MMM d, yyyy HH:mm") : 'N/A'
  }));

  // Tab counts from stats or calculated
  const tabCounts = {
    checked: paymentStats.checked_payments || payments.filter(p => p.checked).length,
    unchecked: paymentStats.unchecked_payments || payments.filter(p => !p.checked).length
  };

  // Selection handlers
  const handleSelectAll = () => {
    if (selectedRecords.length === payments.length) {
      setSelectedRecords([]);
    } else {
      setSelectedRecords(payments.map(payment => payment.id));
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
  const handleCreatePayment = () => {
    window.location.href = '/payments/create';
  };

  const handleBulkExport = async () => {
    if (selectedRecords.length === 0) return;
    
    try {
      const data = await apiClient.entities.Payment.export(selectedRecords);
      console.log('Export data:', data);
    } catch (error) {
      console.error('Failed to export payments:', error);
    }
  };

  const toggleAmountVisibility = () => {
    const newHidden = !amountHidden;
    setAmountHidden(newHidden);
    localStorage.setItem('amount-hidden', newHidden.toString());
  };

  if (isLoading) {
    return (
      <div className="fi-page fi-resource-list-records-page fi-resource-payments">
        <div className="fi-page-header-main-ctn">
          <header className="fi-header">
            <div>
              <h1 className="fi-header-heading">Payments</h1>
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
    <div className="fi-page fi-resource-list-records-page fi-resource-payments">
      {/* Header */}
      <div className="fi-page-header-main-ctn">
        <header className="fi-header">
          <div>
            <h1 className="fi-header-heading" style={{ display: 'flex', gap: '5px', alignContent: 'center', alignItems: 'center', verticalAlign: 'middle' }}>
              <span>Payments</span>
              <a title="Click to view a tutorial on how to add payments" target="_blank" href="https://scribehow.com/shared/How_to_record_a_payment__vXQjrRnBQ12_bBUWTFkSFg">
                <HelpCircle className="w-6 h-6" />
              </a>
            </h1>
          </div>
          <div className="fi-header-actions-ctn">
            <div className="fi-ac fi-align-start">
              <Button
                onClick={handleCreatePayment}
                className="fi-color fi-color-primary fi-bg-color-400 hover:fi-bg-color-300 dark:fi-bg-color-600 dark:hover:fi-bg-color-700 fi-text-color-950 hover:fi-text-color-800 dark:fi-text-color-0 dark:hover:fi-text-color-0 fi-btn fi-size-md fi-ac-btn-action"
              >
                <DollarSign className="w-5 h-5 mr-2" />
                Record Payment
              </Button>
            </div>
          </div>
        </header>
      </div>

      {/* Main Content */}
      <div className="fi-page-main">
        <div className="fi-page-content">
          <div className="fi-sc fi-sc-has-gap fi-grid" style={{"--cols-default": "repeat(1, minmax(0, 1fr))"}}>
            
            {/* Statistics Widget */}
            <div className="fi-grid-col" style={{"--col-span-default": "span 1 / span 1"}}>
              <div className="fi-wi-widget fi-grid-col lg:fi-grid-col-span fi-wi-stats-overview" style={{"--col-span-lg": "1 / -1"}}>
                <div className="fi-sc fi-sc-has-gap fi-grid" style={{"--cols-default": "repeat(1, minmax(0, 1fr))"}}>
                  <div className="fi-grid-col" style={{"--col-span-default": "span 1 / span 1"}}>
                    <div className="fi-sc-component fi-grid-ctn">
                      <div className="fi-sc-section">
                        <section className="fi-section fi-section-not-contained">
                          <div className="fi-section-content-ctn">
                            <div className="fi-sc fi-sc-has-gap fi-grid @xl:fi-grid-cols !@lg:fi-grid-cols fi-section-content" style={{"--cols-cxl": "repeat(3, minmax(0, 1fr))", "--cols-nclg": "repeat(3, minmax(0, 1fr))", "--cols-default": "repeat(1, minmax(0, 1fr))"}}>
                              
                              {/* Daily Earnings */}
                              <div className="fi-grid-col" style={{"--col-span-default": "span 1 / span 1"}}>
                                <div className="fi-sc-component">
                                  <div className="fi-wi-stats-overview-stat">
                                    <div className="fi-wi-stats-overview-stat-content">
                                      <div className="fi-wi-stats-overview-stat-label-ctn">
                                        <span className="fi-wi-stats-overview-stat-label">Daily Earnings</span>
                                      </div>
                                      <div className="fi-wi-stats-overview-stat-value">
                                        <div className="flex items-center gap-2">
                                          <span style={{ display: amountHidden ? 'none' : 'block' }}>
                                            Ksh {paymentStats.daily_earnings?.toLocaleString() || '0.00'}
                                          </span>
                                          <span style={{ display: amountHidden ? 'block' : 'none' }} className="font-mono">
                                            ********
                                          </span>
                                          <button
                                            onClick={toggleAmountVisibility}
                                            type="button"
                                            style={{ color: 'black' }}
                                            className="inline-flex items-center justify-center w-4 h-4 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-colors"
                                            title="Toggle amount visibility"
                                          >
                                            {amountHidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                          </button>
                                        </div>
                                      </div>
                                      <div className="fi-wi-stats-overview-stat-description fi-color fi-color-success fi-text-color-700 dark:fi-text-color-400">
                                        <span>Total earnings today</span>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>

                              {/* Weekly Earnings */}
                              <div className="fi-grid-col" style={{"--col-span-default": "span 1 / span 1"}}>
                                <div className="fi-sc-component">
                                  <div className="fi-wi-stats-overview-stat">
                                    <div className="fi-wi-stats-overview-stat-content">
                                      <div className="fi-wi-stats-overview-stat-label-ctn">
                                        <span className="fi-wi-stats-overview-stat-label">Weekly Earnings</span>
                                      </div>
                                      <div className="fi-wi-stats-overview-stat-value">
                                        <div className="flex items-center gap-2">
                                          <span style={{ display: amountHidden ? 'none' : 'block' }}>
                                            Ksh {paymentStats.weekly_earnings?.toLocaleString() || '0.00'}
                                          </span>
                                          <span style={{ display: amountHidden ? 'block' : 'none' }} className="font-mono">
                                            ********
                                          </span>
                                          <button
                                            onClick={toggleAmountVisibility}
                                            type="button"
                                            style={{ color: 'black' }}
                                            className="inline-flex items-center justify-center w-4 h-4 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-colors"
                                            title="Toggle amount visibility"
                                          >
                                            {amountHidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                          </button>
                                        </div>
                                      </div>
                                      <div className="fi-wi-stats-overview-stat-description fi-color fi-color-info fi-text-color-600 dark:fi-text-color-400">
                                        <span>Total earnings this week</span>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>

                              {/* Monthly Earnings */}
                              <div className="fi-grid-col" style={{"--col-span-default": "span 1 / span 1"}}>
                                <div className="fi-sc-component">
                                  <div className="fi-wi-stats-overview-stat">
                                    <div className="fi-wi-stats-overview-stat-content">
                                      <div className="fi-wi-stats-overview-stat-label-ctn">
                                        <span className="fi-wi-stats-overview-stat-label">Monthly Earnings</span>
                                      </div>
                                      <div className="fi-wi-stats-overview-stat-value">
                                        <div className="flex items-center gap-2">
                                          <span style={{ display: amountHidden ? 'none' : 'block' }}>
                                            Ksh {paymentStats.monthly_earnings?.toLocaleString() || '0.00'}
                                          </span>
                                          <span style={{ display: amountHidden ? 'block' : 'none' }} className="font-mono">
                                            ********
                                          </span>
                                          <button
                                            onClick={toggleAmountVisibility}
                                            type="button"
                                            style={{ color: 'black' }}
                                            className="inline-flex items-center justify-center w-4 h-4 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-colors"
                                            title="Toggle amount visibility"
                                          >
                                            {amountHidden ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                          </button>
                                        </div>
                                      </div>
                                      <div className="fi-wi-stats-overview-stat-description fi-color fi-color-warning fi-text-color-700 dark:fi-text-color-400">
                                        <span>Total earnings this month</span>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>

                            </div>
                          </div>
                        </section>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Tabs */}
            <div className="fi-grid-col" style={{"--col-span-default": "span 1 / span 1"}}>
              <div className="fi-sc-component">
                <div className="fi-sc-tabs">
                  <nav className="fi-tabs" role="tablist">
                    <button
                      type="button"
                      className={`fi-tabs-item ${activeTab === 'Checked' ? 'fi-active' : ''}`}
                      aria-selected={activeTab === 'Checked'}
                      role="tab"
                      onClick={() => setActiveTab('Checked')}
                    >
                      <CheckCircle2 className="w-5 h-5" />
                      <span className="fi-tabs-item-label">Checked payments</span>
                    </button>
                    
                    <button
                      type="button"
                      className={`fi-tabs-item ${activeTab === 'Unchecked' ? 'fi-active' : ''}`}
                      role="tab"
                      onClick={() => setActiveTab('Unchecked')}
                    >
                      <XCircle className="w-5 h-5" />
                      <span className="fi-tabs-item-label">Unchecked payments</span>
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
                                  onClick={handleBulkExport}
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
                        {payments.length === 0 ? (
                          <div className="fi-ta-empty-state">
                            <div className="fi-ta-empty-state-content">
                              <div className="fi-ta-empty-state-icon-bg">
                                <XCircle className="w-16 h-16 text-gray-300" />
                              </div>
                              <h2 className="fi-ta-empty-state-heading">No payments</h2>
                              <p className="fi-ta-empty-state-description">
                                Payments made by clients will appear here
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
                                    checked={selectedRecords.length === payments.length}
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
                                {visibleColumns.receipt_number && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-receipt-number">
                                    <span className="fi-ta-header-cell-sort-btn">
                                      Receipt No.
                                      <ChevronDown className="w-4 h-4 ml-1" />
                                    </span>
                                  </th>
                                )}
                                {visibleColumns.amount && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-amount">
                                    <span className="fi-ta-header-cell-sort-btn">
                                      Amount
                                      <ChevronDown className="w-4 h-4 ml-1" />
                                    </span>
                                  </th>
                                )}
                                {visibleColumns.checked && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-checked">
                                    <span className="fi-ta-header-cell-sort-btn">
                                      Checked
                                      <ChevronDown className="w-4 h-4 ml-1" />
                                    </span>
                                  </th>
                                )}
                                {visibleColumns.paid_at && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-paid-at">
                                    <span className="fi-ta-header-cell-sort-btn">
                                      Paid At
                                      <ChevronDown className="w-4 h-4 ml-1" />
                                    </span>
                                  </th>
                                )}
                              </tr>
                            </thead>
                            <tbody>
                              {payments.map((payment) => (
                                <tr key={payment.id} className="fi-ta-row">
                                  <td className="fi-ta-cell">
                                    <input
                                      type="checkbox"
                                      className="fi-checkbox-input"
                                      checked={selectedRecords.includes(payment.id)}
                                      onChange={() => handleSelectRecord(payment.id)}
                                    />
                                  </td>
                                  {visibleColumns.user && (
                                    <td className="fi-ta-cell fi-ta-cell-user">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          {payment.user_name || 'N/A'}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  {visibleColumns.phone && (
                                    <td className="fi-ta-cell fi-ta-cell-phone">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          {payment.phone || 'N/A'}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  {visibleColumns.receipt_number && (
                                    <td className="fi-ta-cell fi-ta-cell-receipt-number">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          {payment.receipt_number || 'N/A'}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  {visibleColumns.amount && (
                                    <td className="fi-ta-cell fi-ta-cell-amount">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          {payment.amount_display}
                                        </div>
                                      </div>
                                    </td>
                                  )}
                                  {visibleColumns.checked && (
                                    <td className="fi-ta-cell fi-ta-cell-checked">
                                      <Badge className={payment.checked ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}>
                                        {payment.checked_display}
                                      </Badge>
                                    </td>
                                  )}
                                  {visibleColumns.paid_at && (
                                    <td className="fi-ta-cell fi-ta-cell-paid-at">
                                      <div className="fi-ta-text-item">
                                        <div className="fi-ta-text-item-label">
                                          {payment.paid_at_display}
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

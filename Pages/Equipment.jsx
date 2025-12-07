import React, { useState } from "react";
import { realApi } from "../src/api/apiClient";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Badge } from "../src/components/ui/badge";
import { Button } from "../src/components/ui/button";
import { Input } from "../src/components/ui/input";
import { 
  HardDrive, 
  Plus, 
  Search, 
  Calendar, 
  MapPin, 
  DollarSign, 
  Edit, 
  Trash2, 
  Wrench,
  MoreHorizontal,
  Filter,
  Columns3,
  ChevronDown,
  Eye,
  Download,
  Server,
  Wifi,
  Zap
} from "lucide-react";
import { format } from "date-fns";

export default function Equipment({ apiClient = realApi }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedRecords, setSelectedRecords] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [visibleColumns, setVisibleColumns] = useState({
    user_name: true,
    type: true,
    name: true,
    price: true,
    paid_amount: true
  });
  
  const queryClient = useQueryClient();

  const { data: equipmentData = [], isLoading, refetch } = useQuery({
    queryKey: ['equipment', searchTerm, selectedCategory, selectedStatus],
    queryFn: async () => {
      const params = {};
      
      // Add search term
      if (searchTerm) params.search = searchTerm;
      
      // Add category filter
      if (selectedCategory !== 'all') params.category = selectedCategory;
      
      // Add status filter
      if (selectedStatus !== 'all') params.status = selectedStatus;
      
      const response = await apiClient.entities.Equipment.list(params);
      return response.data || response;
    },
  });

  // Process equipment data to match Filament structure
  const equipment = equipmentData.map(item => ({
    ...item,
    user_name: item.user?.name || item.user_name || 'Unassigned',
    type: item.type || item.category || 'Equipment',
    name: item.name || item.equipment_name || 'Unknown Equipment',
    price: item.price || item.purchase_cost || item.equipment_price || 0,
    paid_amount: item.paid_amount || item.amount_paid || 0
  }));

  // Selection handlers
  const handleSelectAll = () => {
    if (selectedRecords.length === equipment.length) {
      setSelectedRecords([]);
    } else {
      setSelectedRecords(equipment.map(item => item.id));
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
  const handleCreateEquipment = () => {
    window.location.href = '/equipment/create';
  };

  const handleViewEquipment = (id) => {
    window.location.href = `/equipment/${id}/view`;
  };

  const handleBulkDelete = async () => {
    if (selectedRecords.length === 0) return;
    
    try {
      await apiClient.entities.Equipment.bulkDelete(selectedRecords);
      setSelectedRecords([]);
      refetch();
    } catch (error) {
      console.error('Failed to delete equipment:', error);
    }
  };

  if (isLoading) {
    return (
      <div className="fi-page fi-resource-list-records-page fi-resource-equipment">
        <div className="fi-page-header-main-ctn">
          <header className="fi-header">
            <div>
              <h1 className="fi-header-heading">Equipment</h1>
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
    <div className="fi-page fi-resource-list-records-page fi-resource-equipment">
      {/* Header */}
      <div className="fi-page-header-main-ctn">
        <header className="fi-header">
          <div>
            <h1 className="fi-header-heading">Equipment</h1>
            <p className="fi-header-subheading">
              All equipment including routers, switches, and servers that you have rented to your customers.
            </p>
          </div>
          <div className="fi-header-actions-ctn">
            <div className="fi-ac fi-align-start">
              <Button
                onClick={handleCreateEquipment}
                className="fi-color fi-color-primary fi-bg-color-400 hover:fi-bg-color-300 dark:fi-bg-color-600 dark:hover:fi-bg-color-700 fi-text-color-950 hover:fi-text-color-800 dark:fi-text-color-0 dark:hover:fi-text-color-0 fi-btn fi-size-md fi-ac-btn-action"
              >
                <HardDrive className="w-5 h-5 mr-2" />
                Add Equipment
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
                                  className="fi-color fi-color-primary fi-text-color-600 hover:fi-text-color-700 dark:fi-text-color-500 dark:hover:fi-text-color-400 fi-btn fi-size-md fi-ac-btn-group"
                                >
                                  <MoreHorizontal className="w-4 h-4 mr-2" />
                                  Bulk actions
                                </Button>
                                <div className="fi-dropdown-panel">
                                  <div className="fi-dropdown-list">
                                    <button
                                      onClick={handleBulkDelete}
                                      className="fi-color fi-color-danger fi-text-color-600 hover:fi-text-color-700 dark:fi-text-color-400 dark:hover:fi-text-color-400 fi-dropdown-list-item fi-ac-grouped-action"
                                    >
                                      <Trash2 className="w-4 h-4 mr-2" />
                                      Delete selected
                                    </button>
                                  </div>
                                </div>
                              </div>
                            )}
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
                      
                      {/* Selection Indicator */}
                      {selectedRecords.length > 0 && (
                        <div className="fi-ta-selection-indicator">
                          <div>
                            <span>
                              {selectedRecords.length} record{selectedRecords.length !== 1 ? 's' : ''} selected
                            </span>
                          </div>
                          <div>
                            <div className="fi-ta-selection-indicator-actions-ctn">
                              <button
                                onClick={handleSelectAll}
                                className="fi-color fi-color-primary fi-text-color-700 dark:fi-text-color-400 fi-link fi-size-md"
                              >
                                Select all {equipment.length}
                              </button>
                              <button
                                onClick={() => setSelectedRecords([])}
                                className="fi-color fi-color-danger fi-text-color-600 dark:fi-text-color-300 fi-link fi-size-md"
                              >
                                Deselect all
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                      
                      {/* Table Content */}
                      <div className="fi-ta-content-ctn fi-fixed-positioning-context">
                        {equipment.length === 0 ? (
                          <div className="fi-ta-empty-state">
                            <div className="fi-ta-empty-state-content">
                              <div className="fi-ta-empty-state-icon-bg">
                                <HardDrive className="w-16 h-16 text-gray-300" />
                              </div>
                              <h2 className="fi-ta-empty-state-heading">No equipment</h2>
                              <p className="fi-ta-empty-state-description">
                                You have not added any equipment yet.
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
                                    checked={selectedRecords.length === equipment.length && equipment.length > 0}
                                    onChange={handleSelectAll}
                                    className="fi-checkbox-input"
                                  />
                                </th>
                                {visibleColumns.user_name && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-user-name">
                                    User
                                  </th>
                                )}
                                {visibleColumns.type && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-type">
                                    Type
                                  </th>
                                )}
                                {visibleColumns.name && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-name">
                                    Equipment Name
                                  </th>
                                )}
                                {visibleColumns.price && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-price">
                                    Equipment Price
                                  </th>
                                )}
                                {visibleColumns.paid_amount && (
                                  <th className="fi-ta-header-cell fi-ta-header-cell-paid-amount">
                                    Paid Amount
                                  </th>
                                )}
                                <th className="fi-ta-actions-header-cell fi-ta-empty-header-cell"></th>
                              </tr>
                            </thead>
                            <tbody>
                              {equipment.map((item) => (
                                <tr key={item.id} className="fi-ta-row fi-clickable">
                                  <td className="fi-ta-cell">
                                    <input
                                      type="checkbox"
                                      checked={selectedRecords.includes(item.id)}
                                      onChange={() => handleSelectRecord(item.id)}
                                      className="fi-checkbox-input"
                                    />
                                  </td>
                                  {visibleColumns.user_name && (
                                    <td className="fi-ta-cell fi-ta-cell-user-name">
                                      <button
                                        onClick={() => handleViewEquipment(item.id)}
                                        className="fi-ta-col"
                                      >
                                        <div className="fi-size-sm fi-ta-text-item fi-wrapped fi-ta-text">
                                          <span>{item.user_name}</span>
                                        </div>
                                      </button>
                                    </td>
                                  )}
                                  {visibleColumns.type && (
                                    <td className="fi-ta-cell fi-ta-cell-type">
                                      <button
                                        onClick={() => handleViewEquipment(item.id)}
                                        className="fi-ta-col"
                                      >
                                        <div className="fi-ta-text-item fi-ta-text-has-badges fi-ta-text">
                                          <span className="fi-color fi-color-primary fi-text-color-700 dark:fi-text-color-300 fi-badge fi-size-sm">
                                            <span className="fi-badge-label-ctn">
                                              <span className="fi-badge-label">{item.type}</span>
                                            </span>
                                          </span>
                                        </div>
                                      </button>
                                    </td>
                                  )}
                                  {visibleColumns.name && (
                                    <td className="fi-ta-cell fi-ta-cell-name">
                                      <button
                                        onClick={() => handleViewEquipment(item.id)}
                                        className="fi-ta-col"
                                      >
                                        <div className="fi-size-sm fi-ta-text-item fi-wrapped fi-ta-text">
                                          <span>{item.name}</span>
                                        </div>
                                      </button>
                                    </td>
                                  )}
                                  {visibleColumns.price && (
                                    <td className="fi-ta-cell fi-ta-cell-price">
                                      <button
                                        onClick={() => handleViewEquipment(item.id)}
                                        className="fi-ta-col"
                                      >
                                        <div className="fi-size-sm fi-ta-text-item fi-wrapped fi-ta-text">
                                          <span>Ksh {item.price?.toLocaleString()}</span>
                                        </div>
                                      </button>
                                    </td>
                                  )}
                                  {visibleColumns.paid_amount && (
                                    <td className="fi-ta-cell fi-ta-cell-paid-amount">
                                      <button
                                        onClick={() => handleViewEquipment(item.id)}
                                        className="fi-ta-col"
                                      >
                                        <div className="fi-size-sm fi-ta-text-item fi-wrapped fi-ta-text">
                                          <span>Ksh {item.paid_amount?.toLocaleString()}</span>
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
                          Showing {equipment.length} result{equipment.length !== 1 ? 's' : ''}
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

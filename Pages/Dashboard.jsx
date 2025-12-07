
import React, { useState } from "react";
import { realApi } from "../src/api/apiClient";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "../src/components/ui/card";
import { Badge } from "../src/components/ui/badge";
import { Button } from "../src/components/ui/button";
import { 
  Users, 
  DollarSign, 
  AlertCircle, 
  Activity, 
  Wifi, 
  TrendingUp, 
  MessageSquare,
  Calendar,
  Filter,
  Eye,
  EyeOff,
  BarChart3,
  PieChart
} from "lucide-react";
import { format } from "date-fns";

export default function Dashboard({ apiClient = realApi }) {
  const [amountHidden, setAmountHidden] = useState(
    localStorage.getItem('amount-hidden') === 'true'
  );
  const [smsBalanceHidden, setSmsBalanceHidden] = useState(
    localStorage.getItem('sms-balance-hidden') === 'true'
  );

  const toggleAmountVisibility = () => {
    const newState = !amountHidden;
    setAmountHidden(newState);
    localStorage.setItem('amount-hidden', newState);
  };

  const toggleSmsBalanceVisibility = () => {
    const newState = !smsBalanceHidden;
    setSmsBalanceHidden(newState);
    localStorage.setItem('sms-balance-hidden', newState);
  };

  const { data: customers = [] } = useQuery({
    queryKey: ['customers'],
    queryFn: () => apiClient.entities.Customer.list(),
  });

  const { data: invoices = [] } = useQuery({
    queryKey: ['invoices'],
    queryFn: () => apiClient.entities.Invoice.list({ orderBy: '-created_date' }),
  });

  const { data: payments = [] } = useQuery({
    queryKey: ['payments'],
    queryFn: () => apiClient.entities.Payment.list(),
  });

  const { data: routers = [] } = useQuery({
    queryKey: ['routers'],
    queryFn: () => apiClient.entities.Router.list(),
  });

  const { data: sessions = [] } = useQuery({
    queryKey: ['sessions'],
    queryFn: () => apiClient.entities.Session.filter({ session_status: 'active' }),
  });

  const { data: smsLogs = [] } = useQuery({
    queryKey: ['sms-logs'],
    queryFn: () => apiClient.entities.SMSLog.list(),
  });

  // Calculate metrics
  const activeCustomers = customers.filter(c => c.status === 'active').length;
  const overdueInvoices = invoices.filter(i => i.status === 'overdue');
  const overdueAmount = overdueInvoices.reduce((sum, i) => sum + (i.total_amount || 0), 0);
  const onlineRouters = routers.filter(r => r.status === 'online').length;
  const activeSessions = sessions.length;
  
  // Calculate monthly revenue
  const currentMonth = new Date().getMonth();
  const currentYear = new Date().getFullYear();
  const monthlyRevenue = payments
    .filter(p => {
      const paymentDate = new Date(p.payment_date);
      return paymentDate.getMonth() === currentMonth && 
             paymentDate.getFullYear() === currentYear;
    })
    .reduce((sum, p) => sum + (p.amount || 0), 0);

  // SMS Balance (mock data)
  const smsBalance = 1.60;

  const recentCustomers = customers.slice(0, 5);

  const statusColors = {
    active: 'bg-green-100 text-green-800 border-green-200',
    suspended: 'bg-red-100 text-red-800 border-red-200',
    pending_activation: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    disconnected: 'bg-gray-100 text-gray-800 border-gray-200',
  };

  const currentTime = new Date().getHours();
  const greeting = currentTime < 12 ? 'Good morning' : currentTime < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <div className="fi-page">
      {/* Header */}
      <div className="fi-page-header-main-ctn">
        <header className="fi-header">
          <div>
            <h1 className="fi-header-heading text-2xl font-semibold text-gray-950 dark:text-white">
              {greeting}, Athilink {currentTime < 12 ? '🌅' : currentTime < 17 ? '☀️' : '🌙'}
            </h1>
          </div>
          <div className="fi-header-actions-ctn">
            <div className="fi-ac fi-align-start flex gap-3">
              <Button 
                variant="outline" 
                className="fi-btn fi-size-md fi-ac-btn-action"
                onClick={() => window.location.href = '/centipid-subscriptions'}
              >
                <Calendar className="w-4 h-4 mr-2" />
                Expiry: 10 Nov 2025
              </Button>
              <Button 
                variant="outline" 
                className="fi-btn fi-size-md fi-ac-btn-action"
              >
                <Filter className="w-4 h-4 mr-2" />
                Filters
              </Button>
            </div>
          </div>
        </header>
      </div>

      {/* Main Content */}
      <div className="fi-page-main">
        <div className="fi-page-content">
          <div className="fi-sc fi-sc-has-gap fi-grid space-y-6" style={{"--cols-default": "repeat(1, minmax(0, 1fr))"}}>
            
            {/* Stats Overview */}
            <div className="fi-wi-widget fi-wi-stats-overview">
              <div className="fi-section fi-section-not-contained">
                <div className="fi-section-content-ctn">
                  <div className="fi-sc fi-sc-has-gap fi-grid grid grid-cols-1 md:grid-cols-3 gap-6 fi-section-content">
                    
                    {/* Monthly Revenue */}
                    <div className="fi-wi-stats-overview-stat cursor-pointer">
                      <div className="fi-wi-stats-overview-stat-content p-6 bg-white rounded-xl border border-gray-200 shadow-sm">
                        <div className="fi-wi-stats-overview-stat-label-ctn flex items-center gap-3 mb-4">
                          <div className="p-3 bg-orange-100 rounded-xl">
                            <DollarSign className="w-5 h-5 text-orange-600" />
                          </div>
                          <span className="fi-wi-stats-overview-stat-label text-sm font-medium text-gray-600">
                            Amount this month
                          </span>
                        </div>
                        <div className="fi-wi-stats-overview-stat-value flex items-center gap-2 mb-2">
                          <span className="text-3xl font-bold text-gray-900">
                            {amountHidden ? '********' : `Ksh ${monthlyRevenue.toLocaleString()}`}
                          </span>
                          <button
                            onClick={toggleAmountVisibility}
                            className="p-1 hover:bg-gray-100 rounded transition-colors"
                            title="Toggle amount visibility"
                          >
                            {amountHidden ? <EyeOff className="w-4 h-4 text-gray-500" /> : <Eye className="w-4 h-4 text-gray-500" />}
                          </button>
                        </div>
                        <div className="fi-wi-stats-overview-stat-description text-sm text-orange-600">
                          Total earned this month
                        </div>
                      </div>
                    </div>

                    {/* SMS Balance */}
                    <div className="fi-wi-stats-overview-stat cursor-pointer">
                      <div className="fi-wi-stats-overview-stat-content p-6 bg-white rounded-xl border border-gray-200 shadow-sm">
                        <div className="fi-wi-stats-overview-stat-label-ctn flex items-center gap-3 mb-4">
                          <div className="p-3 bg-blue-100 rounded-xl">
                            <MessageSquare className="w-5 h-5 text-blue-600" />
                          </div>
                          <span className="fi-wi-stats-overview-stat-label text-sm font-medium text-gray-600">
                            SMS balance
                          </span>
                        </div>
                        <div className="fi-wi-stats-overview-stat-value flex items-center gap-2 mb-2">
                          <span className="text-3xl font-bold text-gray-900">
                            {smsBalanceHidden ? '********' : `Ksh ${smsBalance.toFixed(2)}`}
                          </span>
                          <button
                            onClick={toggleSmsBalanceVisibility}
                            className="p-1 hover:bg-gray-100 rounded transition-colors"
                            title="Toggle SMS balance visibility"
                          >
                            {smsBalanceHidden ? <EyeOff className="w-4 h-4 text-gray-500" /> : <Eye className="w-4 h-4 text-gray-500" />}
                          </button>
                        </div>
                        <div className="fi-wi-stats-overview-stat-description text-sm text-blue-600">
                          Your SMS balance
                        </div>
                      </div>
                    </div>

                    {/* Total Clients */}
                    <div className="fi-wi-stats-overview-stat cursor-pointer">
                      <div className="fi-wi-stats-overview-stat-content p-6 bg-white rounded-xl border border-gray-200 shadow-sm">
                        <div className="fi-wi-stats-overview-stat-label-ctn flex items-center gap-3 mb-4">
                          <div className="p-3 bg-green-100 rounded-xl">
                            <Users className="w-5 h-5 text-green-600" />
                          </div>
                          <span className="fi-wi-stats-overview-stat-label text-sm font-medium text-gray-600">
                            Total clients
                          </span>
                        </div>
                        <div className="fi-wi-stats-overview-stat-value mb-2">
                          <span className="text-3xl font-bold text-gray-900">{activeCustomers}</span>
                        </div>
                        <div className="fi-wi-stats-overview-stat-description text-sm text-green-600">
                          Number of clients
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Charts Section */}
            <div className="grid lg:grid-cols-2 gap-6">
              {/* Payments Chart */}
              <div className="fi-wi-widget fi-wi-chart">
                <section className="fi-section fi-section-has-header bg-white rounded-xl border border-gray-200 shadow-sm">
                  <header className="fi-section-header p-6 border-b border-gray-100">
                    <div className="fi-section-header-text-ctn">
                      <h2 className="fi-section-header-heading text-lg font-semibold text-gray-900">
                        Payments
                      </h2>
                      <p className="fi-section-header-description text-sm text-gray-600">
                        Payments and expenses trend.
                      </p>
                    </div>
                    <div className="fi-section-header-after-ctn">
                      <select className="fi-select-input text-sm border border-gray-300 rounded-lg px-3 py-2">
                        <option value="year">This year</option>
                        <option value="month">This month</option>
                        <option value="week">This week</option>
                      </select>
                    </div>
                  </header>
                  <div className="fi-section-content-ctn p-6">
                    <div className="h-64 flex items-center justify-center bg-gray-50 rounded-lg">
                      <div className="text-center">
                        <BarChart3 className="w-12 h-12 text-gray-400 mx-auto mb-2" />
                        <p className="text-gray-500">Chart will load here</p>
                      </div>
                    </div>
                  </div>
                </section>
              </div>

              {/* Active Users Chart */}
              <div className="fi-wi-widget fi-wi-chart">
                <section className="fi-section fi-section-has-header bg-white rounded-xl border border-gray-200 shadow-sm">
                  <header className="fi-section-header p-6 border-b border-gray-100">
                    <div className="fi-section-header-text-ctn">
                      <h2 className="fi-section-header-heading text-lg font-semibold text-gray-900">
                        Active Users
                      </h2>
                      <p className="fi-section-header-description text-sm text-gray-600">
                        Active now: {activeSessions} users | Average: 0 | Peak: 0 this week
                      </p>
                    </div>
                    <div className="fi-section-header-after-ctn">
                      <select className="fi-select-input text-sm border border-gray-300 rounded-lg px-3 py-2">
                        <option value="current_week">This week</option>
                        <option value="today">Today</option>
                        <option value="month">This month</option>
                      </select>
                    </div>
                  </header>
                  <div className="fi-section-content-ctn p-6">
                    <div className="h-64 flex items-center justify-center bg-gray-50 rounded-lg">
                      <div className="text-center">
                        <Activity className="w-12 h-12 text-gray-400 mx-auto mb-2" />
                        <p className="text-gray-500">Real-time chart will load here</p>
                      </div>
                    </div>
                  </div>
                </section>
              </div>
            </div>

            {/* Additional Widgets Grid */}
            <div className="grid lg:grid-cols-2 gap-6">
              {/* Network Status */}
              <div className="fi-section fi-loading-section bg-white rounded-xl border border-gray-200 shadow-sm p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                    <Wifi className="w-5 h-5 text-blue-600" />
                    Network Status
                  </h3>
                  <Badge className="bg-green-100 text-green-800">
                    {onlineRouters}/{routers.length} Online
                  </Badge>
                </div>
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">Routers Online</span>
                    <span className="font-semibold">{onlineRouters}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">Active Sessions</span>
                    <span className="font-semibold">{activeSessions}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">Network Health</span>
                    <span className="font-semibold text-green-600">
                      {routers.length > 0 ? Math.round((onlineRouters / routers.length) * 100) : 0}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Recent Activity */}
              <div className="fi-section fi-loading-section bg-white rounded-xl border border-gray-200 shadow-sm p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                    <AlertCircle className="w-5 h-5 text-orange-600" />
                    Recent Activity
                  </h3>
                </div>
                <div className="space-y-3">
                  {overdueInvoices.length > 0 && (
                    <div className="flex items-center gap-3 p-3 bg-red-50 rounded-lg">
                      <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
                      <div className="flex-1">
                        <p className="text-sm font-medium text-red-900">
                          {overdueInvoices.length} Overdue Invoice{overdueInvoices.length > 1 ? 's' : ''}
                        </p>
                        <p className="text-xs text-red-700">
                          Total: Ksh {overdueAmount.toLocaleString()}
                        </p>
                      </div>
                    </div>
                  )}
                  <div className="flex items-center gap-3 p-3 bg-green-50 rounded-lg">
                    <Users className="w-4 h-4 text-green-600 flex-shrink-0" />
                    <div className="flex-1">
                      <p className="text-sm font-medium text-green-900">
                        {activeCustomers} Active Customers
                      </p>
                      <p className="text-xs text-green-700">
                        System running smoothly
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-3 bg-blue-50 rounded-lg">
                    <MessageSquare className="w-4 h-4 text-blue-600 flex-shrink-0" />
                    <div className="flex-1">
                      <p className="text-sm font-medium text-blue-900">
                        SMS Balance: Ksh {smsBalance.toFixed(2)}
                      </p>
                      <p className="text-xs text-blue-700">
                        Ready for notifications
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Loading Placeholders for Future Widgets */}
            <div className="grid lg:grid-cols-3 gap-6">
              <div className="fi-section fi-loading-section bg-white rounded-xl border border-gray-200 shadow-sm" style={{height: '8rem'}}>
                <div className="p-6 flex items-center justify-center h-full">
                  <div className="text-center">
                    <PieChart className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                    <p className="text-sm text-gray-500">Customer Retention</p>
                  </div>
                </div>
              </div>
              <div className="fi-section fi-loading-section bg-white rounded-xl border border-gray-200 shadow-sm" style={{height: '8rem'}}>
                <div className="p-6 flex items-center justify-center h-full">
                  <div className="text-center">
                    <BarChart3 className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                    <p className="text-sm text-gray-500">Data Usage</p>
                  </div>
                </div>
              </div>
              <div className="fi-section fi-loading-section bg-white rounded-xl border border-gray-200 shadow-sm" style={{height: '8rem'}}>
                <div className="p-6 flex items-center justify-center h-full">
                  <div className="text-center">
                    <TrendingUp className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                    <p className="text-sm text-gray-500">Revenue Forecast</p>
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

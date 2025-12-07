
import React from 'react';
import { realApi } from "../../src/api/apiClient";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "../../src/components/ui/card";
import { Badge } from "../../src/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../../src/components/ui/tabs";
import { User, FileText, Activity, MessageSquare } from "lucide-react";
import { format } from "date-fns";

export default function CustomerDetails({ customer, onClose }) {
  const { data: invoices = [] } = useQuery({
    queryKey: ['customer-invoices', customer.id],
    queryFn: () => realApi.entities.Invoice.filter({ customer_id: customer.id }, '-created_date'),
  });

  const { data: sessions = [] } = useQuery({
    queryKey: ['customer-sessions', customer.id],
    queryFn: () => realApi.entities.Session.filter({ customer_id: customer.id }, '-session_start', 10),
  });

  const { data: smsLogs = [] } = useQuery({
    queryKey: ['customer-sms', customer.id],
    queryFn: () => realApi.entities.SMSLog.filter({ customer_id: customer.id }, '-sent_date', 10),
  });

  return (
    <Tabs defaultValue="profile" className="w-full">
      <TabsList className="grid w-full grid-cols-4">
        <TabsTrigger value="profile">
          <User className="w-4 h-4 mr-2" />
          Profile
        </TabsTrigger>
        <TabsTrigger value="invoices">
          <FileText className="w-4 h-4 mr-2" />
          Invoices
        </TabsTrigger>
        <TabsTrigger value="sessions">
          <Activity className="w-4 h-4 mr-2" />
          Sessions
        </TabsTrigger>
        <TabsTrigger value="sms">
          <MessageSquare className="w-4 h-4 mr-2" />
          SMS
        </TabsTrigger>
      </TabsList>

      <TabsContent value="profile" className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Personal Information</CardTitle>
          </CardHeader>
          <CardContent className="grid md:grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-slate-500">Full Name</p>
              <p className="font-medium">{customer.full_name}</p>
            </div>
            <div>
              <p className="text-sm text-slate-500">Email</p>
              <p className="font-medium">{customer.email}</p>
            </div>
            <div>
              <p className="text-sm text-slate-500">Phone</p>
              <p className="font-medium">{customer.phone}</p>
            </div>
            <div>
              <p className="text-sm text-slate-500">Address</p>
              <p className="font-medium">{customer.address}, {customer.city}</p>
            </div>
            <div>
              <p className="text-sm text-slate-500">ID Type</p>
              <p className="font-medium capitalize">{customer.id_proof_type?.replace(/_/g, ' ')}</p>
            </div>
            <div>
              <p className="text-sm text-slate-500">ID Number</p>
              <p className="font-medium">{customer.id_proof_number || 'N/A'}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Service Details</CardTitle>
          </CardHeader>
          <CardContent className="grid md:grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-slate-500">Service Type</p>
              <p className="font-medium uppercase">{customer.service_type}</p>
            </div>
            <div>
              <p className="text-sm text-slate-500">Bandwidth Plan</p>
              <p className="font-medium">{customer.bandwidth_plan_name}</p>
            </div>
            {customer.pppoe_username && (
              <div>
                <p className="text-sm text-slate-500">PPPoE Username</p>
                <p className="font-medium">{customer.pppoe_username}</p>
              </div>
            )}
            {customer.hotspot_voucher_code && (
              <div>
                <p className="text-sm text-slate-500">Hotspot Voucher</p>
                <p className="font-medium">{customer.hotspot_voucher_code}</p>
              </div>
            )}
            <div>
              <p className="text-sm text-slate-500">IP Address</p>
              <p className="font-medium">{customer.assigned_ip_address || 'Dynamic'}</p>
            </div>
            <div>
              <p className="text-sm text-slate-500">MAC Address</p>
              <p className="font-medium">{customer.mac_address || 'N/A'}</p>
            </div>
            <div>
              <p className="text-sm text-slate-500">Monthly Fee</p>
              <p className="font-medium text-cyan-600">Ksh. {customer.monthly_fee?.toLocaleString()}</p>
            </div>
            <div>
              <p className="text-sm text-slate-500">Account Balance</p>
              <p className={`font-medium ${customer.account_balance < 0 ? 'text-red-600' : 'text-green-600'}`}>
                Ksh. {customer.account_balance?.toLocaleString()}
              </p>
            </div>
          </CardContent>
        </Card>
      </TabsContent>

      <TabsContent value="invoices" className="space-y-4">
        {invoices.map(invoice => (
          <Card key={invoice.id}>
            <CardContent className="p-4">
              <div className="flex justify-between items-start">
                <div>
                  <p className="font-semibold">Invoice #{invoice.invoice_number}</p>
                  <p className="text-sm text-slate-600">
                    {format(new Date(invoice.issue_date), "MMM d, yyyy")} - Due: {format(new Date(invoice.due_date), "MMM d, yyyy")}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xl font-bold text-slate-900">Ksh. {invoice.total_amount?.toLocaleString()}</p>
                  <Badge className={
                    invoice.status === 'paid' ? 'bg-green-100 text-green-800' :
                    invoice.status === 'overdue' ? 'bg-red-100 text-red-800' :
                    'bg-yellow-100 text-yellow-800'
                  }>
                    {invoice.status}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </TabsContent>

      <TabsContent value="sessions" className="space-y-4">
        {sessions.map(session => (
          <Card key={session.id}>
            <CardContent className="p-4">
              <div className="flex justify-between items-start">
                <div>
                  <p className="font-medium">{format(new Date(session.session_start), "MMM d, yyyy HH:mm")}</p>
                  <p className="text-sm text-slate-600">IP: {session.ip_address}</p>
                </div>
                <div className="text-right">
                  <p className="font-medium">{(session.total_data_mb || 0).toFixed(2)} MB</p>
                  <Badge className={session.session_status === 'active' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}>
                    {session.session_status}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </TabsContent>

      <TabsContent value="sms" className="space-y-4">
        {smsLogs.map(sms => (
          <Card key={sms.id}>
            <CardContent className="p-4">
              <div className="flex justify-between items-start mb-2">
                <Badge variant="outline" className="capitalize">
                  {sms.message_type.replace(/_/g, ' ')}
                </Badge>
                <Badge className={
                  sms.status === 'delivered' ? 'bg-green-100 text-green-800' :
                  sms.status === 'failed' ? 'bg-red-100 text-red-800' :
                  'bg-yellow-100 text-yellow-800'
                }>
                  {sms.status}
                </Badge>
              </div>
              <p className="text-sm text-slate-700 mb-2">{sms.message_content}</p>
              <p className="text-xs text-slate-500">
                {format(new Date(sms.sent_date || sms.created_date), "MMM d, yyyy HH:mm")}
              </p>
            </CardContent>
          </Card>
        ))}
      </TabsContent>
    </Tabs>
  );
}

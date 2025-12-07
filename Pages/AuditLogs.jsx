import React, { useState } from "react";
import { realApi } from "@/api/apiClient";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Shield } from "lucide-react";
import { format } from "date-fns";

export default function AuditLogs() {
  const [searchTerm, setSearchTerm] = useState("");
  const [actionFilter, setActionFilter] = useState("all");

  const { data: logs = [] } = useQuery({
    queryKey: ['auditLogs'],
    queryFn: () => realApi.entities.AuditLog.list('-created_date', 200),
  });

  const filteredLogs = logs.filter(log => {
    const matchesSearch = 
      log.action?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.entity_type?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.performed_by?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesAction = actionFilter === 'all' || log.action === actionFilter;
    
    return matchesSearch && matchesAction;
  });

  const actionColors = {
    create: 'bg-green-100 text-green-800',
    update: 'bg-blue-100 text-blue-800',
    delete: 'bg-red-100 text-red-800',
    service_suspended: 'bg-red-100 text-red-800',
    service_restored: 'bg-green-100 text-green-800',
    payment_received: 'bg-green-100 text-green-800',
    invoice_generated: 'bg-blue-100 text-blue-800',
  };

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-slate-900 mb-2">Audit Logs</h1>
        <p className="text-slate-600">Complete history of system changes and actions</p>
      </div>

      <Card className="border-slate-200">
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-slate-400" />
              <Input
                placeholder="Search by action, entity, or user..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 border-slate-300"
              />
            </div>
            <Select value={actionFilter} onValueChange={setActionFilter}>
              <SelectTrigger className="w-full md:w-48">
                <SelectValue placeholder="Filter by action" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Actions</SelectItem>
                <SelectItem value="create">Create</SelectItem>
                <SelectItem value="update">Update</SelectItem>
                <SelectItem value="delete">Delete</SelectItem>
                <SelectItem value="service_suspended">Service Suspended</SelectItem>
                <SelectItem value="service_restored">Service Restored</SelectItem>
                <SelectItem value="payment_received">Payment Received</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-3">
        {filteredLogs.map((log) => (
          <Card key={log.id} className="border-slate-200 hover:border-slate-300 transition-colors">
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 flex-1">
                  <Shield className="w-5 h-5 text-slate-400 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <Badge className={actionColors[log.action] || 'bg-slate-100 text-slate-800'}>
                        {log.action}
                      </Badge>
                      <span className="text-sm font-medium text-slate-900">{log.entity_type}</span>
                      {log.entity_id && (
                        <span className="text-xs text-slate-500">#{log.entity_id.slice(0, 8)}</span>
                      )}
                    </div>
                    <p className="text-sm text-slate-600 mb-1">
                      Performed by: <span className="font-medium text-slate-900">{log.performed_by}</span>
                    </p>
                    {log.changes && (
                      <div className="mt-2 bg-slate-50 rounded p-2">
                        <pre className="text-xs text-slate-700 whitespace-pre-wrap font-mono">
                          {JSON.stringify(JSON.parse(log.changes), null, 2)}
                        </pre>
                      </div>
                    )}
                    {log.ip_address && (
                      <p className="text-xs text-slate-500 mt-1">IP: {log.ip_address}</p>
                    )}
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-sm font-medium text-slate-900">
                    {format(new Date(log.timestamp || log.created_date), "MMM d")}
                  </p>
                  <p className="text-xs text-slate-500">
                    {format(new Date(log.timestamp || log.created_date), "HH:mm:ss")}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}

        {filteredLogs.length === 0 && (
          <Card className="border-slate-200">
            <CardContent className="p-12 text-center">
              <Shield className="w-12 h-12 text-slate-400 mx-auto mb-4" />
              <p className="text-slate-500">No audit logs found</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
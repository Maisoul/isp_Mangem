import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertCircle } from "lucide-react";

export default function RouterForm({ router, onSubmit, onCancel, isLoading }) {
  const [formData, setFormData] = useState(router || {
    router_name: '',
    router_type: 'mikrotik_routeros',
    ip_address: '',
    api_port: 8728,
    username: 'admin',
    password: '',
    location: '',
    upstream_source: 'starlink',
    starlink_ip: '',
    status: 'offline',
  });

  const handleChange = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(formData);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 flex gap-3">
        <AlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
        <div className="text-sm text-blue-900">
          <p className="font-medium mb-1">MikroTik API Setup Required</p>
          <p className="text-blue-700">Ensure API service is enabled on your MikroTik router and firewall allows connections from this server.</p>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="router_name">Router Name *</Label>
          <Input
            id="router_name"
            value={formData.router_name}
            onChange={(e) => handleChange('router_name', e.target.value)}
            placeholder="e.g., Main Gateway Router"
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="ip_address">IP Address *</Label>
          <Input
            id="ip_address"
            value={formData.ip_address}
            onChange={(e) => handleChange('ip_address', e.target.value)}
            placeholder="192.168.1.1"
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="api_port">API Port</Label>
          <Input
            id="api_port"
            type="number"
            value={formData.api_port}
            onChange={(e) => handleChange('api_port', parseInt(e.target.value))}
            placeholder="8728"
          />
          <p className="text-xs text-slate-500">Default MikroTik API port is 8728</p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="username">Admin Username *</Label>
          <Input
            id="username"
            value={formData.username}
            onChange={(e) => handleChange('username', e.target.value)}
            placeholder="admin"
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="password">Admin Password *</Label>
          <Input
            id="password"
            type="password"
            value={formData.password}
            onChange={(e) => handleChange('password', e.target.value)}
            placeholder="••••••••"
            required={!router}
          />
          {router && (
            <p className="text-xs text-slate-500">Leave blank to keep existing password</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="location">Location</Label>
          <Input
            id="location"
            value={formData.location}
            onChange={(e) => handleChange('location', e.target.value)}
            placeholder="Main Office, Tower A, etc."
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="router_type">Router Type</Label>
          <Select value={formData.router_type} onValueChange={(v) => handleChange('router_type', v)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="mikrotik_routeros">MikroTik RouterOS</SelectItem>
              <SelectItem value="other">Other</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="border-t pt-4">
        <h4 className="font-semibold mb-4">Upstream Source Configuration</h4>
        <div className="grid md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="upstream_source">Upstream Source</Label>
            <Select value={formData.upstream_source} onValueChange={(v) => handleChange('upstream_source', v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="starlink">Starlink</SelectItem>
                <SelectItem value="fiber">Fiber</SelectItem>
                <SelectItem value="lte">LTE/4G</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {formData.upstream_source === 'starlink' && (
            <div className="space-y-2">
              <Label htmlFor="starlink_ip">Starlink Dish IP</Label>
              <Input
                id="starlink_ip"
                value={formData.starlink_ip}
                onChange={(e) => handleChange('starlink_ip', e.target.value)}
                placeholder="192.168.100.1"
              />
              <p className="text-xs text-slate-500">Used for monitoring and health checks</p>
            </div>
          )}
        </div>
      </div>

      <div className="flex justify-end gap-3 pt-4 border-t">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isLoading} className="nav-gradient">
          {isLoading ? 'Saving...' : router ? 'Update Router' : 'Add Router'}
        </Button>
      </div>
    </form>
  );
}